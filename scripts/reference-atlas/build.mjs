import assert from 'node:assert/strict';
import {copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {posix as path, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {marked} from 'marked';
import {build} from 'vite';
import {clips,games,namedSubjects,scenes,sources} from './catalog.mjs';
export {namedSubjects,subjectCodes} from './catalog.mjs';
import {escapeHtml as esc} from './diagram.mjs';
export const gameLabel = code => esc(games.find(game=>game.id===code).label);

const dest='dist/references';
const root='docs/research';
const repo='https://github.com/hiroshi-manabe/base-mahjong/blob/main/';
const read=file=>readFileSync(file,'utf8');
const own=file=>read(new URL(file,import.meta.url));
const notes=new Set([...games,...sources].flatMap(r=>r.links.map(([,file])=>path.join(root,file)))
  .filter(f=>/^docs\/(research\/[\w-]+|research-commercial|research-other|call-controls|tiles-and-table|table-presentation)\.md$/.test(f)));
notes.add(root+'/README.md');

export function localPath(file,fragment='') {
  const suffix=fragment?'#'+fragment:'';
  if (file===root+'/sources.md') return 'index.html'+(suffix || '#sources');
  if (file===root+'/games.md') return 'index.html'+(suffix || '#games');
  if (file===root+'/diagrams.md') return 'index.html'+(suffix || '#diagrams');
  if (notes.has(file)) return 'notes/'+path.basename(file,'.md')+'.html'+suffix;
  return null;
}

function link(url,base) {
  if (/^(?:https?:|#)/.test(url)) return url;
  const [file,fragment]=url.split('#');
  const target=path.join(base,file);
  const suffix=fragment?'#'+fragment:'';
  assert(!target.startsWith('..') && existsSync(target),'Invalid reference '+target);
  if (target.startsWith('docs/conversations/') && target.endsWith('.md'))
    return '../conversations/index.html'+(suffix || '#index');
  return localPath(target,fragment) || repo+target+suffix;
}

// Include the research articles so the edition can be read before publication
// and so that a source number always resolves against the same revision.
function article(file) {
  const markdown=read(file);
  const html=marked.parse(markdown)
    .replace(/<h([1-6])>(.*?)<\/h\1>/g,(_,level,body)=>{
      const id=body.replace(/<[^>]*>/g,'').toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replace(/ /g,'-');
      return `<h${level} id="${id}">${body}</h${level}>`;
    })
    .replace(/href="([^"]+)"/g,(_,url)=>{
      const dest=link(url,path.dirname(file));
      const id=dest.match(/^index\.html#(s\d+)$/)?.[1].toUpperCase();
      return `href="${/^(https?:|#)/.test(dest)?'':'../'}${dest}"${id?` data-id="${id}"`:''}`;
    })
    .replace(/src="([^"]+)"/g,(_,url)=>{
      const image=path.join(path.dirname(file),url);
      assert(/^(docs\/design|public\/art|src\/art)\/[\w-]+\.(png|webp|jpe?g)$/.test(image) &&
        realpathSync(image)===realpathSync('.')+'/'+image,'Non-project image in '+file);
      copyFileSync(image,dest+'/notes/'+path.basename(image));
      return `src="${path.basename(image)}" loading="lazy"`;
    });
  const title=esc(markdown.split('\n')[0].replace(/^# /,''));
  return `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · ベース麻雀</title>
<style>
body{color:#1c3039;background:#fafbf9;font:16px/1.9 system-ui,sans-serif;max-width:52em;margin:auto;padding:18px 5% 60px;overflow-wrap:anywhere}
nav{display:flex;flex-wrap:wrap;gap:4px 20px;font-weight:600;border-bottom:1px solid #b6ceca;padding:10px 0}
a{color:#00665e;text-underline-offset:.18em}a[data-id]::after{content:" " attr(data-id);font:600 12px system-ui;white-space:nowrap}
h1,h2,h3{line-height:1.4;text-wrap:pretty}h2{margin-top:1.75em}h1{font-size:clamp(22px,4vw,32px)}
img{max-width:100%}table,pre{display:block;overflow:auto;border-collapse:collapse;font-size:14px}
th,td{padding:8px 10px;border:1px solid #cbd7d4;text-align:left;min-width:6em}th{background:#e8efed}
</style><nav><a href="../index.html">比較資料室</a><a href="../index.html#games">作品と特徴</a><a href="../index.html#sources">資料</a><a href="../../conversations/index.html">開発記録</a></nav>
<main>${html}</main></html>`;
}

export async function buildReferences(turnCounts = new Map()) {
  mkdirSync(dest+'/notes',{recursive:true});
  for (const file of notes) writeFileSync(dest+'/'+localPath(file),article(file));
  const result=await build({configFile:false,logLevel:'error',publicDir:false,build:{
    write:false,target:'es2022',lib:{entry:fileURLToPath(new URL('reader.mjs',import.meta.url)),formats:['iife'],name:'Atlas'},
  }});
  const script=[result].flat()[0].output.find(item=>item.type==='chunk').code;
  const local=r=>({...r,links:r.links.map(([title,url])=>[title,link(url,root)])});
  const subjects=games.map(game=>({...local(game),turns:turnCounts.get(game.id) || 0}));
  const data=JSON.stringify({games:subjects,namedSubjects,sources:sources.map(local),scenes,clips}).replaceAll('<','\\u003c');
  const page=own('index.html').replace(/%%(\w+)%%/g,(_,key)=>({script,style:own('atlas.css'),data})[key]);
  writeFileSync(dest+'/index.html',page);
  console.log('Reference atlas:',games.length,'subjects,',sources.length,'references,',scenes.length,'diagrams,',notes.size,'articles');
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url) && !process.env.BM_DEPLOYMENT)
  await buildReferences();
