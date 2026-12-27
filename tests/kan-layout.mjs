// Run with node tests/kan-layout.mjs. Stress the river and a single caller at
// once so that shrinking or moving another seat cannot hide a collision.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

async function mount() {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { railHTML } = await import('/src/match-menu.js');
  const { meldInfo } = await import('/src/engine/presentation.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  document.querySelector('#game-rail').innerHTML = railHTML();
  document.querySelector('.table-type').textContent = '東風戦';
  const sample = 's6 s6 p3 p3 m2 m4 m6 p4 p9 s2 s3 s7 z5'.split(' ');
  window.renderKans = (seat, calls, phase, count) => {
    const reveal = phase === 'tenpai' || phase === 'noten';
    const draw = phase === 'draw';
    const held = 13 - 3 * calls.length + Number(phase === 'call');
    const players = ['あなた', '紅狐', '白鶴', '夜梟'].map((name, id) => ({
      id, name, wind: '東南西北'[id], score: 25000,
      concealedCount: id === seat ? held + Number(draw) : 13,
      melds: id === seat ? calls.map(call => meldInfo(call, id)) : [],
      // Synthetic geometry stress case, including the start of a continuation bank.
      discards: Array.from({ length: count }, (_, i) => ({
        tile: sample[(i + id * 3) % sample.length], riichi: i === 12 && id !== seat,
      })),
    }));
    const state = {
      players, hand: seat === 0 ? sample.slice(0, held) : sample,
      drawn: seat === 0 && draw ? 'z2' : null, turn: reveal ? null : seat, roundWind: '東', handNumber: 1,
      dora: ['p4', 's4', 'p6', 'z1', 's7'].slice(0, 1 + calls.length),
      remaining: reveal ? 0 : 1, honba: 0, riichiSticks: 3, phase: reveal ? 'result' : 'playing', actions: [],
    };
    if (reveal) state.result = {
      title: '流局', deltas: [0, 0, 0, 0],
      revealed: phase === 'noten' ? [] : [{ id: seat, hand: sample.slice(0, players[seat].concealedCount) }],
    };
    const options = { announced: reveal ? 4 : 0, drawSettled: reveal };
    document.querySelector('#felt').innerHTML = feltHTML(state, null, options);
    document.querySelector('#rack').innerHTML = rackHTML(state, options);
    if (seat === 0) return document.querySelector('.rack-pieces');
    const row = document.querySelector('.opponent-hand.seat-' + seat);
    if (draw) row.querySelector('.concealed').classList.add('draw-pending');
    return row;
  };
}

// Compare each tile to its first placement, including the pon underneath
// an added kan. A changed viewport starts a fresh set of coordinates.
function checkPositions() {
  const sequences = [
    ['m2222', 's666=', 'z777-', 'p5550+', 's666=6'], // Upgrade the middle pon after the upper kan.
    ['z7777=', 'm3333-', 's1-23', 'p555+', 'p555+0'],
  ];
  for (const seat of [0, 1, 2, 3]) for (const sequence of sequences) {
    const calls = [];
    const placed = new Map();
    const standing = new Map();
    function check(phase) {
      const row = window.renderKans(seat, calls, phase, 1);
      const groups = [...row.querySelectorAll('.meld')].reverse();
      const label = innerWidth + '×' + innerHeight + ' seat ' + seat + ' / ' + calls + ' / ' + phase;
      if (groups.length !== calls.length) throw Error(label + ' missing meld');
      if (seat === 0 && ['call', 'draw', 'discard'].includes(phase)) {
        const tiles = [...row.querySelectorAll('.hand-tile:not(.drawn) .mj-tile')];
        if (phase === 'call') {
          const end = tiles.at(-1).getBoundingClientRect().right;
          if (row.querySelector('.hand').getBoundingClientRect().right > end + .1)
            throw Error(label + ' redundant draw slot before first discard');
        } else {
          const slots = tiles.map(tile => tile.getBoundingClientRect().toJSON());
          const key = calls.join(',');
          if (!standing.has(key)) standing.set(key, slots);
          if (JSON.stringify(standing.get(key)) !== JSON.stringify(slots))
            throw Error(label + ' standing tiles moved with the draw');
        }
      }
      groups.forEach((group, index) => {
        const tiles = [...group.querySelectorAll('.meld-piece')];
        if (tiles.length !== calls[index].match(/\d/g).length) throw Error(label + ' missing tile');
        // The added tile arrives last even when the sideways tile is in the middle.
        let slot = 0;
        for (const tile of tiles) {
          const key = index + '/' + (tile.matches('.stacked-kan > :last-child') ? 3 : slot++);
          const box = tile.querySelector('.mj-tile__face').getBoundingClientRect();
          if (!placed.has(key)) placed.set(key, box);
          const first = placed.get(key);
          for (const edge of ['left', 'top', 'right', 'bottom']) {
            if (Math.abs(box[edge] - first[edge]) > .1)
              throw Error(label + ' moved meld/tile ' + key + ' ' + edge + ' from ' + first[edge] + ' to ' + box[edge]);
          }
        }
      });
    }
    for (const call of sequence) {
      const pon = calls.indexOf(call.slice(0, -1));
      if (pon < 0) calls.push(call);
      else calls[pon] = call;
      // After a chi or pon the extra tile is in the hand, without a draw gap.
      check(call.match(/\d/g).length === 3 ? 'call' : 'draw');
      check('discard');
      if (calls.length === 1 || calls.length === 4) {
        check('tenpai');
        check('noten');
      }
      check('draw');
    }
  }
}

async function compare() {
  const { playTableEvent } = await import('/src/table-effects.js');
  const failures = [];
  const box = el => el.getBoundingClientRect();
  const overlaps = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
    && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const short = window.renderKans(1, [], 'draw', 18).querySelector('.mj-tile--back').offsetWidth;
  const fourDirect = ['z7777=', 'm3333-', 'p5550+', 's6666='];
  const cases = [
    ['p5550+'],
    ['z7777=', 'p5550+', 's666-6'],
    ['m2222', 's666-6', 'p5550+', 'z777=7'], // The two rows can have different lengths.
    ['p555+0', 'm2222', 's666-6', 'z7777='], // An intervening added kan must keep its own column.
    ['z7777=', 'p555+0', 'm2222', 's6666-'],
    ['z7777=', 'm333-', 'p5550+', 's666=6'],
    ['z7777=', 'm333-3', 'p555+0'], // The revealed hand covered the added red five on the SE.
    ['m2222', 'p3333', 's8888', 'z4444'],
    fourDirect,
    ['z7777=', 'm333-3', 'p555+0', 's666=6'],
  ];
  const playable = row => row.querySelector('.hand-tile .mj-tile').offsetWidth;
  // Snapshot the complete solid through the draw. Even when the final
  // positions were correct the moving tile could cover the adjacent pon.
  for (const player of [0, 1, 2, 3]) {
    const row = window.renderKans(player, ['m3333-', 'p5550+', 'z555='], 'draw', 18);
    const draw = row.querySelector(player ? '.concealed .mj-tile:last-child' : '.drawn .mj-tile');
    const solid = player ? draw.querySelector('.tile-solid') : draw;
    const slot = box(solid);
    const done = playTableEvent({ event: { type: 'draw', player } });
    const motion = draw.getAnimations()[0];
    motion.pause();
    for (const fraction of [0, .5, 1]) {
      motion.currentTime = motion.effect.getTiming().duration * fraction;
      const actual = box(solid);
      if (['top', 'bottom', 'left', 'right'].some(edge => Math.abs(actual[edge] - slot[edge]) > .1))
        failures.push('seat ' + player + ' / draw left its slot at ' + fraction);
    }
    motion.finish();
    await done;
  }
  const tapWidth = playable(window.renderKans(0, [], 'draw', 18));
  const own = window.renderKans(0, fourDirect, 'draw', 18);
  const rack = box(own), hand = box(own.querySelector('.hand')), melds = box(own.querySelector('.own-melds'));
  if (playable(own) !== tapWidth || own.querySelectorAll('.own-melds .meld-piece').length !== 16 ||
      hand.left < Math.max(0, rack.left) || melds.right > Math.min(innerWidth, rack.right)) {
    failures.push('player rack with four direct kans: hand width ' + playable(own) + '/' + tapWidth +
      ', edges ' + hand.left + '…' + melds.right + ', rack ' + rack.left + '…' + rack.right);
  }
  for (const [i, group] of [...own.querySelectorAll('.own-melds .meld')].reverse().entries()) {
    const pieces = [...group.children];
    const called = pieces.findIndex(t => t.matches('.sideways'));
    if (called !== [1, 0, 3, 1][i] || pieces.some(t => t.offsetTop + t.offsetHeight !== group.offsetHeight))
      failures.push('player direct kan must keep all four tiles on one baseline in source order');
  }
  for (const seat of [1, 2, 3]) {
    for (const calls of cases) for (const reveal of [false, true]) {
      const label = 'seat ' + seat + ' / ' + calls + (reveal ? ' / revealed' : ' / drawn');
      const check = (ok, reason) => { if (!ok) failures.push(label + ' / ' + reason); };
      const count = 27;
      const row = window.renderKans(seat, calls, reveal ? 'tenpai' : 'draw', count);
      const felt = row.closest('#felt');
      const pair = felt.hasAttribute(seat === 2 ? 'data-pair-kans-across' : 'data-pair-kans-sides');
      if (innerWidth === 375) check(pair, 'reserve two rows on the SE');
      if (innerWidth === 1440) check(pair === (seat !== 2), 'use one row across on desktop');
      // Shadow boxes share the complete body including its projected rim.
      const rivers = [...document.querySelectorAll('.river .river-shadow')].map(box);
      check(rivers.length === 4 * count, 'incomplete rivers');
      // Diagonal racks have intersecting screen rectangles even when adjacent
      // faces share only an edge. Compare centres back in the rack plane.
      const { a, b, c, d } = new DOMMatrix(getComputedStyle(row).transform);
      const inverse = new DOMMatrix([a, b, c, d, 0, 0]).inverse();
      // This scene stays fixed while all group and face checks run.
      const centres = new Map();
      const centre = element => {
        if (centres.has(element)) return centres.get(element);
        const rect = box(element);
        const point = inverse.transformPoint({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
        centres.set(element, point);
        return point;
      };
      const groups = [...row.querySelectorAll('.meld')].reverse();
      check(groups.length === calls.length, 'missing meld');
      const [first, second] = groups.filter((_, i) => /^.\d{4}[-+=]?$/.test(calls[i]));
      const upper = pair && second;
      const long = Math.round(short * 1.34);
      // Only the second direct/concealed kan may leave the baseline.
      // Even with intervening calls, it shares the first one's centre.
      if (upper) {
        check(Math.abs(centre(upper).x - centre(first).x) < .1, 'misaligned upper kan');
        check(Math.abs(centre(upper).y - centre(first).y + long + 2) < .1, 'wrong depth for upper kan');
      }
      let right = Infinity;
      groups.forEach((group, index) => {
        if (group !== upper) {
          check(Math.abs(group.offsetTop + group.offsetHeight - row.offsetHeight) <= 1, 'wrapped lower meld');
          check(centre(group).x + group.offsetWidth / 2 <= right + .1, 'melds out of order');
          right = centre(group).x - group.offsetWidth / 2;
        }
        if (!/[+=-]/.test(calls[index])) {
          const pieces = [...group.children];
          check(pieces.length === 4 && pieces.map(t => Number(t.matches('.face-down'))).join('') === '1001'
            && pieces.every(t => t.offsetWidth === short && t.offsetHeight === long),
            'incorrect concealed kan');
          return;
        }
        const added = /[+=-]\d$/.test(calls[index]);
        const direct = calls[index].match(/\d/g).length === 4 && !added;
        const turns = group.querySelectorAll('.sideways');
        check(group.querySelectorAll('.meld-piece').length === (added || direct ? 4 : 3) && turns.length === (added ? 2 : 1),
          'incorrect open kan shape');
        check(group.querySelectorAll('.stacked-kan .sideways').length === (added ? 2 : 0), 'incorrect added kan');
        if (!turns.length) return;
        if (direct) {
          const called = [...group.children].indexOf(turns[0]);
          const source = calls[index].at(-1);
          check(group.offsetWidth === 3 * short + long && called === ({ '-': 0, '=': 1, '+': 3 })[source],
            'direct kan must keep all four tiles in source order');
          for (const piece of group.children)
            check(Math.abs(centre(piece).y + piece.offsetHeight / 2 - centre(group).y - long / 2) < .1,
              'direct kan split across rows');
        }
        if (calls[index].includes('0'))
          check(turns[Number(added)]?.querySelector('[data-face="p0"]'), 'missing or misplaced red five');
        if (!direct) {
          const offset = (centre(turns[0]).x - centre(group).x) / short;
          const source = offset < -.6 ? '-' : offset > .6 ? '+' : '=';
          check(calls[index].includes(source), 'wrong source direction in ' + calls[index]);
        }
      });
      for (const tile of row.querySelectorAll('.meld-piece')) {
        const [w, h] = [tile.offsetWidth, tile.offsetHeight].sort((a, b) => a - b);
        check(w === short && h === Math.round(short * 1.34), 'changed tile dimensions');
      }
      const bodies = [...row.querySelectorAll('.tile-solid')].map(box);
      check(!bodies.some(b => rivers.some(r => overlaps(b, r))), 'river overlaps rack');
      const panels = [...document.querySelectorAll('#felt :is(.nameplate, .dora, .seat-declaration)')].map(box);
      check(!bodies.some(b => panels.some(p => overlaps(b, p))), 'badge or indicator overlaps rack');
      const others = [...document.querySelectorAll('.opponent-hand .tile-solid')].filter(el => !row.contains(el)).map(box);
      check(!bodies.some(b => others.some(other => overlaps(b, other))), 'racks intersect');
      const footprint = face => {
        const { x, y } = centre(face);
        const w = face.offsetWidth / 2, h = face.offsetHeight / 2;
        return { left: x - w, right: x + w, top: y - h, bottom: y + h };
      };
      const faces = [...row.querySelectorAll('.mj-tile__face')].map(footprint);
      if (!reveal) {
        const crown = footprint(row.querySelector('.concealed .mj-tile:last-child .tile-crown'));
        check(!faces.some(face => overlaps(crown, face)), 'drawn tile covers meld');
      }
      const countTiles = calls.reduce((n, code) => n + code.match(/\d/g).length, 0);
      check(faces.length === countTiles + (reveal ? 13 - 3 * calls.length : 0), 'missing face');
      check(!faces.some((a, i) => faces.slice(i + 1).some(b => overlaps(a, b))), 'covered face');
    }
  }
  return [...new Set(failures)];
}

// Opening the discard viewer must not change the meaning of a kan.
async function checkViewer() {
  const { menuHTML } = await import('/src/match-menu.js');
  const { meldInfo } = await import('/src/engine/presentation.js');
  const players = [...'東南西北'].map((wind, id) => ({
    id, wind, name: wind, discards: [],
    melds: ['z7777=', 'p5550+', 's666-6'].map(call => meldInfo(call, id)),
  }));
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed; inset:0; visibility:hidden';
  document.body.append(panel);
  for (const { id } of players) {
    panel.innerHTML = menuHTML('rivers', { players, dora: ['p4'] }, {}, null, null, id);
    const row = panel.querySelector('.record-melds');
    if (row.querySelectorAll('.hand-dora').length !== 4 ||
        !row.querySelector('[data-face="p0"].multi-dora'))
      throw Error('discard viewer, seat ' + id + ': missing kan dora');
    const faces = [...row.querySelectorAll('.mj-tile__face')].map(el => el.getBoundingClientRect());
    const direct = [...row.querySelectorAll('.direct-kan')];
    const aligned = direct.every(kan => {
      const base = kan.getBoundingClientRect().bottom;
      return [...kan.children].every(tile => Math.abs(tile.getBoundingClientRect().bottom - base) < .1);
    });
    if (faces.length !== 12 || direct.length !== 2 || !aligned ||
        row.querySelectorAll('.stacked-kan .mj-tile--sideways').length !== 2)
      throw Error('discard viewer, seat ' + id + ': inconsistent kan shape');
    for (const [i, a] of faces.entries()) {
      if (a.top < row.getBoundingClientRect().top - 1 || faces.slice(i + 1).some(b =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1))
        throw Error('discard viewer, seat ' + id + ': tile covers another face or label');
    }
  }
  panel.remove();
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name.trim()].launch();
    try {
      const page = await browser.newPage({ deviceScaleFactor: 2 });
      await page.goto(server.resolvedUrls.local[0]);
      await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
      await page.evaluate(mount);
      const failures = [];
      // The first three sizes had collisions when the pitch alone changed to 24°.
      for (const [width, height] of [
        [768, 850], [840, 940], [1280, 1024], [820, 1012], [820, 1021], [375, 502], [502, 375], [375, 503], [375, 515],
        [390, 844], [844, 390], [480, 320], [510, 320], [720, 390], [609, 499], [800, 620], [1253, 523], [1230, 716], [1440, 900], [1920, 1080],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(h => Math.abs(document.querySelector('#table').getBoundingClientRect().height - h) < 1, height);
        if ([375, 480, 502, 820, 1440].includes(width)) await page.evaluate(checkPositions);
        for (const reason of await page.evaluate(compare)) failures.push(width + '×' + height + ' / ' + reason);
        await page.evaluate(checkViewer);
      }
      assert.deepEqual(failures, [], name + ' kan layout');
      // The same opponent can change between one and two tracks while
      // waiting for input. Resize without re-rendering or changing calls.
      const upper = await page.evaluateHandle(() => {
        const row = window.renderKans(2, ['p5550+', 's666-6', 'z7777='], 'draw', 27);
        return row.querySelector('.direct-kan');
      });
      for (const [width, height, paired] of [[375, 502, true], [1440, 900, false]]) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(active => document.querySelector('#felt')
          .hasAttribute('data-pair-kans-across') === active, paired);
        assert.equal(await upper.evaluate(el => el.isConnected && el.offsetTop < 0), paired, 'resized kan row');
        assert(await upper.evaluate(el => el.isConnected), 'resize replaced a meld');
      }
      await upper.dispose();
      console.log(name + ' passed kan shapes, dimensions, fixed meld positions and river clearance');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
