// node scripts/rack-study/capture.mjs [output-directory]
// Capture the game's real table, then remove only the tiles drawn by the two
// renderers. Keep the score, portraits, indicators and player's rack identical.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { baseScoreY } from './plan.mjs';
import { presets } from './presets.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = resolve(process.argv[2] || join(root, 'test-results/rack-study'));
mkdirSync(output, { recursive: true });
const file = name => join(output, name);
// Keep an unshifted reference even when every preset moves the score panel.
const offsets = new Set([0, ...presets.map(p => p.scoreShift)]);
const width = 1440,
  height = 900,
  dpr = 2;

// The white dragon has an intentionally empty symbol. Keep its slot in the
// texture set and distinguish the unmarked face (z5) from a hidden tile (_).
function exportMarks() {
  const svg = readFileSync(join(root, 'public/tiles/faces.svg'), 'utf8');
  const symbols = [...svg.matchAll(/<symbol id="([mpsz]\d)"[^>]*>([\s\S]*?)<\/symbol>/g)];
  const codes = symbols.map(match => match[1]);
  assert.equal(new Set(codes).size, 37);
  assert.equal(codes.length, 37);
  const marks = symbols.map(([, code, symbol]) => {
    const source = symbol.match(/data:image\/webp;base64,([^"]+)/);
    if (code === 'z5') {
      assert(!source);
      return Buffer.alloc(240 * 320 * 4);
    }
    assert(source, 'Missing engraving ' + code);
    const input = Buffer.from(source[1], 'base64');
    // ImageMagick's RGBA coder exports straight (unassociated) alpha.
    const rgba = execFileSync('magick', ['webp:-', '-resize', '240x320!', '-depth', '8', 'rgba:-'], { input });
    assert.equal(rgba.byteLength, 240 * 320 * 4);
    return rgba;
  });
  writeFileSync(file('marks.raw'), Buffer.concat(marks));
  writeFileSync(file('codes.json'), JSON.stringify(codes));
}

// Fixed comparison fixture for all camera presets. It is a synthetic position,
// with one concealed draw, thirteen discards in each river and five melds.
async function setup() {
  const { feltHTML, rackHTML, names } = await import('/src/table.js');
  const { railHTML } = await import('/src/match-menu.js');
  const { meldInfo } = await import('/src/engine/presentation.js');
  document.body.dataset.screen = 'table';
  const el = s => document.querySelector(s);
  el('#foyer').hidden = true;
  el('#match-screen').hidden = false;
  el('#game-rail').innerHTML = railHTML();
  el('.table-type').textContent = '東風戦';
  const split = s => s.split(' ');
  const rivers = [
    'z4 m9 p1 p7 s1 z3 m1 p8 s8 z5 m7 s3 z2',
    'z3 s9 m1 p9 z2 s2 m8 p2 m6 z5 p6 s7 m9',
    'z4 p1 s1 z2 m9 z3 p8 m4 s7 p3 s8 s3 p4',
    'z4 m1 p9 s9 z1 p2 s2 m8 p6 m6 p7 m3 s8',
  ].map(split);
  const calls = [['m2-34'], ['z6666='], ['z777=', 's4-06'], ['m2-34']];
  const players = names.map((name, id) => ({
    name,
    id,
    wind: '西北東南'[id],
    score: [26400, 21200, 25800, 26600][id],
    concealedCount: 13 - calls[id].length * 3,
    riichi: false,
    melds: calls[id].map(m => meldInfo(m, id)),
    discards: rivers[id].map(tile => ({ tile, riichi: false })),
  }));
  const hand = split('m6 m7 p3 p4 p0 s4 s5 s6 z5 z5');
  const state = {
    players,
    hand,
    drawn: 'p9',
    turn: 0,
    roundWind: '東',
    handNumber: 3,
    dora: ['p4', 'm3'],
    honba: 0,
    riichiSticks: 0,
    remaining: 16,
    phase: 'playing',
    actions: [
      ...hand.map((tile, id) => ({ type: 'discard', tile, id })),
      { type: 'discard', tile: 'p9', drawn: true, id: 0 },
    ],
  };
  const felt = el('#felt');
  felt.innerHTML = feltHTML(state);
  el('#rack').innerHTML = rackHTML(state, { showHints: false });
  await Promise.all([...document.querySelectorAll('#match-screen img')].map(image => image.decode()));
  await document.fonts.ready;
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  const total = felt.querySelectorAll('.river .mj-tile').length;
  const melds = felt.querySelectorAll('.opponent-hand .meld').length;
  if (total !== 52 || melds !== 4) throw Error('Wrong game fixture ' + total + '/' + melds);
  return { perspective: felt.hasAttribute('data-perspective'), total, melds };
}
async function ready() {
  const q = s => document.querySelector(s);
  const poses = [
    [
      '#rack .hand-tile>.mj-tile',
      getComputedStyle(q('#rack .hand-tile>.mj-tile')).backgroundImage === 'none' ? '::before' : null,
    ],
    ['#felt .river .mj-tile', '::before'],
    ['.rack-anchor.seat-1 .opponent-hand .tile-solid'],
  ];
  await Promise.all(
    poses.map(async ([s, ps]) => {
      const img = new Image();
      img.src = getComputedStyle(q(s), ps).backgroundImage.slice(5, -2);
      await img.decode();
    }),
  );
  await document.fonts.ready;
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  const props = s =>
    Array.from(document.querySelectorAll(s), t => {
      const b = t.getBoundingClientRect();
      return [b.x, b.y, b.width, b.height].map(n => Number(n.toFixed(3)));
    });
  return {
    tiles: props('.mj-tile'),
    bodies: props('.tile-solid'),
    marks: [...document.querySelectorAll('.mj-tile use')].map(x => x.getAttribute('href')),
  };
}
function measure() {
  const $ = s => document.querySelector(s);
  const css = (el, k) => parseFloat(getComputedStyle(el).getPropertyValue('--' + k));
  const rect = ({ x, y, width: w, height: h }) => ({ x, y, w, h, cx: x + w / 2, cy: y + h / 2 });
  const box = el => rect(el.getBoundingClientRect());
  // Measure each transformed corner. The bounding box alone loses the slant.
  function points(el, delta = 0, offset = 0, top = 0, extend = 0) {
    const out = [];
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0.5, 0.5],
    ]) {
      const marker = document.createElement('i');
      marker.style.cssText =
        'position:absolute;display:block;transform:none;width:0;height:0;pointer-events:none';
      marker.style.left = `calc(${u * 100}% + ${u * delta + offset}px)`;
      marker.style.top = `calc(${v * 100}% + ${top + v * extend}px)`;
      el.appendChild(marker);
      const { x, y } = box(marker);
      out.push([x, y]);
      marker.remove();
    }
    return out;
  }
  function bounds(corners) {
    const x = corners.map(pt => pt[0]),
      y = corners.map(pt => pt[1]);
    return rect({
      x: Math.min(...x),
      y: Math.min(...y),
      width: Math.max(...x) - Math.min(...x),
      height: Math.max(...y) - Math.min(...y),
    });
  }
  function getInk(el) {
    if (!el) return null;
    const m = el.getScreenCTM();
    return [
      [0, 0],
      [120, 0],
      [120, 160],
      [0, 160],
    ].map(([u, v]) => {
      const p = new DOMPoint(u, v).matrixTransform(m);
      return [p.x, p.y];
    });
  }
  const felt = box($('#felt')),
    val = k => css($('#felt'), k);
  // Match desktopLayout() in src/desktop-layout.js. Camera coordinates
  // are in CSS pixels, including at device scale factor 2.
  const distance = val('camera-distance') || (0.307 * felt.w) / val('rack-lean');
  const camera = {
    cy: val('camera-y'),
    cx: felt.w / 2,
    scale: val('river-scale'),
    lean: val('rack-lean'),
    convergence: -val('river-scale') / distance,
    distance,
    riverWidth: val('discard-width'),
    riverHeight: val('discard-height'),
    riverLift: val('river-lift'),
    rim: val('river-rim'),
    sideLift: val('side-lift'),
    farLift: val('far-lift'),
    screenX: felt.cx,
    screenY: felt.y + val('camera-y') - val('river-lift') / 2,
  };
  const tiles = [],
    counts = {};
  const bits = [
    ...document.querySelectorAll('.river .mj-tile, .opponent-hand .mj-tile, #rack .rack-pieces .mj-tile'),
  ];
  for (const t of bits) {
    const seat = Number(t.closest('.river-anchor, .opponent-hand')?.className.match(/seat-(\d)/)?.[1] ?? 0);
    const type = t.closest('.river')
      ? 'river'
      : t.closest('.meld-piece')
        ? 'meld'
        : t.closest('.hand-tile')
          ? 'hand'
          : 'standing';
    const key = seat + type;
    const index = counts[key] ?? 0;
    counts[key] = index + 1;
    const code = t.dataset.face || '_';
    const ink = t.querySelector('.mj-tile__ink');
    const sideways = t.matches('.mj-tile--sideways');
    const face = t.querySelector('.mj-tile__face,.tile-crown');
    const tileRoot = t.closest('.meld-piece,.hand-tile,.river-slot') || t;
    const drawn = tileRoot.matches('.drawn'),
      dora = tileRoot.matches('.hand-dora');
    const tilt = css(t, 'tilt') || 0;
    const angle = [0, -90, 180, 90][seat] - (sideways ? 90 : 0) + tilt;
    const corners = points(face);
    const center = corners.pop();
    const solid = tileRoot.querySelector('.tile-solid') ?? t;
    const view = css(t, 'wall-view') || 0,
      sign = css(t, 'wall-sign') || 1;
    let extra = 0,
      offset = 0,
      extend = 0;
    if (type === 'river') {
      extra = view * 0.04 * camera.riverWidth;
      offset = sign < 0 ? -extra : 0;
      extend = camera.rim;
    }
    if (type === 'hand') {
      offset = parseFloat(getComputedStyle(t, '::before').left);
      extra = -2 * offset;
    }
    const bodyCorners = points(solid, extra, offset, 0, extend).slice(0, 4),
      body = bounds(bodyCorners);
    const footCorners =
      type === 'river' ? points(t, 0, offset, camera.rim).slice(0, 4) : points(tileRoot).slice(0, 4);
    if (type === 'river' && sign > 0) footCorners.forEach(p => (p[0] += extra));
    const group = t.closest('.meld');
    const record = {
      seat,
      type,
      index,
      code,
      angle,
      tilt,
      sideways,
      drawn,
      dora,
      face: box(face),
      body,
      foot: bounds(footCorners),
      center,
      corners,
      bodyCorners,
      footCorners,
      inkCorners: getInk(ink),
      local: [face.offsetWidth, face.offsetHeight],
      view,
      sign,
    };
    if (group) record.meld = [...group.parentElement.querySelectorAll('.meld')].indexOf(group);
    if (type === 'river') {
      // Undo perspective once. Both renderers consume the same plane coords.
      const sx = center[0] - camera.screenX,
        sy = center[1] - camera.screenY;
      const y = sy / (camera.scale - camera.convergence * sy);
      record.plane = [sx * (1 + camera.convergence * y), y];
    }
    if (ink && ink.querySelector('use').getAttribute('href') !== '#' + code) throw new Error('wrong face');
    if (!ink && code !== 'z5' && code !== '_') throw new Error('missing ink ' + code);
    tiles.push(record);
  }
  if (tiles.length !== 106 || tiles.filter(t => t.code === 'z6' && t.seat === 1).length !== 4)
    throw new Error('missing tiles ' + JSON.stringify(counts));
  return {
    width: innerWidth,
    height: innerHeight,
    dpr: devicePixelRatio,
    felt,
    score: box($('.compass-face')),
    camera,
    counts,
    tiles,
  };
}

