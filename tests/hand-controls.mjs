import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';
import { touchViewport } from './touch-viewport.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';

const registry = readGames(true);
const demo = registry.games.senpu;
demo.table.assists = { autoTsumogiri: true, manualSort: true, autoplay:true, discard: 'button',
  tenpaiAuto:true, showCalledDiscards:true };
const shortcuts = ['manualSort','autoTsumogiri','autoplay','suspend','tenpaiAuto','menu'];
demo.table.controlLayout = {
  slots:{topRight:shortcuts}, portrait:{slots:{top:{buttons:shortcuts,y:84}}},
};
demo.extensions[0].module = '../../fixtures/hand-commands.js';

async function check(url, engine, touch, mode = 'ordinary') {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({hasTouch:touch, isMobile:touch, reducedMotion:'reduce',
      viewport:touch ? {width:375,height:610} : {width:1200,height:740}});
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    const winning = ['tenpaiAuto','autoplay'].includes(mode);
    const checkpoint = {...presentationCheckpoint(mode === 'ordinary'), decisions:[], gameId:demo.id, version:2, lineup:['a','b','c','d']};
    if (winning) {
      const wall = checkpoint.round.wall, draw = wall.length - 53, wait = wall.indexOf('p2');
      [wall[draw],wall[wait]] = [wall[wait],wall[draw]];
    }
    await page.addInitScript(([prefix,save,mode])=>{
      if (window === top) {
        localStorage.setItem(prefix+'prefs', JSON.stringify({ muted:true, music:false,
          ...(mode === 'riichi' && { showCalledDiscards:false }) }));
        localStorage.setItem(prefix+'checkpoint', JSON.stringify(save));
      }
      window.moves = [];
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function(message,...args) {
        if (message?.method === 'act') moves.push(message.id);
        return send.call(this,message,...args);
      };
    },[demo.prefix,checkpoint,mode]);
    await page.goto(url+'?game='+demo.id);
    const game = touch ? await touchViewport(page) : page;
    const $ = s => game.locator(s);
    const press = s => touch ? $(s).tap() : $(s).click();
    const current = () => $('.hand-tile:not(.drawn) [data-face]').evaluateAll(list => list.map(n=>n.dataset.face));
    const drawn = $('.hand-tile.drawn[data-action]');
    await press('[data-cmd=resume]:visible');
    await drawn.waitFor();
    await game.waitForFunction(()=>window.tableCommands?.length === 1);
    const auto = $('#game-rail [data-cmd=tenpaiAuto]');
    assert.equal(await auto.getAttribute('aria-checked'),'false');
    if (mode === 'riichi' || mode === 'tenpaiAuto') {
      assert(await game.evaluate(()=>tableCommands[0].settings()));
      assert.equal(await $('[data-pref=showCalledDiscards]').getAttribute('aria-checked'),String(mode !== 'riichi'));
      await press('dialog[open] [data-cmd=close]');
    }
    if (mode === 'riichi') {
      assert(await auto.isEnabled());
      // An explicit tile selection cancels auto before the discard timer.
      await game.evaluate(()=>{
        tableCommands[0].tenpaiAuto();
        document.querySelector('.hand-tile.drawn').click();
      });
      assert.equal(await auto.getAttribute('aria-checked'),'false');
      await game.waitForTimeout(420);
      assert.deepEqual(await game.evaluate(()=>moves),[]);
      await press('#game-rail [data-cmd=table-menu]');
      const pref = 'dialog[open] [data-pref=tenpaiAutoRiichi]';
      assert.equal(await $(pref).getAttribute('aria-checked'),'false');
      await press(pref);
      assert.equal(await $(pref).getAttribute('aria-checked'),'true');
      await press('dialog[open] [data-cmd=close]');
      await press('#rack [data-cmd=riichi]');
      await drawn.click();
      const declaration = await drawn.getAttribute('data-action');
      await press('[data-confirm-discard]');
      await game.waitForFunction(()=>tableCommands[0].status().tenpaiAuto);
      assert.deepEqual(await game.evaluate(()=>moves),[declaration]);
      assert(await game.evaluate(()=>tableCommands[0].tenpaiAuto()));
      assert.equal(await auto.getAttribute('aria-checked'),'false');
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'confirmed riichi opt-in and manual override passed');
      return;
    }
    if (winning) {
      const tsumo = await $('.call-btn.win').getAttribute('data-action');
      await press('#game-rail [data-cmd='+mode+']');
      await $('dialog[open] .score-primary[data-action]').waitFor({state:'attached'});
      await game.waitForTimeout(720);
      assert.deepEqual(await game.evaluate(()=>moves),[tsumo]);
      assert.equal(await $('#game-rail [data-cmd='+mode+']').getAttribute('aria-checked'),'false');
      assert.deepEqual(errors,[]);
      console.log(engine.name(),mode,'stops after tsumo');
      return;
    }
    assert(await auto.isDisabled());
    assert.equal(await game.evaluate(()=>tableCommands[0].tenpaiAuto()),false);
    const original = await current();
    const own = await $('.hand-tile[data-hand="0"]').getAttribute('data-action');
    const draw = await drawn.getAttribute('data-action');
    assert(await game.evaluate(()=>tableCommands[0].status().canSort));
    await press('#game-rail [data-cmd=manualSort]');
    assert.equal(await $('.hand-tile.drawn:disabled').count(),1);
    await press('[data-arrange="0"]');
    await press('[data-arrange="3"]');
    const moved = [...original];
    moved.splice(3,0,moved.shift());
    assert.deepEqual(await current(),moved);
    assert.equal(await game.evaluate(()=>tableCommands[0].autoTsumogiri()),false);
    await press('#rack [data-cmd=manualSort]');
    assert.deepEqual(await game.evaluate(()=>moves),[]);
    assert.equal(await drawn.getAttribute('data-action'),draw);
    assert.equal(await game.evaluate(()=>tableCommands[0].autoplay()),true);
    assert.equal(await game.evaluate(()=>tableCommands[0].menu()),true);
    await game.waitForTimeout(720);
    assert.deepEqual(await game.evaluate(()=>moves),[]);
    await press('dialog[open] [data-cmd=close]');
    await game.evaluate(()=>{
      Object.defineProperty(document, 'hidden', {configurable:true, value:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await game.waitForTimeout(720);
    assert.deepEqual(await game.evaluate(()=>moves),[]);
    await game.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await press('.hand-tile[data-hand="3"]');
    assert.equal(await game.evaluate(()=>tableCommands[0].status().autoplay),false);
    assert.equal(await game.evaluate(()=>tableCommands[0].autoplay()),false);
    assert.equal(await $('[data-confirm-discard]').getAttribute('data-action'),own);
    await press('#game-rail [data-cmd=suspend]');
    await press('[data-cmd=resume]:visible');
    await drawn.waitFor();
    await game.waitForFunction(()=>tableCommands.length === 2);
    assert.equal(await game.evaluate(()=>tableCommands[0].suspend()),false);
    assert.deepEqual(await current(), moved);
    assert.equal(await game.evaluate(()=>tableCommands[1].rivers(5)),false);
    assert.equal(await game.evaluate(()=>tableCommands[1].rivers(0)),true);
    assert.equal(await game.evaluate(()=>tableCommands[1].suspend()),false);
    await press('dialog[open] [data-cmd=close]');
    await press('#game-rail [data-cmd=table-menu]');
    await press('dialog[open] [data-cmd=manualSort]');
    await press('#rack [data-cmd=resetOrder]');
    assert.deepEqual(await current(), original);
    assert.equal(await game.evaluate(()=>tableCommands[1].autoTsumogiri()),true);
    assert.equal(await game.evaluate(()=>tableCommands[1].autoTsumogiri()),true);
    await game.waitForTimeout(420);
    assert.deepEqual(await game.evaluate(()=>moves),[]);
    const expected = await drawn.getAttribute('data-action');
    await press('#game-rail [data-cmd=autoTsumogiri]');
    await game.waitForFunction(()=>moves.length > 0);
    assert.equal(await game.evaluate(()=>moves[0]),expected);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),touch?'touch':'mouse','hand controls and table.tools passed');
  } finally {
    await browser.close();
  }
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    if (name === 'chromium') {
      await check(url, chromium, false);
      for (const mode of ['autoplay','tenpaiAuto','riichi']) await check(url, chromium, false, mode);
    }
    if (name === 'webkit') await check(url, webkit, true);
  }
},()=>registry);
