// Run with node tests/table-layout.mjs. BROWSERS selects the Playwright engines.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { chromium, devices, firefox, webkit } from 'playwright';
import { touchViewport } from './touch-viewport.mjs';
import { createServer } from 'vite';

const engines = { chromium, firefox, webkit };
const compactSizes = [
  [375, 495], [375, 496], [375, 500], [375, 502], [375, 515], [375, 548], [375, 600],
  [320, 480], [412, 550], [414, 414], [507, 620], [621, 720],
];
const sizes = [
  ...compactSizes,
  [820, 1021], [1021, 820], [820, 1180], [1180, 820], [507, 1021], [1366, 1024],
  [1440, 900], [1280, 720], [1231, 715], [1172, 660], [928, 522], [900, 780], [768, 1024], [820, 1012],
  [799, 620], [800, 620], [900, 620], [999, 680], [1000, 680], [1180, 820], [1550, 1160], [3440, 1080],
  [390, 844], [320, 568], [667, 375], [844, 390], [932, 430], [568, 320], [568, 430], [667, 500],
  [502, 375], [440, 350], [720, 710], [1080, 925], [1253, 523], [609, 499], [661, 525], [768, 850], [840, 940],
];

export async function mount({ names, lineup, showCalledDiscards = false } = {}) {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { railHTML } = await import('/src/match-menu.js');
  const { game } = await import('/src/games/catalog.js');
  const { resolveRendering } = await import('/src/games/render-options.js');
  // Compare the measured projection against the game's declared camera,
  // independently of the layout solver and the Canvas renderer.
  const rendering = resolveRendering(game.table?.rendering);
  window.expectedRiverProjection = rendering.mode === 'physical' ? rendering : null;
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  document.querySelector('#game-rail').innerHTML = railHTML();
  document.querySelector('.table-type').textContent = '東風戦';
  const sample = 'm1 z7 p0 s3 m4 s0 z1 m9 z6 p7 s1 z5 p6 s9 p8 z2'.split(' ');
  const sets = [
    { tiles: ['p5', 'p5', 'p0', 'p5'], calledIndex: 2, added: true },
    { tiles: ['m6', 'm7', 'm8'], calledIndex: 0 },
    { tiles: ['s4', 's4', 's4', 's4'], concealed: true },
    { tiles: ['z1', 'z1', 'z1', 'z1'], calledIndex: 1 },
  ];
  const tableState = (discards, openSeat, remaining = discards < 6 ? 69 : 7, scene = 'playing') => {
    const players = (names || ['あなた', '紅狐', '白鶴', '夜梟']).map((name, id) => ({
      id, name, characterId: lineup?.[id], wind: '東南西北'[id], score: [25400, -11800, -22200, 108600][id], riichi: id !== openSeat,
      concealedCount: id === openSeat ? 1 : 14,
      melds: id === openSeat ? sets.map(m => ({ ...m, from: (id + 2) % 4 })) : [],
      discards: Array.from({ length: discards }, (_, i) => ({
        tile: sample[(i + id * 3) % sample.length],
        called: i === 2 && id === 0,
        riichi: id !== openSeat && i === (id === 0 && discards > 2 ? 2 : 1),
      })),
    }));
    if (scene !== 'playing') {
      const caller = players[openSeat];
      caller.concealedCount = 10;
      caller.melds = scene === 'kan' ? [{ ...sets[0], from: (openSeat + 2) % 4 }]
        : [{ kind: 'pon', tiles: ['z7', 'z7', 'z7'], calledIndex: 1, from: (openSeat + 2) % 4 }];
    }
    const hand = sample.slice(0, openSeat === 0 ? 1 : 13);
    const state = {
      hand, players, turn: 1, roundWind: '東', handNumber: 1, remaining,
      dora: discards < 6 ? ['z5'] : ['z7', 'm9', 'p0', 's4', 's4'], honba: 1, riichiSticks: 2, drawn: 'z1', phase: 'playing',
      actions: hand.map((tile, i) => ({ tile, type: 'discard', id: 'discard-' + i })),
    };
    // The reported hand had an early red-dragon pon on the left and all four
    // scores concentrated around the centre. Keep that sparse position for
    // both the discard prompt and the decision shelf.
    if (['pon', 'call', 'picker'].includes(scene)) {
      for (const player of players) {
        player.wind = '南西北東'[player.id];
        player.score = [7000, 18300, 20000, 54700][player.id];
        player.riichi = false;
        player.discards = player.discards.slice(0, [2, 2, 1, 3][player.id])
          .map(d => ({ ...d, called: false, riichi: false }));
      }
      state.riichiSticks = 0;
      state.handNumber = 3;
      state.turn = 0;
      state.shanten = 2;
    }
    if (scene === 'draw') {
      state.phase = 'result';
      state.result = { title: '流局', deltas: [-1500, 1500, -1500, 1500],
        revealed: [1, 3].map(id => ({ id, hand: sample.slice(0, players[id].concealedCount) })) };
    }
    if (scene === 'call' || scene === 'picker') {
      state.actions = [{ type: 'ron', id: 'ron', label: 'ロン' },
        ...[['m1', 'm2', 'm3'], ['m2', 'm3', 'm4']].map((tiles, i) => ({ type: 'chi', id: 'chi-' + i, label: 'チー', tiles })),
        { type: 'pass', id: 'pass', label: '見送り' }];
    }
    return state;
  };
  window.showTable = (discards, openSeat, remaining, scene) => {
    const state = tableState(discards, openSeat, remaining, scene);
    const settled = state.phase === 'result';
    document.querySelector('#felt').innerHTML = feltHTML(state, { player: 2 }, {
      announced: settled ? 4 : 0, drawSettled: settled, showCalledDiscards,
    });
    document.querySelector('#rack').innerHTML = rackHTML(state, { showHints: state.shanten === 2, picker: scene === 'picker' ? 'chi' : null,
      announced: settled ? 4 : 0, drawSettled: settled });
  };

  window.checkTurnSizes = () => {
    const state = tableState(23, -1);
    state.drawn = null;
    state.actions = [];
    document.querySelector('#rack').innerHTML = rackHTML(state, { showHints: false });
    const opponents = state.players.slice(1);
    const felt = document.querySelector('#felt');
    const pon = { kind: 'pon', tiles: ['z7', 'z7', 'z7'], calledIndex: 1 };
    const kans = ['p5', 'm6', 's4', 'z1'].map(tile => ({ kind: 'kan', tiles: Array(4).fill(tile), calledIndex: 0 }));
    const baseline = new Map();
    let standing;
    // Stress all three seats in the same render. Leave the longest rack
    // in place for the clearance checks with all five indicators showing.
    for (const melds of [[], [pon], kans]) {
      const anchors = new Map();
      const meldCount = melds.reduce((n, m) => n + m.tiles.length, 0);
      for (const p of opponents) {
        p.riichi = false;
        p.melds = melds.map(m => ({ ...m, from: (p.id + 2) % 4 }));
      }
      for (const turn of [0, 1, 2, 3, 0]) {
        state.turn = turn;
        for (const p of opponents) p.concealedCount = 13 - 3 * melds.length + Number(p.id === turn);
        felt.innerHTML = feltHTML(state);
        if (turn) felt.querySelector(`.seat-${turn} .concealed`).classList.add('draw-pending');
        for (const p of opponents) {
          const rack = felt.querySelector(`.opponent-hand.seat-${p.id}`);
          const backs = rack.querySelectorAll('.concealed .tile-solid');
          if (backs.length !== p.concealedCount || rack.querySelectorAll('.meld .tile-solid').length !== meldCount)
            throw Error('Missing hand or meld tile for seat ' + p.id);
          // Compare the standing footprint before the rack's rotation and tilt.
          for (const back of rack.querySelectorAll('.mj-tile--back')) {
            const size = back.offsetWidth + '×' + back.offsetHeight;
            standing ??= size;
            if (size !== standing)
              throw Error(`Seat ${p.id} standing tile measures ${size}, expected ${standing}`);
          }
          for (const tile of rack.querySelectorAll('.tile-solid, .mj-tile__face')) {
            const pose = tile.closest('.mj-tile--back') ? 'back' : tile.closest('.sideways') ? 'sideways' : 'upright';
            const key = `seat ${p.id} ${pose} ${tile.className}`;
            const { width, height } = tile.getBoundingClientRect();
            if (!baseline.has(key)) baseline.set(key, { width, height });
            const expected = baseline.get(key);
            if (!width || !height || Math.abs(width - expected.width) > .1 || Math.abs(height - expected.height) > .1)
              throw Error(`${key} with ${p.concealedCount} concealed tiles changed from ${expected.width}×${expected.height} to ${width}×${height}`);
          }
          const first = backs[0].getBoundingClientRect();
          if (!anchors.has(p.id)) anchors.set(p.id, first);
          const start = anchors.get(p.id);
          if (Math.abs(first.left - start.left) > .1 || Math.abs(first.top - start.top) > .1)
            throw Error(`Seat ${p.id} first back moved with ${p.concealedCount} concealed tiles`);
        }
      }
    }
  };
}

