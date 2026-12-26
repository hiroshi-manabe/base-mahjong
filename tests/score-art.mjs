// Live image labels at both authoring levels. Only the voice is held by
// the test, so the game still owns the reveal, skip and replay lifetimes.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';

async function holdVoice() {
  const { sound } = await import('/src/sound.js');
  window.voices = [];
  sound.narrateYaku = (cue, { signal, onReady }) => new Promise(resolve => {
    window.voices.push(cue.name);
    window.releaseVoice = () => { onReady(); resolve(); };
    window.activeVoice = signal;
    signal.addEventListener('abort', resolve, { once: true });
    // The combined wind will report ready after the loading caption.
    if (cue.name !== 'ダブ東') onReady();
  });
}

async function doubleWind(stress = false) {
  const { roster } = await import('/src/games/content.js');
  const { dialogBody } = await import('/src/dialogs.js');
  const { mountScoreShow } = await import('/src/win-show.js');
  const players = roster.slice(0, 4).map(({ name, id: characterId }, id) =>
    ({ name, characterId, id, wind: '東南西北'[id], score: 25000 }));
  const state = {
    players, roundWind: '東', handNumber: 1, honba: 0, dora: ['s4'], actions: [{ type: 'next', id: 'next' }],
    result: {
      kind: 'ron', title: 'ロン', winner: 0, loser: 1, han: 5, fu: 50, points: 12000,
      deltas: [12000, -12000, 0, 0], melds: [], uraDora: [],
      hand: 'm1 m2 m3 p2 p3 p4 s5 s5 s5 z1 z1 z1 p6 p6'.split(' '),
      yaku: [{ name: '場風 東', han: 1 }, { name: '自風 東', han: 1 }, { name: 'ドラ', han: 3 }],
    },
  };
  // Synthetic capacity check, independent of the legality of four kans
  // alongside this hand. Reserve five slots on each indicator row.
  if (stress) {
    state.players[0].name = '長い名前の対局者';
    state.honba = 12;
    state.dora = ['s4','m3','p3','z3','z4'];
    state.result.uraDora = ['p9','z5','z6','z7','p1'];
  }
  window.voices.length = 0;
  const dialog = document.querySelector('#dialog');
  dialog.querySelector('.dialog-body').innerHTML = dialogBody('result', { state, rules: {} });
  mountScoreShow(dialog, 'result', state);
}

const layer = '[data-target="win.yaku"]';
const sheet = '[data-target="result.win"]';

async function checkWord(root, selector, text, asset) {
  const word = root.locator(selector);
  const art = word.locator('.score-word.is-ready img[src$="/' + asset + '.svg"]');
  await art.waitFor();
  assert.equal(await word.textContent(), text, 'Preserve the accessible label');
  assert(await art.evaluate(img => img.naturalWidth && img.alt === '' && getComputedStyle(img).opacity !== '0'));
}

async function checkCue(f, game, level, heat = 'low') {
  assert.equal(await f.locator(sheet).count(), 0);
  if (level === 2) {
    const graphic = game === 'slate' ? '.inlet-sun' : '.surge-bolt';
    await f.locator(layer + ' ' + graphic).waitFor();
    assert(await f.locator(layer).evaluate(el => el.inert && el.parentElement.classList.contains('score-hero')));
    if (game === 'voltage') assert.equal(await f.locator(layer).getAttribute('data-charge'), heat);
  }
  assert.equal(await f.locator(layer).count(), level - 1);
  // Compare the actual composition at each work's declared resolution.
  // A missing stylesheet can still leave all the expected DOM nodes.
  const positions = await f.locator('.score-win').evaluate(async el => {
    await Promise.all(el.querySelector('.win-hand').getAnimations().map(a => a.finished));
    const rect = selector => el.querySelector(selector).getBoundingClientRect();
    const rack = rect('.win-hand');
    const ink = rect('[data-ink]');
    const skip = rect('[data-score="skip"]');
    const frame = el.getBoundingClientRect();
    const panel = rect('.score-review');
    const tiles = [...el.querySelectorAll('.win-hand .mj-tile')].map(t => t.getBoundingClientRect());
    return {
      layout: el.dataset.scoreLayout,
      visible: tiles.filter(t => t.width > 0 && t.left >= frame.left && t.right <= frame.right &&
        t.top >= frame.top && t.bottom <= frame.bottom &&
        (t.bottom <= skip.top || t.right <= skip.left || t.left >= skip.right)).length,
      panel: panel.width > 0 && panel.left > ink.right && rack.top > ink.bottom,
      header: rect('.score-nameplate').width > 0 && rack.bottom < ink.top,
    };
  });
  assert.equal(positions.visible, 14, game + ' ' + JSON.stringify(positions));
  const layout = game === 'slate' ? 'panel' : 'header';
  assert.equal(positions.layout, layout);
  assert(positions[layout], JSON.stringify(positions));
}

async function checkSettled(f, level) {
  await f.locator('.score-win[data-show="settled"] .score-scroll').waitFor();
  if (level === 2) await f.locator(sheet + ' .score-scroll').waitFor();
  assert.equal(await f.locator(sheet).count(), level - 1);
  assert.equal(await f.locator(layer + ', .reading-yaku, [data-target="win.yakuman.opening"]').count(), 0);
  assert.equal(await f.locator('.score-scroll').count(), 1);
}

