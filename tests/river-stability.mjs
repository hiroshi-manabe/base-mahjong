// Track the same physical discard through consecutive table renders.
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

const engines = { chromium, firefox, webkit };
const sizes = [[375, 502], [502, 375], [375, 495], [820, 1021], [621, 720], [1231, 715], [1440, 900], [1280, 720], [900, 780], [768, 1024], [500, 690],
  [390, 844], [320, 568], [375, 515], [844, 390], [568, 320]];

async function checkRivers(resize = false) {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { waitPreviewHTML } = await import('/src/wait-preview.js');
  const { playTableEvent } = await import('/src/table-effects.js');
  const felt = document.querySelector('#felt');
  const rack = document.querySelector('#rack');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  const hand = 'm1 m2 m3 m4 m5 m6 p2 p3 p4 s0 s7 z1 z5'.split(' ');
  const players = ['あなた', '紅狐', '白鶴', '夜梟'].map((name, id) => ({
    id, name, wind: '東南西北'[id], score: 25000, concealedCount: 13,
    riichi: false, discards: [], melds: [],
  }));
  const state = {
    players, hand, turn: 0, phase: 'playing', roundWind: '東', handNumber: 1,
    dora: ['z1'], honba: 0, riichiSticks: 0, remaining: 70, actions: [], waits: [],
  };
  const options = { showHints: true, selected: null };
  let previous = new Map();
  let last;
  let showCalledDiscards = false;

  const aligned = (a, b) => Math.abs(a - b) <= .03;
  function checkRows(seat, faces, perspective) {
    // Work in the discarding player's coordinates, independently of the
    // number and order of row elements used by the layout.
    const se = innerWidth === 375 && [495, 502, 515].includes(innerHeight);
    const ipad = innerWidth === 820 && innerHeight === 1021;
    const side = seat % 2 === 1;
    if (perspective) {
      // Check the physical slots before projection. Compare like columns
      // using the Natural pitch and both neighbours' maximum offsets.
      const w = parseFloat(felt.style.getPropertyValue('--discard-width'));
      const along = .024 * w + .06, across = .06 * w + .06;
      const same = (a, b) => Math.abs(a - b) <= across;
      const bank = side && faces[18] && !same(faces[18].outer, faces[0].outer)
        ? faces[24] && !same(faces[24].outer, faces[0].outer) ? 27 : 24
        : 18;
      const count = (27 - bank) / 3;
      for (const [i, face] of faces.entries()) {
        const col = i < bank ? i % 6 : (i - bank) % count;
        const row = i < bank ? Math.floor(i / 6) : Math.floor((i - bank) / count);
        const label = 'seat ' + seat + ' projected slot ' + i;
        if (!same(face.outer, faces[0].outer + row * 1.42 * w))
          throw Error(label + ' wrong baseline');
        if (col) {
          if (Math.abs(face.start - faces[i-1].end - .065 * w) > along)
            throw Error(label + ' wrong column spacing');
        } else if (Math.abs(face.start - faces[i < bank ? 0 : bank].start) > along)
          throw Error(label + ' staggered start');
        if (i >= bank) {
          const gap = face.start - faces[row * 6 + 5].end;
          if (gap <= 0 || (!col && gap > .57 * w + .06))
            throw Error(label + ' misplaced continuation');
        }
      }
      return;
    }
    const bank = 18;
    const columns = side && (se || ipad) ? 3 : 0;
    let rowStart;
    for (const [i, face] of faces.entries()) {
      const { start, outer, inner, end } = face;
      const prev = faces[i - 1];
      const label = 'Seat ' + seat + ' visible discard ' + (i + 1);
      if (i >= 18) {
        // A new block may reuse earlier baselines, but may never grow left.
        for (let j = 0; j < i; j++) {
          if (aligned(outer, faces[j].outer) && start < faces[j].end - .03)
            throw Error(label + ' went left of or overlapped discard ' + (j + 1));
        }
        if (se && !side) {
          if (!aligned(outer, faces[18].outer) || !aligned(faces[18].start, faces[0].start))
            throw Error(label + ' left the aligned nine-tile fourth row');
        }
        if (i >= bank && columns) {
          const row = Math.floor((i - bank) / columns);
          if (!aligned(outer, faces[6 * row].outer) ||
              ((i - bank) % columns === 0 && !aligned(start, faces[bank].start)))
            throw Error(label + ' misplaced in the right-hand block of ' + columns + ' tiles per row');
        }
      }
      if (i < bank ? i % 6 === 0 : i === bank || !aligned(outer, prev.outer)) {
        if (i > 0 && i < bank) {
          const step = Math.max(end - start, outer - inner);
          const pitch = outer - prev.outer;
          if (!aligned(start, rowStart) || !aligned(pitch, step))
            throw Error(label + ' must start the next aligned row');
        } else if (i >= bank) {
          if (start < rowStart - .03) throw Error(label + ' starts a block on the left');
          // A new row must align with the row above it, or start an
          // independent block to the right of the preceding rows.
          const earlier = faces.slice(0, i);
          if (!aligned(start, rowStart) && earlier.some(f => f.end > start + .03))
            throw Error(label + ' has a staggered starting edge');
          const distance = Math.min(...earlier.map(f => Math.hypot(
            Math.max(0, start - f.end, f.start - end), Math.max(0, inner - f.outer, f.inner - outer))));
          // Allow the bank separator and unused sideways-riichi reserve.
          const flush = se && seat === 2 && i === 18 && end - start < outer - inner;
          if (distance > (flush ? 0 : Math.min(end - start, outer - inner) * .6) + .03)
            throw Error(label + ' detached from earlier tiles by ' + distance + 'px');
        }
        rowStart = start;
      } else {
        if (!aligned(outer, prev.outer) || !aligned(start, prev.end))
          throw Error(label + ' has an unexpected gap after the previous tile');
      }
    }
  }

  function checkPositions() {
    const current = new Map();
    // Check slot order, seams and dimensions in the table plane. Compare
    // stability using the real projected, individually rotated discards.
    // desktop-layout.mjs also checks the projected corners for collisions.
    const perspective = felt.hasAttribute('data-perspective');
    const board = felt.getBoundingClientRect();
    const occupied = players.every(p => p.discards.length === 27) ? [felt.querySelector('.compass').getBoundingClientRect()] : null;
    for (const player of players) {
      const discards = player.discards.map((discard, i) => ({ ...discard, i })).filter(d => showCalledDiscards || !d.called);
      const nodes = felt.querySelectorAll('.river-anchor.seat-' + player.id + ' .mj-tile');
      if (nodes.length !== discards.length) throw Error('Visible discard count changed');
      let uprightSize;
      const faces = [];
      nodes.forEach((tile, i) => {
        const d = discards[i];
        if (tile.dataset.face !== d.tile) throw Error('Discard order changed');
        // Only the reflection inside the face can animate once a discard settles.
        if (tile.getAnimations({ subtree: true }).some(a =>
          a.animationName !== 'dora-sweep' || !tile.classList.contains('hand-dora')))
          throw Error('Discard has a moving effect');
        const key = player.id + '/' + d.i;
        if (showCalledDiscards) {
          if (tile.classList.contains('called-discard') !== !!d.called || tile.classList.contains('tsumogiri') !== !!d.tsumogiri)
            throw Error('Seat/discard ' + key + ' has incorrect call or tsumogiri markers');
          if (tile.classList.contains('mj-tile--sideways') !== !!d.riichi)
            throw Error('Only the original declaration should be sideways at ' + key);
          const latest = !d.called && last?.player === player.id && d.i === player.discards.length - 1;
          if (tile.classList.contains('latest-tile') !== latest)
            throw Error('Seat/discard ' + key + ' has incorrect latest-discard highlight');
        }
        const screen = tile.getBoundingClientRect();
        if (!screen.width || screen.left < board.left - 1 || screen.top < board.top - 1
          || screen.right > board.right + 1 || screen.bottom > board.bottom + 1)
          throw Error('Seat/discard ' + key + ' lies outside the table');
        // Measure the outer edge in the seat's own frame. A sideways riichi
        // tile is wider and shorter but shares the other tiles' baseline.
        // Undo the shared 24° projection to check integer slots and gaps.
        const rect = perspective ? tile.parentElement.getBoundingClientRect() : screen;
        const scale = perspective ? 1 : Math.cos(24 * Math.PI / 180);
        const start = [rect.left, -rect.bottom / scale, -rect.right, rect.top / scale][player.id];
        const outer = [rect.bottom / scale, rect.right, -rect.top / scale, -rect.left][player.id];
        if (!perspective && [rect.width, rect.height / scale].some(n => Math.abs(n - Math.round(n)) > .03))
          throw Error('Seat/discard ' + key + ' has fractional tile dimensions');
        const length = player.id % 2 ? rect.height / scale : rect.width;
        const depth = player.id % 2 ? rect.width : rect.height / scale;
        faces.push({ start, end: start + length, outer, inner: outer - depth });
        if (occupied) {
          if (occupied.some(r => Math.min(r.right, rect.right) - Math.max(r.left, rect.left) > .03 &&
              Math.min(r.bottom, rect.bottom) - Math.max(r.top, rect.top) > .03))
            throw Error('Seat/discard ' + key + ' overlaps a river face or score display');
          occupied.push(rect);
        }
        if (!tile.classList.contains('mj-tile--sideways')) {
          if (uprightSize && (Math.abs(rect.width - uprightSize.width) > .03 || Math.abs(rect.height - uprightSize.height) > .03))
            throw Error('Seat/discard ' + key + ' has a different tile size in its continuation bank');
          uprightSize = rect;
        }
        const coordinates = [screen.left, screen.top, screen.width, screen.height];
        if (perspective) {
          const matrix = new DOMMatrix(getComputedStyle(tile).transform);
          coordinates.push(Math.atan2(matrix.b, matrix.d) * 180 / Math.PI);
        }
        if (previous.has(key)) {
          const before = previous.get(key);
          if (coordinates.some((v, n) => Math.abs(v - before[n]) > 0.03))
            throw Error('Seat/discard ' + key + ' moved from ' + before + ' to ' + coordinates
              + ' on ' + state.event.type + ' by seat ' + state.event.player);
        }
        current.set(key, coordinates);
      });
      checkRows(player.id, faces, perspective);
    }
    previous = current;
  }
  function render(type, player) {
    state.event = { type, player };
    state.turn = player;
    felt.innerHTML = feltHTML(state, last, { showCalledDiscards });
    rack.innerHTML = rackHTML(state, options);
    playTableEvent(state);
    checkPositions();
  }
  function discard(player, tile, riichi = false, tsumogiri = false) {
    players[player].discards.push({ tile, riichi, tsumogiri });
    if (riichi) players[player].riichi = true;
    last = { player };
    render(riichi ? 'riichi' : 'discard', player);
    if (riichi && !felt.querySelector('.river-anchor.seat-' + player + ' .latest-tile.mj-tile--sideways'))
      throw Error('Riichi declaration must be sideways');
  }

  if (resize) {
    // Leave all slots on the table while the viewport changes. Do not
    // rebuild the river from state after the first render.
    showCalledDiscards = true;
    for (const p of players) {
      p.discards = Array.from({ length: 27 }, (_, i) => ({
        tile: hand[(i + p.id) % hand.length], riichi: i === 20, called: i === 18,
      }));
    }
    render('discard', 2);
    window.checkAfterResize = async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      previous.clear();
      checkPositions();
    };
    return;
  }

  // Each seat declares on the first slot of a different row. Replacing the
  // latest marker and adding the next upright tile must leave that slot still.
  const declarations = [0, 6, 12, 18];
  for (let i = 0; i < 27; i++) {
    for (let seat = 0; seat < 4; seat++) {
      state.remaining = Math.max(0, state.remaining - 1);
      discard(seat, seat === 2 && i === 18 ? 's3' : hand[(i + seat) % hand.length], i === declarations[seat]);
    }
  }

  // A late sideways tile shares the same extra space as an early one.
  // Placing it must not shift the existing continuation back or forth.
  if (felt.hasAttribute('data-perspective')) {
    previous.clear();
    for (const p of players) {
      p.riichi = false;
      p.discards.length = 25;
      for (const d of p.discards) d.riichi = false;
    }
    render('discard', 2);
    for (const seat of [0, 1, 2, 3]) {
      discard(seat, 's4');
      discard(seat, 's5', true);
    }
  }

  // Cover the first and last slot in each three-tile continuation
  // with all 27 slots visible, including the called declaration.
  showCalledDiscards = true;
  for (const index of [18, 20, 21, 23, 24, 26]) {
    previous.clear();
    for (const player of players)
      player.discards.forEach((d, i) => { d.called = d.riichi = i === index; });
    render('discard', 2);
  }

  // Keep the declaration in slot six after a pon. The next tsumogiri
  // starts row two and stays upright even when it too is called.
  state.remaining = 46;
  previous.clear();
  for (const p of players) {
    p.discards = ['z4', 'm9', 'p1', 's8', 'm4'].map(tile => ({ tile }));
    p.riichi = false;
  }
  for (const p of players) {
    discard(p.id, 'z1', true);
    p.discards.at(-1).called = true;
    render('pon', (p.id + 1) % 4);
    discard(p.id, 'm2', false, true);
    p.discards.at(-1).called = true;
    render('chi', (p.id + 1) % 4);
    discard(p.id, 's7', false, true);
  }
  showCalledDiscards = false;

  previous.clear();
  for (const player of players) { player.discards = []; player.riichi = false; }
  for (let i = 0; i < 6; i++) {
    for (const p of players) p.discards.push({ tile: hand[(i + p.id) % hand.length] });
  }
  state.remaining = 35;
  state.actions = [{ type: 'chi', id: 'chi1', label: 'チー', tiles: ['m1', 'm2', 'm3'] },
    { type: 'chi', id: 'chi2', label: 'チー', tiles: ['m2', 'm3', 'm4'] },
    { type: 'pass', id: 'pass', label: '見送り' }];
  discard(3, 'm2', true);
  players[3].discards.at(-1).called = true;
  players[0].melds.push({ tiles: ['m1', 'm2', 'm3'], from: 3, calledIndex: 1 });
  state.hand = hand.slice(2);
  state.actions = [{ type: 'discard', id: 'drop', tile: state.hand[0] }];
  state.waits = ['z1', 'z2', 'z3'];
  options.selected = 0;
  render('chi', 0);
  const preview = rack.querySelector('#wait-preview');
  const before = rack.querySelector('.hand').getBoundingClientRect();
  function checkPreview(tiles, furiten = false, showScores = true) {
    const scores = tiles.split(' ').map((tile, i) => ({
      tile, remaining: i ? 3 : 0, ron: 64000, tsumo: 64000, payments: [16000, 32000],
    }));
    preview.innerHTML = waitPreviewHTML({ waits: scores, scores, furiten },
      { code: 'p0', self: { wind: '南' }, showScores });
    preview.hidden = false;
    const panel = preview.getBoundingClientRect();
    const after = rack.querySelector('.hand').getBoundingClientRect();
    if (before.x !== after.x || before.y !== after.y) throw Error('Wait preview displaced the hand');
    if (panel.top < felt.getBoundingClientRect().top - 1 || panel.bottom > rack.getBoundingClientRect().top
        || panel.left < 0 || panel.right > innerWidth || !panel.height) throw Error('Wait preview outside felt');
    for (const el of [preview, ...preview.querySelectorAll('th, td')]) {
      if (el.scrollWidth > el.clientWidth + 1)
        throw Error('Clipped ' + el.tagName + ' ' + el.scrollWidth + '/' + el.clientWidth + ' ' + el.innerText);
    }
    if (preview.querySelectorAll('[data-face]').length !== scores.length || !preview.querySelector('.exhausted'))
      throw Error('Missing wait in preview');
    if (showScores !== !!preview.querySelector('table')) throw Error('Score preference ignored');
    if (showScores && furiten && (preview.textContent.includes('64,000') ||
        !preview.textContent.includes('フリテン') || !preview.textContent.includes('16,000 / 32,000')))
      throw Error('Furiten must block all ron scores and preserve tsumo payments');
    checkPositions();
  }
  checkPreview('s2 s5 s0');
  checkPreview('s2 s5 s0', true);
  checkPreview('m1 m9 p1 p9 s1 s9 z1 z2 z3 z4 z5 z6 z7');
  checkPreview('s2 s5', false, false);
  state.remaining--;
  state.drawn = 'm9';
  state.actions = [];
  render('draw', 3);
  discard(3, 'm9');
  if (!felt.querySelector('.river-anchor.seat-3 .latest-tile.mj-tile--sideways'))
    throw Error('The next discard must inherit a called riichi declaration');
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  checkPositions();
  // A called tile does not count towards the six visible tiles per row.
  for (let i = 0; i < 6; i++) discard(3, 'p' + (i + 1));
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await engines[name.trim()].launch();
    try {
      const page = await browser.newPage({ reducedMotion: 'no-preference' });
      await page.goto(server.resolvedUrls.local[0]);
      await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        try { await page.evaluate(checkRivers); }
        catch (cause) { throw Error(name + ' at ' + width + '×' + height, { cause }); }
      }
      await page.evaluate(checkRivers, true);
      for (const [width, height] of [[375, 502], [1231, 715], [1000, 680], [1024, 768], [1000, 800], [820, 1021], [375, 515]]) {
        await page.setViewportSize({ width, height });
        try { await page.evaluate(() => window.checkAfterResize()); }
        catch (cause) { throw Error(name + ' after resize to ' + width + '×' + height, { cause }); }
      }
      console.log(name + ' kept all four rivers ordered to the right through 27 discards, calls, riichi and resize at ' + sizes.length + ' viewport sizes');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