export function checkGeometry(compact = false) {
  const seatCount = document.querySelector('#felt[data-sanma]') ? 3 : 4;
  // Reuse screen-space measurements only within this synchronous snapshot.
  const rectangles = new Map();
  const bounds = el => {
    if (!rectangles.has(el)) rectangles.set(el, el.getBoundingClientRect());
    return rectangles.get(el);
  };
  const nodes = selector => [...document.querySelectorAll(selector)];
  const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.2
    && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.2;
  const collect = selector => nodes(selector).map(bounds).filter(b => b.width);
  const felt = bounds(document.querySelector('#felt'));
  const playerTiles = collect('.hand .mj-tile,.own-melds .mj-tile');
  // Standing tiles are projected solids. Measure their painted sides, and
  // measure the face of each tile once a hand is laid down or called.
  const rackParts = 'i,.mj-tile:not(.mj-tile--back)';
  const racks = nodes('.opponent-hand').map(rack => [...rack.querySelectorAll(rackParts)].map(bounds).filter(b => b.width));
  const players = racks.flat();
  // Include the rim when checking the table boundary and other objects.
  // Within the rivers a nearer tile must conceal the rim behind it.
  const perspective = document.querySelector('#felt').hasAttribute('data-perspective');
  const rivers = nodes('.river .mj-tile').map(tile => {
    const { left, top, right, bottom } = bounds(tile.parentElement.querySelector('.river-shadow'));
    return { left, top, right, bottom, faceBottom: bounds(tile).bottom, depth: Number(getComputedStyle(tile).zIndex) };
  });
  const controls = collect('#felt .nameplate,.dora,.compass,.nuki-row .mj-tile,.nuki-row b,.count-wall,[data-side-controls] .rail-prefs' +
    (compact ? ',#felt .riichi-pin,#felt .seat-declaration' : ''));
  const collide = (a, b) => a.some(first => b.some(second => overlap(first, second)));
  const viewport = { left: 0, right: innerWidth, top: 0, bottom: innerHeight };
  const handFaces = collect('.hand .mj-tile');
  const rack = document.querySelector('.rack-pieces');
  const shelf = bounds(rack);
  const shelfStyle = getComputedStyle(rack);
  const hand = bounds(document.querySelector('.hand'));
  const melds = collect('.own-melds')[0];
  const handStart = shelf.left + parseFloat(shelfStyle.paddingLeft);
  const handEnd = melds ? melds.left - parseFloat(shelfStyle.columnGap) : shelf.right;
  const drawn = document.querySelector('.hand-tile.drawn');
  // Include mixed racks where only one opponent has called.
  const shortEdges = nodes('.opponent-hand :is(.mj-tile--back, .meld-piece)')
    .map(tile => tile.matches('.mj-tile--back') ? tile.offsetWidth : Math.min(tile.offsetWidth, tile.offsetHeight));
  // Measure the projected step, including both axes on a diagonal rack.
  // Unfilled dora slots share a baseline with the thicker exposed tiles.
  const evenRows = nodes('.concealed, .hand, .dora-line').every(row => {
    const tiles = [...row.children].filter(tile => tile !== drawn).map(bounds);
    return tiles.every((tile, i) => Math.abs(tile.width - tiles[0].width) < .03 &&
      (i < 2 || ['left', 'bottom'].every(axis => Math.abs(tile[axis] - tiles[i - 1][axis]
        - (tiles[1][axis] - tiles[0][axis])) < .03)));
  });
  // The viewport can contain a tile even when the decorative line runs
  // through its body. Measure the inner edge of the actual rounded border.
  function checkFrame(area, selector) {
    const frame = document.querySelector(area + ' > .inner-frame');
    const rect = bounds(frame);
    const style = getComputedStyle(frame);
    const border = parseFloat(style.borderLeftWidth);
    const radius = parseFloat(style.borderTopLeftRadius);
    if (!(border > 0 && radius >= 0)) return [area + ' has no measurable frame'];
    const clear = border + .5;
    const surface = frame.parentElement;
    const rails = getComputedStyle(surface, '::after');
    const wood = surface.matches('#felt[data-perspective]');
    const railWidth = parseFloat(rails.backgroundSize);
    if (wood && (!(railWidth > 0) || !rails.backgroundImage.includes('rail-left') ||
        !rails.backgroundImage.includes('rail-right') || rails.pointerEvents !== 'none'))
      return ['Missing desktop hardwood rails'];
    if (!wood && rails.backgroundImage.includes('rail-left')) return ['Unexpected desktop rails'];
    for (const tile of document.querySelector(area).querySelectorAll(selector)) {
      const r = bounds(tile.closest('.river') ? tile.parentElement.querySelector('.river-shadow') : tile);
      if (!r.width || !r.height) continue;
      const x = Math.min(r.left - rect.left, rect.right - r.right);
      const y = Math.min(r.top - rect.top, rect.bottom - r.bottom);
      if (wood && !tile.closest('.dora')) {
        const table = bounds(surface);
        // Sample the upper corners, where the opening is narrowest.
        const edge = railWidth * (186 - 92 * (r.top - table.top) / table.height) / 256;
        if (Math.min(r.left - table.left, table.right - r.right) < edge + 2)
          return ['Tile crosses the hardwood rail at ' + tile.parentElement.className];
      }
      const corner = Math.hypot(Math.max(0, radius - x), Math.max(0, radius - y));
      if (Math.min(x, y) < clear || corner > Math.max(0, radius - clear))
        return [area + ' frame at ' + tile.parentElement.className + ' / ' + tile.className +
          ' (outer gaps ' + x.toFixed(2) + ', ' + y.toFixed(2) + 'px)'];
    }
    return [];
  }
  const frameErrors = [
    ...checkFrame('#felt', '.tile-solid, .river .mj-tile, .dora-line > *'),
    ...checkFrame('#rack', '.tile-solid, .hand-tile > .mj-tile, .call-tiles .mj-tile, .waits .mj-tile'),
  ];
  const check = {
    'nearer discard faces cover rims across all seats': rivers.every(back =>
      rivers.every(front => front.top < back.faceBottom - .1 || !overlap(back, front) || front.depth > back.depth)),
    'each rack and indicator row uses a uniform tile width and step': evenRows,
    'all opposing hands and melds use one tile width': shortEdges[0] > 0 && shortEdges.every(w => w === shortEdges[0]),
    'the player’s hand is centered in the remaining rack space':
      hand.left >= handStart - .1 && hand.right <= handEnd + .1 &&
      Math.abs((hand.left - handStart) - (handEnd - hand.right)) < .1,
    'player melds stay on the right edge and baseline of the reserved area':
      !melds || (Math.abs(shelf.right - parseFloat(shelfStyle.paddingRight) - melds.right) < .1 &&
        Math.abs(shelf.bottom - melds.bottom) < .1),
    'drawn tile has a separate gap': !drawn || bounds(drawn).left - bounds(drawn.previousElementSibling).right >= 3,
    'the entire concealed hand shares one baseline': handFaces.every(face => Math.abs(face.bottom - handFaces[0].bottom) < 1),
    'all faces lie on felt': [...players, ...rivers].every(face => inside(face, felt)),
    'entire human hand is visible': playerTiles.every(face => inside(face, viewport)),
    'seat badges and indicators clear all racks': !collide(players, controls),
    'the opposing racks clear one another': racks.every((rack, i) => !racks.slice(i + 1).some(other => collide(rack, other))),
    'riichi sticks clear the rivers': !collide(rivers, collect('.bet-anchor .stick')),
    'rivers clear the centre console and badges': !collide(rivers, controls),
    'opponents and discards are distinct': !collide(rivers, players),
    'each seat has a visible score': nodes('.table-score').length === seatCount && collect('.table-score').length === seatCount,
    'all score and wind labels fit the center console': collect('.center-seat .table-score,.center-seat .wind,.round-display')
      .every(rect => inside(rect, bounds(document.querySelector('.compass')))),
    'score buttons clear the round and one another': nodes('.center-seat').every((button, i, buttons) =>
      !overlap(bounds(button), bounds(document.querySelector('.round-display'))) &&
      buttons.slice(i + 1).every(other => !overlap(bounds(button), bounds(other)))),
    'standing hands conceal their faces': !document.querySelector('.concealed:not(.laid-hand) [data-face],.concealed:not(.laid-hand) svg'),
    'every dora indicator and reserved slot fits in its panel': collect('.dora-line > *')
      .every(slot => inside(slot, bounds(document.querySelector('.dora')))),
  };
  // At the SE size, matching the smaller top rack would leave all three at 14px.
  // The SE comparison reserves one full direct kan plus three added
  // kans at the deal, including space for the draw and the group gaps.
  if (innerWidth === 375 && [502, 515].includes(innerHeight)) {
    const minimum = innerHeight === 502 ? 18 : 19;
    check['opponent tiles retain the two-tier SE size'] = shortEdges.every(w => w >= minimum);
    check['rivers retain the two-tier SE size'] =
      bounds(document.querySelector('.river-anchor.seat-0 .mj-tile:not(.mj-tile--sideways)')).width >= 18;
  }
  if (perspective && document.querySelector('#felt').dataset.rackLayout === 'short') {
    check['vertical names fit inside the side badges'] = nodes('#felt .nameplate:is(.seat-1,.seat-3) .seat-name')
      .every(label => inside(bounds(label), bounds(label.closest('.nameplate'))));
  }
  if (compact) {
    check['controls fit on the felt'] = controls.every(rect => inside(rect, felt));
    const ownDeclaration = collect('#rack .seat-declaration');
    check['the player’s draw declaration clears their hand and result button'] = ownDeclaration.every(rect => inside(rect, viewport))
      && !collide(ownDeclaration, [...playerTiles, ...collect('#rack .call-btn')]);
  }
  const seats = nodes('.river');
  check['all seats have discards to compare'] = new Set(seats.map(river => river.dataset.inspectSeat)).size === seatCount
    && seats.every(river => river.querySelector('.mj-tile:not(.mj-tile--sideways)'));
  const seatRects = seats.map(river => [...river.querySelectorAll('.mj-tile')].map(bounds));
  for (let a = 0; a < seats.length; a++) {
    for (let b = a + 1; b < seats.length; b++) {
      check['rivers ' + a + ' and ' + b + ' clear one another'] = !collide(seatRects[a], seatRects[b]);
    }
  }
  // CSS widths alone miss projected or inset faces. Compare both rendered
  // rectangles after a quarter-turn, including sideways riichi tiles.
  // Measure the rendered rectangles on the table plane. The desktop camera
  // deliberately changes their screen bounds with distance and yaw.
  const planar = document.createElement('style');
  planar.textContent = '.river-plane { transform:none !important } .river-slot > .mj-tile { transform:none !important }';
  document.head.append(planar);
  rectangles.clear(); // The following reads use a different projection.
  const reference = new Map();
  const authored = perspective ? window.expectedRiverProjection : null;
  const tilt = (authored?.camera.pitch ?? 26) * Math.PI / 180;
  const c = Math.sin(tilt), s = Math.cos(tilt);
  const lens = document.querySelector('#felt[data-deep-wall]') ? 1.27 : 2050 / 1440;
  const f = lens * Math.min(felt.width, 48 * shortEdges[0]) * (authored?.camera.focal ?? 1);
  for (const river of seats) {
    const id = Number(river.dataset.inspectSeat);
    const seat = id === 2 && seatCount === 3 ? 3 : id;
    for (const tile of river.querySelectorAll('.mj-tile')) {
      const body = bounds(tile);
      const face = bounds(tile.querySelector('.mj-tile__face'));
      const horizontal = (seat % 2 === 1) !== tile.classList.contains('mj-tile--sideways');
      for (const [kind, rect] of [['body', body], ['face', face]]) {
        const planeHeight = rect.height;
        const size = horizontal ? [planeHeight, rect.width] : [rect.width, planeHeight];
        if (kind === 'face') {
          // With perspective, the visible wall varies with the eye vector.
          // Undo that effect by projecting the centre of the base to the face.
          const css = getComputedStyle(tile);
          if (perspective) {
            // The planar probe above removes the final vertical scale.
            const y = body.y + body.height / 2 - felt.y - parseFloat(css.getPropertyValue('--camera-y'));
            const half = size[0] * (authored?.tile.thickness ?? 16.5 / 21) / 2;
            if (authored && Math.abs(size[1] - size[0] * authored.tile.aspect) > .1)
              return ['Incorrect authored discard aspect at seat ' + seat];
            const a = parseFloat(css.getPropertyValue('--tilt')) * Math.PI / 180;
            const projected = Math.sin(a) * parseFloat(css.getPropertyValue('--foot-x'))
              + Math.cos(a) * parseFloat(css.getPropertyValue('--river-rim'));
            const expected = 2 * half * (c*f - y) / (s*f - half) * (f - c*y - s*half) / (f - c*y + s*half);
            if (!(Math.abs(projected - expected) < .15)) return ['Incorrect perspective rim at seat ' + seat];
          } else {
            const rim = parseFloat(getComputedStyle(tile, '::before').height) - planeHeight;
            if (Math.abs(rim - size[0] * .72 * Math.tan(24 * Math.PI / 180)) > .15)
              return ['Incorrect parallel river thickness at seat ' + seat];
          }
        }
        if (size[0] >= size[1]) return [`Seat ${seat} discard ${kind} has the wrong orientation`];
        if (!reference.has(kind)) reference.set(kind, size);
        const expected = reference.get(kind);
        if (size.some((value, i) => Math.abs(value - expected[i]) > .1)) {
          const format = dimensions => dimensions.map(n => n.toFixed(2)).join(' × ');
          return [`Seat ${seat} discard ${kind} measures ${format(size)} px, expected ${format(expected)} px`];
        }
      }
    }
  }
  planar.remove();
  return [...frameErrors, ...Object.keys(check).filter(name => !check[name])];
}

