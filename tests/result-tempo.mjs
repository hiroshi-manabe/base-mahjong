// Drive the real result view one millisecond either side of each authored
// deadline. Only the scene clock and speech completion are controlled here.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';

async function setup() {
  const { game } = await import('/src/games/catalog.js');
  const { sound } = await import('/src/sound.js');
  const { mountScoreShow, resultHTML } = await import('/src/win-show.js');
  const players = game.players.slice(0,4).map(({ name, id: characterId }, id) =>
    ({ name, characterId, id, wind: '西北東南'[id], score: 25000 }));
  const win = { kind: 'ron', title: 'ロン', winner: 0, loser: 1, han: 1, fu: 30, points: 1000,
    deltas: [1000, -1000, 0, 0], melds: [], uraDora: [],
    hand: 'm1 m2 m3 p2 p3 p4 s2 s3 s4 s6 s6 m5 m6 m7'.split(' '), yaku: [{ name: '平和', han: 1 }] };
  const draw = { kind: 'draw', title: '流局', revealed: [], deltas: [0,0,0,0] };
  const limit = { ...win, han: 5, points: 8000, deltas: [8000, -8000, 0, 0],
    hand: 'm1 m2 m3 p1 p2 p3 s1 s2 s3 s6 s6 m5 m6 m7'.split(' '),
    yaku: [{ name: '平和', han: 1 }, { name: '三色同順', han: 2 }, { name: 'ドラ', han: 2 }] };
  const yakuman = { ...win, han: 0, fu: 0, yakuman: 1, points: 32000,
    hand: 'm1 m9 p1 p9 s1 s9 z1 z2 z3 z4 z5 z6 z6 z7'.split(' '),
    deltas: [32000, -32000, 0, 0], yaku: [{ name: '国士無双', yakuman: 1 }] };
  const dialog = document.querySelector('#dialog');
  const $ = selector => dialog.querySelector(selector);
  dialog.showModal();
  window.startResult = (kind, concise = false, entrance) => {
    const result = { draw, win, yakuman, limit }[kind];
    const state = { players, roundWind: '東', handNumber: 1, honba: 0, dora: [kind === 'limit' ? 's5' : 's8'],
      actions: [{ type: 'next', id: 'next' }], result };
    $('.dialog-body').innerHTML = resultHTML(state, {});
    window.seats = [];
    mountScoreShow(dialog, 'result', state, { entrance, prefs: { concise, muted: true },
      onSeats: (_count, _settled, id) => { if (id != null) window.seats.push(id); } });
  };
  window.snapshot = () => {
    const scene = $('.score-scene');
    if (scene.dataset.show !== 'reading') return scene.dataset.show;
    if (!$('[data-action]').disabled) throw Error('Next enabled during reading');
    if (scene.hasAttribute('data-total')) return 'total';
    if (scene.hasAttribute('data-opening')) return 'opening';
    if ($('[data-ink]')) return $('[data-ink]').textContent;
    return $('.draw-player[data-active]') ? 'seat-' + window.seats.at(-1) : window.seats.length ? 'hold' : 'draw';
  };
  window.stallNextYaku = () => {
    const narrate = sound.narrateYaku;
    sound.narrateYaku = (_cue, { signal }) => new Promise(resolve => {
      sound.narrateYaku = narrate;
      window.release = resolve;
      signal.addEventListener('abort', resolve, { once: true });
    });
  };
  return game.transitions.timing;
}

