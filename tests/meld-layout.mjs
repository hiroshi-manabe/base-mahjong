// Check both call notation and the rendered, caller-relative table geometry.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

const cases = [
  ['m40-6', ['m0*', 'm4', 'm6']],
  ['z777-', ['z7*', 'z7', 'z7']],
  ['z555=', ['z5', 'z5*', 'z5']],
  ['p550=', ['p5', 'p0*', 'p5']],
  ['z111+', ['z1', 'z1', 'z1*']],
  ['s0555', ['_', 's0', 's5', '_']],
  ['z6666=', ['z6', 'z6*', 'z6', 'z6']],
  ['p555+0', ['p5', 'p5', 'p5*', 'p0*']],
];

async function mount() {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { meldInfo } = await import('/src/engine/presentation.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  window.renderMelds = (code, tenpai = null, dora = ['z5']) => {
    const calls = Array.isArray(code) ? code : [code];
    const count = 13 - 3 * calls.length;
    const players = ['あなた', '紅狐', '白鶴', '夜梟'].map((name, id) => ({
      id, name, wind: '東南西北'[id], score: 25000, concealedCount: count, discards: [],
      melds: calls.map(call => meldInfo(call, id)),
    }));
    // Use unmarked faces to sample the body at each orientation.
    const blank = code === 'z555=';
    if (blank) {
      for (const player of players)
        player.discards = Array.from({ length: 7 }, (_, i) => ({ tile: 'z5', riichi: i === 6 }));
    }
    const hand = count === 4 ? ['p6','p7','p8','p9'] : ['m2','m3','m4','p2','p3','p4','s2','s3','s4','z5'];
    const state = {
      players, hand: blank ? Array(count).fill('z5') : hand.slice(0, count),
      turn: 0, roundWind: '東', handNumber: 2, remaining: 24, dora,
      honba: 0, riichiSticks: 0, phase: 'playing', actions: [],
    };
    if (tenpai) {
      state.phase = 'result';
      state.remaining = 0;
      state.result = { title: '流局', deltas: [0, 0, 0, 0], revealed: tenpai.map(id => ({ id, hand: state.hand })) };
    }
    const options = { showHints: false, announced: tenpai ? 4 : 0, drawSettled: !!tenpai };
    document.querySelector('#felt').innerHTML = feltHTML(state, null, options);
    document.querySelector('#rack').innerHTML = rackHTML(state, options);
  };
}

// Sample inside the unmarked back, away from the rim, cast shadow and
// highlights. The soft reflection should survive in each atlas.
async function checkBacks() {
  // The B2 contact bevel darkens at both ends. The wash across the
  // broad face only becomes asymmetric beyond the shared edge.
  const rack = new Image();
  rack.src = (await import('/src/art/desktop-melds.png?inline')).default;
  await rack.decode();
  const strip = document.createElement('canvas').getContext('2d');
  const cell = rack.width / 3;
  strip.drawImage(rack, -cell, -Math.floor(cell * 2.68));
  const line = strip.getImageData(0, 0, cell, 1).data;
  for (let x = 5; x < 16; x++) {
    const left = line[x * 4], right = line[(cell - 1 - x) * 4];
    if (left < 90 || left > 175 || left < line[(x - 1) * 4] || Math.abs(left - right) > (x < 12 ? 1 : 3))
      throw Error('Uneven standing bevel at ' + x + ': ' + left + ' / ' + right);
  }
  if (line[5 * 4] > 105 || line[15 * 4] < 165) throw Error('Missing dark contact at the standing joint');

  // Check the narrow shoulder highlight and the broader reflection below
  // it independently. This strip is the far rack at the desktop pitch.
  strip.canvas.height = cell;
  strip.drawImage(rack, -cell, -2 * cell);
  const green = v => strip.getImageData(cell / 2, v * cell, 1, 1).data[1];
  const peak = Math.max(...[.45, .46, .47, .48, .49].map(green));
  if (green(.2) < 232 || peak < 190 || peak - green(.4) < 40 ||
      green(.57) - green(.75) < 17 || green(.75) - green(.93) < 7)
    throw Error('Missing shoulder or diffuse reflection on the far rack');
  // The end facing the player is visible on the last tile of a side
  // rack. It should be brighter than a joint on both sides of the band.
  strip.drawImage(rack, 0, -2 * cell);
  const end = v => strip.getImageData(.8 * cell, v * cell, 1, 1).data;
  const bamboo = end(.3), ivory = end(.6);
  if (bamboo[0] < 130 || bamboo[0] - bamboo[1] < 33 || ivory[1] < 155 || ivory[2] < 145)
    throw Error('Exposed side rack end has contact shading');

  const sheets = [
    [(await import('/src/art/table-tiles.png?inline')).default, 5, 5, 4, 1],
    [(await import('/src/art/desktop-melds.png?inline')).default, 3, 3, 2, 1],
    [(await import('/src/art/reading-tiles.png?inline')).default, 4, 1, 2, 0],
    [(await import('/src/art/winning-tiles.png?inline')).default, 8, 3, 3, 2],
  ];
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  for (const [source, cols, rows, col, row] of sheets) {
    const img = new Image();
    img.src = source;
    await img.decode();
    const w = img.width / cols, h = img.height / rows;
    ctx.canvas.width = w;
    ctx.canvas.height = h;
    ctx.drawImage(img, -col * w, -row * h);
    const sample = v => ctx.getImageData(w / 2, h * v, 1, 1).data;
    const a = sample(.16), b = sample(.55);
    if (![a, b].every(([r, g, blue, alpha]) => alpha === 255 && r > g + 30 && g > blue + 35) ||
        b[1] - a[1] < 5 || b[1] - a[1] > 25)
      throw Error('Unexpected bamboo finish in ' + cols + ' columns: ' + a + ' / ' + b);
  }
}

