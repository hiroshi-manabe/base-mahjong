// A large authored compass and a portrait five-indicator dock must leave
// all future discards and kan positions usable before the first draw.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';
import { checkGeometry, mount } from './table-layout.mjs';

const registry = readGames(true);
registry.games.voltage.table = {
  projection:'perspective', controls:'corners', layout:{ toolbar:40, hand:72, actions:'floating' },
  rendering:{mode:'physical',placement:'aligned',camera:{pitch:26,verticalScale:.8,focal:2}},
  display:{hub:[432,196]},
  geometry:{hubY:559,riverPitch:75,rackPitch:69,rackSpan:1395,farSpan:1100,
    farAxis:71,farHandOffset:24,sideCenter:525,sideInset:184,nearRoom:6,
    riverOffsets:{ left:[2,0], far:[-3,0] }},
};
registry.games.atelier.table = {
  projection:'parallel', controls:'bottom',
  display:{portrait:{doraAt:'aboveHub',portraits:'event'},landscape:{doraAt:'farRight'}},
  geometry:{portrait:{aboveHub:30,sideInset:0,farHandOffset:-8}},
};
// Keep the strict fixture unchanged. This version reserves the same
// first 18 slots but lets its third row extend into a neighbouring rack.
registry.games.slate.table = {
  ...registry.games.voltage.table,
  geometry:{ ...registry.games.voltage.table.geometry, riverOffsets:{}, policy:'overflow', priority:'balanced',
    continuation:'long', overflow:{discards:18,against:['rack'],front:'rack'} },
};

