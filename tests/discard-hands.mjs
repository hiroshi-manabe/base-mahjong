// Two definitions on the same wall. No production game enables the overlay.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { checkpoint } from './fixtures/pacing.mjs';
import { withGames } from './framework-server.mjs';

const registry = readGames(true);
for (const id of ['base','tsukikage']) {
  const { table, extensions } = registry.games[id];
  assert(!table.effects?.discardHand && !extensions?.some(e=>e.target==='table.discardHand'));
}
const image = 'games/plain-table/hand.svg';
registry.assets.set(image,resolve('tests',image));
for (const id of ['paw','paint']) {
  const physical = id==='paint';
  registry.files[id] = registry.files['plain-table'];
  registry.games[id] = {
    ...registry.games['plain-table'], id, prefix:'base-mahjong.'+id+'.v1.',
    table:{
      projection:physical?'perspective':'parallel',
      rendering:physical ? {mode:'physical', maxWidth:900} : undefined,
      assists:{discard:'immediate'},
      effects:{discardHand:physical ? {image,width:4,shadow:false} : image},
    },
    extensions:physical ? [{id:'glow',target:'table.discardHand',mode:'augment',apiVersion:1,module:'./hand.js'}] : [],
  };
}

function observe({save,prefix}) {
  localStorage.setItem(prefix+'prefs',JSON.stringify({muted:true,music:false,speed:1}));
  localStorage.setItem(prefix+'checkpoint',JSON.stringify(save));
  window.trial = { frames:[], art:[], painted:[], removed:0 };
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(...args) {
    const result = draw.apply(this,args);
    if (this.canvas.matches('.discard-hand') && args[0].src?.endsWith('/hand.svg')) {
      const el = this.canvas;
      trial.art.push([+el.dataset.seat,el.dataset.phase,getComputedStyle(el).pointerEvents]);
      // Sample the opaque center of the paw once per seat on the actual
      // backing buffer. A canvas with its grip offscreen cannot pass.
      const seat = +el.dataset.seat;
      if (el.dataset.phase==='flight' && !trial.painted[seat]) {
        const {e,f} = this.getTransform();
        trial.painted[seat] = this.getImageData(e,f,1,1).data[3] > 240;
      }
    }
    return result;
  };
  new MutationObserver(records=>{
    for (const r of records) for (const node of r.removedNodes)
      if (node.matches?.('.discard-hand')) trial.removed++;
  }).observe(document,{childList:true,subtree:true});
}

