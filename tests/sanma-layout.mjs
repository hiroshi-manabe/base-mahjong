// Stress the complete reservations together. Real three-player hands
// cannot simultaneously have four North tiles apiece and four kans apiece.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';
import { checkGeometry, mount } from './table-layout.mjs';

async function fixture() {
  const { renderFelt, rackHTML, openingHTML } = await import('/src/table.js');
  const { meldInfo } = await import('/src/engine/presentation.js');
  const hand = 'm1 m9 p0 p4 p5 s4 s6 s8 z1 z3 z5 z6 z7'.split(' ');
  const felt = document.querySelector('#felt');
  document.querySelector('.table-type').textContent = '三麻 東風戦';
  window.sanma = ({ north = 0, count = 7, kan = false, pending, ron, draw, kind } = {}) => {
    const players = ['あなた', '白鶴', '夜梟'].map((name, id) => ({
      id, name, wind: '南西東'[id], score: [800, 103100, 1100][id],
      concealedCount: kan ? 1 : 13, north, riichi: !kan,
      melds: kan ? ['s5555+', 'p1111-', kind === 'kakan' ? 'p555+' : 'z777+7', 'z5555'].map(m => meldInfo(m, id, 3)) : [],
      discards: Array.from({ length: count }, (_, i) => ({ tile: hand[(i + id) % 13], riichi: !kan && i === id })),
    }));
    const state = {
      rules: { length: 'east', sanma: true }, turn: 2, players, phase: 'playing', roundWind: '東', handNumber: 3,
      hand: hand.slice(0, players[0].concealedCount), drawn: 'z4', dora: ['m1', 'm9', 'p4', 'z3', 'p0'],
      remaining: 15, riichiSticks: 12, honba: 12, shanten: 0, actions: [
        { type: 'nuki', id: 'extract', label: '北抜き' }, { type: 'tsumo', id: 'tsumo', label: 'ツモ' },
        { type: 'discard', id: 'discard', tile: 'z4', drawn: true },
      ],
    };
    const type = kind ? 'kan' : 'nuki';
    const tile = kind === 'kakan' ? 'p0' : kind === 'ankan' ? 'm9' : 'z4';
    if (pending != null) {
      state.pending = { type, player: pending, tile, kind };
      state.actions = [{ type: 'ron', id: 'ron', label: 'ロン' }, { type: 'pass', id: 'pass', label: '見送り' }];
    }
    if (ron != null) state.result = { title: 'ロン', source: type, loser: ron, tile, sourceKind: kind };
    if (draw) {
      state.phase = 'result';
      state.drawn = null;
      state.result = { title: '流局', deltas: [0, 0, 0], revealed: [{ id: 2, hand: state.hand }] };
    }
    const options = { showHints: true, announced: draw ? 3 : 0, drawSettled: draw };
    renderFelt(felt, state, null, options);
    document.querySelector('#rack').innerHTML = rackHTML(state, options);
    return state;
  };
  const state = window.sanma();
  await document.fonts.ready;
  const intro = document.createElement('div');
  intro.innerHTML = openingHTML(state);
  return [[...intro.querySelectorAll('.opening-player span')].map(el => el.textContent),
    intro.querySelector('.opening-title span').textContent];
}

function checkNorths(scene) {
  const felt = document.querySelector('#felt');
  const errors = [];
  const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const controls = [...felt.querySelectorAll('.nameplate,.dora,.compass,.nuki-row')];
  const wide = felt.hasAttribute('data-north-row');
  if (wide !== (innerWidth > innerHeight && felt.clientWidth >= 900 && felt.clientHeight >= 400))
    errors.push('North presentation does not match the available space');
  if (felt.hasAttribute('data-perspective') !== (innerWidth > innerHeight)) errors.push('Wrong projection');
  if (felt.querySelector('.seat-2') || felt.querySelectorAll('.nuki-row').length !== 3)
    errors.push('Wrong seat count or opposite player');
  if (felt.querySelectorAll('.dora-line [data-face]').length !== 5) errors.push('Missing indicator');
  const pending = scene.pending ?? scene.ron;
  const target = felt.querySelector('.nuki-pending .mj-tile__face');
  if (scene.pending != null && !document.querySelector('.turn-message').textContent.includes('北抜きにロン'))
    errors.push('North claim not identified in ron prompt');
  if (scene.kan) {
    for (const rack of document.querySelectorAll('.opponent-hand, .own-melds')) {
      if (!rack.querySelector('.direct-kan[aria-label^="下家"] > .sideways:last-child') ||
          !rack.querySelector('.direct-kan[aria-label^="上家"] > .sideways:first-child'))
        errors.push('Called tile points at the wrong seat');
    }
  }
  if ((target?.closest('.nuki-row').dataset.player ?? null) !== (pending == null ? null : String(pending)))
    errors.push('Wrong North ron target');
  for (const [id, edge] of [0, 1, 3].entries()) {
    const seat = felt.querySelector('.center-seat.seat-' + edge);
    const box = seat.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (hit?.closest('[data-river-owner]')?.dataset.riverOwner !== String(id) ||
        !felt.querySelector('.river-anchor.seat-' + edge + ' [data-inspect-seat="' + id + '"]'))
      errors.push('Unreachable river ' + id);
    if (felt.querySelectorAll('.river-anchor.seat-' + edge + ' .river-slot').length !== scene.count)
      errors.push('Truncated river ' + id);
  }
  for (const north of felt.querySelectorAll('.nuki-row')) {
    const visible = [...north.querySelectorAll('.nuki-confirmed .mj-tile')].filter(el => el.offsetWidth);
    // West is an indicator. Only a confirmed North earns the second bonus.
    if (visible.some(el => !el.classList.contains('multi-dora')) || north.querySelector('.nuki-pending .multi-dora'))
      errors.push('Wrong extracted North bonus');
    const count = north.querySelector('b');
    if (visible.length !== (wide ? scene.north : 1) || !!count.offsetWidth === wide ||
        count.textContent !== '×' + scene.north) errors.push('Wrong confirmed North count');
    for (const control of controls) {
      if (north !== control && overlap(north.getBoundingClientRect(), control.getBoundingClientRect()))
        errors.push(north.className + ' overlaps ' + control.className);
    }
  }
  return errors;
}