async function openTable(page, url) {
  await page.goto(url);
  await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
  await page.evaluate(mount);
}

export async function resizeTable(page, width, height, host = page) {
  await host.setViewportSize({ width, height });
  // Reading the new viewport can force layout before the table's
  // ResizeObserver has repositioned the side switches and count wall.
  // Cross a paint boundary before testing the actual controls and hit areas.
  await page.waitForFunction(h => Math.abs(document.querySelector('#table').getBoundingClientRect().height - h) < 1, height);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function checkSingleKans(page, label, compact) {
  // With only one set the remaining upright tiles keep the rack nearly full
  // length. A stacked kan reaches further toward the felt than an upright pon.
  for (const seat of [1, 2, 3]) {
    await page.evaluate(id => window.showTable(23, id, 8, 'kan'), seat);
    assert.deepEqual(await page.evaluate(checkGeometry, compact), [], label + ' / single added kan at ' + seat);
  }
}

async function checkShortLandscape(page, label) {
  await page.evaluate(() => window.showTable(18, 1, 0, 'draw'));
  assert.deepEqual(await page.evaluate(checkGeometry, true), [], label + ' / draw');
  const usable = await page.evaluate(() => {
    const rail = document.querySelector('#game-rail');
    const rect = rail.getBoundingClientRect();
    const buttons = [...rail.querySelectorAll('button')].filter(b => b.offsetWidth);
    const table = document.querySelector('#felt').getBoundingClientRect();
    const side = innerWidth >= 560 && innerWidth / innerHeight >= 1.7;
    return (side ? rect.left >= table.right - 1 : rect.bottom <= table.top + 1) &&
      buttons.length >= 5 && buttons.every(b => {
        const r = b.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= (side ? innerHeight : table.top + 1) && r.right <= innerWidth &&
          b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
  });
  assert(usable, label + ' keeps the toolbar clear of the table and tappable');
}

async function checkShortPortrait(page, name, width, height) {
  let rackHeight;
  for (const scene of ['pon', 'call', 'picker', 'draw']) {
    await page.evaluate(scene => window.showTable(scene === 'draw' ? 18 : 3, 3, 61, scene), scene);
    const label = name + ' ' + width + '×' + height + ' / ' + scene;
    assert.deepEqual(await page.evaluate(checkGeometry, true), [], label);
    if (scene === 'draw') {
      assert.equal(await page.locator('.seat-declaration:visible').count(), 4, label + ' shows each player’s declaration');
      assert.equal(await page.locator('.opponent-hand.seat-3 .laid-hand [data-face]:visible').count(), 10, label);
      continue;
    }
    const rack = await page.locator('#rack').boundingBox();
    rackHeight ??= rack.height;
    assert(Math.abs(rack.height - rackHeight) < .1, label + ' keeps the same felt height during a decision');
    if (scene === 'pon') {
      assert.equal(await page.locator('.opponent-hand.seat-3 .meld [data-face="z7"]').count(), 3, label);
      assert.match(await page.locator('.hand-state:visible').innerText(), /2 向聴/, label);
      if (width === 375 && [500, 515].includes(height)) {
        const face = await page.locator('.river-anchor.seat-0 .mj-tile__face').first().boundingBox();
        assert(face.width >= 17.5, label + ' has a readable discard face (' + face.width + 'px)');
      }
      const hand = await page.locator('.hand').boundingBox();
      if (width <= 620) assert(rack.height - hand.height <= 60, label + ' leaves at most one control row above the hand');
    } else {
      const buttons = page.locator('.call-actions button');
      assert.equal(await buttons.count(), 3, label);
      for (const button of await buttons.all()) {
        const tappable = await button.evaluate((el, minWidth) => {
          const r = el.getBoundingClientRect();
          return r.width >= minWidth && r.height >= 44 &&
            el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }, width <= 620 ? 44 : 24);
        assert(tappable, label + ' can tap ' + await button.innerText());
      }
    }
  }
}

async function checkPhoneToolbarResize(browser, url) {
  const host = await browser.newPage(devices['iPhone SE (3rd gen)']);
  try {
    await host.goto(url);
    const page = await touchViewport(host);
    await page.evaluate(mount);
    await page.evaluate(() => window.showTable(3, 3, 61, 'pon'));
    // The address bar and browser controls change height during the same hand.
    for (const height of [495, 515, 600, 500, 667, 495]) {
      await resizeTable(page, 375, height, host);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.deepEqual(await page.evaluate(checkGeometry, true), [], 'iPhone SE WebKit 2× height ' + height);
    }
    // The same hand keeps the native controls when the short edge is vertical.
    for (const [width, height] of [[502, 375], [667, 375], [844, 390], [932, 430], [375, 667]]) {
      await resizeTable(page, width, height, host);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.locator('#felt').evaluate(f => f.hasAttribute('data-perspective')), width > height);
      assert.deepEqual(await page.evaluate(checkGeometry, true), [], 'WebKit touch ' + width + '×' + height);
    }
  } finally { await host.close(); }
}

async function checkIPadRotation(browser, url) {
  const host = await browser.newPage({ ...devices['iPad Pro 11'], viewport: { width: 820, height: 1021 } });
  try {
    await host.goto(url);
    const page = await touchViewport(host);
    await page.evaluate(mount);
    await page.evaluate(() => window.showTable(23, 2));
    // Rotate the populated table in both directions without another game render.
    for (const [width, height] of [[820, 1021], [1021, 820], [820, 1021]]) {
      await resizeTable(page, width, height, host);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.deepEqual(await page.evaluate(checkGeometry), [], `iPad WebKit 2× ${width}×${height} after resize`);
    }
  } finally { await host.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  try {
    await server.listen();
    for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
      const browser = await engines[name.trim()].launch();
      try {
        const page = await browser.newPage();
        const url = server.resolvedUrls.local[0];
        await openTable(page, url);
        if (name.trim() === 'webkit') {
          await checkIPadRotation(browser, url);
          await checkPhoneToolbarResize(browser, url);
        }
        for (const remaining of [70, 35, 34, 1, 0]) {
          await page.evaluate(n => window.showTable(2, -1, n), remaining);
          assert.equal(await page.locator('.round-display strong').innerText(), String(remaining));
        }
        for (const [width, height] of sizes) {
          await resizeTable(page, width, height);
          const compact = compactSizes.some(([w, h]) => width === w && height === h);
          await page.evaluate(() => window.checkTurnSizes()).catch(cause => {
            throw Error(`${name} ${width}×${height} during draw and discard`, { cause });
          });
          assert.equal(await page.locator('#felt').evaluate(f => f.hasAttribute('data-perspective')), width > height,
            `${name} ${width}×${height} uses the game viewport for projection`);
          assert.deepEqual(await page.evaluate(checkGeometry, compact), [], `${name} ${width}×${height} / four open kans`);
          if (compact || height <= 390) await checkSingleKans(page, name + ' ' + width + '×' + height, compact);
          if (height <= 390) await checkShortLandscape(page, name + ' ' + width + '×' + height);
          if (compact) await checkShortPortrait(page, name, width, height);
          for (const [count, openSeat] of [[2, -1], [23, 0], [23, 1], [23, 2], [23, 3], [27, -1]]) {
            await page.evaluate(([n, seat]) => window.showTable(n, seat), [count, openSeat]);
            assert.deepEqual(await page.evaluate(checkGeometry, compact), [], name + ' ' + width + '×' + height + ' / open seat ' + openSeat);
            if (width === 1231 && height === 715 && openSeat === 1) {
              const widthInPlane = await page.locator('.river-anchor.seat-0 .mj-tile').first().evaluate(tile => tile.offsetWidth);
              const opponent = await page.locator('#felt').evaluate(el => parseFloat(el.style.getPropertyValue('--opponent-width')));
              assert(opponent >= 27 && widthInPlane >= 35 && opponent / widthInPlane >= .76,
                `${name} 1231×715: opponents ${opponent}px, discards ${widthInPlane}px`);
            }
            if (!compact && openSeat === 1 && [390, 320, 844, 568].includes(width)) {
              const riverTile = await page.locator('.river-anchor.seat-0 .mj-tile').first().boundingBox();
              const openTile = await page.locator('.rack-anchor.seat-1 .meld-piece:not(.sideways) .mj-tile').first().boundingBox();
              const minimum = { 390: [27, 16], 320: [17, 13], 844: [22, 12], 568: [15, 9] }[width];
              assert(riverTile.width >= minimum[0] && Math.min(openTile.width, openTile.height) >= minimum[1],
                `${name} ${width}px: river ${riverTile.width.toFixed(1)}px and meld ${Math.min(openTile.width, openTile.height).toFixed(1)}px`);
            }
            assert.equal(await page.locator('.round-display strong').innerText(), count === 2 ? '69' : '7');
            assert.deepEqual(await page.locator('.dora-line [data-face]').evaluateAll(nodes => nodes.map(n => n.dataset.face)),
              count === 2 ? ['z5'] : ['z7', 'm9', 'p0', 's4', 's4']);
          }
        }
        console.log(name + ' passed four-seat discard dimensions, melds and table layouts at ' + sizes.length + ' viewport sizes');
      } finally { await browser.close(); }
    }
  } finally { await server.close(); }
}
