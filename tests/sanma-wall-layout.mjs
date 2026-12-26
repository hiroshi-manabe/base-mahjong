// Stress complete reservations together. A real hand cannot have an
// opening wall, four kans and 27 discards at every seat at the same time.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';
import { mount, resizeTable } from './table-layout.mjs';

const registry = readGames(true);
const games = { 'plain-table': 'auto', 'plain-plus': 'parallel' };
for (const [id, projection] of Object.entries(games)) {
  const game = registry.games[id];
  game.formats = { sanma: {}, yonma: {} };
  game.table = {
    projection, controls: 'bottom', wall: 'tiles', wallOptions: { markNext: false },
    layout: { toolbar: 42, hand: 66, hub: [202, 142], edge: 6, surface: 'continuous', scores: 'seat', labels: 'hub' },
    rendering: { mode: 'physical', camera: { pitch: 22, focal: 1.16 }, placement: 'aligned', maxWidth: 1800 },
  };
}

async function fixture() {
  const { prepareTableStage } = await import('/src/games/extensions.js');
  const { wallPainter } = await import('/src/games/wall.js');
  const { renderFelt, rackHTML } = await import('/src/table.js');
  const { meldInfo } = await import('/src/engine/presentation.js');
  await prepareTableStage(new AbortController().signal);
  const layer = document.querySelector('.tiles-wall');
  const sample = 'm1 m9 p0 p4 p5 s4 s6 s8 z1 z3 z5 z6 z7'.split(' ');
  window.populate = ({ pending, open, start, seats = 3 }) => {
    const sanma = seats === 3;
    const players = Array.from({ length: seats }, (_, id) => ({
      id, name: '一二三四'[id], characterId: 'abcd'[id], wind: '東南西北'[id], score: sanma ? 35000 : 25000,
      concealedCount: open ? 2 : 14, north: sanma ? (id === pending ? 3 : 4) : 0,
      melds: open ? ['s5555+', 'p1111-', 'z777+7', 'z5555'].map(m => meldInfo(m, id, seats)) : [],
      discards: Array.from({ length: 27 }, (_, i) => ({ tile: sample[(i + id) % 13], riichi: !open && i === id + 1 })),
    }));
    const state = {
      players, rules: { sanma, length: 'east' }, turn: 1, phase: 'playing', roundWind: '東', handNumber: 1,
      remaining: sanma ? 54 : 69, dora: ['z3'], honba: 1, riichiSticks: 0, actions: [],
      hand: sample.slice(0, players[0].concealedCount - 1), drawn: 'z4',
      pending: pending == null ? null : { type: 'nuki', player: pending, tile: 'z4' },
    };
    renderFelt(document.querySelector('#felt'), state);
    document.querySelector('#rack').innerHTML = rackHTML(state, {});
    wallPainter(layer, { start })(state);
  };
  await document.fonts.ready;
}

