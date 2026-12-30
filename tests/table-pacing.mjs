// Re-run saved hands against a built game. Observe visible state while
// leaving the worker, timers and animations intact.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';
import { preview } from 'vite';
import { checkpoint } from './fixtures/pacing.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';
import { fixedWall } from './sanma-fixture.js';

function observe({ save, prefs, menu, calls }) {
  localStorage.setItem('tsukikage.v1.checkpoint', JSON.stringify(save));
  localStorage.setItem('tsukikage.v1.prefs', JSON.stringify(prefs));
  const $ = selector => document.querySelector(selector);
  const trace = window.trace = [];
  const snapshot = () => {
    const left = $('.round-display strong');
    if (!left) return;
    const banner = $('.riichi-sweep');
    const record = {
      scene: $('#table').dataset.scene,
      seat: banner?.dataset.seat,
      compact: banner?.classList.contains('compact'),
      left: Number(left.textContent),
      discarded: document.querySelectorAll('.river .mj-tile').length,
      stake: !!$('.bet-anchor'),
      ready: !!$('#rack [data-action]:enabled'),
    };
    if (calls) {
      const source = $('.river-anchor.seat-0 .latest-tile');
      const seal = $('.call-seal');
      record.flying = !!$('.discard-cast');
      record.source = source?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && source.dataset.face;
      record.meld = $('.opponent-hand.seat-1 .meld-piece.sideways .mj-tile')?.dataset.face;
      record.call = seal?.querySelector('.call-stroke').textContent;
      record.duration = seal?.style.getPropertyValue('--call-duration');
    }
    if (banner) {
      const latest = $('.river .latest-tile')?.getBoundingClientRect();
      const area = banner.getBoundingClientRect();
      record.clear = latest && (area.bottom <= latest.top || latest.bottom <= area.top ||
        area.right <= latest.left || latest.right <= area.left);
    }
    if (JSON.stringify(trace.at(-1)?.state) === JSON.stringify(record)) return;
    trace.push({ time: Math.round(performance.now()), state: record });
    if (menu && banner) {
      menu = false;
      $('[data-cmd="table-menu"]').click();
    }
  };
  new MutationObserver(snapshot).observe(document, { childList: true, subtree: true });
}

// South claims East's first discard and immediately has a discard of its own.
// Replay the four-player chi choice. The three-player CPU chooses pon itself.
const chi = {
  ...checkpoint(['m123456789p34s22', 'm123p4567s118z222', 'm24568p2679s468z3', 'm13479p467s1358z4'], ['p3']),
  gameId: 'base', version: 3, cpu: [null, null, null], cpuLog: [['p3-45', 'z2'], [], []],
};
const pon = {
  gameId: 'base', version: 3, firstDealer: 0, rules: { sanma: true, length: 'single' },
  names: ['私', '01', '02'], lineup: ['00', '01', '02'], decisions: [],
  record: { id: 'pon', partial: false, hands: [] },
  round: { zhuangfeng: 0, jushu: 0, changbang: 0, lizhibang: 0, defen: [35000, 35000, 35000], sequence: 0,
    wall: fixedWall({ hands: ['m19p123457s135z12', 'p123456s123z1255', 'm19p012478s33678'], draws: 'z56' }) },
};

async function cpuCall(browser, url, save, { speed = 1, minimum = 180, duration = 500, concise = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 660 } });
  try {
    await page.addInitScript(observe, { save, calls: true,
      prefs: { speed, concise, noCalls: true, confirm: false, muted: true, dialogue: false } });
    await page.goto(url);
    await page.locator('[data-cmd="resume"]:visible').click();
    await page.locator('.drawn[data-action]').click();
    await page.waitForFunction(() => window.trace.some(({ state }) => state.meld && state.flying));
    const trace = await page.evaluate(() => window.trace);
    const first = trace.findIndex(({ state }) => state.flying);
    // The cast leaves the felt on contact. Measuring from the click or the
    // first river node would include the throw itself in the reaction time.
    const impact = trace.findIndex(({ state }, i) => i > first && !state.flying);
    const call = trace.findIndex(({ state }) => state.call);
    const end = trace.findIndex(({ state }, i) => i > call && !state.call);
    const next = trace.findIndex(({ state }, i) => i > impact && state.flying);
    const tile = save.rules.sanma ? 'z5' : 'p3';
    const label = save.rules.sanma ? 'ポン' : 'チー';
    assert(first >= 0 && impact > first && call > impact && end > call && next >= end, JSON.stringify(trace));
    const gap = trace[call].time - trace[impact].time;
    assert(gap >= minimum - 25, 'call too soon after contact ' + JSON.stringify(trace));
    for (const { state } of trace.slice(impact, call)) {
      assert.equal(state.source, tile);
      assert.equal(state.discarded, 1);
      assert(!state.meld && !state.ready);
    }
    const seal = trace[call].state;
    assert.equal(seal.call, label);
    assert.equal(seal.duration, duration + 'ms');
    assert.equal(seal.discarded, 0);
    assert.equal(seal.meld, tile);
    console.log(label, 'speed', speed, 'contact → call → next discard (ms)', gap, trace[next].time - trace[call].time);
  } finally { await page.close(); }
}

const scenarios = [
  { speed: 0, width: 820, height: 1024 },
  { speed: 1, width: 1100, height: 660 },
  { speed: 2, width: 568, height: 320, opponent: true },
  { speed: 2, width: 375, height: 515, opponent: true, reduce: true },
  { speed: 2, width: 390, height: 844, concise: true, menu: true },
];

