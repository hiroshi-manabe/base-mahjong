import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { checkpoint } from './fixtures/pacing.mjs';
import { withGames } from './framework-server.mjs';

const registry = readGames(true);
for (const policy of ['default','random','center','actual','physical']) {
  const id = 'origin-' + policy;
  registry.games[id] = {
    ...registry.games['plain-table'], id, prefix: 'base-mahjong.' + id + '.v1.',
    table: {
      ...(policy === 'physical' ? { rendering:{mode:'physical', maxWidth:900} }
        : policy !== 'default' && { opponentTedashi:policy }),
      projection: policy === 'random' ? 'parallel' : 'perspective',
      assists: { manualSort:true, discard:'button' },
      controlLayout: { slots: { topRight:['manualSort','menu'] } },
    },
  };
}

// Measure the previous hand at the boundary between the worker and the view.
// Independently measure frame zero of the real river animation. Do not call
// the implementation's slot picker or use its own origin as the expectation.
function observe({ prefix, save, speed }) {
  localStorage.setItem(prefix+'checkpoint', JSON.stringify(save));
  localStorage.setItem(prefix+'prefs', JSON.stringify({ muted:true, music:false, speed }));
  window.discards = [];
  function center(node) {
    const { x,y,width,height } = node.getBoundingClientRect();
    return [x+width/2,y+height/2];
  }
  window.Worker = class extends Worker {
    constructor(...args) {
      super(...args);
      this.addEventListener('message', ({ data:{ state } }) => {
        if (!['discard','riichi'].includes(state?.event.type)) return;
        const { player } = state.event;
        const slots = document.querySelectorAll(player
          ? '.rack-anchor[data-player="'+player+'"] .concealed .tile-crown'
          : '#rack .hand-tile .mj-tile');
        const draw = state.players[player].discards.at(-1).tsumogiri;
        const sample = { ...state.event, draw, before:Array.from(slots,center) };
        const canvas = document.querySelector('.physical-river');
        if (canvas && player) sample.seams = seams(canvas,sample.before);
        if (canvas && player===2) sample.faded = !painted(canvas,...sample.before.at(-1));
        window.discards.push(sample);
      });
    }
  };
  function position(sample, node) {
    sample.start = center(node);
    sample.index = sample.before.findIndex(([x,y]) =>
      Math.hypot(x-sample.start[0],y-sample.start[1]) <= 1);
    queueMicrotask(() => {
      const hand = document.querySelectorAll(sample.player
        ? '.rack-anchor[data-player="'+sample.player+'"] .concealed .tile-crown'
        : '#rack .hand .hand-tile .mj-tile');
      if (!sample.player) sample.hand = Array.from(hand, el => el.dataset.face);
      sample.retained = Array.from(hand,center);
      if (sample.draw) return;
      // Seek the real rack effects synchronously, before the browser can
      // advance a fast throw. There must be no frame between the two rows.
      const holds = Array.from(hand).flatMap(el=>el.parentElement.getAnimations())
        .filter(a=>a.effect.getKeyframes().some(k=>'--discard-hold' in k));
      // The physical throw is painted directly and has no DOM animation.
      const duration = speed === 2 ? 55 : 300;
      const read = t => {
        for (const a of holds) a.currentTime = t * duration;
        return Array.from(hand,center);
      };
      sample.held = read(.2);
      sample.sorted = [.25,.5,.8,1].map(read);
      read(0);
    });
  }
  function painted(canvas,x,y) {
    const r = canvas.getBoundingClientRect();
    return canvas.getContext('2d').getImageData(Math.floor((x-r.x)*canvas.width/r.width),
      Math.floor((y-r.y)*canvas.height/r.height),1,1).data[3] > 245;
  }
  // At frame zero the same opaque pixels must still cross every seam
  // in the original row. A center-only probe misses a misplaced end cap.
  // Exclude the separate draw, which may still be fading in.
  function seams(canvas,before) {
    const r = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    return before.slice(0,-2).flatMap(([x,y],i) => {
      const [u,v] = before[i+1];
      const a = Math.floor(((x+u)/2-r.x)*canvas.width/r.width);
      const b = Math.floor(((y+v)/2-r.y)*canvas.height/r.height);
      return Array.from(ctx.getImageData(a-2,b-2,5,5).data);
    });
  }
  new MutationObserver(records=>{
    const sample = window.discards.at(-1);
    if (!sample || !records.some(r=>r.target.hasAttribute('data-flight'))) return;
    if (sample.player) {
      // At release, all 14 standing positions must still contain a body.
      // The old approach started in the river and left the draw slot empty.
      const canvas = document.querySelector('.physical-river');
      sample.full = sample.before.every(([x,y])=>painted(canvas,x,y));
      sample.sameSeams = seams(canvas,sample.before).every((value,i)=>value===sample.seams[i]);
      delete sample.seams;
    } else {
      const canvas = document.querySelector('.physical-release');
      if (!canvas) return;
      position(sample,canvas);
      const [x,y] = sample.start;
      const width = sample.before[1][0]-sample.before[0][0];
      sample.full = [-.41,0,.41].every(u=>painted(canvas,x+u*width,y));
    }
  }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-flight']});
  const animate = Element.prototype.animate;
  Element.prototype.animate = function(frames, timing) {
    const animation = animate.call(this, frames, timing);
    if (save.gameId==='origin-physical' && this.matches('.seat-2 .draw-pending > :last-child') &&
        frames[0]?.opacity===.25) {
      // Simulate a missed final paint of the draw. Keep the real animation's
      // clock and completion promise, but hold its visual sample at frame zero.
      const held = animate.call(this,frames,timing);
      held.pause();
      held.currentTime = 0;
    }
    if (this.matches('.river-slot.in-flight')) {
      const sample = window.discards.at(-1);
      animation.currentTime = 0;
      position(sample,this.querySelector('.latest-tile'));
      if (!sample.player) {
        const bridge = document.querySelector('#rack .discard-release');
        sample.bridge = bridge && center(bridge);
      }
    }
    return animation;
  };
}

async function run(browser, url, policy, manual = false) {
  const page = await browser.newPage({ viewport:{width:1200,height:740}, reducedMotion:'no-preference' });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    const { id, prefix } = registry.games['origin-'+policy];
    // The first three CPU discards are the final wind in each standing
    // hand. The player's first forced discard after riichi is green dragon.
    const hands = ['m123456789p34s22','m123p4678s34679z2','m24568p2679s468z3','m13479p467s1358z4'];
    const save = { ...checkpoint(hands, manual ? ['s2'] : ['s7','z5','z6','z7','z6']),
      gameId:id, version:2, lineup:['a','b','c','d'] };
    await page.addInitScript(observe, { prefix, save, speed:policy==='default' ? 1 : 2 });
    await page.goto(url+'?game='+id);
    const click = selector => page.locator(selector).click();
    await click('[data-cmd=resume]:visible');
    await page.locator('.hand-tile.drawn[data-action]').waitFor();
    if (manual) {
      // Move the pair to nonadjacent positions. The draw is a third copy.
      await click('#game-rail [data-cmd=manualSort]');
      for (const i of [11,1,12,9]) await click('[data-arrange="'+i+'"]');
      await click('#rack [data-cmd=manualSort]');
      const copies = page.locator('.hand-tile:has([data-face=s2])');
      assert.deepEqual(await copies.evaluateAll(nodes=>nodes.map(n=>+n.dataset.hand)),[1,9,13]);
      await copies.nth(1).click();
    } else {
      await click('#rack [data-cmd=riichi]');
      await click('.hand-tile.drawn[data-action]');
    }
    await click('#rack [data-confirm-discard]');
    const count = manual ? 1 : 5;
    await page.waitForFunction(n=>window.discards[n-1]?.retained, count);
    const samples = await page.evaluate(n=>window.discards.slice(0,n), count);
    assert.deepEqual(errors,[]);
    for (const sample of samples) {
      assert.equal(sample.before.length,14);
      if (policy==='physical') {
        assert.ok(sample.full, 'Release frame missing a tile '+JSON.stringify(sample));
        if (sample.player) {
          assert.ok(sample.sameSeams,'Changed standing seam at pickup, seat '+sample.player);
          continue;
        }
      } else if (!sample.player) {
        assert.ok(sample.bridge && sample.bridge.every((v,i)=>Math.abs(v-sample.start[i])<1),
          'The clipped portion of the trajectory must remain visible over the rack '+JSON.stringify(sample));
      }
      assert.ok(sample.index >= 0, 'Discard did not start on a tile '+JSON.stringify(sample));
      if (!sample.draw) {
        assert.deepEqual(sample.held,sample.retained,'The rack moved during lift-off');
        const settled = sample.sorted.at(-1);
        assert.notDeepEqual(sample.retained,settled,'Expected the retained draw to join the row');
        for (const row of sample.sorted) assert.deepEqual(row,settled,'A retained tile slid after lift-off');
      }
      if (policy !== 'actual' || !sample.player) assert.equal(sample.handIndex,undefined);
      else assert.equal(sample.handIndex,12);
    }
    const first = samples[0];
    if (manual) {
      assert.deepEqual([first.tile,first.draw,first.index], ['s2',false,9]);
      assert.deepEqual(first.hand, ['m1','s2','m2','m3','m4','m5','m6','m7','m8','m9','p3','p4','s2']);
      for (let i=0; i<13; i++)
        assert.ok(Math.abs(first.retained[i][0]-first.before[i+(i>=9?1:0)][0])<=1, 'Retained tile '+i+' jumped before lift-off');
      return;
    }
    assert.deepEqual(samples.map(s=>[s.player,s.tile,s.draw]), [
      [0,'s7',true], [1,'z2',false], [2,'z3',false], [3,'z4',false], [0,'z6',true],
    ]);
    assert.equal(first.type,'riichi');
    for (const sample of [first,samples[4]]) {
      assert.equal(sample.index,13);
      sample.retained.forEach(([x],i)=>assert.ok(Math.abs(sample.before[i][0]-x)<=1, 'Tsumogiri moved the concealed hand'));
    }
    if (policy==='physical') {
      assert.equal(samples[2].faded,true,'Expected a partially faded draw before the discard');
      return;
    }
    const indices = samples.slice(1,4).map(s=>s.index);
    if (policy === 'actual') assert.deepEqual(indices,[12,12,12]);
    else if (policy === 'center') assert.deepEqual(indices,[6,6,6]);
    else assert.ok(indices.every(i=>i<13) && new Set(indices).size>1, 'Expected varied standing slots, got '+indices);
    return indices;
  } finally { await page.close(); }
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,firefox,webkit})[name].launch();
    try {
      await run(browser,url,'default',true);
      const slots = await run(browser,url,'default');
      assert.deepEqual(await run(browser,url,'random'),slots);
      await run(browser,url,'center');
      await run(browser,url,'actual');
      await run(browser,url,'physical',true);
      await run(browser,url,'physical');
      console.log(name, 'confirmed duplicate, riichi, forced discard and opponent hand-discard origins passed');
    } finally { await browser.close(); }
  }
},()=>registry);
