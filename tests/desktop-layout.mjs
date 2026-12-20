// Measure the rendered perspective, including each tile's individual tilt.
// river-stability.mjs separately checks the slots before projection.
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

async function checkDesktop(expected) {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  const felt = document.querySelector('#felt');
  const players = [...'東南西北'].map((wind, id) => ({
    id, wind, name: wind, score: [25400, -11800, -22200, 108600][id], concealedCount: 13, melds: [],
    discards: Array.from({ length: 27 }, () => ({ tile: 's3' })),
  }));
  const state = {
    players, hand: Array(13).fill('m1'), drawn: 'p1', turn: 0, roundWind: '東', handNumber: 1,
    dora: ['z1'], honba: 0, riichiSticks: 0, phase: 'playing', actions: [], remaining: 7,
  };
  document.querySelector('#rack').innerHTML = rackHTML(state, { showHints: false });

  // Probe clockwise corners in CSS so the browser performs the full camera
  // transform. Axis-aligned bounding boxes overlap even for separate tiles.
  function corners(tile) {
    const slot = tile.parentElement.style;
    const dx = Number(slot.getPropertyValue('--wall-view')) * .04 * Number(slot.getPropertyValue('--wall-sign'));
    const points = [[0, 0], [1, 0]];
    if (dx) points.push(dx > 0 ? [1, 0, true] : [1, 1]);
    points.push([1, 1, true], [0, 1, true]);
    if (dx) points.push(dx > 0 ? [0, 1] : [0, 0, true]);
    return points.map(([x, y, foot]) => {
      const point = document.createElement('i');
      const left = x * 100 + '%', top = y * 100 + '%';
      point.style.cssText = 'position:absolute;width:0;height:0;left:'
        + (foot ? `calc(${left} + var(--wall-width) * var(--wall-sign))` : left)
        + ';top:' + (foot ? `calc(${top} + var(--river-rim))` : top);
      tile.append(point);
      return point;
    });
  }
  // Signed separation along the outward normal of each polygon edge.
  function margin(a, b) {
    return Math.max(...a.map((p, i) => {
      const q = a[(i + 1) % a.length], dx = q.x - p.x, dy = q.y - p.y;
      return Math.min(...b.map(r => (r.x - p.x) * dy - (r.y - p.y) * dx)) / Math.hypot(dx, dy);
    }));
  }
  const separation = (a, b) => Math.max(margin(a, b), margin(b, a));

  function compassBounds(declared) {
    const face = felt.querySelector('.compass-face');
    const ring = face.querySelector('.compass-ring');
    const { left, right, top, bottom, height } = face.getBoundingClientRect();
    const lean = pseudo => {
      const transform = getComputedStyle(ring, pseudo).transform;
      return transform === 'none' ? 0 : new DOMMatrix(transform).c;
    };
    const l = lean('::before'), r = lean('::after');
    // Beyond the playable area, widening the window only adds felt.
    const tile = parseFloat(getComputedStyle(felt).getPropertyValue('--opponent-width'));
    const viewWidth = Math.min(felt.clientWidth, 48 * tile);
    const slope = r * viewWidth / (right - left);
    if (expected ? !(slope > .16 && slope < .17 && Math.abs(l + r) < .001) : l || r)
      throw Error('Unexpected score panel convergence ' + l + ', ' + r);
    if (expected) {
      const stakes = [...felt.querySelectorAll('.bet-anchor .stick')].map(el => el.getBoundingClientRect());
      if (declared && !(stakes.length === 4 && stakes[0].width > stakes[2].width))
        throw Error('Riichi sticks do not follow the score panel');
      for (const seat of ring.querySelectorAll('.center-seat')) {
        const score = seat.querySelector('.table-score').getBoundingClientRect();
        const round = ring.querySelector('.round-display').getBoundingClientRect();
        if (score.right > round.left && score.left < round.right && score.bottom > round.top && score.top < round.bottom)
          throw Error('Projected score covers the round: ' + seat.className);
        const el = document.elementFromPoint(score.x + score.width / 2, score.y + score.height / 2);
        if (!seat.contains(el)) throw Error('Projected score cannot open its river: ' + seat.className);
        if (stakes.some(s => s.left < score.right && s.right > score.left && s.top < score.bottom && s.bottom > score.top))
          throw Error('Riichi stick covers a projected score: ' + seat.className);
      }
    }
    // Include the new corners, the raised rim and the riichi sticks.
    const side = Math.abs(r) * height / 2 + 6;
    return [{ x: left - side, y: top - 3 }, { x: right + side, y: top - 3 },
      { x: right + side, y: bottom + 5 }, { x: left - side, y: bottom + 5 }];
  }

  for (const declaration of [-1, 0, 5, 11, 17, 18, 20, 23, 26]) {
    for (const p of players) {
      p.riichi = declaration >= 0;
      p.discards.forEach((d, i) => { d.riichi = i === declaration; });
    }
    felt.innerHTML = feltHTML(state);
    // Exercise wide tabular digits on hosts where the system font is
    // narrower than Linux chromium's. Keep other cases in the native font.
    if (declaration === 5)
      for (const score of felt.querySelectorAll('.long-score')) score.style.fontFamily = 'Verdana, monospace';
    expected ??= felt.clientWidth >= 800 && felt.clientHeight >= 410 && felt.clientWidth >= 1.7 * felt.clientHeight;
    if (felt.hasAttribute('data-perspective') !== expected)
      throw Error('Unexpected camera for felt ' + felt.clientWidth + '×' + felt.clientHeight);

    const rivers = players.map(p => [...felt.querySelectorAll('.river-anchor.seat-' + p.id + ' .mj-tile')]
      .map(tile => ({ tile, points: expected && corners(tile) })));
    const hub = compassBounds(declaration >= 0);
    const width = parseFloat(getComputedStyle(felt).getPropertyValue('--discard-width'));
    for (const [seat, tiles] of rivers.entries()) {
      if (tiles.length !== 27) throw Error('Missing continuation at seat ' + seat);
      const turns = [], offsets = [];
      for (const [index, item] of tiles.entries()) {
        // Both entries in the lower row contain the same camera scale.
        // Taking their ratio recovers the local tilt despite the shear.
        const transform = getComputedStyle(item.tile).transform;
        const matrix = transform === 'none' ? new DOMMatrix() : new DOMMatrix(transform);
        const angle = Math.atan2(matrix.b, matrix.d) * 180 / Math.PI;
        const slot = getComputedStyle(item.tile.parentElement);
        const offset = Math.hypot(parseFloat(slot.left) || 0, parseFloat(slot.top) || 0);
        if (Math.abs(angle) > .8 || offset > .008 * width + .03 ||
            ((!expected || index === declaration) && (angle || offset)))
          throw Error('Excessive or unexpected variation at ' + seat + '/' + index + ': ' + angle + '°, ' + offset + 'px');
        turns.push(angle);
        offsets.push(offset);
        if (!expected) continue;
        item.body = item.points.map(point => point.getBoundingClientRect());
        if (!(separation(item.body, hub) > 0)) throw Error('Discard covers compass at ' + seat + '/' + index);
        for (let other = 0; other < seat; other++) {
          for (const [j, earlier] of rivers[other].entries()) {
            // Keep open felt between the four main rivers. Even when all
            // continuation banks are full, their outer rims must clear.
            const distance = separation(item.body, earlier.body);
            const minimum = index < 18 && j < 18 ? .15 * width : 0;
            if (!(distance > minimum)) throw Error('Riichi ' + declaration + ', ' + seat + '/' + index
              + ' too close to ' + other + '/' + j + ': ' + distance + 'px, expected >' + minimum);
          }
        }
      }
      if (expected && (Math.min(...turns) > -.25 || Math.max(...turns) < .25 || Math.max(...offsets) < .005 * width))
        throw Error('Missing slight variation at seat ' + seat);
    }
    if (!expected) break;
    if (declaration !== -1) continue;
    // The nearer row is wider. Both side rivers converge toward the far
    // player. Measure the pitch, averaging over five steps to absorb tilt.
    const x = (seat, i) => {
      const r = rivers[seat][i].tile.getBoundingClientRect();
      return r.x + r.width / 2;
    };
    const ratio = (x(0, 5) - x(0, 0)) / (x(2, 0) - x(2, 5));
    if (!(ratio > 1.03 && ratio < 1.10)) throw Error('Near/far pitch ratio ' + ratio);
    const table = felt.getBoundingClientRect();
    const wide = [1231, 1440, 1920].includes(Math.round(table.width));
    if (wide) {
      const thirdRow = rivers[2].slice(12, 18).map(r => r.tile.getBoundingClientRect().top);
      const farHand = felt.querySelector('.opponent-hand.seat-2 .concealed .tile-solid').getBoundingClientRect();
      const gap = (Math.min(...thirdRow) - farHand.bottom) / table.height;
      if (!(gap > .015 && gap < .09)) throw Error('Opposite rack clearance ' + gap);
    }
    for (const seat of [1, 3]) {
      if (x(seat, 0) - x(seat, 5) < .12 * width)
        throw Error('Side river does not converge at seat ' + seat);
      const rack = felt.querySelector('.opponent-hand.seat-' + seat + ' .concealed');
      const first = rack.firstElementChild.getBoundingClientRect(), last = rack.lastElementChild.getBoundingClientRect();
      const lean = (first.left - last.left) / (first.top - last.top) * (seat === 1 ? 1 : -1);
      if (!(lean > .105 && lean < .111)) throw Error('Side rack does not converge at seat ' + seat + ': ' + lean);
      // C brings the hands in from the frame. Their exact centres vary
      // with the continuation bank needed for all 27 discards.
      const mid = (first.left + last.right) / 2;
      const inset = Math.min(mid - table.left, table.right - mid) / table.width;
      if (wide && !(inset > .145 && inset < .205)) throw Error('Side rack inset ' + inset);
    }
  }
}