async function check(browser, url, { speed, width, height, opponent = false, concise = false, reduce, menu }) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(observe, { save: presentationCheckpoint(opponent), menu,
      prefs: { speed, concise, noCalls: true, confirm: false, muted: true } });
    await page.goto(url);
    await page.locator('[data-cmd="resume"]:visible').click();
    if (!opponent) await page.locator('[data-cmd="riichi"]').click();
    await page.locator('.drawn[data-action]').click();
    if (menu) {
      await page.locator('dialog[open] .salon-menu').waitFor();
      await page.locator('.riichi-sweep').waitFor({ state: 'detached' });
      // Wait beyond the ordinary dwell and stake confirmation before closing.
      await page.waitForTimeout(420);
      assert.equal(await page.locator('.bet-anchor').count(), 0);
      assert.equal(await page.locator('.round-display strong').innerText(), '49');
      await page.locator('dialog[open] [data-cmd="close"]').click();
    } else if (process.env.CAPTURES) {
      await page.locator('.riichi-sweep').waitFor();
      await page.waitForTimeout(160);
      await page.screenshot({ path: process.env.CAPTURES + '/call-' + width + '.png' });
    }
    await page.waitForFunction(() => window.trace.some(t => t.state.stake && t.state.ready));
    const trace = await page.evaluate(() => window.trace);
    const stamp = trace.filter(t => t.state.seat != null);
    assert.equal(stamp.length, 1, 'the table changed under the banner ' + JSON.stringify(trace));
    const left = opponent ? 68 : 49;
    assert.deepEqual(stamp[0].state, {
      scene: 'table',
      seat: opponent ? '1' : '0', compact: !!(concise || reduce), left,
      discarded: opponent ? 2 : 21, stake: false, ready: false, clear: true,
    });
    const paid = trace.find(t => t.state.stake);
    assert.equal(paid.state.scene, 'riichi');
    assert.equal(paid.state.left, left, 'the next draw leaked into the stake confirmation');
    assert.equal(paid.state.ready, false);
    assert.equal(paid.state.seat, undefined);
    const turn = trace.at(-1);
    assert.equal(turn.state.left, opponent ? 65 : 45);
    assert.deepEqual(errors, []);
    console.log(width + 'px · speed ' + speed + ' · banner → stake → local turn (ms)',
      ...[stamp[0], paid, turn].map(t => t.time - stamp[0].time));
  } finally { await page.close(); }
}

// The next South discard is East. Both East and West can ron it. No stick
// should appear, even while switching to the second winner's score sheet.
async function rejectedRiichi(browser, url) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const save = checkpoint(['m123p123s123z5551', 'm123456789p34s22', 'm789p789s789z6661',
    'm248p4678s34679z4'], ['z4', 'z1']);
  try {
    await page.addInitScript(observe, { save,
      prefs: { speed: 2, noCalls: true, autoWin: true, confirm: false, muted: true } });
    await page.goto(url);
    await page.locator('[data-cmd="resume"]:visible').click();
    await page.locator('.drawn[data-action]').click();
    const more = page.locator('.score-pay-title');
    await more.filter({ hasText: 'ダブロン　1人目' }).waitFor();
    assert.equal(await page.locator('.riichi-pin').count(), 0);
    await page.getByRole('button', { name: '次へ', exact: true }).click();
    await more.filter({ hasText: 'ダブロン合計' }).waitFor();
    const states = await page.evaluate(() => window.trace.map(entry => entry.state));
    assert(states.some(s => s.seat === '1'));
    assert(states.every(s => s.scene !== 'riichi' && s.scene !== 'chase'));
    assert(states.every(s => !s.stake && !(s.ready && s.seat)));
    assert.equal(await page.locator('.riichi-pin').count(), 0);
    assert.equal(await page.locator('.earlier-win').count(), 1);
    assert.equal(await page.locator('.delta strong.gain').count(), 2);
  } finally { await page.close(); }
}

// Restore East 4 with the local player as dealer. Even with the sound off,
// the cloth, score frame and accepted sticks must tell the same story.
async function competingRiichi(browser, url) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const save = checkpoint(['m123456789p34s22', 'm123456789s34p22', 'm123456789s67p88',
    'm123406789p67s88'], ['z1', 'z1', 'z1', 'z1'], 1);
  save.rules.length = 'east';
  save.round.jushu = save.round.maxHand = 3;
  try {
    await page.addInitScript(observe, { save, prefs: { speed: 2, confirm: false, muted: true } });
    await page.goto(url);
    await page.locator('[data-cmd="resume"]:visible').click();
    await page.locator('[data-cmd="riichi"]').click();
    await page.locator('.drawn[data-action]').click();
    await page.locator('#table[data-scene="result"]').waitFor({ timeout: 15000 });
    const scenes = await page.evaluate(() => window.trace.map(t => t.state.scene));
    assert.deepEqual(scenes.filter((s, i) => s !== scenes[i - 1]), ['lastHand', 'riichi', 'chase', 'result']);
  } finally { await page.close(); }
}

const server = await preview({ base: '/mahjong/', preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
try {
  if (process.env.CAPTURES) await mkdir(process.env.CAPTURES, { recursive: true });
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/mahjong/';
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      for (const scenario of scenarios) await check(browser, url, scenario);
      await rejectedRiichi(browser, url);
      await competingRiichi(browser, url);
      await cpuCall(browser, url, chi);
      await cpuCall(browser, url, pon);
      await cpuCall(browser, url, chi, { speed: 0, minimum: 280, duration: 600 });
      await cpuCall(browser, url, pon, { speed: 2, minimum: 0, duration: 360 });
      await cpuCall(browser, url, chi, { concise: true, minimum: 0, duration: 220 });
      console.log(name, 'riichi visibility, stake order, menu pause, double ron and competing riichi passed');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