// The moving poses now carry the final bamboo and ivory light directly.
// The last moving frame must approach the same finish as the landing.
async function checkRevealFinish() {
  const { steps, views } = await import('/src/reveal-geometry.js');
  const sheet = new Image();
  sheet.src = (await import('/src/art/reveal.webp?inline')).default;
  await sheet.decode();
  const size = sheet.width / (steps + 1);
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ctx.canvas.width = sheet.width;
  ctx.canvas.height = sheet.height;
  ctx.drawImage(sheet, 0, 0);
  for (let row = 0; row < views.length * 2; row++) {
    const sample = i => ctx.getImageData((i + .5) * size, (row + .5) * size, 1, 1).data;
    const last = sample(steps - 1), landed = sample(steps);
    const [r, g, b, alpha] = last;
    const lit = row % 2 ? r > 170 && r < 200 && r - g > 45 && g - b > 57
      : r > 215 && r < 230 && Math.abs(r - g) < 6 && g - b > 9;
    if (!lit || alpha !== 255 || last.some((value, i) => Math.abs(landed[i] - value) > 8))
      throw Error('Reveal finish changed on landing in row ' + row + ': ' + last + ' / ' + landed);
  }
}

// Check the source pixels even on browsers that never sample the gutters.
async function checkTileGutters() {
  const img = new Image();
  img.src = (await import('/src/art/table-tiles.png?inline')).default;
  await img.decode();
  const cell = img.width / 5, gutter = 4;
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.canvas.width = img.width;
  ctx.canvas.height = cell;
  ctx.drawImage(img, 0, -cell); // 24° row
  const rgba = ctx.getImageData(0, 0, img.width, cell).data;
  const pixels = new Uint32Array(rgba.buffer);
  for (const col of [2, 3]) {
    for (const [x, step] of [[gutter, -1], [cell - gutter - 1, 1]]) {
      for (let y = 0; y < cell; y++) {
        const edge = y * img.width + col * cell + x;
        const opaque = rgba[edge * 4 + 3] === 255;
        if (y === cell / 2 && !opaque) throw Error('Missing tile edge in column ' + col);
        for (let i = 1; i <= gutter; i++) {
          if (pixels[edge + i * step] !== (opaque ? pixels[edge] : 0))
            throw Error('Incorrect side padding at column ' + col + ', edge ' + x + ', row ' + y);
        }
      }
    }
  }
}

async function checkRedKan() {
  const { meldInfo } = await import('/src/engine/presentation.js');
  const { meldHTML } = await import('/src/table.js');
  const group = document.createElement('div');
  for (const suit of 'mps') for (let owner = 0; owner < 4; owner++) {
    for (const ranks of ['0555', '5055', '5505', '5550']) {
      const meld = meldInfo(suit + ranks, owner);
      for (const [onTable, size] of [[true, 'mini'], [false, 'mini'], [false, 'hand']]) {
        group.innerHTML = meldHTML(meld, owner, size, { onTable, bonuses: [] });
        const faces = [...group.querySelectorAll('.mj-tile')].map(tile => tile.dataset.face || '_');
        if (faces.join() !== ['_', suit + '0', suit + '5', '_'].join())
          throw Error('Concealed kan hid a red five: ' + [suit, ranks, owner, onTable, size, faces]);
      }
    }
  }
}

function checkDora() {
  // Reveal a new indicator after an added kan. The red tile is on top.
  for (const indicators of [['z1'], ['z1', 'p4'], ['z1', 'p4', 'p4']]) {
    window.renderMelds(['p555+0', 's0555'], [0, 1, 2], indicators);
    for (const rack of document.querySelectorAll('.rack-pieces, .opponent-hand')) {
      for (const tile of rack.querySelectorAll('.meld .mj-tile')) {
        const code = tile.dataset.face;
        const count = Number(code?.endsWith('0')) + (code?.startsWith('p') ? indicators.length - 1 : 0);
        if (tile.matches('.hand-dora') !== !!count || tile.matches('.multi-dora') !== (count > 1) ||
            (count && !tile.ariaLabel.endsWith('ドラ' + count)))
          throw Error('Incorrect meld dora on ' + code + ' with ' + indicators);
      }
    }
  }
  window.renderMelds('z555=', [0, 1, 2], ['z7']);
  for (const rack of document.querySelectorAll('.rack-pieces, .opponent-hand')) {
    const hand = rack.querySelector('.laid-hand');
    const hidden = rack.matches('.seat-3');
    if (hand.querySelectorAll('.hand-dora').length !== (hidden ? 0 : 10) ||
        rack.querySelectorAll('.meld .hand-dora').length !== 3)
      throw Error('White dragon highlight or hidden hand incorrect');
  }
  if (document.querySelectorAll('.river .hand-dora').length !== 28 ||
      document.querySelector('.dora-line .hand-dora'))
    throw Error('White dragon missing from rivers or indicator highlighted');
}

