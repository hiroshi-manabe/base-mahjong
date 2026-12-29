// Different hand settings on the same wall. Neither stock game enables them.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { checkpoint } from './fixtures/pacing.mjs';
import { scenario } from './fixtures/game-scenes.mjs';
import { withGames } from './framework-server.mjs';

const registry = readGames(true);
const actions = ['discard','draw','meld','win','tenpai','noten'];
for (const id of ['base','tsukikage']) {
  const { table, extensions } = registry.games[id];
  for (const key of actions.map(a=>a+'Hand')) {
    assert(!table.effects?.[key] && !extensions?.some(e=>e.target==='table.'+key),id+' '+key);
  }
}
const image = 'games/plain-table/hand.svg';
registry.assets.set(image,resolve('tests',image));
// Match the CPU styles on the saved walls, keeping the fixture's characters.
const players = scenario('base','last').lineup.map((id,i)=>({
  ...registry.games['plain-table'].players[i], stats:registry.games.base.players.find(p=>p.id===id).stats,
}));
for (const id of ['paw','paint']) {
  const physical = id==='paint';
  registry.files[id] = registry.files['plain-table'];
  registry.games[id] = {
    ...registry.games['plain-table'], id, players, prefix:'base-mahjong.'+id+'.v1.',
    table:{
      projection:physical?'perspective':'parallel',
      rendering:physical ? {mode:'physical', maxWidth:900} : undefined,
      assists:{discard:'immediate'},
      effects:Object.fromEntries(actions.map(a=>[a+'Hand',physical ? {image,width:4,shadow:false} : image])),
    },
    extensions:physical ? actions.map(action=>({
      id:action+'-art', target:'table.'+action+'Hand', mode:'augment', apiVersion:1,
      module:action==='discard' ? './hand.js' : './action-hand.js',
    })) : [],
  };
}
// Combine independent levels. Only the draw uses a module. Only a
// tenpai reveal has artwork. Noten and both discards must be bare.
registry.files.mixed = registry.files['plain-table'];
registry.games.mixed = {
  ...registry.games.paw, id:'mixed', prefix:'base-mahjong.mixed.v1.',
  table:{...registry.games.paw.table,effects:{tenpaiHand:image}},
  extensions:registry.games.paint.extensions.filter(e=>e.target==='table.drawHand'),
};

function observe({save,prefix,concise=false}) {
  localStorage.setItem(prefix+'prefs',JSON.stringify({muted:true,music:false,speed:1,confirm:false,concise}));
  localStorage.setItem(prefix+'checkpoint',JSON.stringify(save));
  window.trial = { frames:[], art:[], painted:[], removed:0, hands:[], hooks:[], registered:0 };
  const decode = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = async function() {
    await decode.call(this);
    if (this.src.endsWith('/hand.svg')) trial.decoded = true;
  };
  const samples = new WeakMap();
  function hand(canvas) {
    if (!samples.has(canvas)) {
      const {action,seat} = canvas.dataset;
      const sample = {action,seat:+seat,phases:[],grips:{},removed:false};
      samples.set(canvas,sample);
      trial.hands.push(sample);
    }
    return samples.get(canvas);
  }
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(...args) {
    const result = draw.apply(this,args);
    if (!args[0].src?.endsWith('/hand.svg')) return result;
    if (this.canvas.matches('.action-hand')) {
      const sample = hand(this.canvas);
      const phase = this.canvas.dataset.phase;
      if (sample.phases.at(-1)!==phase) sample.phases.push(phase);
      if (phase==='contact') {
        const {a,b,c,d,e,f} = this.getTransform();
        const side = a*d-b*c < 0 ? 'left' : 'right';
        if (!sample.grips[side] && this.getImageData(e,f,1,1).data[3]>240) {
          // Compare the painted grip to the live row, independent of the
          // anchor coordinates supplied to the custom painter.
          const box = this.canvas.getBoundingClientRect();
          const x = box.left + e*box.width/this.canvas.width;
          const y = box.top + f*box.height/this.canvas.height;
          const row = document.querySelector(sample.seat ?
            '.opponent-hand.seat-'+sample.seat+' .concealed' : '#rack .hand');
          if (sample.action==='draw') {
            const drawn = row.lastElementChild.querySelector(sample.seat ? '.tile-crown' : '.mj-tile');
            const r = drawn.getBoundingClientRect();
            sample.error = Math.hypot(x-r.left-r.width/2,y-r.top-r.height/2);
          } else if (sample.action!=='meld') sample.turning = row.classList.contains('turning');
          sample.grips[side] = {x,y};
        }
        sample.pointer = getComputedStyle(this.canvas).pointerEvents;
      }
    } else if (this.canvas.matches('.discard-hand')) {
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
    for (const r of records) {
      for (const node of r.addedNodes) if (node.matches?.('canvas.action-hand')) hand(node);
      for (const node of r.removedNodes) {
        if (node.matches?.('.discard-hand')) trial.removed++;
        if (node.matches?.('canvas.action-hand')) hand(node).removed = true;
      }
    }
  }).observe(document,{childList:true,subtree:true});
}

async function ready(page,id) {
  // Artwork and author modules may finish loading after the restored turn.
  await page.waitForFunction(count=>trial.decoded && trial.registered===count,
    registry.games[id].extensions.filter(e=>e.target!=='table.discardHand').length);
  assert.deepEqual(await page.evaluate(()=>[trial.hands.length,trial.hooks.length,trial.removed]),[0,0,0],
    id+' restored a decision without replaying its hand');
}

