// A curated release has an explicit game list. Keep the same registry in
// the page, match worker, nested policy workers and early loading screen.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { readPublishedGames, root } from './game-files.mjs';

const publicFile = name => join(root,'public',name);
const text = value => typeof value === 'string' && value.trim() && !/[\u0000-\u001f]/.test(value);
const htmlText = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fail = key => { throw Error('Invalid deployment '+key); };
function fields(value, allowed, key) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(key);
  for (const name of Object.keys(value)) if (!allowed.includes(name)) fail(key+'.'+name);
}

// Contain non-square artwork on a solid square at each installed-app size.
// The SVG itself remains the favicon, so high-DPI browser tabs stay sharp.
function appIcons(source, color) {
  const url = 'data:image/svg+xml;base64,'+source.toString('base64');
  const icons = new Map();
  for (const [size, name, inset] of [[180,'apple-touch-icon',4],[192,'icon-192',4],[512,'icon-512',4],[512,'maskable-512',23]]) {
    const width = 100 - inset * 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
      width="${size}" height="${size}" viewBox="0 0 100 100">
      <rect width="100" height="100" fill="${color}"/>
      <image x="${inset}" y="${inset}" width="${width}" height="${width}" xlink:href="${url}"/>
    </svg>`;
    icons.set('icons/'+name+'.png',new Resvg(svg,{font:{loadSystemFonts:false}}).render().asPng());
  }
  return icons;
}

export function readDeployment(options) {
  fields(options,['games','defaultGame','switcher','site'],'config');
  const {games:ids, switcher = true, site = {}} = options;
  if (typeof switcher !== 'boolean') fail('switcher');
  fields(site,['title','shortName','description','icon','themeColor','loadingTitle','loadingLogo','loadingMessage'],'site');
  for (const [key,value] of Object.entries(site)) if (!text(value)) fail('site.'+key);
  if (site.themeColor && !/^#[\da-f]{6}$/i.test(site.themeColor)) fail('site.themeColor');
  const registry = readPublishedGames(ids);
  const {games, assets} = registry;
  const {defaultGame = ids[0]} = options;
  if (!ids.includes(defaultGame)) fail('defaultGame');
  const first = games[defaultGame];
  const title = site.title || (ids.length === 1 ? first.title : ids.map(id=>games[id].title).join('・'));
  const {shortName = title, description = title, themeColor = '#101a1e'} = site;
  for (const key of ['icon','loadingLogo']) {
    const name = site[key];
    if (!name) continue;
    if (!/^(?:[\w-]+\/)*[\w.-]+\.(svg|webp|png|jpe?g)$/.test(name) ||
        key === 'icon' && !name.endsWith('.svg') || !statSync(publicFile(name),{throwIfNoEntry:false})?.isFile())
      fail('site.'+key);
    assets.set(name,publicFile(name));
  }
  const icon = site.icon || first.mark+'.svg';
  const generated = appIcons(readFileSync(assets.get(icon)),themeColor);
  const manifest = JSON.parse(readFileSync(publicFile('manifest.webmanifest'),'utf8'));
  generated.set('manifest.webmanifest',JSON.stringify({...manifest,name:title,short_name:shortName,
    description,theme_color:themeColor,background_color:themeColor}));
  generated.set('viewport.html',readFileSync(publicFile('viewport.html'),'utf8')
    .replaceAll('ベース麻雀',()=>htmlText(title)));
  // The common table and announcer read these resources outside the manifest.
  const shared = ['art/brocade-table.webp','art/moon-lake.webp','audio/yaku-ja.mp3','audio/draw-calls.mp3',
    'tiles/faces.svg','fonts/tsukikage-display.woff','fonts/tsukikage-ink.woff','fonts/tsukikage-pon.woff'];
  for (const name of readdirSync(publicFile('audio/yaku'))) {
    if (name.endsWith('.mp3')) shared.push('audio/yaku/'+name);
  }
  if (ids.some(id=>games[id].speech?.seats)) {
    for (let s=0;s<4;s++) shared.push('audio/seat-'+s+'.mp3');
  }
  if (games.base) {
    // Seat-based artwork belongs to legacy Base saves without character IDs.
    for (const name of ['fox-riichi',...[0,1,2,3].flatMap(i=>['duel-'+i,'player-'+i])]) shared.push('art/'+name+'.webp');
  }
  for (const name of shared) assets.set(name,publicFile(name));
  const deployment = {...site,defaultGame,switcher:switcher && ids.length>1, title,shortName,description,themeColor};
  return {...registry,generated,deployment};
}

// Keep the initial HTML (including the no-script fallback), installation
// metadata and browser title consistent, before any script has executed.
export function deploymentHTML(html, {games, deployment:site}) {
  const first = games[site.defaultGame];
  const icon = site.icon || first.mark+'.svg';
  return html.replace(/<title>.*?<\/title>/,()=>'<title>'+htmlText(site.title)+'</title>')
    .replace(/<meta name="description"[^>]*>/,()=>'<meta name="description" content="'+htmlText(site.description)+'">')
    .replace(/<meta name="apple-mobile-web-app-title"[^>]*>/,
      ()=>'<meta name="apple-mobile-web-app-title" content="'+htmlText(site.shortName)+'">')
    .replace(/<meta name="theme-color"[^>]*>/,()=>'<meta name="theme-color" content="'+site.themeColor+'">')
    .replace('href="./base.svg"', 'href="./'+icon+'"')
    .replace('<h1 id="boot-title">ベース麻雀</h1>',()=>'<h1 id="boot-title">'+htmlText(site.loadingTitle || first.title)+'</h1>')
    .replace('ゲームを読み込み中…',()=>htmlText(site.loadingMessage || 'ゲームを読み込み中…'))
    .replace('ベース麻雀を遊ぶには',()=>htmlText(site.title)+'を遊ぶには');
}