// A pending declaration does not yet occupy the next confirmed slot.
// Adding or robbing that tile must leave all already played pieces fixed.
function checkStability() {
  const snapshot = () => [...document.querySelectorAll('.river-slot .mj-tile, .meld .mj-tile, .hand .mj-tile, .concealed .tile-solid, .compass')]
    .map(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x, y, width, height];
    });
  const frames = [];
  for (const kan of [false, true]) {
    const baseline = { count: 25, kan };
    window.sanma(baseline);
    const initial = JSON.stringify(snapshot());
    for (const next of [{ north: 1 }, { north: 1, pending: 2 }, { north: 1, ron: 2 }, { north: 4 }]) {
      window.sanma({ ...baseline, ...next });
      if (JSON.stringify(snapshot()) !== initial) frames.push(next);
    }
  }
  return frames;
}

function checkKanClaims() {
  const errors = [];
  for (const id of [0, 1, 2]) {
    for (const kind of ['ankan', 'kakan']) {
      for (const step of ['pending', 'ron']) {
        const state = window.sanma({ north: 1, kan: kind === 'kakan', kind, [step]: id });
        if (step === 'pending' && !document.querySelector('.turn-message').textContent.includes(
          kind === 'kakan' ? '加槓にロン' : '暗槓にロン')) errors.push([id, kind, 'prompt']);
        const rack = id ? '.rack-anchor[data-player="' + id + '"]' : '.own-melds';
        const selector = kind === 'kakan' ? rack + ' .stacked-kan .kan-pending[data-face="p0"]'
          : '.nuki-row[data-player="' + id + '"] .kan-pending [data-face="m9"]';
        if (document.querySelectorAll('.kan-pending').length !== 1 || !document.querySelector(selector) ||
            state.players[id].melds.some(m => m.added)) errors.push([id, kind, step]);
      }
      window.sanma();
      if (document.querySelector('.kan-pending')) errors.push([id, kind, 'stale']);
    }
  }
  return errors;
}

const sizes = [[1440, 900], [1366, 1024], [1024, 768], [900, 700], [820, 1021], [375, 502],
  [375, 515], [320, 480], [320, 680], [390, 844], [667, 375], [568, 320], [844, 390]];
const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      for (const game of ['base', 'tsukikage']) {
        const page = await browser.newPage();
        await page.goto(server.resolvedUrls.local[0] + '?game=' + game);
        await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
        await page.evaluate(mount);
        assert.deepEqual(await page.evaluate(fixture), [['東', '南', '西'], 'オーラス']);
        assert.equal(await page.locator('#rack [data-action=extract]').textContent(), '北抜き');
        assert.deepEqual(await page.locator('#rack .hand-dora [data-face]').evaluateAll(nodes => nodes.map(n => n.dataset.face)),
          ['m1', 'm9', 'p0', 'p5', 'z4']);
        for (const [width, height] of sizes) {
          const key = name + ' ' + game + ' ' + width + '×' + height;
          await page.setViewportSize({ width, height });
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          assert.deepEqual(await page.evaluate(checkStability), [], key + ' shifted during extraction');
          for (const scene of [
            { north: 2, count: 10, pending: 1 },
            { north: 4, count: 27, kan: true },
            { north: 3, count: 27, ron: 2 },
            { north: 4, count: 27, kan: true, draw: true },
          ]) {
            await page.evaluate(scene => { window.sanma(scene); }, scene);
            assert.deepEqual(await page.evaluate(checkGeometry, true), [], key + ' ' + JSON.stringify(scene));
            assert.deepEqual(await page.evaluate(checkNorths, scene), [], key);
          }
        }
        assert.deepEqual(await page.evaluate(checkKanClaims), []);
        // A new four-player match can reuse this viewport without a resize.
        await page.evaluate(() => window.showTable(27, -1));
        assert.equal(await page.locator('#felt[data-sanma]').count(), 0);
        assert.deepEqual(await page.evaluate(checkGeometry), []);
        await page.close();
        console.log(name + ' ' + game + ' three-player table passed ' + sizes.length + ' viewport sizes');
      }
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
