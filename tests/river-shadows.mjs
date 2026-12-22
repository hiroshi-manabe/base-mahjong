// Compare the same table with and without cast shadows. The rounded edges
// are part of the tile art and should be identical in both captures.
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

async function mount(contacts = false) {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  // The 二筒 at the bottom of the inner column lost its corner when
  // 三萬 was added next to it. Mirror the pair for the opposite direction.
  const left = 'z4 m1 p9 s9 z1 p2 s2 m8 p6 m6 p7 m3'.split(' ');
  const right = [...left.slice(0, 6).reverse(), ...left.slice(6).reverse()];
  const players = [...'東南西北'].map((wind, id) => ({
    id, wind, name: wind, score: 25000, concealedCount: 13, melds: [],
    discards: contacts ? (id === 3 ? left : id === 1 ? right : []).map(tile => ({ tile }))
      : Array.from({ length: 27 }, (_, i) => ({ tile: 'z5', riichi: i === 8 })),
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

async function compare([painted, control, stepped, black, white]) {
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
  const dark = black && await pixels(black), light = white && await pixels(white);
  if (dark && !dark.some((value, i) => light[i] - value > 245))
    throw Error('Control backgrounds do not reach the exposed felt');
  const d = devicePixelRatio;
  const index = (x, y) => 4 * (Math.floor(y * d) * innerWidth * d + Math.floor(x * d));
  const green = (image, x, y) => image[index(x, y) + 1];
  const darkening = (x, y) => green(b, x, y) - green(a, x, y);
  // The solid backing must have the same warm hue as the standing
  // bamboo backs, even after the cast shadow is switched off.
  function checkFinish(label, x, y, lift) {
    const w = index(x, y + .35 * lift);
    const ivory = b[w + 1] > 110 && b[w + 1] < 165 &&
      Math.abs(b[w] - b[w + 1]) < 14 && Math.abs(b[w + 1] - b[w + 2]) < 23;
    // Bamboo covers the last 0.216 / (16.5 / 21) of the rim. At 1×
    // that is about three pixels. WebKit can blend the centre sample
    // with ivory. Look for the continuous strip, allowing one physical
    // pixel at the foot for rounding of the transformed bounding box.
    const start = Math.floor((y + lift * (1 - .216 / (16.5 / 21))) * d);
    const end = Math.ceil((y + lift) * d);
    let longest = 0;
    for (let row = start; row <= end; row++) {
      const k = 4 * (row * innerWidth * d + Math.floor(x * d));
      let run = 0;
      for (let i = k - 8; i <= k + 8; i += 4) {
        const r = b[i], g = b[i + 1], blue = b[i + 2];
        run = r > 120 && r > g + 23 && g > blue + 22 ? run + 1 : 0;
        longest = Math.max(longest, run);
      }
    }
    if (!ivory || longest < 4)
      throw Error(label + ' ivory RGB ' + [b[w], b[w + 1], b[w + 2]] + ', bamboo run ' + longest + '/5');
  }
  if (stepped) {
    const single = await pixels(stepped);
    for (const seat of [3, 1]) {
      const face = document.querySelector('.river-anchor.seat-' + seat + ' [data-face="p2"]');
      const label = innerWidth + 'px seat ' + seat;
      const corner = document.createElement('i');
      const edge = seat === 3 ? '0%' : '100%';
      corner.style.cssText = 'position:absolute;top:100%;left:' + edge;
      const foot = document.createElement('i');
      foot.style.cssText = `position:absolute;top:calc(100% + var(--river-rim));
        left:calc(${edge} + var(--foot-x))`;
      face.append(corner, foot);
      const { x, y } = corner.getBoundingClientRect(), bottom = foot.getBoundingClientRect();
      const inward = seat === 3 ? 1 : -1;
      const middle = x + inward * face.getBoundingClientRect().width / 2;
      const lift = bottom.y - y;
      // Compare the ivory lip with and without its neighbour. Stay clear
      // of the antialiased outermost pixel and the rounded base. The
      // selected view can displace the outer edge by half a grid step.
      const tolerance = .019 * 16.5 / 21 * face.getBoundingClientRect().height;
      for (let dx = Math.max(1.75 + tolerance, 2.25 / d); dx <= 3.5; dx += 1 / d) {
        for (let dy = 1.5; dy < lift * .48; dy += 1 / d) {
          const u = x + (bottom.x - x) * dy / lift + inward * dx, v = y + dy;
          const before = green(single, u, v), after = green(b, u, v);
          // Coverage at the antialiased edge can increase as the
          // neighbour replaces felt. A dark intrusion decreases it.
          if (before < 95 || before - after > 12)
            throw Error(label + ' adjacent wall cuts into 二筒 at ' + [u, v] + ': ' + [before, after]);
          if (darkening(u, v) > 6) throw Error(label + ' cast shadow on exposed ivory');
        }
      }
      checkFinish(label, middle, y, lift);
      if (!(darkening(middle, y + lift + 2) > 6)) throw Error(label + ' missing felt shadow below 二筒');
    }
    return;
  }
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
      // On the left and right the top of the printed tile faces the
      // centre. At a grazing angle a broken wall can look fine at the
      // corners yet reveal felt all along the middle of that edge.
      if (seat === 1 || seat === 3) {
        const probes = [];
        const sign = seat === 1 ? -1 : 1;
        for (const face of faces.slice(0, 6)) {
          const slot = face.parentElement.style;
          const shift = parseFloat(slot.getPropertyValue('--foot-x'));
          if (!(shift * sign > 0))
            throw Error(label + ' side wall does not face the centre');
          for (let i = 2; i <= 8; i++) {
            const sample = document.createElement('i');
            sample.style.cssText = `position:absolute;width:0;height:0;
              left:calc(${seat === 1 ? 0 : 100}% + var(--foot-x) * .5);
              top:calc(${i * 10}% + var(--river-rim) * .5)`;
            face.append(sample);
            probes.push(sample);
          }
        }
        for (const probe of probes) {
          const { x, y } = probe.getBoundingClientRect();
          const k = index(x, y);
          // Compare black and white backdrops to recover coverage even
          // when the felt tints the rounded edge. At least 3/4 of one
          // pixel must be wall, not the bright face or exposed felt.
          // Allow one CSS pixel inward for quantization of the view.
          const wall = i => {
            const coverage = 1 - (light[i] - dark[i]) / 255;
            if (coverage < .75) return false;
            const red = dark[i] / coverage;
            return red >= 100 && red < 222;
          };
          if (![0, 1, d].some(delta => wall(k - sign * delta * 4)))
            throw Error(label + ' missing side wall at ' + [x, y] + ' red on black/white ' +
              [0, 1, d].map(delta => {
                const i = k - sign * delta * 4;
                return dark[i] + '/' + light[i];
              }));
        }
      }
      // Look just beyond the silhouette of the whole bank, tilt included.
      const bodies = faces.map(t => t.parentElement.querySelector('.river-shadow').getBoundingClientRect());
      // The tile nearest the viewer has an unobstructed lower rim at
      // every seat, regardless of the shape of the continuation block.
      const front = bodies.reduce((best, t, i) => t.bottom > bodies[best].bottom ? i : best, 0);
      const tile = tiles[front];
      checkFinish(label, tile.left + tile.width / 2, tile.bottom, bodies[front].bottom - tile.bottom);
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
      for (const [width, height, deviceScaleFactor] of [[820, 1021, 2], [375, 502, 2], [1231, 715, 1], [1440, 900, 2]]) {
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
        await page.goto(server.resolvedUrls.local[0]);
        await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
        await page.evaluate(mount);
        const capture = async () => (await page.screenshot()).toString('base64');
        const painted = await capture();
        const lightsOff = await page.addStyleTag({ content: `
          /* Keep the same compositing and subpixel positions in both captures. */
          .river-plane { --river-shadow-color: transparent }
          .river-shadow, .river .mj-tile, .river .mj-tile::before { box-shadow:none !important }
        ` });
        const control = await capture();
        let black, white;
        if (width >= 1000) {
          const backdrop = await page.addStyleTag({ content: `
            #felt .ground::before { content:''; position:absolute; inset:-50vmax;
              z-index:-1; background:var(--test-backdrop,black) }
          ` });
          black = await capture();
          await backdrop.evaluate(s => { s.textContent += '#felt { --test-backdrop: white }'; });
          white = await capture();
          await backdrop.evaluate(s => s.remove());
        }
        await page.evaluate(compare, [painted, control, null, black, white]);
        if (width >= 1000) {
          await lightsOff.evaluate(style => style.remove());
          await page.evaluate(mount, true);
          const pair = await capture();
          await page.addStyleTag({ content: '.river-plane { --river-shadow-color: transparent }' });
          const noShadow = await capture();
          await page.addStyleTag({ content: '.river-slot:has([data-face="m3"]) {visibility:hidden}' });
          await page.evaluate(compare, [pair, noShadow, await capture()]);
        }
        await page.close();
      }
      console.log(name, 'river shadows stay on the felt at all four seats');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
