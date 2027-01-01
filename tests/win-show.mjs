// node tests/win-show.mjs (set BROWSERS or SCORE_SHOTS to select engines or save screenshots).
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

const engines = { chromium, firefox, webkit };
const server = await createServer({ logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } });
await server.listen();
const output = process.env.SCORE_SHOTS;
if (output) await mkdir(output, { recursive: true });

async function checkColdPortraits(page) {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const pattern = '**/art/duel-*.webp';
  await page.route(pattern, async route => { await gate; await route.continue(); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  async function checkPreview(selector, seat) {
    const image = await page.evaluate(async selector => {
      // The new 300 ms compact declaration can finish while the test driver
      // makes another trip to the browser. Inspect the first painted state here.
      if (selector === '.riichi-art') {
        const { playTableEvent } = await import('/src/table-effects.js');
        document.getElementById('match-screen').hidden = false;
        document.getElementById('foyer').hidden = true;
        document.body.dataset.screen = 'table';
        playTableEvent({ phase: 'playing', event: { type: 'riichi', player: 2 },
          players: [null, null, { name: '白鶴', wind: '西' }] });
      }
      const el = document.querySelector(selector);
      const visible = el.getBoundingClientRect().height > 0;
      const full = el.querySelector('img');
      const background = getComputedStyle(el).backgroundImage;
      const url = background.match(/url\(["']?(data:image\/webp;base64,[a-zA-Z0-9+/=]+)["']?\)/)?.[1];
      if (!url) throw new Error('The scene has no bundled WebP preview');
      const preview = new Image();
      preview.src = url;
      await preview.decode();
      return { full: full.getAttribute('src'), loaded: full.complete, width: preview.naturalWidth,
        height: preview.naturalHeight, visible, url };
    }, selector);
    assert(image.full.endsWith('/duel-' + seat + '.webp'));
    assert(!image.loaded && image.visible && image.width === 162 && image.height === 108);
    return image.url;
  }
  try {
    const crane = await checkPreview('.riichi-art', 2);
    await page.evaluate(() => window.present('result', false, { winner: 0 }));
    const traveler = await checkPreview('.score-art', 0);
    await page.evaluate(() => window.present('result', false, { winner: 3 }));
    const owl = await checkPreview('.score-art', 3);
    await page.evaluate(() => window.present('final'));
    const fox = await checkPreview('.score-art', 1);
    assert.equal(new Set([traveler, fox, crane, owl]).size, 4, 'Each seat needs its own portrait');
    const art = page.locator('.score-art');
    const shown = await art.screenshot();
    await art.evaluate(el => el.style.backgroundImage = 'none');
    assert(!shown.equals(await art.screenshot()), 'Preview made no visible difference with the full portrait stalled');
  } finally { release(); }
  await page.locator('.score-art img').evaluate(img => img.decode());
  assert.equal(await page.locator('.score-art img').evaluate(img => img.naturalWidth), 768);
  await page.unroute(pattern);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    document.getElementById('match-screen').hidden = true;
    document.getElementById('foyer').hidden = false;
    document.body.dataset.screen = 'title';
  });
}

// With four melds the winner is near the left edge. In a closed hand
// it is at the right. A glow on the rectangular box leaves a dark wedge
// where the bottom of the projected tile leans towards the centre.
async function checkWinningHighlight(page, side = 0) {
  const winner = page.locator('.win-hand .winning-tile');
  const control = await winner.evaluate(async (tile, side) => {
    await Promise.all(tile.closest('.score-scroll').getAnimations().map(a => a.finished));
    const box = getComputedStyle(tile);
    if (!side) return '.winning-tile::after { opacity: 0 !important; }';
    const wall = getComputedStyle(tile, '::before');
    if (box.boxShadow !== 'none' || wall.filter.match(/drop-shadow\(/g)?.length !== 2 ||
        wall.backgroundImage === 'none' || wall.backgroundPositionX === box.backgroundPositionX)
      throw Error('Winning glow must follow the projected wall silhouette');
    if (new DOMMatrix(wall.transform).a * side >= 0)
      throw Error('Winning tile wall must lean towards the centre');
    const body = getComputedStyle(tile, '::after');
    if (box.translate !== 'none' || Number(wall.zIndex) >= Number(body.zIndex) ||
        body.backgroundPosition !== wall.backgroundPosition)
      throw Error('Diffuse light must be behind the row with the same silhouette as the winning tile');
    // Removing the filter itself changes rasterization on some engines.
    const clear = wall.filter.replace(/rgba?\([^)]+\)/g, 'transparent');
    return '.winning-tile::before { filter: ' + clear + ' !important; }';
  }, side);
  const rect = await winner.boundingBox();
  const clip = { x: Math.floor(rect.x), y: Math.floor(rect.y),
    width: Math.ceil(rect.width) + 2, height: Math.ceil(rect.height) + (side ? 20 : 2) };
  const capture = async () => (await page.screenshot({ clip, animations: 'disabled' })).toString('base64');
  const lit = await capture();
  const override = await page.addStyleTag({ content: control });
  const dark = await capture();
  await override.evaluate(el => el.remove());
  await page.evaluate(async ([lit, dark, side, height]) => {
    const ctx = document.createElement('canvas').getContext('2d');
    async function pixels(png) {
      const img = new Image();
      img.src = 'data:image/png;base64,' + png;
      await img.decode();
      ctx.canvas.width = img.width;
      ctx.canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, img.width, img.height).data;
    }
    const on = await pixels(lit), off = await pixels(dark);
    const { width } = ctx.canvas;
    const center = Math.floor(width / 2);
    const index = (x, y) => 4 * (Math.floor(y) * width + x);
    if (!side) {
      // On the results sheet, only a thin gold edge surrounds the body.
      // Sample it across both axes, including the bottom of the back strip.
      function edge(x, y, dx, dy) {
        let gold = 0;
        for (let d = 0; d < 5; d++) {
          const i = index(x + dx * d, y + dy * d);
          if (on[i] > 220 && on[i + 1] > 155 && on[i + 2] < 140 && on[i] - off[i] > 5) gold++;
        }
        if (!gold || gold > 2) throw Error('Winning tile edge at ' + [x, y] + ' is ' + gold + 'px');
      }
      edge(center, 0, 0, 1);
      edge(center, height + 1, 0, -1);
      edge(0, height / 2, 1, 0);
      edge(width - 1, height / 2, -1, 0);
      const margin = Math.ceil(width * .12);
      for (let y = margin; y < height - margin; y++) for (let x = margin; x < width - margin; x++) {
        const i = index(x, y);
        if (on[i] !== off[i] || on[i + 1] !== off[i + 1] || on[i + 2] !== off[i + 2])
          throw Error('Winning tile edge covers the engraving at ' + [x, y]);
      }
      return;
    }
    // Scan outwards across the ivory wall to the first dark pixel.
    // The light must reach that edge, before the corner of the box.
    let hits = 0;
    for (const v of [.86, .88, .90, .92, .94]) {
      for (let x = center; x >= 0 && x < width; x += side) {
        const i = index(x, v * height);
        if (off[i] >= 75) continue;
        if (on[i] - off[i] > 35 && on[i] > on[i + 2] + 15) hits++;
        break;
      }
    }
    if (hits < 3) throw Error('Detached glow on winning tile, side ' + side + ', samples lit ' + hits);
    // Locate the bottom of the painted tile in the unlit control.
    // A stroked edge disappears too quickly below the bamboo strip.
    let y = Math.floor(.87 * height);
    while (y <= height && off[index(center, y)] >= 75) y++;
    const trace = [0, 4, 8, 16].map(d => {
      const i = index(center, y + d);
      return on[i] - off[i];
    });
    const [near, mid, far, end] = trace;
    if (!(near > 60 && mid > 30 && near > mid && mid > far && far > end))
      throw Error('Winning glow below bamboo, side ' + side + ': ' + trace);
  }, [lit, dark, side, Math.ceil(rect.height)]);
}

// The first meld places a stacked kan just under the progress marks.
// The opening and the first spoken yaku must use exactly the same pose.
async function checkWinProjection(page) {
  const cases = [
    [320, 480], [375, 495], [568, 320], [844, 390], [820, 1016],
    // With fewer tiles per meld the added kan is larger and sits closer to the marks.
    [390, 500, true], [568, 320, true], [1280, 720, true], [1440, 900],
  ];
  for (const [width, height, largeKan = false] of cases) {
    await page.setViewportSize({ width, height });
    await page.evaluate(async largeKan => {
      const { meldInfo } = await import('/src/engine/presentation.js');
      const { sound } = await import('/src/sound.js');
      // Keep the opening on screen until its geometry is sampled, even
      // when a slow browser paints its first frame after the minimum dwell.
      const wait = sound.waitForOpeningYaku;
      sound.waitForOpeningYaku = () => {
        sound.waitForOpeningYaku = wait;
        return new Promise(resolve => { window.releaseOpening = resolve; });
      };
      const melds = largeKan ? ['p555-0', 's055-', 'z333-', 'z666='] : ['p555-0', 's0555', 'm40-6', 'z6666='];
      window.present('result', true, {
        kind: 'tsumo', title: 'ツモ', loser: null, hand: ['p8', 'p8'], uraDora: [],
        melds: melds.map(code => meldInfo(code, 1)),
        yaku: [{ name: '役牌 發', han: 1 }, { name: largeKan ? '対々和' : '三槓子', han: 2 },
          { name: 'ドラ', han: largeKan ? 5 : 4 }, { name: '赤ドラ', han: largeKan ? 2 : 3 }],
        points: 16000, han: 10, fu: 60, deltas: [-8100, 17300, -4100, -4100],
      });
      if (largeKan && innerHeight === 320) {
        document.querySelector('.score-win').style.setProperty('--skip-bottom', '21px');
      }
    }, largeKan);
    let initial;
    for (const opening of [true, false]) {
      if (!opening) await page.locator('.score-win:not([data-opening]) .reading-yaku').first().waitFor({ state: 'attached' });
      const result = await page.evaluate(async () => {
        const scene = document.querySelector('.score-win');
        const hand = scene.querySelector('.win-hand');
        const animations = hand.getAnimations();
        await Promise.all(animations.map(a => a.finished));
        const tiles = [...hand.querySelectorAll('.mj-tile')];
        const rect = el => el.getBoundingClientRect();
        const face = el => rect(el.querySelector('.mj-tile__face'));
        const obstacles = [...scene.querySelectorAll('.score-player,.score-reading-track,.score-award,[data-score="skip"]')]
          .map(rect).filter(r => r.width);
        const clear = tiles.every(tile => {
          const r = rect(tile);
          return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
            obstacles.every(o => o.left >= r.right || o.right <= r.left || o.top >= r.bottom || o.bottom <= r.top);
        });
        const [near, far] = hand.querySelectorAll('.stacked-kan .mj-tile');
        const direct = hand.querySelector('.direct-kan');
        const called = direct?.querySelector('.mj-tile--sideways');
        const base = direct?.querySelectorAll('.mj-tile:not(.mj-tile--sideways)');
        const center = hand.querySelector('[data-face="s0"]');
        const body = rect(center);
        const matrix = new DOMMatrix(getComputedStyle(hand).transform);
        const pitch = Math.atan2(matrix.m23, matrix.m22);
        const depth = parseFloat(getComputedStyle(center.querySelector('.mj-tile__face')).bottom);
        const thickness = depth / (center.offsetWidth * Math.tan(pitch));
        return {
          opening: scene.hasAttribute('data-opening'), clear,
          animations: animations.length, pitch: pitch * 180 / Math.PI, thickness,
          positions: tiles.map(rect).map(r => [r.x, r.y, r.width, r.height]),
          rim: (body.bottom - face(center).bottom) / body.width,
          solids: tiles.filter(t => getComputedStyle(t).backgroundImage.startsWith('url(')).length,
          poses: new Set(tiles.map(t => getComputedStyle(t).backgroundPosition)).size,
          stacked: face(far).top < face(near).top && Math.abs(face(far).bottom - face(near).top) < face(near).height * .12,
          // Promoting the near tile would paint its wall over the next face.
          sharedDepth: getComputedStyle(near).zIndex === 'auto' &&
            Number(getComputedStyle(far, '::before').zIndex) < Number(getComputedStyle(near, '::before').zIndex),
          // Check the baseline in the hand's own plane, before the show tilts it.
          direct: !!called && base.length === 3 && direct.children[1] === called &&
            [...base].every(tile => Math.abs(called.offsetTop + called.offsetHeight - tile.offsetTop - tile.offsetHeight) <= 1),
        };
      });
      assert.equal(result.opening, opening);
      assert.equal(result.solids, largeKan ? 15 : 17);
      assert.equal(result.poses, largeKan ? 2 : 3, 'Upright, sideways and optional face-down bodies');
      assert.equal(result.direct, !largeKan, 'Opponent direct kan keeps four aligned tiles');
      assert(result.clear && result.stacked && result.sharedDepth, JSON.stringify({ width, height, ...result }));
      assert(Math.abs(result.pitch - 20) < .01, 'Winning row angle ' + result.pitch);
      assert(Math.abs(result.thickness - 16 / 21) < .005, 'Winning tile thickness ' + result.thickness);
      assert(Math.abs(result.rim - .26) < .025, 'Projected side height ' + result.rim);
      if (opening) {
        initial = result.positions;
        await page.evaluate(() => window.releaseOpening());
      }
      else {
        assert.equal(result.animations, 0, 'First yaku should not animate the hand');
        assert.deepEqual(result.positions, initial, 'Tiles moved between tsumo and the first yaku');
      }
    }
  }
}

async function checkResultPortraits() {
  const { avatar, roster } = await import('/src/games/content.js');
  const { roundResult } = await import('/src/engine/presentation.js');
  const { dialogBody } = await import('/src/dialogs.js');
  const { mountScoreShow } = await import('/src/win-show.js');
  const dialog = document.querySelector('#dialog');
  const players = [...'西北東南'].map((wind, id) => ({ id, wind, score: 25000 }));
  const state = { players, roundWind: '東', handNumber: 3, honba: 0, actions: [], dora: ['m3'] };
  const win = { kind: 'ron', hand: 'm2 m3 m4 p2 p3 p4 p5 p5 s2 s3 s4 s6 s7 s8'.split(' '), melds: [],
    han: 5, fu: 30, points: 8000, yaku: [{ name: '平和', han: 1 }, { name: '断么九', han: 1 },
      { name: '三色同順', han: 2 }, { name: 'ドラ', han: 1 }] };
  const template = document.createElement('template');
  function expectPortrait(row, id, mood) {
    const node = row.querySelector('.portrait');
    template.innerHTML = avatar(players[id].characterId, 'portrait', mood);
    if (!node?.isEqualNode(template.content.firstElementChild) || !node.getBoundingClientRect().width)
      throw Error(`Expected ${mood} portrait of seat ${id} in ${row.className}`);
  }
  async function show(name) {
    dialog.querySelector('.dialog-body').innerHTML = dialogBody(name, { state, rules: {} });
    if (!dialog.open) dialog.showModal();
    mountScoreShow(dialog, name, state, { autoplay: false });
    await Promise.all([...dialog.querySelectorAll('img.portrait')].map(img =>
      img.decode().catch(cause => { throw Error('Invalid portrait ' + img.src, { cause }); })));
  }
  async function settle(result, expected, liable = null, yakuman = '大三元') {
    state.result = result;
    await show('result');
    if (result.kind !== 'draw') expectPortrait(dialog.querySelector('.score-verdict'), result.winner, 'happy');
    expected.forEach((mood, seat) => expectPortrait(dialog.querySelector(`.delta[data-seat="${seat}"]`), seat, mood));
    const badges = dialog.querySelectorAll('.pao-badge');
    const notes = dialog.querySelectorAll('.pao-note');
    if (badges.length !== Number(liable != null) || badges.length !== notes.length)
      throw Error('Unexpected number of liability markers');
    if (liable == null) return;
    const payer = players[liable];
    const row = badges[0].closest('.delta');
    if (row.dataset.seat !== String(liable) || badges[0].textContent !== '包'
      || notes[0].textContent !== `責任払い　${payer.wind}家 ${payer.name}（${yakuman}）`)
      throw Error('Liability attached to the wrong seat or yakuman');
    const seal = badges[0].getBoundingClientRect();
    const balance = row.querySelector('.payment-balance').getBoundingClientRect();
    const note = notes[0].getBoundingClientRect();
    if (!seal.width || seal.right > balance.left + 1 || !note.width
      || note.bottom > dialog.querySelector('.score-controls').getBoundingClientRect().top + 1)
      throw Error('Liability marker or explanation is obscured');
  }
  for (let i = 0; i < roster.length; i += 4) {
    for (const p of players) {
      // Complete a short final table with earlier players, keeping every
      // unlockable character in the win, loss and neutral checks.
      const { id, name } = roster[(i + p.id) % roster.length];
      p.characterId = id;
      p.name = name;
      if (new Set([avatar(id), avatar(id, 'portrait', 'happy'), avatar(id, 'portrait', 'sad')]).size !== 3)
        throw Error('Missing expression for ' + id);
    }
    for (const { id, wind } of players) {
      const loser = (id + 1) % 4;
      const points = wind === '東' ? 12000 : 8000;
      const deltas = [0, 0, 0, 0], moods = Array(4).fill('normal');
      deltas[id] = points;
      deltas[loser] = -points;
      moods[id] = 'happy';
      moods[loser] = 'sad';
      await settle({ ...win, winner: id, loser, points, deltas }, moods);
    }
  }
  state.dora = ['m8'];
  await settle({ ...win, kind: 'tsumo', winner: 1, loser: null, deltas: [-2000, 8000, -4000, -2000],
    fu: 20, yaku: [...win.yaku.slice(0, -1), { name: '門前清自摸和', han: 1 }] },
    ['normal', 'happy', 'normal', 'normal']);
  state.dora = ['m3'];
  await settle({ kind: 'draw', title: '流局', revealed: [{ id: 3, hand: win.hand.slice(0, 13), melds: [] }],
    deltas: [-1000, -1000, -1000, 3000] }, Array(4).fill('normal'));
  // The avatar may share the opponent's artwork. Keep the names, liability
  // markers and reactions attached to the respective seats.
  players[0].characterId = players[1].characterId;
  players[0].name = '東西南北<i>🌙';
  const model = { player_id: [2, 3, 0, 1], defen: players.map(p => p.score) };
  const dragons = { name: '大三元', fanshu: '*', baojia: '+' };
  state.honba = 1;
  state.dora = ['m7', 'p4', 's9', 'z2', 'm8'];
  await settle(roundResult(model, { hule: {
    l: 0, baojia: null, defen: 96000, damanguan: 2, shoupai: 'p2p2,z5555,z6666,z7777+,m1111=',
    hupai: [dragons, { name: '四槓子', fanshu: '*' }], fenpei: [96300, -64100, -16100, -16100],
  } }), ['normal', 'normal', 'happy', 'sad'], 3);
  state.dora = ['m3'];
  await settle(roundResult(model, { hule: {
    l: 1, baojia: null, defen: 64000, damanguan: 2, shoupai: 'p9p9,z111-,z222-,z333=,z444+',
    hupai: [{ name: '大四喜', fanshu: '**', baojia: '+' }], fenpei: [0, 64300, -64300, 0],
  } }), ['sad', 'normal', 'normal', 'happy'], 0, '大四喜');
  const nickname = dialog.querySelector('.delta[data-seat="0"] > span bdi');
  if (nickname.textContent !== players[0].name || nickname.children.length ||
      nickname.getBoundingClientRect().right > dialog.querySelector('.pao-badge').getBoundingClientRect().left + 1)
    throw Error('Player name interpreted as markup or obscuring liability');
  // South wins. West (the human) supplied the last dragon. A ron
  // off East makes both pay, while a ron off West has only one payer.
  const liableRon = { l: 1, defen: 32000, damanguan: 1, shoupai: 'm12s22m3,z555-,z666=,z777+', hupai: [dragons] };
  await settle(roundResult(model, { hule: { ...liableRon, baojia: 2, fenpei: [0, 32300, -32300, 0] } }),
    ['sad', 'normal', 'normal', 'happy'], 0);
  const split = roundResult(model, { hule: { ...liableRon, baojia: 0, fenpei: [-16300, 32300, -16000, 0] } });
  await settle({ ...split, moreWinners: true }, ['sad', 'normal', 'sad', 'happy'], 0);
  players.forEach(p => { p.score += split.deltas[p.id]; });
  await settle({ ...win, winner: 1, loser: 2, previousWins: [split], deltas: [0, 8000, -8000, 0],
    hand: 'm4 m5 p3 p4 p5 p6 p6 s3 s4 s5 s6 s7 s8 m3'.split(' ') },
    ['sad', 'happy', 'sad', 'happy'], 0);
  const summary = dialog.querySelector('.score-pay-title').textContent;
  for (const text of ['ダブロン合計', '放銃 ' + players[2].name, '本場 300点'])
    if (!summary.includes(text)) throw Error('Missing ' + text + ' in ' + summary);
  state.honba = 0;
  players.forEach((p, i) => { p.score = [56000, 12000, 30000, 2000][i]; });
  const first = { ...win, winner: 1, loser: 0, deltas: [-8000, 8000, 0, 0] };
  await settle({ ...first, moreWinners: true }, ['sad', 'happy', 'normal', 'normal']);
  players.forEach(p => { p.score += first.deltas[p.id]; });
  await settle({ ...win, winner: 3, loser: 0, previousWins: [first], deltas: [-8000, 0, 0, 8000] },
    ['sad', 'happy', 'normal', 'happy']);
  // The last hand's discarder still finishes first. Recompute from rank.
  state.standings = [0, 2, 1, 3].map((id, i) => ({ id, rank: i + 1, score: 40000 - i * 10000, points: 15 - 10 * i }));
  await show('final');
  const rows = dialog.querySelectorAll('.standing');
  const self = dialog.querySelector('.standing.self > span:not(.standing-score)');
  if (self.textContent !== players[0].name || self.getBoundingClientRect().right >
      self.nextElementSibling.getBoundingClientRect().left + 1)
    throw Error('Player name missing or overlapping final scores');
  ['happy', 'normal', 'normal', 'sad'].forEach((mood, i) => expectPortrait(rows[i], state.standings[i].id, mood));
}

async function installScoreFixture(page) {
  await page.evaluate(async () => {
    const { dialogBody, dialogTitles } = await import('/src/dialogs.js');
    const { mountScoreShow } = await import('/src/win-show.js');
    const { sound } = await import('/src/sound.js');
    const players = ['あなた', '紅狐', '白鶴', '夜梟'].map((name, id) => ({ name, id, wind: [...'東南西北'][id], score: id === 1 ? 24000 : 25000 }));
    const state = { players, roundWind: '東', handNumber: 2, honba: 1, dora: ['s4'],
      actions: [{ type: 'next', id: 'fixture-next' }], standings: players.map(p => ({
        id: p.id, rank: [2, 1, 4, 3][p.id], score: [25000, 33000, 19000, 23000][p.id], points: [0, 33, -31, -2][p.id],
      })).sort((a, b) => a.rank - b.rank),
    };
    const win = { kind: 'ron', winner: 1, loser: 2, title: 'ロン', hand: 'm1 m2 m3 p3 p4 p5 s2 s3 s4 s6 s6 s4 s5 s6'.split(' '),
      melds: [], uraDora: ['s4'], points: 7700, han: 4, fu: 30, yakuman: 0, deltas: [0, 9000, -8000, 0],
      yaku: [{ name: '立直', han: 1 }, { name: '平和', han: 1 }, { name: 'ドラ', han: 1 }, { name: '裏ドラ', han: 1 }] };
    window.voices = [];
    // A long virtual recording verifies that one yaku cannot speak over the next.
    sound.narrateYaku = async (y, { signal, onReady }) => {
      onReady?.();
      const v = { name: y.name, ended: false, aborted: false };
      window.voices.push(v);
      await new Promise(resolve => {
        window.endVoice = resolve;
        signal.addEventListener('abort', () => { v.aborted = true; resolve(); }, { once: true });
      });
      v.ended = true;
    };
    window.scoreCues = [];
    window.present = (name = 'result', autoplay = true, result = win, winds = '東南西北', options = {}, hand = 2) => {
      state.handNumber = hand;
      for (const p of players) p.wind = winds[p.id];
      const dialog = document.querySelector('#dialog');
      state.result = { ...win, ...result };
      dialog.querySelector('.dialog-title').innerHTML = '<h2>' + dialogTitles[name] + '</h2><button aria-label="閉じる" data-cmd="close">×</button>';
      dialog.querySelector('.dialog-body').innerHTML = dialogBody(name, { state, rules: {} });
      if (!dialog.open) dialog.showModal();
      mountScoreShow(dialog, name, state, { autoplay, onCue: cue => window.scoreCues.push(cue), ...options });
    };
  });
}

// Computed font-family cannot tell us whether a missing glyph fell back to
// a system font. Ask Chromium which face actually painted each text run.
async function checkInk(page, client, selector, face) {
  const text = await page.locator(selector).evaluate(async el => {
    void el.offsetWidth;
    await document.fonts.ready;
    return el.textContent;
  });
  assert(text, 'Missing lettering in ' + selector + ' at ' + page.url());
  const counts = {};
  for (const char of text) {
    const suffix = /[0-9]/.test(char) ? 'Digits' : face === 'JA' && char === '么' ? 'TC' : face;
    const key = 'MahjongInk-' + suffix;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const { root } = await client.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId });
  assert.deepEqual(Object.fromEntries(fonts.map(f => [f.postScriptName, f.glyphCount])), counts,
    [page.url(), selector, text].join(' '));
}

async function checkLocalizedInk(page, client) {
  const faces = { ja: 'JA', en: 'EN', 'zh-Hans': 'SC', 'zh-Hant': 'TC', ko: 'KR' };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const game of ['base', 'tsukikage']) for (const [lang, face] of Object.entries(faces)) {
    if (!client && lang !== 'en') continue;
    await page.setViewportSize({ width: 1152, height: 720 });
    await page.goto(server.resolvedUrls.local[0] + '?game=' + game + '&lang=' + lang, { waitUntil: 'domcontentloaded' });
    await page.locator('body[data-game="' + game + '"][data-screen="title"] #foyer button').first().waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    if (client) {
      // Japanese spells out single-digit honba. Use 13 to exercise the
      // same Arabic digits in every language, including both Chinese scripts.
      await page.evaluate(async () => {
        const { openingHTML, names } = await import('/src/table.js');
        const players = names.map((name, id) => ({ name, id, wind: '東南西北'[id], score: 25000 }));
        document.body.dataset.screen = 'table';
        document.querySelector('#foyer').hidden = true;
        document.querySelector('#match-screen').hidden = false;
        const intro = document.querySelector('#round-intro');
        intro.innerHTML = openingHTML({ players, rules: { length: 'east' }, roundWind: '東', handNumber: 3, honba: 13 });
        intro.hidden = false;
      });
      assert.match(await page.locator('.opening-title').textContent(), /13/);
      await checkInk(page, client, '.opening-title', face);
      await checkInk(page, client, '.opening-seat:first-child .opening-player span', face);
    }
    await installScoreFixture(page);
    await page.evaluate(() => {
      window.present('result', false, {
        hand: 'p1 p1 p1 p1 p2 p3 p3 p7 p7 p8 p8 p9 p9 p2'.split(' '),
        yaku: [{ name: '純全帯么九', han: 3 }, { name: '二盃口', han: 3 },
          { name: '清一色', han: 6 }, { name: '立直', han: 1 }],
        han: 13, fu: 40, points: 32000, deltas: [0, 33300, -32300, 0],
      });
      document.querySelector('[data-score="replay"]').click();
    });
    await page.locator('.score-win[data-show="reading"] .reading-yaku').first().waitFor({ state: 'attached' });
    if (lang === 'ja') {
      assert.equal(await page.locator('[data-ink]').textContent(), '純全帯么九');
      assert.equal(await page.locator('[data-limit]').textContent(), '数え役満');
    }
    if (client) {
      await checkInk(page, client, '[data-ink]', face);
      await checkInk(page, client, '[data-limit]', face);
    }
    if (lang !== 'en') continue;
    assert.equal(await page.locator('.score-award').textContent(), 'Kazoe Yakuman 32,000 pts');
    for (const [width, height] of [[1152, 720], [390, 740]]) {
      await page.setViewportSize({ width, height });
      const fit = await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(requestAnimationFrame);
        const scene = document.querySelector('.score-win[data-show="reading"]');
        const bounds = scene.getBoundingClientRect();
        const skip = scene.querySelector('[data-score="skip"]').getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(scene.querySelector('.score-award'));
        const line = range.getBoundingClientRect();
        // The label, amount and unit have different font sizes. Their
        // vertical spans must still intersect on a single line.
        const runs = [...range.getClientRects()];
        const single = Math.max(...runs.map(r => r.top)) < Math.min(...runs.map(r => r.bottom));
        return single && line.width > 0 && skip.width > 0 && line.left >= bounds.left && line.right <= bounds.right &&
          line.bottom <= bounds.bottom && (line.right <= skip.left || line.bottom <= skip.top);
      });
      assert(fit, game + ' award wraps, clips or overlaps Skip at ' + width + '×' + height);
    }
  }
}

