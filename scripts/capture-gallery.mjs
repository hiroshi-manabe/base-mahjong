// Offline only. Use the real table and a fixed opening wall. No third-party media.
import { touchViewport } from '../tests/touch-viewport.mjs';
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { readGallery } from './game-files.mjs';
import { entries } from '../gallery/entries.mjs';
import { presentationCheckpoint } from '../tests/fixtures/presentation.mjs';

const {games} = readGallery(Object.keys(entries));
const server = await createServer({mode:'gallery',logLevel:'error',
  server:{watch:null,hmr:false,host:'127.0.0.1',port:0}});
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch();
  try {
    for (const id of Object.keys(entries).slice(1)) {
      const g = games[id];
      const [width,height] = g.table.resolution?.landscape || [1024,600];
      const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
      page.setDefaultTimeout(12000);
      const save = {...presentationCheckpoint(), version:2, decisions:[],gameId:id,
        lineup:g.players.map(p=>p.id), names:['あなた',...g.players.slice(1).map(p=>p.name)]};
      await page.addInitScript(({prefix,save})=>{
        if (top!==window) return;
        localStorage.setItem(prefix+'prefs',JSON.stringify({muted:true,confirm:false,noCalls:true,speed:2,concise:true}));
        if (save.gameId!=='artwork') localStorage.setItem(prefix+'checkpoint',JSON.stringify(save));
      },{prefix:g.prefix,save});
      await page.goto(url+'?game='+id);
      const frame = g.table.resolution ? await touchViewport(page) : page.mainFrame();
      if (id!=='artwork') {
        await frame.click('#foyer [data-cmd=resume]');
        const action = frame.locator('.hand-tile.drawn[data-action]:enabled');
        for(let n=0;n<5;n++) {
          await action.waitFor();
          await action.click();
          await frame.waitForFunction(n=>document.querySelectorAll('.river .mj-tile').length>n,n*4);
        }
        await action.waitFor();
        await page.mouse.move(0,0);
      } else {
        await page.waitForSelector('.art-ready');
      }
      await frame.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(650);
      const png = await page.screenshot({animations:'disabled'});
      const encoded = await page.evaluate(async data=>{
        const img = new Image();
        img.src='data:image/png;base64,'+data;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width=img.width;
        canvas.height=img.height;
        canvas.getContext('2d').drawImage(img,0,0);
        return canvas.toDataURL('image/webp',.91).split(',')[1];
      },png.toString('base64'));
      writeFileSync(new URL('../gallery/previews/'+id+'.webp',import.meta.url),Buffer.from(encoded,'base64'));
      console.log(id,width,height);
      await page.close();
    }
  } finally { await browser.close(); }
} finally { await server.close(); }