// Check an existing hand across both thresholds, including the former
// 999px discontinuity. A camera flag alone cannot detect an independent
// CSS tilt on the side racks.
async function checkProjection(projected) {
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  const felt = document.querySelector('#felt');
  const wood = getComputedStyle(felt, '::after').backgroundImage.includes('rail-left');
  const panel = felt.querySelector('.compass-ring');
  const tilt = getComputedStyle(panel, '::before').transform;
  const skew = tilt === 'none' ? 0 : new DOMMatrix(tilt).c;
  if (wood !== projected || (Math.abs(skew) > .001) !== projected)
    throw Error('Frame or panel projection at ' + innerWidth + '×' + innerHeight);
  for (const seat of [1, 3]) {
    for (const selector of ['.opponent-hand.seat-' + seat + ' .concealed > *',
      '.river-anchor.seat-' + seat + ' .river-row:first-child .mj-tile']) {
      const tiles = felt.querySelectorAll(selector);
      const a = tiles[0].getBoundingClientRect(), b = tiles[5].getBoundingClientRect();
      const dx = (a.left + a.right - b.left - b.right) / 2;
      if (projected ? !(dx > 1) : !(Math.abs(dx) < .1))
        throw Error(selector + ' at ' + innerWidth + '×' + innerHeight + ' has drift ' + dx);
    }
  }
}