function verifyActions(id,{hands,hooks},expected) {
  const events = expected.map(([action,seat])=>[action,seat]);
  assert.deepEqual(hands.map(h=>[h.action,h.seat]),events,id+' action canvases');
  assert.equal(hooks.length,id==='paint' ? events.length : 0,id+' author factories');
  for (const [i,[action,seat,kind=action]] of expected.entries()) {
    const label = [id,action,kind,seat].join(' ');
    const {phases,grips,removed,pointer} = hands[i];
    const pair = ['win','tenpai','noten'].includes(action);
    const sides = pair ? ['left','right'] : ['right'];
    assert(removed,label+' removed');
    assert.equal(pointer,'none',label);
    assert.deepEqual(phases,['reach','contact','release'],label);
    assert.deepEqual(Object.keys(grips).sort(),sides,label+' painted grips');
    if (action==='draw') assert(hands[i].error<2,label+' missed draw slot by '+hands[i].error);
    if (pair) {
      assert(hands[i].turning,label+' row was turning at contact');
      assert(Math.hypot(grips.left.x-grips.right.x,grips.left.y-grips.right.y)>1,label+' distinct grips');
    }
    if (id!=='paint') continue;
    const {data,frames} = hooks[i];
    // Exact shape guards against leaking an opponent's draw or concealed tiles.
    assert(Number.isInteger(data.seq));
    assert.deepEqual(data,{seq:data.seq,player:seat,seat,characterId:'abcd'[seat],action,kind},label);
    assert.deepEqual([...new Set(frames.map(f=>f.phase))],phases,label);
    assert(frames.every(f=>f.progress>=0 && f.progress<=1 && f.tileWidth>0 &&
      Number.isFinite(f.x) && Number.isFinite(f.y)),label);
    for (let j=0;j<frames.length;j+=sides.length) {
      const group = frames.slice(j,j+sides.length);
      assert.deepEqual(group.map(f=>f.side).sort(),sides,label);
      assert(group.every(f=>f.phase===group[0].phase && f.progress===group[0].progress),label+' shared clock');
    }
  }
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
    await ready(page,id);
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
    // Wait for the automatic tsumogiri so the human's draw is complete too.
    await page.waitForFunction(()=>trial.removed>=5);
    verifyActions(id,await page.evaluate(()=>({hands:trial.hands.slice(0,4),hooks:trial.hooks.slice(0,4)})),
      [1,2,3,0].map(seat=>['draw',seat]));
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

// The worker resumes at a decision. Click the real button and wait for the
// next decision or score sheet, even when all motion should be suppressed.
async function checkAction(browser,url,id,scene,mode) {
  const reducedMotion = mode==='reduce' ? 'reduce' : 'no-preference';
  const viewport = id==='mixed' ? {width:375,height:590} : {width:1200,height:740};
  const page = await browser.newPage({viewport,reducedMotion});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(18000);
  try {
    const save = {...scenario('base',scene),gameId:id,lineup:['a','b','c','d']};
    await page.addInitScript(observe,{save,prefix:registry.games[id].prefix,concise:mode==='concise'});
    await page.goto(url+'?game='+id);
    await page.locator('[data-cmd=resume]:visible').click();
    const move = scene==='last' ? '.hand-tile.drawn[data-action]' :
      scene==='pon' ? '.call-btn:text-is("ポン")' : '.call-btn.win';
    await page.locator(move).waitFor();
    if (!mode) await ready(page,id);
    await page.locator(move).click();
    let events;
    if (scene==='last') {
      await page.locator('#dialog[data-board-draw] [data-show=settled]').waitFor();
      events = [['draw',1],['noten',0],['noten',1],['noten',2],['tenpai',3]];
    } else if (scene==='pon') {
      await page.locator('#rack .hand-tile[data-action]').first().waitFor();
      events = [['meld',0,'pon']];
    } else {
      await page.locator('#dialog[data-score-view=win]').waitFor();
      assert.equal(await page.locator('#rack .laid-hand [data-face]').count(),
        mode ? 0 : scene==='declaration' ? 13 : 14,scene+' winning row');
      events = [['win',0,scene==='declaration' ? 'ron' : 'tsumo']];
    }
    const trial = await page.evaluate(()=>window.trial);
    if (id==='mixed') {
      assert.equal(trial.removed,0);
      const [draw,...reveals] = trial.hands;
      assert.deepEqual([draw.action,draw.seat,draw.removed],['draw',1,true]);
      assert.deepEqual(draw.phases,[],'no draw image configured');
      assert.deepEqual(trial.hooks.map(h=>h.data.action),['draw']);
      assert(trial.hooks[0].frames.some(f=>f.phase==='contact' && f.painted));
      verifyActions(id,{hands:reveals,hooks:[]},[['tenpai',3]]);
    } else verifyActions(id,trial,mode ? [] : events);
    if (mode) assert.equal(trial.removed,0,mode);
    assert.equal(await page.locator('canvas.action-hand,canvas.discard-hand').count(),0);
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
      for (const id of ['paw','paint']) {
        await check(browser,url,id);
        for (const scene of ['pon','declaration','smallTsumo','last']) await checkAction(browser,url,id,scene);
      }
      await checkAction(browser,url,'paint','last','concise');
      await checkAction(browser,url,'paint','smallTsumo','reduce');
      await checkAction(browser,url,'mixed','last');
      console.log(name,'draw, discard, meld, win, tenpai and noten artwork and extensions passed');
    } finally { await browser.close(); }
  }
},()=>registry);