async function measure({seat, discards, fallback}) {
  const { tableGeometry } = await import('/src/games/geometry-options.js');
  const { geometryContacts } = await import('/src/games/geometry-contacts.js');
  window.showTable(discards,seat,3);
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const felt = document.querySelector('#felt');
  const hub = felt.querySelector('.compass').getBoundingClientRect();
  const dora = felt.querySelector('.dora');
  const rect = felt.getBoundingClientRect();
  const metrics = tableGeometry(felt);
  const contacts = geometryContacts(felt);
  const overflow = metrics.diagnostics.effective === 'overflow';
  const tiles = selector=>[...felt.querySelectorAll(selector)].map(e=>e.getBoundingClientRect());
  const river = tiles('.river .mj-tile__face');
  const hands = [1,2,3].map(i=>tiles('.opponent-hand.seat-'+i+' .tile-solid'));
  const errors = [];
  const collision = (a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
    Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  if (river.length !== discards * 4) errors.push('count '+river.length);
  if (Math.abs(hub.top + hub.height/2 - rect.top - metrics.hubY) > 1) errors.push('centre');
  const physical = !!window.expectedRiverProjection && metrics.perspective && !fallback;
  // This fixture uses 14 backs, leaving the separate draw gap empty.
  // In either renderer the occupied centre is half that gap to the right.
  if (metrics.farHandOffset && seat !== 2) {
    const row = hands[1];
    const center = (Math.min(...row.map(t=>t.left)) + Math.max(...row.map(t=>t.right))) / 2;
    const shift = center - rect.left - rect.width/2 - .115 * metrics.rackPitch;
    if (Math.abs(shift-metrics.farHandOffset)>2) errors.push('far shift '+shift+' vs '+metrics.farHandOffset);
  }
  if (physical !== !!felt.querySelector('.physical-river')) errors.push('camera');
  if (physical !== Array.isArray(contacts)) errors.push('contact report unavailable or stale');
  for (const hit of contacts ?? []) {
    if (!overflow || !hit.permitted || hit.a.kind !== 'river' || hit.a.slot <= 18 ||
        hit.b.kind !== 'rack' || !(hit.overlap >= 1)) errors.push('unexpected '+JSON.stringify(hit));
  }
  // Face overlays are independent of the Canvas. Even a dora sweep on
  // the last discard must not tint a foreground meld or adjacent faces.
  const covered = new Set((contacts ?? []).map(({a})=>a.seat+'/'+a.slot));
  if (felt.querySelectorAll('[data-physical-covered]').length !== covered.size) errors.push('overlay count');
  if (covered.size) {
    for (const seat of [0,1,2,3]) {
      const nodes = [...felt.querySelectorAll('.river-anchor.seat-'+seat+' .mj-tile')];
      for (const [i,node] of nodes.entries()) {
        const hidden = covered.has(seat+'/'+(i+1));
        if (hidden) node.classList.add('hand-dora','latest-tile');
        if ((getComputedStyle(node).opacity==='0') !== hidden) errors.push('overlay '+seat+'/'+(i+1));
      }
    }
  }
  for (const [i,hand] of hands.entries()) {
    if (!hand.length || hand.some(t=>t.width<2 || t.height<2)) errors.push('seat '+i);
    for (const body of hand) {
      if (body.left < rect.left-1 || body.right > rect.right+1 ||
          body.top < rect.top-1 || body.bottom > rect.bottom+1) errors.push('rack out of bounds '+i);
      // The opt-in scene uses the projected hulls above. Its neighbours
      // still need to clear each other and the edge of the felt.
      if (!overflow && river.some(t=>collision(t,body))) errors.push('rack vs river '+i);
      if (hands.slice(i+1).some(next=>next.some(t=>collision(t,body)))) errors.push('rack vs rack '+i);
    }
  }
  if (metrics.aboveHub) {
    const panel = dora.getBoundingClientRect();
    if (dora.dataset.docked !== 'aboveHub' || collision(panel,hub) ||
        river.some(tile=>collision(tile,panel))) errors.push('indicator dock');
  }
  return {metrics,errors,contacts};
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try {
      for (const [game,width,height] of [['base',1640,1230], ['tsukikage',1640,1230],
        ['voltage',1640,1230], ['atelier',506,900], ['slate',1640,1230]]) {
        const page = await browser.newPage({viewport:{width,height}});
        page.setDefaultTimeout(25000);
        const bundled = game==='base' || game==='tsukikage';
        const overflow = game==='slate';
        let frame = page;
        if (bundled) {
          await page.goto(url+'?game='+game);
          await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
        } else {
          await page.goto(url+'tests/level2.html?game='+game+'&scene=table&manual=1&level=1');
          frame = await (await page.waitForSelector('#game:not([inert])')).contentFrame();
          await frame.locator('#rack .drawn[data-action]').waitFor();
        }
        assert.equal(await frame.evaluate(()=>document.body.dataset.game),game);
        const lineup = registry.games[game].players.slice(0,4).map(p=>p.id);
        await frame.evaluate(mount,{names:['あなた','二','三','四'],lineup,showCalledDiscards:true});
        let baseline;
        // A score-only redraw replaces the HTML without changing tile placements.
        const scenes = [[-1,4],[1,18],[1,27],[2,27],[3,27]];
        if (overflow) scenes.push([3,27]);
        for (const [seat,discards] of scenes) {
          const {metrics,errors,contacts}=await frame.evaluate(measure,{seat,discards});
          if (!baseline) {
            baseline = metrics;
            const report = metrics.diagnostics;
            assert.equal(report.requested,overflow?'overflow':'strict');
            assert.equal(report.effective,report.requested);
            if (game==='voltage') {
              assert.equal(metrics.farHandOffset,24);
              assert(metrics.perspective && Math.abs(metrics.hubY-559)<8,JSON.stringify(metrics));
              assert(metrics.riverPitch>=69 && metrics.rackPitch>=58,JSON.stringify(metrics));
              assert(Math.abs(metrics.riverOffsets.left[0]-2)<.01,JSON.stringify(metrics));
              assert(Math.abs(metrics.riverOffsets.far[0]+3)<.01,JSON.stringify(metrics));
            } else if (game==='atelier') {
              assert.equal(metrics.aboveHub,30);
              assert.equal(metrics.farHandOffset,-8);
            }
            else if (overflow) {
              assert(report.candidates.length>1);
              assert.equal(report.overflow.discards,18);
              assert.deepEqual(report.overflow.against,['rack']);
            }
          }
          assert.deepEqual(metrics,baseline);
          assert.deepEqual(errors,[],name+' '+game+' seat '+seat+' '+JSON.stringify(errors));
          if (overflow) assert.equal(contacts.length>0,discards===27,'expected only the long tail to cross a rack');
          if (bundled) assert.deepEqual(await frame.evaluate(checkGeometry),[],name+' '+game+' strict');
        }
        if (bundled) {
          await frame.evaluate(()=>window.checkTurnSizes());
          assert.deepEqual(await frame.evaluate(checkGeometry),[],name+' '+game+' four direct kans');
        }
        if (game==='voltage' || overflow) {
          await frame.evaluate(()=>document.querySelector('.physical-river').dispatchEvent(new Event('contextlost')));
          for (const seat of [1,2,3]) {
            const {metrics,errors,contacts}=await frame.evaluate(measure,{seat,discards:27,fallback:true});
            assert.deepEqual(errors,[],name+' fallback seat '+seat+' '+JSON.stringify(errors));
            assert.equal(contacts,null);
            assert.equal(metrics.diagnostics.effective,'strict');
            assert.equal(metrics.diagnostics.overflow,undefined);
            if (overflow) {
              assert.equal(metrics.diagnostics.requested,'overflow');
              assert(metrics.diagnostics.reasons.includes('renderer-unavailable'));
              assert(metrics.riverPitch<baseline.riverPitch);
            }
          }
        }
        await page.close();
        console.log(name,game,'fixed rack, indicator dock and 27 discards passed');
      }
    } finally { await browser.close(); }
  }
},()=>registry);