async function inspect({ pending, open, seats = 3, projection }) {
  const { currentRiverLayout } = await import('/src/river-layout.js');
  const { wallTiles } = await import('/src/physical/wall.js');
  const { bounds } = await import('/src/physical/flight.js');
  const felt = document.querySelector('#felt');
  const layout = currentRiverLayout();
  const all = s => [...document.querySelectorAll(s)];
  const rect = node => node.getBoundingClientRect();
  const collect = s => all(s).map(rect).filter(b => b.width && b.height);
  const visible = s => all(s).filter(el => el.offsetWidth && getComputedStyle(el).visibility === 'visible').map(rect);
  const errors = [];
  const perspective = felt.hasAttribute('data-perspective');
  const canvas = felt.querySelector('.physical-river');
  const river = collect('.river-shadow');
  const racks = collect('.opponent-hand .tile-solid');
  const self = collect('#rack .hand .mj-tile, #rack .own-melds .tile-solid');
  const north = visible('.nuki-row .mj-tile,.nuki-row b');
  let wall = collect('.tiles-wall [data-run] i:not([hidden])');
  if (perspective !== !!layout?.wall || perspective !== !!canvas ||
      perspective !== !!document.querySelector('.tiles-wall[data-projected]') ||
      perspective !== !!document.querySelector('#rack[data-physical-player]') ||
      all('[data-physical-rack]').length !== (perspective ? seats - 1 : 0) ||
      all('.river-slot').some(s => !!s.style.getPropertyValue('--projection') !== perspective))
    errors.push('mixed projection');
  // Check the rendered tilt as well. A stale rack transform can survive
  // a resize even if all the table's projection flags agree.
  if (!open) for (const seat of [1, 3]) {
    for (const selector of ['.opponent-hand.seat-' + seat + ' .concealed .tile-solid',
      '.river-anchor.seat-' + seat + ' .river-row:first-child .mj-tile']) {
      const row = collect(selector);
      const dx = (row[0].left + row[0].right - row[5].left - row[5].right) / 2;
      if (perspective ? dx < .1 : Math.abs(dx) > .1) errors.push('wrong tilt for ' + selector);
    }
  }

  // The DOM wall is transparent on the physical table. Project both
  // courses separately and sample the real canvas at the body centres.
  if (perspective && layout?.wall && canvas) {
    const box = rect(canvas);
    const model = { scale: 1, A: layout.aspect, T: layout.thickness,
      camera: { cx: felt.clientWidth / 2, cy: layout.cy, f: layout.focal, pitch: 22,
        stretchY: layout.stretchY, zOrigin: layout.width * layout.thickness / 2 } };
    wall = wallTiles(felt, layout, model).map(t => {
      const { x0, y0, x1, y1 } = bounds(model, t);
      return new DOMRect(box.x + x0, box.y + y0, x1 - x0, y1 - y0);
    });
    const ctx = canvas.getContext('2d');
    for (const [key, items] of Object.entries({ wall, river, racks })) {
      const blank = items.some(b => {
        const x = (b.left + b.width / 2 - box.left) * canvas.width / box.width;
        const y = (b.top + b.height / 2 - box.top) * canvas.height / box.height;
        return ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data[3] < 250;
      });
      if (blank) errors.push('missing paint at ' + key + ' target');
    }
  }
  const perRack = open ? 18 : 14;
  if (wall.length !== (seats === 3 ? 68 : 83) || river.length !== seats * 27 ||
      racks.length !== (seats - 1) * perRack || self.length !== perRack)
    errors.push('wrong wall, river or rack count ' + [wall.length, river.length, racks.length, self.length]);
  const wide = felt.hasAttribute('data-north-row');
  const count = seats === 3 ? (wide ? 12 : 6 + Number(pending != null)) : 0;
  if (north.length !== count || collect('.nuki-pending').length !== Number(pending != null))
    errors.push('wrong number of confirmed North tiles, labels or pending claims');

  const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const controls = visible('#felt .nameplate,.dora,.compass,.table-summary');
  for (const [key, items] of Object.entries({ racks, river, north, self, controls })) {
    if (items.some(piece => wall.some(w => overlap(piece, w)))) errors.push('wall overlaps ' + key);
    if (key !== 'north' && items.some(piece => north.some(n => overlap(piece, n)))) errors.push('North overlaps ' + key);
  }
  const area = rect(felt);
  for (const [key, items] of Object.entries({ wall, river, north, racks })) {
    if (items.some(b => b.left < area.left - 1 || b.top < area.top - 1 ||
        b.right > area.right + 1 || b.bottom > area.bottom + 1)) errors.push(key + ' outside felt');
  }
  // Check actual ordinary faces in addition to the nominal width before
  // projection. A landscape table may fall back as a unit on short screens.
  const face = felt.querySelector('.river-anchor.seat-0 .mj-tile');
  const minimum = innerHeight > innerWidth
    ? (innerHeight < 480 ? 6 : 11)
    : (innerWidth < 900 ? 8 : 10);
  if (face.offsetWidth < minimum || rect(face).width < minimum - .1)
    errors.push('discard width ' + face.offsetWidth + 'px, expected at least ' + minimum + 'px');
  const parallel = projection === 'parallel' || innerWidth < innerHeight;
  if (parallel ? perspective : innerWidth >= 900 && !perspective)
    errors.push('wrong projection');
  return errors;
}

const sizes = [[1366, 820], [1209, 656], [1259, 617], [960, 800], [375, 502],
  [502, 375], [667, 375], [844, 390], [375, 667], [390, 844], [1440, 900]];
// Each pair of breaks fills all 68 stack locations over two renders.
// Carry the last hand through the resize without another game update.
async function check(browser, url, id, projection) {
  const scenes = [{ start: 0, pending: 0 }, { start: 0, pending: 1, open: true },
    { start: 34, pending: 2, open: true }, { start: 34 }];
  if (projection === 'auto') scenes.splice(2, 0, { seats: 4, start: 0 }, { seats: 4, start: 34, open: true });
  // Exercise both full North rows and compact counts. At 430px a
  // sideways kan can reach past the unadjusted parallel wall inset.
  const viewports = projection === 'auto' ? sizes : [[1366, 820], [960, 800], [430, 710], [380, 381], [320, 415]];
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url + '?game=' + id);
  await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
  await page.evaluate(mount);
  await page.evaluate(fixture);
  await page.evaluate(s => window.populate(s), scenes[0]);
  for (const [width, height] of viewports) {
    await resizeTable(page, width, height);
    for (const [index, scene] of scenes.entries()) {
      if (index) await page.evaluate(s => window.populate(s), scene);
      const issues = await page.evaluate(inspect, { ...scene, projection });
      if (issues.length) errors.push(width + '×' + height + ' ' + JSON.stringify(scene) + ' ' + issues.join(', '));
    }
    scenes.reverse();
  }
  await page.close();
  const label = browser.browserType().name() + ' ' + projection;
  assert.deepEqual(errors, [], label);
  console.log(label + ' wall, rivers, racks and extracted Norths passed ' + viewports.length + ' viewport sizes');
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      for (const [id, projection] of Object.entries(games)) await check(browser, url, id, projection);
    } finally { await browser.close(); }
  }
}, () => registry);
