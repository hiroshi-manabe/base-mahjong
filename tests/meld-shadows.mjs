// Compare exposed and revealed faces with the cast shadows on and off.
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

async function mount(dragon = false) {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { meldInfo } = await import('/src/engine/presentation.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  // Reuse the same rack at every seat for a direct comparison. The two
  // direct kans and the added kan cover all three source directions.
  const hand = dragon ? ['m2', 'm3', 'm4', 'p2', 'p3', 'p4', 's2', 's3', 's4', 'z5'] : ['m2', 'm3', 'm4', 'z5'];
  const calls = dragon ? ['z6666='] : ['z7777=', 'p5550+', 's666-6'];
  const players = [...'東南西北'].map((wind, id) => ({
    id, wind, name: wind, score: 25000, concealedCount: hand.length, discards: [],
    melds: calls.map(call => meldInfo(call, id)),
  }));
  const state = {
    players, hand, turn: null, roundWind: '東', handNumber: 1, dora: ['m1', 'z1', 'p3', 's2'],
    honba: 0, riichiSticks: 0, phase: 'result', actions: [], remaining: 0,
    result: { title: '流局', deltas: [0, 0, 0, 0], revealed: players.map(({ id }) => ({ id, hand })) },
  };
  const options = { announced: 4, drawSettled: true };
  document.querySelector('#rack').innerHTML = rackHTML(state, options);
  document.querySelector('#felt').innerHTML = feltHTML(state, null, options);
  await document.fonts.ready;
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
}

async function compare([natural, painted, control]) {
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
  const original = await pixels(natural);
  const d = devicePixelRatio;
  const index = (x, y) => 4 * (Math.floor(y * d) * innerWidth * d + Math.floor(x * d));
  // Choose the first pixel centre at least 1.5 CSS px inside each edge.
  // Flooring both sides sampled the antialiased felt boundary of the
  // left player's direct kan in Firefox at 1231 × 715 and 1×.
  const inside = (point, round) => (round(point * d - .5) + .5) / d;
  const desktop = document.querySelector('#felt').hasAttribute('data-perspective');
  if (!painted) {
    // The near 發 of each kan exposes its whole shoulder. Scan just
    // inside the face and halfway across the inward wall, following
    // the rake of the rack. A face highlight used to cross both strips.
    if (!desktop) throw Error('Missing perspective for the 發 highlight check');
    for (const seat of [1, 3]) {
      const rack = document.querySelector('.opponent-hand.seat-' + seat);
      const pieces = rack.querySelectorAll('.meld .meld-piece');
      const tile = seat === 1 ? pieces[0] : pieces[pieces.length - 1];
      const face = tile.querySelector('[data-face="z6"]').getBoundingClientRect();
      const body = tile.querySelector('.tile-solid').getBoundingClientRect();
      const sign = seat === 1 ? -1 : 1;
      const lean = Math.abs(new DOMMatrix(getComputedStyle(rack).transform).a) * tile.offsetWidth;
      const wall = seat === 1 ? face.left - body.left : body.right - face.right;
      const edge = seat === 1 ? face.left : face.right;
      const shoulder = [], flank = [];
      for (let y = face.bottom - .16 * face.height; y < face.bottom; y += 1 / d) {
        const x = edge - sign * lean * (y - face.top) / face.height;
        // The smaller B2 reflection can straddle two columns on a skewed
        // tile. Search across the shoulder, keeping the flank separate.
        for (const u of [.35, .5, .65]) shoulder.push(original[index(x - sign * wall * u, y) + 1]);
        flank.push(original[index(x + sign * wall / 2, y) + 1]);
      }
      const peak = Math.max(...shoulder);
      if (wall < 4 || peak < 226 || peak > 240 || Math.min(...flank) < 110 ||
          Math.max(...flank) > 135 || Math.max(...flank) - Math.min(...flank) > 15)
        throw Error('seat ' + seat + ' 發 shoulder or side highlight: ' + JSON.stringify({ shoulder, flank }));
    }
    return;
  }
  const a = await pixels(painted), b = await pixels(control);
  if (desktop !== (innerWidth === 1231)) throw Error(innerWidth + 'px unexpected camera');
  // Only the lower edges facing open felt show the entire rim. Check
  // several columns on one such tile without relying on subpixel rounding
  // or which kan ends up in the front row.
  function hasFinish(face, body) {
    let matches = 0;
    for (const u of [.3, .4, .5, .6, .7]) {
      const x = face.left + face.width * u;
      let ivory = false;
      // Include every device row that intersects the rim. Beginning at
      // the fractional DOM edge skipped the last pixel on the 375px rack.
      for (let y = Math.floor(face.bottom * d) / d; y < body.bottom; y += 1 / d) {
        const k = index(x, y);
        const r = original[k], g = original[k + 1], b = original[k + 2];
        if (r > 105 && r < 175 && Math.abs(r - g) < 14 && Math.abs(g - b) < 23) ivory = true;
        // The bamboo backing can be darker than the upright backs.
        // Require the same warm hue even along the shaded bottom edge.
        const amber = r > 120 && r > g + 23 && g > b + 22;
        if (amber && (!desktop || ivory)) {
          matches++;
          break;
        }
      }
    }
    return matches >= 3;
  }
  for (const seat of [0, 1, 2, 3]) {
    const rack = document.querySelector(seat ? '.opponent-hand.seat-' + seat : '.own-melds');
    const label = innerWidth + 'px @' + d + 'x seat ' + seat;
    const tiles = rack.querySelectorAll('.meld-piece');
    if (tiles.length !== (seat ? 16 : 12)) throw Error(label + ' missing tiles');
    const matrix = new DOMMatrix(getComputedStyle(rack).transform);
    let feltShadow = 0, finish = false;
    for (const tile of tiles) {
      const face = tile.querySelector('.mj-tile__face').getBoundingClientRect();
      const cx = face.x + face.width / 2, cy = face.y + face.height / 2;
      // Sample just inside all four edges as well as the centre. On the
      // diagonal racks each vertical edge leans inwards along the row.
      const lean = seat % 2 ? Math.abs(matrix.a) * tile.offsetWidth : 0;
      const dx = (face.width - lean) / 2 - 1.5;
      const row = (Math.floor(cy * d) + .5) / d;
      const mid = cx + (seat % 2 ? (row - cy) * matrix.a / matrix.b : 0);
      for (const [x, y] of [
        [cx, cy], [inside(mid - dx, Math.ceil), row], [inside(mid + dx, Math.floor), row],
        [cx, inside(face.top + 1.5, Math.ceil)], [cx, inside(face.bottom - 1.5, Math.floor)],
      ]) {
        const k = index(x, y);
        if ([a, b].some(img => img[k] < 180 || img[k + 1] > 80 || img[k + 2] < 180))
          throw Error(label + ' clipped or covered face at ' + [x, y]);
        if (b[k] - a[k] > 6)
          throw Error(label + ' shadow on face at ' + [x, y] + ', red decreased by ' + (b[k] - a[k]));
      }
      if (!tile.closest('.meld')) continue;
      const body = tile.querySelector('.tile-solid').getBoundingClientRect();
      finish ||= hasFinish(face, body);
      // Removing every shadow is not a fix. Look for darkening on the
      // exposed felt beside a meld, excluding the tile edges.
      for (let y = Math.max(0, body.top - 3); y < Math.min(innerHeight, body.bottom + 3); y += 1 / d) {
        for (let x = Math.max(0, body.left - 3); x < Math.min(innerWidth, body.right + 3); x += 1 / d) {
          const k = index(x, y);
          if (b[k] < 40 && b[k + 1] > b[k] + 10 && b[k + 1] - a[k + 1] > 3) feltShadow++;
        }
      }
    }
    if (!finish) throw Error(label + ' missing ' + (desktop ? 'ivory wall and bamboo backing' : 'bamboo backing'));
    if (feltShadow < 10) throw Error(label + ' missing shadows on felt');
  }
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      for (const [width, height, deviceScaleFactor] of [[375, 502, 2], [820, 1021, 2], [1231, 715, 1], [1231, 715, 2], [1440, 900, 2]]) {
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
        await page.goto(server.resolvedUrls.local[0]);
        await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
        await page.evaluate(mount, width === 1440);
        const capture = async () => (await page.screenshot()).toString('base64');
        const natural = await capture();
        if (width === 1440) {
          await page.evaluate(compare, [natural]);
          await page.close();
          continue;
        }
        // The rims ignore pointer events. A bright marker makes painted
        // occlusion observable independently of the printed glyphs.
        await page.addStyleTag({ content: `
          .meld-piece .mj-tile__face { background: #f0f !important; }
          /* Keep the diagnostic magenta independent of the moving dora tint. */
          .meld-piece .mj-tile__face::before, .meld-piece .mj-tile__face::after { content: none; }
          .meld-piece .mj-tile__ink { visibility: hidden; }
        ` });
        const painted = await capture();
        await page.addStyleTag({ content: `
          #felt .opponent-hand, #rack .own-melds { --rack-shadow-color: transparent; }
          .meld-piece { box-shadow: none !important; }
        ` });
        await page.evaluate(compare, [natural, painted, await capture()]);
        await page.close();
      }
      console.log(name, 'meld finishes, face visibility and felt shadows checked on all four racks');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