async function checkDrawSizes({ calls, tenpai }) {
  const { layDownHand } = await import('/src/reveal.js');
  const { pose, revealTime, steps, views } = await import('/src/reveal-geometry.js');
  const racks = () => [0, 1, 2, 3].map(id => document.querySelector(id ? '.opponent-hand.seat-' + id : '.rack-pieces'));
  const melds = rack => [...rack.querySelectorAll('.meld .meld-piece')];
  const elevation = tile => parseFloat(getComputedStyle(tile).getPropertyValue('--test-elevation'));
  function size(tile) {
    const face = tile.querySelector('.mj-tile__face').getBoundingClientRect();
    const body = tile.querySelector('.tile-solid').getBoundingClientRect();
    return [tile.offsetWidth, tile.offsetHeight, elevation(tile), face.width, face.height, body.width, body.height];
  }
  window.renderMelds(calls);
  const before = racks().map(rack => melds(rack).map(size));
  const backs = racks().map(rack => {
    const tile = rack.querySelector('.mj-tile--back');
    return tile && [tile.offsetWidth, parseFloat(getComputedStyle(tile).height), elevation(tile)];
  });
  const standing = document.querySelector('#rack .hand');
  const concealed = racks().map(r => r.querySelector('.concealed'));
  const bounds = (node, selector) => [...node.querySelectorAll(selector)].map(el => el.getBoundingClientRect());
  const prior = concealed.map((r, i) => i ? bounds(r, '.tile-solid') : bounds(standing, '.mj-tile__face'));
  const playingWidth = standing.querySelector('.mj-tile').offsetWidth;
  const playerMelds = () => [...document.querySelectorAll('.own-melds .tile-solid')].map(tile => tile.getBoundingClientRect());
  const placed = playerMelds();
  window.renderMelds(calls, tenpai);
  let opponent;
  racks().forEach((rack, seat) => {
    const label = innerWidth + '×' + innerHeight + ' seat ' + seat + ' ' + calls;
    const hand = [...rack.querySelectorAll('.laid-hand .meld-piece')];
    if (hand.length !== 13 - 3 * calls.length || hand.some(tile => tile.matches('.face-down') === tenpai.includes(seat)))
      throw Error(label + ' missing or incorrectly revealed hand');
    function same(actual, expected, why) {
      if (!expected.every((value, i) => Math.abs(actual[i] - value) <= .1))
        throw Error(label + ' ' + why + ': ' + actual + ' vs ' + expected);
    }
    const standard = size(hand[0]);
    if (seat) {
      // Measure the projected lift, including diagonal racks. The short
      // edge runs vertically on side seats unless the tile was called.
      for (const piece of [...hand, ...melds(rack)]) {
        const foot = piece.getBoundingClientRect();
        const face = piece.querySelector('.mj-tile__face').getBoundingClientRect();
        const lift = foot.y + foot.height / 2 - face.y - face.height / 2;
        const vertical = seat === 2 ? piece.offsetHeight : piece.offsetWidth;
        const expected = document.querySelector('#felt[data-perspective]')
          ? standard[0] * .34444
          : standard[0] * .72 * Math.tan(24 * Math.PI / 180) * face.height / vertical;
        if (Math.abs(lift - expected) > .25)
          throw Error(label + ' projected thickness ' + lift + ' expected ' + expected);
      }
      // Other players share physical dimensions. Their projected rectangles
      // differ with the viewing angle. Our own rack uses larger touch targets.
      opponent ??= standard.slice(0, 3);
      same(standard.slice(0, 3), opponent, 'opponent laid dimensions');
      same(backs[seat], backs[1], 'opponent standing dimensions');
      same([standard[0], standard[2], standard[1]], backs[seat], 'dimensions changed at reveal');
      // In these two reference layouts, a chi, a pon and an added kan
      // should still fit beside the revealed hand at the target scale.
      const target = innerWidth === 375 && innerHeight === 515 ? 19
        : innerWidth === 1230 && innerHeight === 716 ? 25 : 0;
      if (target && (standard[0] < target || [...rack.children].some(group => group.offsetTop !== 0)))
        throw Error(label + ' shrank or wrapped a regular hand');
    }
    for (const tile of hand) same(size(tile), standard, 'uneven hand sizes');
    const exposed = melds(rack);
    if (!exposed.length || exposed.length !== before[seat].length) throw Error(label + ' missing meld');
    exposed.forEach((tile, i) => {
      const actual = size(tile);
      same(actual, before[seat][i], 'meld resized at draw');
      // Foreshortening follows the table, so swap the axes of a called tile
      // in the rack plane only. Upright tiles must also match after projection.
      if (!seat) return; // The player's larger hand retains its playing size.
      if (tile.matches('.sideways')) same(actual.slice(0, 3), [standard[1], standard[0], standard[2]], 'sideways footprint');
      else same(actual, standard, 'hand and meld sizes');
    });
  });

  // Our larger tap targets must turn from their playing size without a jump.
  const laid = document.querySelector('#rack .laid-hand');
  const width = () => laid.firstElementChild.getBoundingClientRect().width;
  if (Math.abs(width() - playingWidth) > .1)
    throw Error(innerWidth + 'px: settled hand changed from ' + playingWidth + ' to ' + width());
  const settled = racks().map(r => bounds(r, '.laid-hand .tile-solid'));
  layDownHand(standing, laid);
  const [turn] = laid.getAnimations();
  turn.pause();
  const checkTurn = fraction => {
    turn.currentTime = turn.effect.getTiming().duration * fraction;
    if (Math.abs(width() - playingWidth) > .1)
      throw Error(innerWidth + 'px: hand resized during reveal at ' + fraction);
    const now = playerMelds();
    if (now.length !== placed.length || placed.some((tile, i) =>
      Math.abs(tile.left - now[i].left) > .1 || Math.abs(tile.top - now[i].top) > .1))
      throw Error(innerWidth + 'px: player meld moved during reveal at ' + fraction);
  };
  checkTurn(0);
  const start = laid.firstElementChild;
  const ink = start.querySelector('.turn-start .mj-tile__face');
  if (!ink?.querySelector('svg') || ink.getBoundingClientRect().height < 1.2 * playingWidth)
    throw Error('Did not start with the player’s standing face');
  const top = ink.getBoundingClientRect().top - ink.parentElement.getBoundingClientRect().top;
  if (Math.abs(top / ink.parentElement.getBoundingClientRect().height - .17) > .01)
    throw Error('Standing crown missing');
  for (const [seat, rack] of racks().entries()) {
    const row = rack.querySelector('.laid-hand');
    const motion = seat ? layDownHand(concealed[seat], row, seat) : turn;
    motion.pause();
    const keyframes = motion.effect.getKeyframes();
    const visible = (node, pseudo) => getComputedStyle(node, pseudo).visibility === 'visible';
    const slot = row.firstElementChild;
    // Seeking to Firefox's reported 264.999… ms selects the preceding pose.
    const duration = 265;
    if (Math.abs(motion.effect.getTiming().duration - duration) > .001 || keyframes.length !== steps + 1)
      throw Error('Unexpected reveal duration or extra slide at seat ' + seat);
    for (const end of [false, true]) {
      motion.currentTime = end ? duration : 0;
      const expected = end ? settled[seat] : prior[seat];
      const actual = bounds(row, end ? '.meld-piece > .tile-solid' :
        seat ? '.turn-start .tile-solid' : '.turn-start .mj-tile__face');
      if (actual.length !== expected.length) throw Error('Changed tile count at reveal');
      actual.forEach((rect, index) => {
        for (const edge of ['left', 'right', 'top', 'bottom']) {
          const delta = rect[edge] - expected[index][edge];
          if (Math.abs(delta) > .6)
            throw Error(`${innerWidth} seat ${seat} end=${end} tile ${index} ${edge} shifted by ${delta}`);
        }
      });
      const upright = slot.querySelector('.turn-start');
      if (visible(upright) === end || visible(slot.querySelector('.tile-solid')) !== end ||
          visible(slot, '::before') || !upright.querySelector(seat ? '.mj-tile--back' : '.hand-tile'))
        throw Error('Wrong endpoint layer at seat ' + seat);
    }
    const view = views[(document.querySelector('#felt[data-perspective]') ? 3 : 0) +
      (seat === 0 ? 0 : seat === 2 ? 1 : 2)];
    const down = !tenpai.includes(seat);
    const w = slot.offsetWidth;
    const drop = parseFloat(row.style.getPropertyValue('--standing-drop')) / w;
    if (view === 'desktopFar') {
      const back = slot.querySelector('.turn-start .tile-solid');
      if (Math.abs(parseFloat(getComputedStyle(back, '::before').width) - back.offsetWidth) > .6)
        throw Error('Standing crown extends past the far tile');
    }
    for (const i of [1, 6, 12, 15, 16, 18, steps - 1, steps]) {
      const ms = keyframes[i].offset * duration;
      if (Math.abs(ms - revealTime(i)) > .01) throw Error('Wrong landing timing at step ' + i);
      motion.currentTime = ms;
      const style = getComputedStyle(slot, '::before');
      if (style.backgroundImage === 'none' || style.opacity !== '1') throw Error('Missing reveal sprite');
      const p = pose(view, down, i, drop);
      const pos = key => parseFloat(getComputedStyle(row).getPropertyValue(key));
      if (Math.abs(pos('--body-column') - i * 100 / steps) > .01 ||
          Math.abs(pos('--body-y') - p.center * w) > .05 || Math.abs(pos('--ink-y') - p.face * w) > .05)
        throw Error('Wrong pose at ' + view + ', seat ' + seat + ', step ' + i);
      const face = row.querySelector('.turn-ink');
      const scale = face ? new DOMMatrix(getComputedStyle(face).transform).d : 0;
      if (i === steps && (down ? scale > .01 : scale < .5))
        throw Error('Incorrect final face at seat ' + seat);
    }
    motion.currentTime = duration - 1;
    if (!visible(slot, '::before') || visible(slot.querySelector('.tile-solid')) ||
        getComputedStyle(slot, '::before').filter !== 'none')
      throw Error('Missing last moving pose or duplicated shading at seat ' + seat);
    if (seat && !tenpai.includes(seat) && row.querySelector('svg')) throw Error('Exposed noten hand');
    if (seat) motion.finish();
  }
  checkTurn(.5);
  checkTurn(.75);
  checkTurn(1);
  turn.finish();
}