async function check(browser, url, game) {
  const page = await browser.newPage({ viewport: { width: 1144, height: 768 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(url + 'tests/level2.html?manual=1&scene=title&level=1&game=' + game);
    const f = await (await page.waitForSelector('#game:not([inert])')).contentFrame();
    const epoch = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: new Date(epoch) });
    await page.clock.pauseAt(new Date(epoch + 3000));
    const t = await f.evaluate(setup);
    const phase = () => f.evaluate(() => window.snapshot());
    const advance = ms => page.clock.fastForward(ms);
    async function lasts(name, ms) {
      assert.equal(await phase(), name);
      await advance(ms - 1);
      assert.equal(await phase(), name);
      await advance(1);
    }

    await f.evaluate(() => window.startResult('win',false,new Promise(resolve => { window.uncover = resolve; })));
    await advance(1500);
    assert.equal(await phase(), '');
    await f.evaluate(() => window.uncover());
    await lasts('平和', t.yakuMs);
    assert.equal(await phase(),'total');
    await f.evaluate(() => window.startResult('draw'));
    await lasts('draw', t.drawIntroMs);
    for (const id of [2,3,0,1]) await lasts('seat-' + id, t.drawSeatMs);
    await lasts('hold', t.drawHoldMs);
    await lasts('transfer', t.transferMs);
    assert.equal(await phase(), 'settled');

    // The zero-duration option goes straight to the same balances. In
    // particular a win with a positive delta must never count over zero ms.
    await f.evaluate(async () => {
      const { game } = await import('/src/games/catalog.js');
      game.transitions.timing.transferMs = 0;
      game.table.effects = { transfer: 'count' };
      window.startResult('draw');
    });
    await lasts('draw', t.drawIntroMs);
    for (const id of [2,3,0,1]) await lasts('seat-' + id, t.drawSeatMs);
    await lasts('hold', t.drawHoldMs);
    assert.equal(await phase(), 'settled');
    assert(await f.locator('.draw-ledger').isVisible());
    assert(await f.locator('.draw-details-button').isEnabled());
    await f.evaluate(() => window.startResult('win'));
    await lasts('平和', t.yakuMs);
    await lasts('total', t.winTotalMs);
    assert.equal(await phase(), 'settled');
    assert.equal(await f.locator('[data-counting]').count(), 0);
    assert.match(await f.locator('.delta[data-seat="0"] small').textContent(), /26,000/);
    await f.evaluate(async ms => {
      const { game } = await import('/src/games/catalog.js');
      game.transitions.timing.transferMs = ms;
      delete game.table.effects;
    }, t.transferMs);

    await f.evaluate(() => window.startResult('yakuman'));
    await lasts('opening', t.yakumanIntroMs);
    await lasts('国士無双', t.yakuMs);
    assert.equal(await f.locator('[data-ink]').textContent(), '役満');
    assert.equal(await f.locator('[data-ink-value]').textContent(), '32,000 点');
    assert.equal(await f.locator('.score-award').isVisible(), false);
    await lasts('total', t.winTotalMs);
    assert.equal(await phase(), 'settled');
    assert.equal(await f.locator('[data-limit] .score-word').textContent(), '役満');
    assert(await f.locator('.score-award').isVisible());

    await f.evaluate(() => {
      window.stallNextYaku();
      window.startResult('win');
    });
    await advance(t.yakuMs + 100);
    assert.equal(await phase(), '平和', 'Voice must finish even after the minimum duration');
    await f.evaluate(() => window.release());
    assert.equal(await phase(), 'total');
    await f.locator('[data-score="skip"]').evaluate(el => el.click());
    assert.equal(await phase(), 'settled');
    assert.equal(await f.locator('[data-limit] .score-word').textContent(), '和了');
    await advance(330);
    await f.locator('[data-score="replay"]').evaluate(el => el.click());
    await lasts('平和', t.yakuMs);
    await lasts('total', t.winTotalMs);
    assert.equal(await phase(), 'settled');

    await f.evaluate(() => window.startResult('win', true));
    await lasts('opening', 440);
    await lasts('平和', 450);
    assert.equal(await phase(), 'settled');
    // A work without an on-table win label gets a separate introduction.
    // Exercise the fallback for yakuman and a direct move to settlement.
    await f.evaluate(async () => {
      const { game } = await import('/src/games/catalog.js');
      game.table = { ...game.table, announcements: {} };
      game.transitions = { timing: { winIntroMs: 381, limitIntroMs: 419, winTotalMs: 0 } };
      window.startResult('win');
    });
    await lasts('opening', 381);
    await lasts('平和', 900);
    assert.equal(await phase(), 'settled');
    for (const kind of ['limit', 'yakuman']) {
      await f.evaluate(name => window.startResult(name), kind);
      await lasts('opening', 419);
      assert.equal(await phase(), kind === 'limit' ? '平和' : '国士無双');
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await f.evaluate(() => window.startResult('yakuman'));
    assert.equal(await phase(), 'settled');
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), game, 'draw, opening, yaku, total, replay, skip, concise and reduced motion passed');
  } finally { await page.close(); }
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try { await Promise.all(['slate', 'voltage'].map(game => check(browser, url, game))); }
    finally { await browser.close(); }
  }
});
