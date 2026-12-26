import { cpSync, mkdirSync, writeFileSync, mkdtempSync, renameSync, rmSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { root, readGallery } from './game-files.mjs';
import { entries } from '../gallery/entries.mjs';
import { renderGallery } from '../gallery/pages.mjs';
import { configFor } from '../vite.config.js';

// Keep the main build and its legacy storage keys untouched. Replacing only
// demo/ also removes stale hashed chunks and assets from retired examples.
export async function buildGallery(site = join(root,'dist')) {
  const registry = readGallery(Object.keys(entries));
  mkdirSync(site,{recursive:true});
  const dir = mkdtempSync(join(site,'.gallery-'));
  const play = join(dir,'play');
  try {
    await build({
      ...configFor(()=>registry), configFile:false, mode:'gallery', logLevel:'error',
      build:{outDir:play, copyPublicDir:false},
    });
    const copy = (src,dst) => cpSync(join(root,src),join(dir,dst),{recursive:true});
    // Shared UI, tile materials and seat voices only. No full game packs,
    // comparison viewers, private captures or test fixtures.
    for (const path of ['base.svg','icons','fonts','tiles','viewport.html','manifest.webmanifest',
      'audio/seat-0.mp3','audio/seat-1.mp3','audio/seat-2.mp3','audio/seat-3.mp3',
      'audio/draw-calls.mp3','audio/yaku','audio/yaku-ja.mp3']) copy('public/'+path,'play/'+path);
    for (const file of ['brocade-table','moon-lake','fox-host','room-single','room-east','room-south']) {
      copy('public/art/'+file+'.webp','play/art/'+file+'.webp');
    }
    const manifest = JSON.parse(readFileSync(join(play,'manifest.webmanifest'),'utf8'));
    writeFileSync(join(play,'manifest.webmanifest'),JSON.stringify({...manifest,
      name:'ベース麻雀 デモギャラリー',short_name:'麻雀デモ',start_url:'../',scope:'../'}));
    for (const file of ['LICENSE','third_party']) copy(file,file);
    copy('gallery/style.css','style.css');
    copy('tests/games/journey/rail.svg','rail.svg');
    for (const id of Object.keys(entries)) if (id!=='journey') copy('gallery/previews/'+id+'.webp',id+'.webp');
    for (const [file,html] of Object.entries(renderGallery(registry))) writeFileSync(join(dir,file),html);
    const target = join(site,'demo');
    rmSync(target,{recursive:true,force:true});
    renameSync(dir,target);
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
}

if (!process.env.BM_DEPLOYMENT && process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  await buildGallery();
  console.log('Built dist/demo/ ('+Object.keys(entries).length+' playable demos)');
}
