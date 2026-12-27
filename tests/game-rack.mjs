import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';

const registry = readGames(true);
const demo = registry.games.senpu;
demo.art = registry.games.atelier.art;
demo.extensions = [];
const landscape = {width:900,height:506};
const portrait = {width:506,height:900};
demo.table = {
  projection:'parallel', assists:{discard:'button'},
  geometry:{
    portrait:{farRoom:128,nearRoom:4,edgeGap:18,rackSpan:514},
    // Deliberately exceed the available height to exercise native fallback.
    landscape:{farRoom:512},
  },
  rack:{
    actionGap:12,
    portrait:{
      rows:[{role:'actions',height:96},{role:'hand',height:72},{role:'status',height:143}],
      padding:[0,6,0,6], gap:0, actionHeight:60, actionAlign:'end', actionInset:10,
      confirmWidth:104, confirmHeight:52, confirmFont:27, badgeHeight:78, portraitSize:70,
      nameFont:16, headerInset:26, statusInset:55, statusFont:14,
    },
    landscape:{
      rows:[{role:'bar',height:42},{role:'hand',height:84}],
      padding:[3,45,18,45], gap:14, handLimit:52, actionHeight:42, actionInset:18,
      actionOffset:-25, confirmWidth:108, confirmFont:22,
    },
  },
};
const save = {...presentationCheckpoint(), gameId:demo.id, version:2, decisions:[], lineup:['a','b','c','d']};

async function checkDrawSlot(page,confirm) {
  await page.locator('#rack .drawn[data-action]').click();
  // Measure the retained tiles through the flight, the other players' turns
  // and the next draw. A centred 13-tile row used to slide by half a slot.
  await page.evaluate(()=>{
    const frames = window.rackFrames = [];
    function observe() {
      const row = Array.from(document.querySelectorAll('#rack .hand-tile .mj-tile'), tile=>{
        const {x,y,width,height} = tile.getBoundingClientRect();
        return {face:tile.dataset.face,x,y,width,height};
      });
      if (JSON.stringify(row) !== JSON.stringify(frames.at(-1))) frames.push(row);
      if (row.length !== 14 || !frames.some(frame=>frame.length === 13)) requestAnimationFrame(observe);
    }
    observe();
  });
  await confirm.click();
  await page.waitForFunction(()=>window.rackFrames.some(frame=>frame.length === 13) &&
    window.rackFrames.at(-1).length === 14 && document.querySelector('#rack .drawn[data-action]'));
  const frames = await page.evaluate(()=>window.rackFrames);
  assert.equal(frames[0].length,14);
  assert.equal(frames.at(-1).length,14);
  for (const row of frames) assert.deepEqual(row.slice(0,13),frames[0].slice(0,13));
}

async function check(browser,url) {
  const page = await browser.newPage({viewport:portrait,reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(([prefix,save])=>{
    localStorage.setItem(prefix+'prefs',JSON.stringify({muted:true,music:false}));
    localStorage.setItem(prefix+'checkpoint',JSON.stringify(save));
  },[demo.prefix,save]);
  await page.goto(url+'?game='+demo.id,{timeout:60000});
  await page.locator('[data-cmd=resume]:visible').click();
  const confirm = page.locator('[data-confirm-discard]');
  await confirm.waitFor();
  const first = page.locator('.hand-tile[data-hand]').first();
  const snapshot = async tall => {
    await page.waitForFunction(tall => document.querySelector('#felt').style.getPropertyValue('--parallel-far') ===
      (tall ? '128px' : ''), tall);
    const hand = await first.boundingBox();
    const button = await confirm.boundingBox();
    assert.equal(hand.width, tall ? 33 : 52);
    assert.equal(button.height,tall ? 52 : 42);
    assert.ok(Math.abs(button.x + button.width/2 - (tall ? 438 : 783)) < 1);
    assert.ok(button.y+button.height < hand.y);
    const status = await page.locator('#rack .rack-header').boundingBox();
    if (tall) assert.ok(status.y > hand.y + hand.height);
    else assert.ok(status.y + status.height < hand.y);
    return {hand,button};
  };
  assert.equal(await confirm.isEnabled(),false);
  const before = await snapshot(true);
  await first.click();
  assert.equal(await confirm.isEnabled(),true);
  assert.deepEqual(await snapshot(true),before);
  const action = await confirm.getAttribute('data-action');
  assert.ok(action);
  await page.setViewportSize(landscape);
  await snapshot(false);
  await page.setViewportSize(portrait);
  assert.deepEqual(await snapshot(true),before);
  assert.equal(await confirm.getAttribute('data-action'),action);
  await checkDrawSlot(page,confirm);
  assert.deepEqual(errors,[]);
  console.log(browser.browserType().name(),'rack rows, selected discard across rotation and stable draw slot');
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try { await check(browser,url); } finally { await browser.close(); }
  }
},()=>registry);