// Resize the live table. Compare the visible gaps on both sides, not
// just the nominal rack offsets, and include the full frame and HUD.
async function tableAtFixedHeight() {
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const felt = document.querySelector('#felt').getBoundingClientRect();
  if (Math.abs(felt.left + felt.right - innerWidth) > 1 || Math.abs(felt.width - 1920) > .1)
    throw Error('Ultrawide viewport stretched or displaced the table at ' + innerWidth + ': ' + [felt.left, felt.width]);
  const bounds = selector => document.querySelector(selector).getBoundingClientRect();
  const gaps = [1, 3].map(seat => {
    const hand = bounds('.opponent-hand.seat-' + seat + ' .concealed');
    const river = bounds('.river-anchor.seat-' + seat + ' .river-row:nth-child(3)');
    return seat === 1 ? hand.left - river.right : river.left - hand.right;
  });
  const hud = ['#game-rail', '#rack', '.dora', '.nameplate.seat-1', '.nameplate.seat-3'];
  return [...gaps, ...hud.flatMap(selector => {
    const box = bounds(selector);
    return [box.left - felt.left, box.width];
  })];
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name.trim()].launch();
    try {
      const page = await browser.newPage();
      await page.goto(server.resolvedUrls.local[0]);
      await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
      for (const [width, height, expected] of [[1231, 715, true], [1440, 900, true], [1920, 1080, true],
        [1024, 768], [1000, 800], [1000, 680, true], [999, 680, true], [900, 620, true],
        [800, 620, true], [799, 620, false], [1180, 580, true], [1253, 523, true],
        [820, 1021, false], [375, 502, false], [568, 320, false], [667, 375, true],
        [844, 390, true], [932, 430, true], [928, 522, true], [720, 480, true]]) {
        await page.setViewportSize({ width, height });
        try { await page.evaluate(checkDesktop, expected); }
        catch (cause) { throw Error(name + ' at ' + width + '×' + height, { cause }); }
        if (width === 1920) {
          const reference = await page.evaluate(tableAtFixedHeight);
          for (const wider of [2560, 3440, 5120]) {
            await page.setViewportSize({ width: wider, height });
            const current = await page.evaluate(tableAtFixedHeight);
            if (current.some((value, i) => Math.abs(value - reference[i]) > 1))
              throw Error(name + ' changed hand gaps or HUD positions at ' + wider + ': ' + current + ' vs ' + reference);
          }
        }
      }
      for (const [width, height, projected] of [[1000, 680, true], [999, 680, true],
        [799, 620, false], [800, 620, true], [800, 600, true], [900, 620, true],
        [1253, 523, true], [667, 375, true], [375, 667, false], [844, 390, true],
        [1440, 900, true], [820, 1021, false]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(checkProjection, projected);
      }
      console.log(name + ' checked desktop perspective, score panel, tile variation and river clearance through 27 discards');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