function inspect() {
  function center(element) {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  }
  return [0, 1, 2, 3].map(id => {
    const group = document.querySelector(id ? '.rack-anchor.seat-' + id + ' .meld' : '.own-melds .meld');
    const stones = [...group.querySelectorAll('.meld-piece')];
    const faces = stones.map(stone => stone.querySelector('.mj-tile'));
    const codes = faces.map(face => (face.dataset.face || '_') + (face.matches('.mj-tile--sideways') ? '*' : ''));
    const raised = stones.every((stone, i) => center(stone).y > center(faces[i]).y + 1);
    const visible = faces.every(face => {
      const { x, y } = center(face);
      return document.elementFromPoint(x, y)?.closest('.mj-tile') === face;
    });
    const calledArtwork = stones.filter(stone => stone.matches('.sideways')).every(stone => {
      const glyph = stone.querySelector('svg');
      const { width, height } = getComputedStyle(stone);
      return parseFloat(width) > parseFloat(height) * 1.29
        && (!glyph || new DOMMatrix(getComputedStyle(glyph).transform).b < -.99);
    });
    const pair = group.querySelector('.stacked-kan');
    let kanDirection = true;
    if (pair) {
      const [called, added] = [...pair.querySelectorAll('.mj-tile')].map(center);
      kanDirection = [added.y < called.y, added.x < called.x, added.y > called.y, added.x > called.x][id];
    }
    return { codes, raised, visible, calledArtwork, kanDirection };
  });
}