async function verify(browser, engine) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
  await installScoreFixture(page);
  await page.evaluate(async () => {
    const { sound } = await import('/src/sound.js');
    window.drawCalls = [];
    sound.drawDeclaration = async (seat, tenpai, signal) => {
      const cue = { seat, tenpai, stopped: false };
      window.drawCalls.push(cue);
      await new Promise(resolve => {
        window.finishCall = resolve;
        signal.addEventListener('abort', () => { cue.stopped = true; resolve(); }, { once: true });
      });
    };
  });
  await checkColdPortraits(page);
  await checkWinProjection(page);
  await checkWinningHighlight(page, -1);
  await page.evaluate(() => window.present());
  const expected = (selector, value) => page.waitForFunction(([s, v]) =>
    document.querySelector(s)?.textContent === v, [selector, value]);
  const snapshot = async label => {
    if (!output) return;
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: output + '/' + engine + '-' + label + '.png', animations: 'disabled' });
  };
  const skip = page.locator('[data-score="skip"]');
  const replay = page.locator('[data-score="replay"]');
  const take = page.locator('[data-ink]');
  await expected('[data-ink]', 'ロン');
  assert(await page.locator('[data-ink]').isVisible());
  await expected('[data-ink]', '立直');
  await checkWinningHighlight(page, 1);
  await snapshot('reading');
  assert((await page.locator('#dialog').boundingBox()).width >= 940);
  await page.waitForTimeout(1040);
  assert.equal(await take.textContent(), '立直');
  assert.equal(await page.locator('.score-ordinal').textContent(), '成立役　1 ／ 4');
  await page.evaluate(() => window.endVoice());
  await expected('[data-ink]', '平和');
  await skip.click();
  assert(await page.locator('.score-verdict').isVisible());
  assert((await page.evaluate(() => window.voices.at(-1))).aborted);
  await snapshot('settled');
  await checkWinningHighlight(page);
  assert.match(await page.locator('.score-verdict .portrait').getAttribute('src'), /\/art\/player-1\.webp$/,
    'A result saved before the roster update keeps its original fox portrait');
  assert.match(await page.locator('.score-pay-title').innerText(), /本場 300点.*供託 1,000点/);
  assert.equal(await page.locator('.win-hand .mj-tile').count(), 14);
  assert.equal(await page.locator('.yaku-lines dt').count(), 4);
  const deltas = page.locator('.delta');
  assert.deepEqual(await deltas.locator('strong').allTextContents(), ['0', '+9,000', '-8,000', '0']);
  assert.deepEqual(await deltas.locator('small').allTextContents(), ['25,000 点', '33,000 点', '17,000 点', '25,000 点']);
  const positions = await deltas.evaluateAll(rows => rows.map(row => {
    const rect = row.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }));
  const [self, right, across, left] = positions;
  assert(right.y < self.y && self.y < across.y && across.y < left.y);
  assert(positions.every(row => row.x === self.x));
  await replay.click();
  await expected('[data-ink]', '立直');
  // Consecutive rons replace content in the same open dialog, cancelling the previous voice.
  await page.evaluate(() => window.present('result', true, { winner: 3, han: 0, fu: 0, yakuman: 2,
    yaku: [{ name: '国士無双十三面', han: 0, yakuman: 2 }], points: 64000 }));
  assert((await page.evaluate(() => window.voices.at(-1))).aborted);
  await expected('[data-ink]', '国士無双十三面');
  const next = page.getByRole('button', { name: '次へ', exact: true });
  assert(!await next.isVisible());
  const skipBox = await skip.boundingBox();
  await skip.dblclick();
  assert((await page.evaluate(() => window.voices.at(-1))).aborted);
  await next.waitFor();
  const nextBox = await next.boundingBox();
  assert(skipBox.x + skipBox.width <= nextBox.x, 'Skip and Next must not overlap');
  assert.deepEqual(await page.evaluate(() => window.scoreCues), []);
  await page.evaluate(() => window.present('result', false, {
    winner: 0, deltas: [1000, 0, -1000, 0], points: 1000, moreWinners: false, previousWins: [{
      winner: 1, hand: ['s5', 's5'], melds: [], uraDora: [], yaku: [{ name: '立直', han: 1 }],
      points: 7700, deltas: [0, 9000, -8000, 0],
    }],
  }));
  assert.deepEqual(await deltas.locator('strong').allTextContents(), ['+1,000', '+9,000', '-9,000', '0']);
  assert.match(await page.locator('.score-pay-title').innerText(), /ダブロン合計.*本場 300点.*供託 1,000点/);
  assert.equal(await page.locator('.earlier-win').count(), 1);
  assert.equal(await page.locator('.earlier-win .hand-dora:not(.multi-dora)').count(), 2);
  assert.equal(await page.locator('.win-hand [data-face="s5"].multi-dora').count(), 1);
  assert.equal(await page.locator('.score-indicators .hand-dora').count(), 0);
  await page.evaluate(() => window.present('result', false, { kind: 'tsumo', yaku: [{ name: '門前清自摸和', han: 1 }] }));
  await replay.click();
  await expected('[data-ink]', '門前清自摸和');
  await page.evaluate(() => window.endVoice());
  await replay.waitFor(); // Natural completion shows the score, even if narration returns instantly.
  await page.evaluate(() => window.present('result', false));
  assert(await replay.isVisible(), 'Restored score should immediately show the settlement');
  for (const wind of '東南西北') {
    await page.evaluate(wind => {
      window.voices.length = 0;
      window.present('result', true, {
        yaku: [{ name: '場風 ' + wind, han: 1 }, { name: '自風 ' + wind, han: 1 }, { name: '役牌 白', han: 1 }],
      });
    }, wind);
    await expected('[data-ink]', '場風 ' + wind + '・自風 ' + wind);
    const highlighted = page.locator('.reading-yaku:visible');
    assert.deepEqual(await highlighted.locator('dt').allTextContents(), ['場風 ' + wind, '自風 ' + wind]);
    assert.equal(await page.locator('.score-reading-track i.lit').count(), 2);
    assert.deepEqual(await page.evaluate(() => window.voices.map(v => v.name)), ['ダブ' + wind]);
    await page.evaluate(() => window.endVoice());
    await expected('[data-ink]', '役牌 白');
    assert.deepEqual(await page.evaluate(() => window.voices.map(v => v.name)), ['ダブ' + wind, '役牌 白']);
    await page.locator('[data-score="skip"]').click();
    assert.equal(await page.locator('.reading-yaku').count(), 0);
    assert.deepEqual(await page.locator('.yaku-lines dt').allTextContents(), ['場風 ' + wind, '自風 ' + wind, '役牌 白']);
  }
  const client = engine === 'chromium' && await page.context().newCDPSession(page);
  if (client) {
    await client.send('DOM.enable');
    await client.send('CSS.enable');
    const yaku = ['ダブル立直', 'ドラ', '赤ドラ', '裏ドラ'].map(name => ({ name, han: name === 'ダブル立直' ? 2 : 1 }));
    await page.evaluate(yaku => window.present('result', false, { yaku, han: 5, points: 8000 }), yaku);
    await replay.click();
    for (const { name } of yaku) {
      await expected('[data-ink]', name);
      await checkInk(page, client, '[data-ink]', 'JA');
      await snapshot(name);
      await page.evaluate(() => window.endVoice());
    }
    await replay.waitFor();
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.deepEqual(await page.evaluate(() => window.scoreCues), [], 'Replay and skip must not trigger score cues');
  await page.evaluate(() => window.present());
  assert(await replay.isVisible(), 'Reduced motion should initially open the settlement');
  // This win settles immediately. Verify its cue before testing the next hand.
  assert.deepEqual(await page.evaluate(() => window.scoreCues.splice(0)), ['win']);
  await replay.click();
  await expected('[data-ink]', '立直');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#dialog').open && window.voices.at(-1).aborted);
  await page.evaluate(() => window.present('result', false));

  for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    // Chromium can update native dialog centering a few frames after a simulated rotation.
    // Check the settled controls against the requested viewport, including the short landscape case.
    await page.waitForFunction(({ width, height }) => {
      const sheet = document.querySelector('.score-scroll');
      const controls = document.querySelector('.score-controls').getBoundingClientRect();
      return innerWidth === width && innerHeight === height &&
        sheet.scrollWidth <= sheet.clientWidth + 1 && controls.top >= 0 && controls.bottom <= height;
    }, { width, height }, { timeout: 3500 });
    await next.click({ trial: true });
    if (width !== 844) await snapshot('settled-' + width);
  }
  await page.evaluate(() => window.present('result', false, {
    kind: 'tsumo', title: 'ツモ', winner: 0, points: 24000, han: 9, fu: 20,
    deltas: [25300, -8100, -8100, -8100],
    yaku: ['立直', '一発', '門前清自摸和', '平和', '一気通貫', 'ドラ', '裏ドラ']
      .map((name, i) => ({ name, han: i === 4 || i === 6 ? 2 : 1 })),
  }));
  for (const size of [{ width: 375, height: 515 }, { width: 320, height: 480 }]) {
    await page.setViewportSize(size);
    await page.waitForFunction(({ width, height }) => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const award = box('.score-award');
      const close = box('.dialog-title button');
      return innerWidth === width && innerHeight === height &&
        (award.right < close.left || award.top > close.bottom) &&
        box('.score-pay-title').bottom <= box('.score-controls').top + 1;
    }, size, { timeout: 3500 });
    if (size.width === 375) await checkWinningHighlight(page);
    await snapshot('payments-' + size.width);
  }
  await page.setViewportSize({ width: 820, height: 820 });
  await page.evaluate(() => window.present('result', false, { kind: 'draw', title: '流局', revealed: [], deltas: [0, 0, 0, 0] }));
  assert(await page.getByText('全員ノーテン').isVisible());
  assert.equal(await page.locator('.delta').count(), 4);
  await snapshot('draw');
  const exhaustive = { kind: 'draw', title: '流局', revealed: [
    { id: 2, hand: 'm1 m1 m3 m3 p3 p3 p0 p7 p7 s1 s1 s8 s8'.split(' '), melds: [], waits: ['p5'] },
    { id: 0, hand: 'm1 m2 m3 m4 m5 m6 p3 p3 p4 p0 s7 s8 s9'.split(' '), melds: [] },
  ], deltas: [1500, -1500, 1500, -1500] };
  // A ready dealer still passes in an East game with win-only continuation.
  for (const [winds, hand, label] of [['西北東南', 4, '親聴牌'], ['北東南西', 4, '親ノーテン'], ['西北東南', 2, '親流れ・2本場']]) {
    await page.evaluate(([r, seats, n]) => {
      window.present('result', false, { ...r, dealerRepeats: false }, seats, { onSeats() {} }, n);
    }, [exhaustive, winds, hand]);
    assert.equal(await page.locator('.draw-reason small').last().textContent(), label);
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const intro = await page.evaluate(r => {
    window.present('result', true, r, '西北東南');
    return [...document.querySelectorAll('.draw-player-head strong')].map(el => el.textContent);
  }, exhaustive);
  const seats = page.locator('.draw-player');
  const statuses = seats.locator('.draw-player-head strong');
  assert.deepEqual(intro, ['', '', '', ''], 'The title comes before East speaks');
  await page.waitForFunction(() => window.drawCalls.length === 1);
  assert.deepEqual(await statuses.allTextContents(), ['テンパイ', '', '', '']);
  assert.equal(await seats.nth(0).locator('[data-face]').count(), 13);
  assert.equal(await seats.nth(2).locator('[data-face]').count(), 0);
  assert(!await page.locator('.score-pay').isVisible());
  for (const [i, seat] of [2, 3, 0, 1].entries()) {
    await page.waitForFunction(n => window.drawCalls.length === n, i + 1);
    const calls = await page.evaluate(() => window.drawCalls.map(v => [v.seat, v.tenpai]));
    assert.deepEqual(calls.at(-1), [seat, seat === 2 || seat === 0]);
    const state = i % 2 ? 'noten' : 'tenpai';
    assert.equal(await page.locator('.score-draw-title p [data-declaration]').getAttribute('data-declaration'), state);
    assert.equal(await page.locator('.draw-player[data-active] strong').getAttribute('data-declaration'), state);
    assert.equal(await seats.locator('[data-declaration]').count(), i + 1, 'Only announced labels should be visible');
    await page.evaluate(() => window.finishCall());
  }
  await page.waitForFunction(() => document.querySelector('[data-show="transfer"]'));
  await replay.waitFor();
  assert.deepEqual(await page.evaluate(() => window.scoreCues), ['transfer']);
  assert.deepEqual(await statuses.allTextContents(), ['テンパイ', 'ノーテン', 'テンパイ', 'ノーテン']);
  assert.equal(await page.locator('.score-draw-title [data-declaration], .draw-player[data-active]').count(), 0);
  assert.equal(await seats.nth(1).locator('[data-face]').count(), 0);
  assert.equal(await seats.nth(2).locator('[data-face]').count(), 13);
  assert(await page.locator('.score-pay').isVisible());
  assert.equal(await page.locator('.draw-waits').innerText(), '待ち　五筒');
  await snapshot('draw-tenpai');
  for (const viewport of [{width: 390, height: 844}, {width: 320, height: 568}, {width: 844, height: 390}]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(() => [...document.querySelectorAll('.draw-player')].every(panel => {
      const faces = panel.querySelectorAll('.mj-tile');
      const p = panel.getBoundingClientRect();
      return faces.length && [...faces].every(face => {
        const r = face.getBoundingClientRect(); return r.left >= p.left - 1 && r.right <= p.right + 1;
      });
    }));
  }
  await replay.click();
  for (const [i, viewport] of [{width: 390, height: 844}, {width: 320, height: 568},
    {width: 844, height: 390}, {width: 568, height: 320}].entries()) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(index => {
      const active = document.querySelector('.draw-player[data-active]');
      if (!active || [...active.parentElement.children].indexOf(active) !== index) return false;
      const hand = active.querySelector('.win-hand').getBoundingClientRect();
      const scroll = document.querySelector('.score-scroll').getBoundingClientRect();
      const bar = document.querySelector('.score-controls').getBoundingClientRect();
      return hand.height > 0 && hand.top >= scroll.top - 1 && hand.bottom <= scroll.bottom + 1
        && bar.bottom <= innerHeight && bar.top >= 0;
    }, i, {timeout: 3500});
    if (i < 3) await page.evaluate(() => window.finishCall());
  }
  await skip.click();
  assert((await page.evaluate(() => window.drawCalls.at(-1))).stopped);
  assert.deepEqual(await statuses.allTextContents(), ['テンパイ', 'ノーテン', 'テンパイ', 'ノーテン']);
  const count = await page.evaluate(() => window.drawCalls.length);
  await page.evaluate(r => window.present('result', false, r, '西北東南'), exhaustive);
  assert(await replay.isVisible());
  assert.equal(await page.evaluate(() => window.drawCalls.length), count, 'A restored draw spoke again');
  await page.evaluate(r => window.present('result', false, r, '西北東南', { prefs: { showHints: false } }), exhaustive);
  assert.equal(await page.locator('.draw-waits').count(), 0, 'Hidden hints must stay hidden on the draw sheet');
  await page.evaluate(hand => {
    window.showBoardResult = (mask, winds = '西北東南', options = {}) => {
      const revealed = [];
      for (let id = 0; id < 4; id++) if (mask & 1 << id) revealed.push({ ...hand, id });
      const n = revealed.length;
      const deltas = [0, 1, 2, 3].map(id => !n || n === 4 ? 0 : mask & 1 << id ? 3000 / n : -3000 / (4 - n));
      window.present('result', !!options.autoplay, { kind: 'draw', title: '流局', revealed, deltas }, winds,
        { onSeats() {}, ...options });
    };
    // All 16 splits with every dealer. Confirm that zero exchange has explicit
    // signs and never silently claims the outstanding 1,000-point deposit.
    for (let mask = 0; mask < 16; mask++) for (const winds of ['東南西北', '南西北東', '西北東南', '北東南西']) {
      window.showBoardResult(mask, winds);
      const cards = [...document.querySelectorAll('.draw-account')];
      const n = mask.toString(2).replaceAll('0', '').length;
      const summary = document.querySelector('.draw-reason').textContent;
      if (cards.length !== 4 || summary.includes('点棒移動なし') !== (n === 0 || n === 4))
        throw Error('Draw summary for mask ' + mask);
      for (const [id, card] of cards.entries()) {
        const tenpai = Boolean(mask & (1 << id));
        const gain = ['', '+3,000', '+1,500', '+1,000', '±0'][n];
        const loss = ['±0', '-1,000', '-1,500', '-3,000', ''][n];
        if (card.dataset.seat !== String(id) || card.querySelector('div span').textContent !== winds[id]
            || card.querySelector('strong').textContent !== (tenpai ? gain : loss)
            || card.querySelector('em').dataset.declaration !== (tenpai ? 'tenpai' : 'noten')
            || card.querySelector('em').textContent !== (tenpai ? 'テンパイ' : 'ノーテン'))
          throw Error('Seat ' + id + ' mismatch for ' + mask + ' at ' + winds);
      }
    }
    window.showBoardResult(6);
  }, exhaustive.revealed[0]);
  for (const [width, height] of [[320,480], [375,515], [568,320], [844,390], [820,1024], [1440,900]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(({width, height}) => {
      const items = [...document.querySelectorAll('.draw-account,.draw-reason, .score-controls button')]
        .map(el => el.getBoundingClientRect()).filter(r => r.width);
      const [self, right, top, left] = [...document.querySelectorAll('.draw-account')].map(el => el.getBoundingClientRect());
      return innerWidth === width && innerHeight === height && items.length === 8 &&
        top.bottom < left.top && left.right < self.left && self.right < right.left && right.bottom < self.top &&
        items.every((r, i) => r.width && r.height && r.left >= 0 && r.top >= 0 && r.bottom <= height && r.right <= width &&
          !items.slice(i + 1).some(s => s.left < r.right && r.left < s.right && s.top < r.bottom && r.top < s.bottom));
    }, {width, height}, {timeout: 3500});
    await snapshot('draw-board-' + width);
  }
  await page.evaluate(() => {
    window.batch = [];
    window.showBoardResult(6, '西北東南', {
      autoplay: true, prefs: { concise: true, voice: false },
      onSeats: (n, settled = false, speaker = null) => window.batch.push([n, settled, speaker]),
    });
  });
  await page.locator('[data-show="settled"] .draw-ledger').waitFor();
  assert.deepEqual(await page.evaluate(() => window.batch), [[0, false, null], [4, false, null], [4, true, null]],
    'Batch mode should never pick a single speaker');
  assert.equal(await page.evaluate(() => window.drawCalls.length), count, 'Concise muted result should batch all four calls');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => window.showBoardResult(6, '西北東南', { autoplay: true, prefs: { voice: true } }));
  await page.waitForFunction(n => window.drawCalls.length === n + 1, count);
  await skip.click();
  assert((await page.evaluate(() => window.drawCalls.at(-1))).stopped);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => window.present('result', true, {kind: 'draw', title: '四風連打', revealed: [], deltas: [0,0,0,0]}));
  assert.equal(await seats.count(), 0);
  assert.equal(await replay.count(), 0);
  await page.evaluate(() => window.present('final'));
  assert.equal(await page.locator('.standing').count(), 4);
  await snapshot('final');
  await page.evaluate(checkResultPortraits);
  await page.setViewportSize({ width: 375, height: 515 });
  await page.goto(server.resolvedUrls.local[0] + '?game=tsukikage');
  await page.locator('body[data-game="tsukikage"][data-screen="title"] #foyer button').first().waitFor();
  await page.evaluate(checkResultPortraits);
  await checkLocalizedInk(page, client);
  if (client) await client.detach();
  assert.deepEqual(errors, []);
  await page.close();
}

try {
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await engines[name].launch();
    try { await verify(browser, name); console.log(name + ' score presentation passed'); }
    finally { await browser.close(); }
  }
} finally { await server.close(); }
