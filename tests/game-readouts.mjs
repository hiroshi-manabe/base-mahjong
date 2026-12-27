import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { compileParts } from '../scripts/table-parts.mjs';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';
import { touchViewport } from './touch-viewport.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';

const registry = readGames(true);
const work = registry.games['plain-table'];
work.table = {
  display: {portraits:'event'},
  compiledParts:compileParts(`
    badge:far:revealed { outline: 3px solid #ff0000; }
    credit { color: #12abcd; }
    peek:pressed { border-radius: 15px; }
    action:riichi { font-weight: 700; }
  `),
  readouts: {round:true,credit:'points',seats:true},
  controlLayout:{slots:{topRight:['menu']}},
  actionLayout:{buttons:{riichi:{shape:'circle',places:[[600,485,72,72],[270,480,64,64]]}}},
};
const checkpoint = {...presentationCheckpoint(),gameId:work.id,version:2,decisions:[],
  names:['あなた','二','三','四'],lineup:['a','b','c','d']};

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try {
      const page = await browser.newPage({hasTouch:true,reducedMotion:'reduce',viewport:{width:1200,height:720}});
      page.setDefaultTimeout(7000);
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(([prefix,save])=>{
        localStorage.setItem(prefix+'checkpoint',JSON.stringify(save));
        localStorage.setItem(prefix+'prefs',JSON.stringify({muted:true,music:false}));
      },[work.prefix,checkpoint]);
      await page.goto(url+'?game='+work.id);
      const game = await touchViewport(page);
      const view = key=>game.locator('[data-readout="'+key+'"]');
      await game.locator('#foyer [data-cmd=resume]').tap();
      const choice = game.locator('[data-decision=riichi]');
      await choice.waitFor();
      assert.equal(await view('round').innerText(),'東1局');
      assert.equal(await view('credit').getAttribute('aria-label'),'25,000点');
      const style = (locator,key)=>locator.evaluate((node,key)=>getComputedStyle(node)[key],key);
      assert.equal(await style(view('credit'),'color'),'rgb(18, 171, 205)');
      assert.equal(await style(choice,'fontWeight'),'700');
      const visible = ()=>game.locator('.nameplate:visible').count();
      assert.equal(await visible(),0);
      await view('seats').tap();
      assert.equal(await view('seats').getAttribute('aria-pressed'),'true');
      assert.equal(await visible(),4);
      assert.equal(await style(view('seats'),'borderTopLeftRadius'),'15px');
      const far = game.locator('.nameplate.seat-2');
      assert.equal(await style(far,'outlineColor'),'rgb(255, 0, 0)');
      assert.equal(await style(far,'outlineWidth'),'3px');
      assert.notEqual(await style(game.locator('.nameplate.seat-1'),'outlineColor'),'rgb(255, 0, 0)');
      await view('seats').press('Escape');
      assert.equal(await view('seats').getAttribute('aria-pressed'),'false');
      assert.equal(await visible(),0);
      assert.notEqual(await style(far,'outlineColor'),'rgb(255, 0, 0)');
      assert.equal(await choice.getAttribute('data-action-shape'),'circle');
      assert.deepEqual(await choice.evaluate(el=>{
        const {x,y,width,height}=el.getBoundingClientRect();
        return [x,y,width,height];
      }),[564,449,72,72]);
      // A transient preview must find another location before displacing a decision.
      await game.locator('.hand-tile[data-preview]').first().hover();
      const panel = game.locator('#wait-preview');
      await panel.waitFor();
      const overlaps = await panel.evaluate(el=>{
        const p=el.getBoundingClientRect();
        const c=document.querySelector('[data-decision=riichi]').getBoundingClientRect();
        return c.x!==564 || c.y!==449 || (c.left<p.right && c.right>p.left && c.bottom>p.top && c.top<p.bottom);
      });
      assert.equal(overlaps,false);
      await choice.tap();
      await game.locator('[data-cmd=cancel-riichi]').tap();
      await choice.waitFor();
      assert.deepEqual(errors,[]);
      console.log(name,'table readouts and individual decisions passed');
    } finally { await browser.close(); }
  }
},()=>registry);