// A visible DOM box alone doesn't guarantee that WebKit painted the side of a tile.
async function inspectTileBodies({ png, angled, meldCount }) {
  const image = new Image();
  image.src = 'data:image/png;base64,' + png;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const scale = image.width / innerWidth;
  function center(element) {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2, width, height };
  }
  function checkPaint({ x, y }, label, matches) {
    const [r, g, b] = ctx.getImageData(Math.floor(x * scale), Math.floor(y * scale), 1, 1).data;
    if (!matches(r, g, b)) throw Error(label + ' missing at ' + [x, y] + ', RGB ' + [r, g, b]);
  }
  if (meldCount) {
    // A projecting rim ignores pointer events. Sample the painted face near
    // its edges as well as the centre, leaving room for skew and round corners.
    const marker = (r, g, b) => r > 175 && g < 100 && b > 175;
    for (const seat of [0, 1, 2, 3]) {
      const rack = document.querySelector(seat ? '.opponent-hand.seat-' + seat : '.own-melds');
      if (rack.querySelectorAll('.meld').length !== meldCount) throw Error('Missing meld at seat ' + seat);
      for (const tile of rack.querySelectorAll('.meld .mj-tile')) {
        const face = center(tile);
        const label = innerWidth + 'px seat ' + seat + ' ' + (tile.dataset.face || '_');
        for (const dx of [-.3, 0, .3]) for (const dy of [-.3, 0, .3]) {
          checkPaint({ x: face.x + dx * face.width, y: face.y + dy * face.height }, label, marker);
        }
      }
    }
    return;
  }
  // Walk across the bend, including the pixels where separate planes used
  // to leave a dark line. Blank white dragons keep ink out of the sample.
  function checkBend(from, to, label, matches) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const steps = Math.ceil(2 * Math.hypot(dx, dy));
    for (let i = 0; i <= steps; i++) {
      checkPaint({ x: from.x + dx * i / steps, y: from.y + dy * i / steps }, label, matches);
    }
  }
  const ivory = (r, g, b) => r > 150 && g > 135 && b > 103;
  // The desktop wall is cooler and darker than the standing ivory.
  const laidIvory = (r, g, b) => r > 120 && g > 120 && b > 110 && Math.abs(r - g) < 16;
  const perspective = document.querySelector('#felt[data-perspective]');
  // Check both the hue and the brightness of unhighlighted bamboo.
  const amber = (r, g, b) => r >= 125 && r <= 207 && r - g > 26 && g - b > 27;
  // A uniform flex gap still painted a double-width seam after tile five.
  // Scan between the first and last centres, so no outside shadows count.
  function checkRow(selector, count, offset = 0, touching = false) {
    const tiles = [...document.querySelectorAll(selector)].map(center).sort((a, b) => a.x - b.x);
    if (tiles.length !== count) throw Error('Incomplete row ' + selector);
    const { x, y, height } = tiles[0];
    const pitch = (tiles[1].x - x) * scale;
    const line = ctx.getImageData(Math.floor(x * scale), Math.floor((y + height * offset) * scale),
      Math.floor((tiles.at(-1).x - x) * scale), 1).data;
    const seams = [];
    for (let i = 0; i < line.length; i += 4) {
      if (line[i] > 110) continue;
      if (!i || line[i - 4] > 110) seams.push({ start: i / 4, width: 0 });
      seams.at(-1).width++;
    }
    // Rasterization can darken a shared bevel. Check physical contact
    // independently of whether that bevel crosses the colour threshold.
    if (touching && document.querySelector('#felt[data-perspective]')) {
      // Natural spacing is 6.5% plus at most 2.4% between neighbouring
      // centres. Measure from the whole row so a single gap cannot bias it.
      const mean = (tiles.at(-1).x - x) * scale / (count - 1);
      if (tiles.slice(1).some((t, i) => Math.abs((t.x - tiles[i].x) * scale - mean) > .035 * mean)
          || seams.some(s => s.width > Math.ceil(.09 * mean) + scale))
        throw Error(selector + ' uneven projected spacing: ' + JSON.stringify(seams));
      return;
    }
    if (touching) {
      if (tiles.some(({ x: cx, width }, i) => Math.abs(cx - x - i * width) > .03))
        throw Error(selector + " contains a gap");
      // A bevel may fall above the threshold at some edges. A dark
      // pixel must still land on a shared edge, never form a strip.
      if (seams.some(({ start, width }) => width > scale ||
          Math.abs((start + width / 2) % pitch - pitch / 2) > scale))
        throw Error(selector + ' unexpected river seam: ' + JSON.stringify(seams));
      return;
    }
    if (seams.length !== count - 1 || seams.some((s, i) =>
      s.width !== seams[0].width || Math.abs(s.start - seams[0].start - pitch * i) > .1))
      throw Error(selector + ' at ' + innerWidth + 'px ×' + scale + ' uneven seams: ' + JSON.stringify(seams));
  }
  const farRow = '.opponent-hand.seat-2 .concealed .tile-solid';
  // WebKit on Linux painted one seam differently when the 327px rack
  // started at x=209.5. Check the origin even on engines that blend it evenly.
  const left = document.querySelector(farRow).getBoundingClientRect().left;
  if (Math.abs(left - Math.round(left)) > .01)
    throw Error('Opposite rack is off the pixel grid at ' + innerWidth + 'px: ' + left);
  checkRow(farRow, 10, .18);
  if (perspective) {
    // The upright bodies fill the button gaps. Check the painted join
    // between each pair, including the fifth and sixth white dragons.
    const row = [...document.querySelectorAll('.hand-tile .mj-tile')].map(center);
    if (row.length !== 10) throw Error('Incomplete standing hand');
    const pitch = row[1].x - row[0].x;
    for (const [i, tile] of row.entries()) {
      const { x, y, height } = tile;
      // The front fill makes this thin band much paler than the far back.
      checkPaint({ x, y: y - .48 * height }, 'standing bamboo',
        (r, g, b) => r > 231 && r - g > 31 && g - b > 25 && b > 128);
      checkPaint({ x, y: y - .4 * height }, 'standing crown', (r, g, b) => r > 226 && g > 226 && b > 215);
      checkBend({ x, y: y - .4 * height }, { x, y }, 'standing shoulder', ivory);
      if (!i) continue;
      if (Math.abs(x - row[0].x - i * pitch) > .03) throw Error('Uneven standing hand');
      checkPaint({ x: x - pitch / 2, y }, 'standing bevel', (r, g, b) => r > 115 && r < 199 && g > 110 && b > 100);
    }
  } else checkRow('.hand-tile .mj-tile', 10);
  checkRow('.river-anchor.seat-0 .river-row:first-child .mj-tile', 6, 0, true);
  const standing = center(document.querySelector('.hand-tile [data-face="z5"]'));
  const front = center(document.querySelector('.hand-tile [data-face="z5"] .mj-tile__face'));
  checkBend(front, { x: standing.x, y: standing.y + standing.height * .44 }, 'player hand', ivory);
  for (const tile of document.querySelectorAll('.opponent-hand.seat-2 .mj-tile--back')) {
    const crown = center(tile.querySelector('.tile-crown'));
    const body = center(tile.querySelector('.tile-solid'));
    const back = { x: body.x, y: body.y + .28 * body.height };
    checkPaint(crown, 'opposite crown', ivory);
    checkPaint(back, 'opposite back', amber);
    checkBend(crown, back, 'opposite shoulder', (r, g) => r > 145 && g > 88);
  }
  for (const piece of document.querySelectorAll('.own-melds .meld-piece, .opponent-hand.seat-2 .meld-piece')) {
    const face = center(piece.querySelector('.mj-tile'));
    const body = center(piece.querySelector('.tile-solid'));
    if (piece.closest('#felt[data-perspective] .opponent-hand.seat-2')) {
      const style = getComputedStyle(piece);
      const wall = Number(style.getPropertyValue('--wall-view'));
      const sign = Number(style.getPropertyValue('--wall-sign'));
      const paint = getComputedStyle(piece.querySelector('.tile-solid'), '::before');
      if (!(wall > 0 && sign === Math.sign(innerWidth / 2 - face.x)) || paint.backgroundImage === 'none'
          || Number(paint.getPropertyValue('--wall-row')) !== (piece.matches('.sideways') ? 1 : 0))
        throw Error('Missing inward-facing wall on far meld at ' + face.x);
      // Camera C at 1440 × 900, 2×. The ray-traced far pon has 33 pixels
      // of wall and bamboo in 120 upright pixels or 98 sideways pixels.
      // Scan the blank face down its centre to avoid the slanted seams.
      // The sprite can end one device pixel past the rounded DOM box.
      // Find both painted edges. Felt and the cast shadow have very little
      // red, whereas even the bamboo backing has a red component above 90.
      const start = Math.floor((body.y - body.height / 2) * scale) - 2;
      const end = Math.ceil((body.y + body.height / 2) * scale) + 2;
      const line = ctx.getImageData(Math.floor(body.x * scale), start, 1, end - start).data;
      let top = 0, bottom = end - start;
      while (top < bottom && line[4 * top] < 90) top++;
      while (bottom > top && line[4 * (bottom - 1)] < 90) bottom--;
      const height = bottom - top;
      if (Math.abs(height - body.height * scale) > 2) throw Error('Far meld silhouette does not match its projection');
      let boundary = bottom;
      while (boundary > top && line[4 * (boundary - 1) + 1] < 185) boundary--;
      const painted = bottom - boundary;
      const expected = piece.matches('.sideways') ? 33 / 98 : 33 / 120;
      // Each end of the wall is rasterized independently. An interval of
      // 4.75 px can contain four or five pixel centres depending on its origin.
      const subpixel = height * .04 < 1;
      const low = (subpixel ? Math.floor : Math.round)(height * (expected - .04));
      const high = (subpixel ? Math.ceil : Math.round)(height * (expected + .04));
      if (painted < low || painted > high)
        throw Error('Far meld at ' + innerWidth + 'px ×' + scale + ' painted wall ' + painted + '/' + height
          + 'px, expected ' + low + '–' + high + 'px');
    }
    // Stop in the ivory sidewall, above the backing even on a short
    // sideways tile. Its projected height varies with the camera pitch.
    const edge = face.y + face.height / 2;
    const rim = body.y + body.height / 2 - edge;
    if (rim < 1) throw Error('Missing exposed tile thickness');
    // Include every pixel centre in the first 40% of the wall. On a 3px
    // rim the next centre can already blend with the bamboo underneath.
    const end = (Math.floor((edge + .4 * rim) * scale - .5) + .5) / scale;
    if (end <= edge) throw Error('No sampled ivory wall below the face');
    checkBend(face, { x: body.x, y: end }, 'exposed face to edge', laidIvory);
  }
  const discards = document.querySelectorAll('.river .mj-tile');
  if (discards.length !== 28) throw Error('Missing white discards');
  for (const tile of discards) {
    const face = center(tile);
    const label = innerWidth + 'px seat ' + tile.closest('.river').dataset.inspectSeat + ' discard ' + tile.className;
    // The last pixel of a short, sideways face can land on its grey bevel.
    // Still scan to the edge and reject any gap exposing the felt.
    const shoulder = { x: face.x, y: face.y + .39 * face.height };
    checkBend({ x: face.x, y: face.y - .39 * face.height }, shoulder, label, ivory);
    checkBend(shoulder, { x: face.x, y: face.y + .47 * face.height }, label,
      perspective ? laidIvory : ivory);
    // The bounding box spans opposite corners of a sheared tile. Use the
    // projected horizontal edge for a scan through the middle of the face.
    const width = perspective ? tile.offsetWidth * new DOMMatrix(getComputedStyle(tile).transform).a : face.width;
    checkBend({ x: face.x - .39 * width, y: face.y },
      { x: face.x + .39 * width, y: face.y }, label, ivory);
  }
  if (!angled) return;
  for (const seat of [1, 3]) {
    const rack = document.querySelector('.opponent-hand.seat-' + seat);
    const inward = seat === 3 ? 1 : -1;
    const label = innerWidth + 'px, seat ' + seat;
    const backs = [...rack.querySelectorAll('.mj-tile--back')];
    if (backs.length !== 10) throw Error(label + ' incomplete standing row');
    const crowns = backs.map((tile, i) => {
      const crown = center(tile.querySelector('.tile-crown'));
      const base = center(tile);
      // The back is on the inboard edge, halfway up the standing tile.
      const bamboo = {
        x: (crown.x + base.x) / 2 + inward * base.width * .45,
        y: (crown.y + base.y) / 2,
      };
      if ((bamboo.x - crown.x) * inward < .35 * crown.height || bamboo.y <= crown.y)
        throw Error(label + ' back should face the table center');
      checkPaint(crown, label + ' crown ' + i, (r, g, b) => r > 185 && g > 156 && b > 118);
      // Indirect light is weaker at the sides than across the table.
      checkPaint(bamboo, label + ' back ' + i, (r, g, b) => r > 105 && r < 160 && r - g > 22 && g - b > 27);
      checkBend(crown, bamboo, label + ' shoulder ' + i, (r, g) => r > 105 && g > 75);
      return crown;
    });
    const [far, near] = seat === 3 ? [crowns[0], crowns.at(-1)] : [crowns.at(-1), crowns[0]];
    const slope = inward * (far.x - near.x) / (near.y - far.y);
    const expected = perspective ? .108 : 0;
    if (Math.abs(slope - expected) > .005) throw Error(label + ' unexpected convergence ' + slope);

    const piece = rack.querySelector(seat === 3 ? '.meld-piece:last-child' : '.meld-piece:first-child');
    const foot = center(piece);
    const face = center(piece.querySelector('.mj-tile'));
    const lift = (foot.y - face.y) / (center(backs[0]).y - crowns[0].y);
    // Exclude the horizontal displacement from the leaning edge when
    // measuring aspect ratio from the axis-aligned screen rectangle.
    const validLift = perspective ? Math.abs(foot.y - face.y - .34444 * backs[0].offsetWidth) < .25
      : lift > .4 && lift < .6;
    if (face.width / face.height - slope > 1.60 || !validLift)
      throw Error(label + ' distorted meld or incorrect tile thickness');
    const end = { x: (face.x + foot.x) / 2, y: (face.y + foot.y + foot.height) / 2 };
    checkBend(face, end, label + ' meld end', perspective ? laidIvory : (r, g, b) => r > 165 && g > 145 && b > 110);
  }
}

