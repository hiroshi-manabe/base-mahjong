import { formatDefinition } from '../src/games/formats.js';
import { isImage } from '../src/games/screens.js';
import { dirname, join, relative } from 'node:path';
import { normalizePath } from 'vite';
import { createReadStream } from 'node:fs';
import { root } from './game-files.mjs';
import { deploymentHTML } from './game-deployment.mjs';
import { registeredStories } from './story-compiler.mjs';
import { policyFallbacks } from '../src/engine/cpu-options.js';

import { languageMenu } from './languages.mjs';
import { selectLanguage } from '../src/i18n/select.js';
import { builtins, messages } from '../src/i18n/catalog.js';
const contentPrefix = 'virtual:mahjong/content/';
const packPrefix = 'virtual:mahjong/language/';
const select = (games, fn) => Object.fromEntries(Object.entries(games).map(([id,g]) => [id,fn(g,id)]));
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
    resolveId(path) { if (path.startsWith(prefix) || path.startsWith(packPrefix) || path.startsWith(contentPrefix)) return '\0'+path; },
    load(path) {
      if (path === normalizePath(join(root,'src/i18n/packs.js'))) {
        const tags = builtins.filter(tag=>Object.values(registry().games).some(g=>g.languages?.supported[tag]));
        return `const packs={${tags.map(tag=>`'${tag}':()=>import('${packPrefix}${tag}')`)}};
          export const loadMessages=async tag=>packs[tag] ? (await packs[tag]()).default : {};`;
      }
      if (path.startsWith('\0'+packPrefix)) return 'export default '+JSON.stringify(messages(path.slice(packPrefix.length+1)));
      const file = path.split('?')[0];
      if (file.endsWith('.story') && !path.includes('?raw')) {
        // Keep the actual file as the module ID, so relative imports and
        // diagnostics resolve to the author's scenario, even under a subpath.
        return registeredStories(registry(),root).get(file)?.compile();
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
        const meta = select(registry().games, ({id,label,title,mark,prefix,design,rosterTitle,languages})=>
          ({id,label,title,mark,prefix,design,rosterTitle,labels:languages && select(languages.supported,v=>v.content?.[label] ?? label)}));
        const imports = Object.keys(meta).map(id=>`'${id}':()=>import('${prefix}${id}')`);
        return `export const games=${JSON.stringify(meta)};
          const loaders={${imports.join(',')}};
          export const loadGame=async (id,tag)=>{
            const module=await loaders[id]();
            return module.localized(tag);
          }`;
      }
      if (path.startsWith('\0'+contentPrefix)) {
        const [id,tag] = path.slice(contentPrefix.length+1).split('/');
        return 'export default '+JSON.stringify(registry().games[id].languages.supported[tag]);
      }
      if (path.startsWith('\0'+prefix)) {
        const id = path.slice(prefix.length+1);
        const {games,files} = registry();
        const {extensions=[], modes=[], ...definition} = games[id];
        // Keep authored subtitles, voice cue sheets and custom packs out of
        // the initial Japanese download. Load only the requested locale and
        // its explicitly selected alternatives.
        const loaders = [];
        if (definition.languages) {
          const {supported,...settings} = definition.languages;
          definition.languages = {...settings,supported:select(supported,(v,tag)=>{
            if (Object.keys(v).length) loaders.push(`'${tag}':()=>import('${contentPrefix}${id}/${tag}')`);
            const {content,pack,speech,artworkSet,...meta} = v;
            return meta;
          })};
        }
        // Only a work with script hooks needs a lookup for its emitted images.
        // Never turn a file name supplied at runtime into an import or glob.
        if (extensions.length || modes.some(m=>!m.challenges)) {
          const dir = 'games/'+id+'/';
          definition.localImages = [...registry().assets.keys()]
            .filter(name=>name.startsWith(dir) && isImage(name)).map(name=>'./'+name.slice(dir.length));
        }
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
          const dictionaries={${loaders.join(',')}};
          export async function localized(tag){
            if (!game.languages) return game;
            const {supported}=game.languages;
            const locale=Object.hasOwn(supported,tag)?tag:game.languages.default;
            const entry=supported[locale];
            const tags=new Set([locale,...['profiles','story','dialogue','dialogueVoice','announcements','artwork']
              .flatMap(key=>entry[key]??[]).filter(Boolean)]);
            const entries={...supported};
            await Promise.all([...tags].map(async id=>{
              if (Object.hasOwn(dictionaries,id)) entries[id]=(await dictionaries[id]()).default;
            }));
            return {...game,languages:{...game.languages,supported:entries}};
          }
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
        const titles = select(games,({title,label,languages,mark,design,table,ui,switcher})=>({
          languages:languageMenu({title,label,languages}),
          title,mark,design,switcher, graphic:!!ui?.sprites && (ui.mode ?? 'sprites') === 'sprites' || undefined,
          viewport: table?.resolution || (table?.orientation && table.orientation !== 'auto') ? true : undefined,
        }));
        const script = value => JSON.stringify(value).replaceAll('<','\\u003c');
        return html.replace('/* game-titles */ {}',()=>script(titles))
          .replace('/* language-selection */ null',()=>selectLanguage.toString())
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