const hands = ['m123456789p34s22','m123p4678s34679z2','m24568p2679s468z3','m13479p467s1358z4'];
async function check(browser,url,id) {
  const page = await browser.newPage({viewport:{width:1200,height:740}, reducedMotion:'no-preference'});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(15000);
  try {
    const save = {...checkpoint(hands,['s7','z5','z6','z7','z6']),gameId:id,version:2,lineup:['a','b','c','d']};
    await page.addInitScript(observe,{save,prefix:registry.games[id].prefix});
    await page.goto(url+'?game='+id);
    if (id==='paw') {
      await page.locator('[data-cmd=resume]:visible').waitFor();
      const result = await page.evaluate(lifecycle);
      assert.deepEqual(result,{ visible:true, concise:false, cleared:true, resized:true, delayed:true, impacts:['discard'], ended:true, cancelled:true });
      await page.reload();
    }
    await page.locator('[data-cmd=resume]:visible').click();
    const tile = page.locator('.hand-tile.drawn[data-action]');
    await tile.waitFor();
    const physical = id==='paint';
    assert.equal(await page.locator('.ground[data-physical]').count(),Number(physical));
    assert.equal(await page.locator('#felt[data-perspective]').count(),Number(physical));
    assert.equal(await page.evaluate(()=>trial.removed),0);
    await page.locator('#rack [data-cmd=riichi]').click();
    const box = await tile.boundingBox();
    await tile.click();
    await page.waitForFunction(()=>trial.removed>=4);
    const {frames,art,declaration,painted} = await page.evaluate(()=>trial);
    for (let seat=0;seat<4;seat++) {
      const phases = new Set(art.filter(([s])=>s===seat).map(([,p])=>p));
      assert.deepEqual([...phases],['reach','flight','release'],id+' seat '+seat);
    }
    assert.deepEqual(painted,[true,true,true,true],id+' opaque grip');
    assert(art.every(([, ,pointer])=>pointer==='none'));
    if (physical) {
      const {player,seat,tile,riichi,tsumogiri,characterId} = declaration;
      assert.deepEqual([player,seat,tile,riichi,tsumogiri,characterId],[0,0,'s7',true,true,'a']);
      assert.deepEqual([...new Set(frames.map(f=>f.phase))],['reach','flight','release']);
      assert(frames.every(f=>f.progress>=0 && f.progress<=1 && f.tileWidth>0));
      const flight = frames.filter(f=>f.phase==='flight');
      assert(flight.every(f=>Math.hypot(f.x-f.tileX,f.y-f.tileY)<1));
      const source = frames[0];
      const table = await page.locator('#table').boundingBox();
      assert(Math.hypot(source.tileX+table.x-box.x-box.width/2,source.tileY+table.y-box.y-box.height/2)<2);
      assert(frames.at(-1).tileY < source.tileY-50);
    } else assert.deepEqual(frames,[]);
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

// Interrupt the reach without advancing the match. Complete a second throw
// and count its impacts, then dispose the table in the middle of a third.
async function lifecycle() {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { prepareTableStage } = await import('/src/games/extensions.js');
  const { discardOrigin, reachForDiscard, playTableEvent, clearEffects } = await import('/src/table-effects.js');
  const controller = new AbortController();
  const { signal } = controller;
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  await prepareTableStage(signal,{});
  const player = 1;
  const players = Array.from('abcd',(name,id)=>({
    name,id,characterId:name,wind:'東南西北'[id],score:25000,
    concealedCount:13+Number(id===player),discards:[],melds:[],
  }));
  const state = {
    players, hand:'m3 m4 m5 m7 m8 m8 p3 p4 p5 s3 s4 s6 s7'.split(' '), drawn:null,
    turn:player, roundWind:'東', handNumber:1, remaining:53, dora:['z1'], honba:0, riichiSticks:0,
    phase:'playing', actions:[], event:{type:'draw',player},
  };
  function show() {
    document.querySelector('#felt').innerHTML = feltHTML(state,state.event.type==='draw' ? null : {player});
    document.querySelector('#rack').innerHTML = rackHTML(state,{showHints:false});
  }
  show();
  state.event = {type:'discard',player,tile:'p9',seq:2};
  players[player].discards.push({tile:'p9',tsumogiri:false});
  players[player].concealedCount--;
  const origin = discardOrigin(state);
  const reach = (concise=false) => reachForDiscard(state,origin,165,concise,signal);
  const hasHand = () => !!document.querySelector('#table .discard-hand');
  // Optional art is deliberately lazy. Wait for the first successful mount.
  let pending;
  const deadline = performance.now()+3000;
  while (!(pending=reach()) && performance.now()<deadline) await new Promise(requestAnimationFrame);
  const visible = hasHand();
  clearEffects();
  await pending;
  const cleared = !hasHand();
  const concise = !!reach(true) || hasHand();
  const table = document.querySelector('#table');
  const resizing = reach();
  table.style.translate = '12px 0';
  window.dispatchEvent(new Event('resize'));
  const resized = !hasHand();
  table.style.removeProperty('translate');
  await resizing;
  // Drop the first animation callback of a visible reach, even on a fast
  // browser. The deadline must finish the phase, not cancel the throw.
  const schedule = window.requestAnimationFrame;
  try {
    window.requestAnimationFrame = () => 0;
    pending = reach();
  } finally {
    window.requestAnimationFrame = schedule;
  }
  window.dispatchEvent(new Event('resize')); // Unchanged geometry.
  const hand = await pending;
  const delayed = hasHand() && !hand.stopped;
  show();
  const impacts = [];
  await playTableEvent(state,origin,165,false,k=>impacts.push(k),signal,{hand});
  const ended = !hasHand();
  const last = reach();
  const mounted = hasHand();
  controller.abort();
  await last;
  return {visible,concise,cleared,resized,delayed,impacts,ended,cancelled:mounted&&!hasHand()};
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      for (const id of ['paw','paint']) await check(browser,url,id);
      console.log(name,'discard hand artwork and extension passed');
    } finally { await browser.close(); }
  }
},()=>registry);