async function checkWind(f, game) {
  await f.evaluate(doubleWind, true);
  // Wait past the minimum dwell using the host's voice-loading state.
  await f.locator('.score-ordinal[data-loading]').waitFor();
  await checkCue(f, game, 2, 'high');
  await checkWord(f, '[data-ink]', '場風 東・自風 東', 'double-east');
  await checkWord(f, '[data-limit]', '満貫', 'mangan');
  const collisions = await f.locator('.score-win').evaluate(scene => {
    const tiles = scene.querySelectorAll('.score-dora .mj-tile');
    const obstacles = scene.querySelectorAll('.score-nameplate,.win-hand .mj-tile,[data-score="skip"],.score-award');
    const overlaps = (a,b) => a.width && b.width && a.top < b.bottom && a.bottom > b.top &&
      a.left < b.right && a.right > b.left;
    const failures = [];
    for (const tile of tiles) for (const el of obstacles) {
      if (overlaps(tile.getBoundingClientRect(), el.getBoundingClientRect())) failures.push(el.className);
    }
    return {count:tiles.length,failures};
  });
  assert.deepEqual(collisions, { count:10, failures:[] });
  const rows = f.locator('.reading-yaku:visible');
  assert.equal(await rows.count(), 2);
  await checkWord(rows.nth(0), 'dt', '場風 東', 'round-east');
  await checkWord(rows.nth(1), 'dt', '自風 東', 'seat-east');
  assert.equal(await f.locator('.score-reading-track i.lit').count(), 2);
  assert.deepEqual(await f.evaluate(() => window.voices), ['ダブ東']);
  const previous = await f.locator(layer).elementHandle();
  await f.evaluate(() => window.releaseVoice());
  await checkWord(f, '[data-ink]', 'ドラ', 'dora-3');
  await checkCue(f, game, 2, 'high');
  assert(!await previous.evaluate(el => el.isConnected));
  assert.equal(await f.locator('[data-ink-value]').textContent(), '3 翻');
  assert.deepEqual(await f.evaluate(() => window.voices), ['ダブ東', 'ドラ']);
  await f.evaluate(() => window.releaseVoice());
  await checkSettled(f, 2);
  await checkWord(f, '.yaku-lines > :last-child dt', 'ドラ', 'dora-3');
  assert.equal(await f.locator('.score-award strong').textContent(), '12,000');
}

async function check(browser, url, game) {
  const viewport = game === 'slate' ? { width: 1024, height: 768 } : { width: 1144, height: 582 };
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => { if (/extension unavailable/.test(m.text())) errors.push(m.text()); });
  page.setDefaultTimeout(15000);
  try {
    const extra = game === 'slate' ? 'win' : 'yakuman';
    for (const [level, scene] of [[1, 'ron'], [1, extra], [2, 'ron'], [2, extra]]) {
      if (scene === 'ron') {
        await page.goto(url + `tests/level2.html?manual=1&game=${game}&scene=ron&level=${level}`);
      } else {
        // The manual camera hides the toolbar. Reuse its scene switch so
        // we can keep the same browser cache and outer page.
        await page.locator(`button[data-scene="${scene}"]`).evaluate(el => el.click());
      }
      const f = await (await page.waitForSelector('#game:not([inert])')).contentFrame();
      await f.evaluate(holdVoice);
      const broken = scene === 'ron' && game === 'voltage' && level === 1;
      const pattern = '**/games/voltage/score-art/pinfu.svg';
      if (broken) await page.route(pattern, route =>
        route.fulfill({ contentType: 'image/svg+xml', body: 'invalid image bytes' }));
      const response = broken && page.waitForResponse(pattern);
      await f.getByRole('button', { name: scene === 'ron' ? 'ロン' : 'ツモ', exact: true }).click();
      const [text, asset] = { ron: ['平和', 'pinfu'], win: ['門前清自摸和', 'menzen-tsumo'],
        yakuman: ['国士無双', 'kokushi'] }[scene];
      await f.locator('.score-win:not([data-opening]) .reading-yaku').first().waitFor({ state: 'attached' });
      if (broken) {
        await (await response).finished();
        await page.unroute(pattern);
        await checkWord(f, '[data-limit]', '和了', 'win');
        const caption = f.locator('[data-ink] .score-word > bdi');
        assert.equal(await caption.textContent(), text);
        assert(await caption.evaluate(el => el.offsetWidth && getComputedStyle(el).opacity === '1'));
      } else await checkWord(f, '[data-ink]', text, asset);
      await checkCue(f, game, level, scene === 'yakuman' ? 'max' : 'low');
      const skip = f.locator('[data-score="skip"]');
      await skip.click();
      await checkSettled(f, level);
      assert(await f.evaluate(() => window.activeVoice.aborted));
      if (broken) {
        const row = f.locator('.yaku-lines dt').first();
        assert.equal(await row.textContent(), text);
        assert.equal(await row.locator('img').count(), 0);
      } else await checkWord(f, '.yaku-lines > :first-child dt', text, asset);
      if (scene === 'ron' && level === 2) {
        await f.locator('.score-controls:not([inert]) [data-score="replay"]').click();
        await checkWord(f, '[data-ink]', text, asset);
        await checkCue(f, game, level);
        await skip.click();
        await checkSettled(f, level);
        await checkWind(f, game);
      }
      assert.deepEqual(errors, []);
    }
  } finally { await page.close(); }
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      await Promise.all(['slate', 'voltage'].map(game => check(browser, url, game)));
      console.log(name, 'levels 1 and 2 score art passed');
    } finally { await browser.close(); }
  }
});