async function inspectDiscardMotion() {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { discardOrigin, playTableEvent } = await import('/src/table-effects.js');
  const felt = document.querySelector('#felt');
  const rack = document.querySelector('#rack');
  const players = ['あなた','紅狐','白鶴','夜梟'].map((name, id) => ({
    name, id, wind: '東南西北'[id], score: 25000, concealedCount: 14, discards: [], melds: [],
  }));
  const s = {
    players, hand: Array(13).fill('m1'), drawn: 'm1', turn: 0, roundWind: '東', handNumber: 1, remaining: 44,
    dora: ['z1'], honba: 0, riichiSticks: 0, phase: 'playing', actions: [],
  };
  const center = node => {
    const rect = node.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const player of players) {
    const id = player.id;
    const sources = [];
    for (const drawn of [false, true]) {
      s.event = { type: 'discard', player: id };
      felt.innerHTML = feltHTML(s);
      rack.innerHTML = rackHTML(s, { showHints: false });
      player.discards.push({ tile: 'm1', tsumogiri: drawn });
      const origin = discardOrigin(s);
      felt.innerHTML = feltHTML(s, { player: id });
      const river = felt.querySelector('.river-anchor.seat-' + id);
      const placed = river.querySelector('.latest-tile');
      const settled = center(placed);
      playTableEvent(s, origin);
      const flight = placed.closest('.river-slot').getAnimations()[0];
      if (reduced) {
        if (flight || origin) throw Error('Discard moved with reduced motion');
        continue;
      }
      if (!flight || !origin) throw Error('Missing discard motion for seat ' + id);
      if ([...river.querySelectorAll('.river-slot')].some(slot => !slot.contains(placed) && slot.getAnimations().length))
        throw Error('An older discard moved');
      flight.pause();
      flight.currentTime = 0;
      const start = center(placed);
      if (Math.hypot(start.x - origin.x, start.y - origin.y) > 1)
        throw Error('Discard came from the wrong rack at seat ' + id);
      flight.finish();
      const end = center(placed);
      if (Math.hypot(end.x - settled.x, end.y - settled.y) > .1)
        throw Error('Discard missed its assigned slot');
      sources.push(origin);
    }
    if (!reduced && Math.hypot(sources[0].x - sources[1].x, sources[0].y - sources[1].y) < 10)
      throw Error('Draw and hand discards had indistinguishable origins for seat ' + id);
  }
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      const page = await browser.newPage();
      await page.goto(server.resolvedUrls.local[0]);
      await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
      await page.evaluate(mount);
      await page.evaluate(checkDora);
      await page.evaluate(checkBacks);
      await page.evaluate(checkRevealFinish);
      await page.evaluate(checkTileGutters);
      await page.evaluate(checkRedKan);
      const angledSizes = [[1440, 900], [1366, 1024], [1231, 715], [928, 522], [667, 375], [844, 390], [845, 390]];
      const straightSizes = [[390, 844], [568, 320]];
      for (const size of [...angledSizes, ...straightSizes]) {
        const [width, height] = size;
        await page.setViewportSize({ width, height });
        for (const [code, codes] of cases) {
          await page.evaluate(value => window.renderMelds(value), code);
          for (const [seat, result] of (await page.evaluate(inspect)).entries()) {
            assert.deepEqual(result, { codes, raised: true, visible: true, calledArtwork: true, kanDirection: true },
              [name, width, height, code, seat].join(' / '));
          }
          if (code === 'z555=') {
            // WebKit may still have the previous viewport's frame after a resize.
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            const capture = await page.screenshot({ scale: 'css' });
            await page.evaluate(inspectTileBodies, { png: capture.toString('base64'), angled: angledSizes.includes(size) });
          }
        }
        await page.evaluate(inspectDiscardMotion);
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(inspectDiscardMotion);
      await page.evaluate(async () => {
        const { showWinSource } = await import('/src/table-effects.js');
        window.renderMelds('p555+0');
        for (let loser = 0; loser < 4; loser++) {
          const root = document.querySelector(loser ? '.rack-anchor.seat-' + loser : '.own-melds');
          const expected = root.querySelector('[data-face="p0"]');
          const result = { loser, hand: ['p0'], yaku: [{ name: '槍槓' }] };
          const done = showWinSource({ result }, { type: loser ? 'ron' : 'kan' }, true);
          if (!expected || document.querySelector('.winning-source') !== expected)
            throw Error('Robbed kan did not highlight the added tile for seat ' + loser);
          await done;
          if (document.querySelector('.winning-source')) throw Error('Stale tile highlight after ron');
        }
      });
      // Same viewport and density as the reported gap in the opposite hand.
      const retina = await browser.newPage({ viewport: { width: 1231, height: 715 }, deviceScaleFactor: 2 });
      await retina.emulateMedia({ reducedMotion: 'no-preference' });
      await retina.goto(server.resolvedUrls.local[0]);
      await retina.locator('body[data-screen="title"] #foyer button').first().waitFor();
      await retina.evaluate(mount);
      // Include the exact reference viewport and density for camera C.
      for (const [width, height] of [[1231, 715], [1440, 900], [667, 375]]) {
        await retina.setViewportSize({ width, height });
        await retina.evaluate(() => window.renderMelds('z555='));
        await retina.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const capture = await retina.screenshot();
        await retina.evaluate(inspectTileBodies, { png: capture.toString('base64'), angled: true });
      }
      // Resolve the CSS depth expression in pixels without changing any boxes.
      await retina.addStyleTag({ content: `
        @property --test-elevation { syntax: '<length>'; inherits: false; initial-value: 0px; }
        .mj-tile--back, .meld-piece { --test-elevation: var(--elevation); }
      ` });
      // At 1230 × 716 the left and right melds used 18px next to 25px laid
      // tiles. At 375 × 515 the opposite hand was smaller than both sides.
      for (const [width, height] of [[1230, 716], [820, 1021], [390, 844], [375, 515], [928, 522],
        [760, 1012], [761, 1012], [820, 1012], [375, 503], [667, 375], [844, 390]]) {
        await retina.setViewportSize({ width, height });
        await retina.evaluate(checkDrawSizes, { calls: ['z777-'], tenpai: [2, 3] });
        await retina.evaluate(checkDrawSizes, { calls: ['z555=', 'm40-6', 'z777-7'], tenpai: [0, 1] });
      }
      // At 820 × 1021 the right seat's East pon covered 6m and the sideways
      // 7m covered 5m. Repeat with angled racks and a full row including kans.
      for (const [width, height] of [[820, 1021], [1231, 715], [390, 844], [928, 522], [375, 515]]) {
        await retina.setViewportSize({ width, height });
        for (const [calls, tenpai] of [
          [['z111=', 'm567-', 'm3-45'], [0, 1, 2, 3]],
          [['p555+0', 's0555', 'z6666=', 'm40-6'], null],
          [['z7777=', 'm333-3', 'p555+0'], [0, 1, 2, 3]],
        ]) {
          await retina.evaluate(args => window.renderMelds(...args), [calls, tenpai]);
          const png = await retina.screenshot({
            style: '.meld .mj-tile__face { background: #f0f !important; } .meld .mj-tile__ink { visibility: hidden; }',
          });
          await retina.evaluate(inspectTileBodies, { png: png.toString('base64'), meldCount: calls.length });
        }
      }
      await retina.close();
      console.log(name + ' passed the four-seat chi, pon, closed kan, open kan and added kan views');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
