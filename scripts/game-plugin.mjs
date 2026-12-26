import { formatDefinition } from '../src/games/formats.js';
import { dirname, join, relative } from 'node:path';
import { normalizePath } from 'vite';
import { createReadStream } from 'node:fs';
import { root } from './game-files.mjs';
import { deploymentHTML } from './game-deployment.mjs';
import { policyFallbacks } from '../src/engine/cpu-options.js';

const select = (games, fn) => Object.fromEntries(Object.entries(games).map(([id,g]) => [id,fn(g)]));
const prefix = 'virtual:mahjong/game/';
const mime = {html:'text/html; charset=utf-8',webmanifest:'application/manifest+json',woff:'font/woff',woff2:'font/woff2',webp:'image/webp',png:'image/png',svg:'image/svg+xml',jpg:'image/jpeg',jpeg:'image/jpeg',avif:'image/avif',mp3:'audio/mpeg',wav:'audio/wav'};

export function gamePlugin(read) {
  let source;
  let gallery = false, worker = false;
  function registry() {
    return source ??= read();
  }
  return {
    name:'game-definitions', enforce:'pre',
    configResolved(config) {
      gallery = config.mode === 'gallery';
      worker = config.isWorker;
    },
    resolveId(path) { if (path.startsWith(prefix)) return '\0'+path; },
    load(path) {
      const file = path.split('?')[0];
      if (file.endsWith('.story') && !path.includes('?raw')) {
        // Keep the actual file as the module ID, so relative imports and
        // diagnostics resolve to the author's scenario, even under a subpath.
        const {games,files} = registry();
        const modes = Object.entries(games).flatMap(([id,g]) => (g.modes ?? [])
          .filter(m => m.module && normalizePath(join(dirname(files[id]),m.module)) === file)
          .map(m => ({entries:m.entries,players:g.players,matches:m.matches})));
        if (!modes.length) return;
        return import('./story-compiler.mjs').then(async ({compileStory}) => {
          const {readFile} = await import('node:fs/promises');
          return compileStory(await readFile(file,'utf8'),normalizePath(relative(root,file)),
            modes.flatMap(m=>m.entries),modes[0].players,modes.flatMap(m=>Object.keys(m.matches ?? {})));
        });
      }
      if (path === normalizePath(join(root,'src/games/lineups.js'))) {
        const rosters = select(registry().games, g=>g.players.map(({id,name,stats,tactic,style,cpu,profiles,avatarOnly})=>({id,name,stats,tactic,style,cpu,profiles,avatarOnly})));
        const policies = select(registry().games,policyFallbacks);
        return 'export const formatGames='+JSON.stringify(select(registry().games,formatDefinition))+';export const lineups='+JSON.stringify(rosters)+';export const fallbackByPolicy='+JSON.stringify(policies);
      }
      // Only the isolated policy worker imports author code. Resolve every
      // module at build time, independently of mode parameters and saves.
      if (path === normalizePath(join(root,'src/engine/cpu/policy-registry.js'))) {
        const {games,files} = registry();
        const entries = Object.entries(games).map(([id,g])=>{
          const policies = (g.cpuPolicies ?? []).map(p=>{
            const location = normalizePath(relative(root,join(dirname(files[id]),p.module)));
            return `'${p.id}':()=>import('/${location}')`;
          });
          return `'${id}':{${policies.join(',')}}`;
        });
        return `export const policies={${entries.join(',')}}`;
      }
      if (path === normalizePath(join(root,'src/games/registry.js'))) {
        const meta = select(registry().games, ({id,label,title,mark,prefix,design,rosterTitle})=>({id,label,title,mark,prefix,design,rosterTitle}));
        const imports = Object.keys(meta).map(id=>`'${id}':()=>import('${prefix}${id}')`);
        return `export const games=${JSON.stringify(meta)};
          const loaders={${imports.join(',')}};
          export const loadGame=async id=>(await loaders[id]()).default`;
      }
      if (path.startsWith('\0'+prefix)) {
        const id = path.slice(prefix.length+1);
        const {games,files} = registry();
        const {extensions=[], modes=[], ...definition} = games[id];
        const registration = e=>{
          if (e.challenges) return `((m)=>({...m,load:async()=>({
            default:(await import('/src/games/challenge-view.js')).challengeMode(m.challenges)
          })}))(${JSON.stringify(e)})`;
          const location = normalizePath(relative(root,join(dirname(files[id]),e.module)));
          return `{...${JSON.stringify(e)},load:()=>import('/${location}')}`;
        };
        return `const game=${JSON.stringify(definition)};
          game.extensions=[${extensions.map(registration).join(',')}];
          game.modes=[${modes.map(registration).join(',')}];
          export default game;`;
      }
    },
    transformIndexHtml: {
      order:'pre', handler(html, context) {
        if (gallery) {
          html = html.replace('/* demo-gallery */ false','true')
            .replace(/<meta name="description"[^>]*>/,'<meta name="description" content="ベース麻雀のデモ作品をブラウザで遊べます。">');
        }
        // Only the local, embedded scene viewer needs temporary storage.
        if (context.server?.config.mode === 'framework' && html.includes('/* game-titles */')) {
          html = html.replace('<head>', '<head><script src="/tests/level2-viewer.frame.js"></script>');
        }
        const {games,deployment} = registry();
        if (deployment && html.includes('/* game-titles */')) html = deploymentHTML(html,registry());
        const titles = select(games,({title,mark,design,table,ui,switcher})=>({
          title,mark,design,switcher, graphic:!!ui?.sprites && (ui.mode ?? 'sprites') === 'sprites' || undefined,
          viewport: table?.resolution || (table?.orientation && table.orientation !== 'auto') ? true : undefined,
        }));
        const script = value => JSON.stringify(value).replaceAll('<','\\u003c');
        return html.replace('/* game-titles */ {}',()=>script(titles))
          .replace('/* deployment */ {}',()=>script(deployment ?? {}));
      },
    },
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        const url = req.url.split('?')[0].replace(/^\//,'');
        const generated = registry().generated?.get(url);
        if (generated) {
          res.setHeader('Content-Type',mime[url.split('.').pop()]);
          res.end(generated);
          return;
        }
        if (!/^(audio\/)?games\//.test(url)) return next();
        const path=registry().assets.get(url);
        if (!path) return next();
        res.setHeader('Content-Type',mime[path.split('.').pop()] || 'application/octet-stream');
        createReadStream(path).on('error',next).pipe(res);
      });
      server.watcher.on('all',(_,file)=>{
        if (!/\/(?:src|tests)\/games\/[^/]+\/.+\.(?:json|story|webp|svg|png|jpe?g|avif|mp3|wav|woff2?)$/.test(normalizePath(file))) return;
        source = undefined;
        server.moduleGraph.invalidateAll();
        server.ws.send({type:'full-reload'});
      });
    },
    async generateBundle() {
      if (worker) return;
      for (const [fileName,source] of registry().generated ?? []) this.emitFile({type:'asset',fileName,source});
      const {readFile} = await import('node:fs/promises');
      for (const [fileName,disk] of registry().assets) {
        this.emitFile({type:'asset',fileName,source:await readFile(disk)});
      }
    },
  };
}
