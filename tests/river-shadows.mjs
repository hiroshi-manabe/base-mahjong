// Compare the same table with and without cast shadows. The rounded edges
// are part of the tile art and should be identical in both captures.
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

async function mount() {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  const players = [...'東南西北'].map((wind, id) => ({
    id, wind, name: wind, score: 25000, concealedCount: 13, melds: [],
    discards: Array.from({ length: 27 }, (_, i) => ({ tile: 'z5', riichi: i === 8 })),
  }));
  const state = {
    players, hand: Array(13).fill('m1'), drawn: 'p1', turn: 0, roundWind: '東', handNumber: 1,
    dora: ['z1'], honba: 0, riichiSticks: 0, phase: 'playing', actions: [], remaining: 21,
  };
  document.querySelector('#rack').innerHTML = rackHTML(state, { showHints: false });
  document.querySelector('#felt').innerHTML = feltHTML(state);
  await document.fonts.ready;
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
}

async function compare([painted, control]) {
  async function pixels(png) {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(0, 0, img.width, img.height).data;
  }
  const a = await pixels(painted), b = await pixels(control);
  const d = devicePixelRatio;
  const darkening = (x, y) => {
    const green = 4 * (Math.floor(y * d) * innerWidth * d + Math.floor(x * d)) + 1;
    return b[green] - a[green];
  };
  for (const seat of [2, 3, 0, 1]) {
    const faces = [...document.querySelectorAll('.river-anchor.seat-' + seat + ' .mj-tile')];
    const tiles = faces.map(t => t.getBoundingClientRect());
    const label = innerWidth + 'px seat ' + seat;
    if (document.querySelector('#felt[data-perspective]')) {
      // The bounding rectangle includes felt at a rotated tile's corners.
      // Probe inside all four actual edges, including the continuation.
      if (faces.length !== 27) throw Error(label + ' incomplete river');
      const points = [];
      for (const face of faces) {
        for (const at of ['3px', 'calc(100% - 3px)']) {
          for (const [x, y] of [[at, '50%'], ['50%', at]]) {
            const p = document.createElement('i');
            p.style.cssText = 'position:absolute;width:0;height:0;left:' + x + ';top:' + y;
            face.append(p);
            points.push(p);
          }
        }
      }
      for (const p of points) {
        const { x, y } = p.getBoundingClientRect();
        if (darkening(x, y) > 6) throw Error(label + ' cast shadow inside projected face');
      }
      // Look just beyond the silhouette of the whole bank, tilt included.
      const bodies = faces.map(t => t.parentElement.querySelector('.river-shadow').getBoundingClientRect());
      let shaded = 0;
      for (const t of bodies) {
        for (let y = t.top; y < t.bottom; y += 1 / d) {
          if ([.5, 1, 1.5, 2].some(dx => darkening(t.right + dx, y) > 4)) shaded++;
        }
      }
      if (shaded < 3) throw Error(label + ' missing projected shadow');
      continue;
    }
    function checkJoin(edge, middle, across) {
      // At fractional CSS positions the first pixel on either side of
      // the rasterized edge can include felt. Sample the next two inward.
      const seam = Math.round(edge * d);
      for (const offset of [-2.5, -1.5, 1.5, 2.5]) {
        const pos = (seam + offset) / d;
        const change = across ? darkening(pos, middle) : darkening(middle, pos);
        if (change > 6) throw Error(label + ' cast shadow inside adjacent face, green decreased by ' + change);
      }
    }
    const overflow = new Set(tiles.slice(18));
    let across = 0, down = 0, overflowJoins = 0;
    for (const first of tiles) for (const next of tiles) {
      const top = Math.max(first.top, next.top), bottom = Math.min(first.bottom, next.bottom);
      const left = Math.max(first.left, next.left), right = Math.min(first.right, next.right);
      if (Math.abs(first.right - next.left) < .03 && bottom - top >= 8) {
        checkJoin(next.left, (top + bottom) / 2, true);
        across++;
        if (overflow.has(first) && overflow.has(next)) overflowJoins++;
      }
      if (Math.abs(first.bottom - next.top) < .03 && right - left >= 8) {
        checkJoin(next.top, (left + right) / 2, false);
        down++;
        if (overflow.has(first) && overflow.has(next)) overflowJoins++;
      }
    }
    if (across < 5 || down < 5) throw Error(label + ' missing adjacent faces');
    // Even three rows of three have at least six joins along their rows.
    if (overflow.size !== 9 || overflowJoins < 6) throw Error(label + ' missing continuation seams');
    // The last tile tied for rightmost can sit over a dark part of the
    // felt. Sample the middle half of every exposed edge on that line.
    const right = Math.max(...tiles.map(t => t.right));
    let shaded = 0;
    for (const t of tiles) {
      if (right - t.right > .03) continue;
      for (let y = t.top + t.height / 4; y < t.bottom - t.height / 4; y += 1 / d) {
        if ([.5, 1, 1.5, 2].some(dx => darkening(t.right + dx, y) > 4)) shaded++;
      }
    }
    if (shaded < 3) throw Error(label + ' missing shadow on felt (' + shaded + ' scanlines)');
  }
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      for (const [width, height, deviceScaleFactor] of [[820, 1021, 2], [375, 502, 2], [1231, 715, 1]]) {
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
        await page.goto(server.resolvedUrls.local[0]);
        await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
        await page.evaluate(mount);
        const capture = async () => (await page.screenshot()).toString('base64');
        const painted = await capture();
        await page.addStyleTag({ content: '.river-shadow, .river .mj-tile, .river .mj-tile::before { box-shadow:none !important }' });
        await page.evaluate(compare, [painted, await capture()]);
        await page.close();
      }
      console.log(name, 'river shadows stay on the felt at all four seats');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