// Angles in degrees, clockwise in screen coordinates. A called tile turns
// 90° counterclockwise relative to its owner. Check against the final painted
// engraving and, for standing tiles, the projected direction of the top edge.
function verify(scene) {
  assert.equal(scene.tiles.length, 106);
  assert.equal(scene.tiles.filter(t => t.type === 'meld' && t.code === 'z6' && t.seat === 1).length, 4);
  assert(scene.score.w > 0 && scene.score.h > 0);
  for (const tile of scene.tiles) {
    const edge = tile.type === 'standing' ? tile.corners : tile.inkCorners;
    if (!edge) continue;
    const [[x, y], [u, v]] = edge;
    const a = (tile.angle * Math.PI) / 180;
    const alignment = ((u - x) * Math.cos(a) + (v - y) * Math.sin(a)) / Math.hypot(u - x, v - y);
    assert(
      alignment > Math.cos(Math.PI / 6),
      'Orientation ' + [tile.seat, tile.type, tile.index, tile.angle, alignment],
    );
  }
}

const server = await createServer({
  root,
  logLevel: 'error',
  cacheDir: file('.vite'),
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
});
try {
  await server.listen();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.resolvedUrls.local[0]);
    await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
    const fixture = await page.evaluate(setup);
    assert(fixture.perspective, 'Scene requires a perspective desktop table');
    const base = await page.evaluate(ready);
    await page.screenshot({ path: file('live.png') });
    const scene = await page.evaluate(measure);
    verify(scene);
    await page.addStyleTag({ content: '.river-plane, .opponent-hand {opacity:0!important}' });
    for (const shift of offsets) {
      const expected = baseScoreY + shift;
      const center = await page.evaluate(dy => {
        document.querySelector('.compass').style.top = dy + 'px';
        const { top, height } = document.querySelector('.compass-face').getBoundingClientRect();
        return top + height / 2;
      }, expected - scene.score.cy);
      assert(Math.abs(center - expected) < 0.02, 'Wrong score shift');
      const after = await page.evaluate(ready);
      assert.deepEqual(base, after, 'Shifting the panel must not reflow the scene');
      await page.screenshot({ path: file('stage' + (shift || '') + '.png') });
    }
    assert.deepEqual(errors, []);
    writeFileSync(
      file('scene.json'),
      JSON.stringify(scene, (k, v) => (typeof v === 'number' ? +v.toFixed(9) : v), 2),
    );
    console.log('Captured', scene.counts, 'score', scene.score);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
exportMarks();
for (const shift of offsets) {
  const stage = file('stage' + (shift || ''));
  execFileSync('magick', [stage + '.png', '-alpha', 'off', '-depth', '8', 'RGB:' + stage + '.rgb']);
  assert.equal(statSync(stage + '.rgb').size, width * height * dpr * dpr * 3);
}
