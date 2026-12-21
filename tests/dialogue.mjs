// node tests/dialogue.mjs
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, watch: null, hmr: false } });
await server.listen();

async function mount() {
  const { railHTML } = await import('/src/match-menu.js');
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { showDialogue, resetDialogue, showWinDialogue } = await import('/src/games/current.js');
  const { lines } = await import('/src/games/base/dialogue-lines.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  document.querySelector('#game-rail').innerHTML = railHTML();
  document.querySelector('.table-type').textContent = '東風戦';
  const hand = 'm2 m3 m4 m6 m7 p5 p5 p8 p8 s3 s4 s5 s7'.split(' ');
  const players = ['あなた', '02', '03', '04'].map((name, id) => ({
    name, id, characterId: '0' + (id + 1), wind: '南西北東'[id], score: 25000,
    concealedCount: 13, melds: [], discards: hand.slice(0, 9).map(tile => ({ tile })),
  }));
  const state = {
    phase: 'playing', players, hand, dora: ['p4'], turn: 1, remaining: 34,
    roundWind: '東', handNumber: 2, honba: 0, riichiSticks: 0,
    actions: [{ type: 'pon', label: 'ポン', id: 'pon' }, { type: 'pass', label: '見送り', id: 'pass' }],
  };
  window.paint = () => {
    document.querySelector('#felt').innerHTML = feltHTML(state, { player: 1 });
    document.querySelector('#rack').innerHTML = rackHTML(state, {});
  };
  window.paint();
  await document.fonts.ready;
  window.say = (player, type = 'riichi', enabled = true) =>
    showDialogue({ ...state, event: { type, player, tile: 'p5' } }, { dialogue: enabled });
  window.stopLine = resetDialogue;
  const dialog = document.createElement('div');
  dialog.innerHTML = '<div class="score-win"><div class="score-player"></div></div>';
  for (const [result, trigger] of [[{ yakuman: 1 }, 'yakuman'], [{ han: 13 }, 'yakuman'], [{ han: 12 }, 'win']]) {
    for (const winner of [0, 1, 2, 3]) {
      const won = { ...state, result: { winner, ...result } };
      showWinDialogue(dialog, won, { dialogue: false });
      if (dialog.querySelector('.win-dialogue')) throw Error('Winner dialogue was disabled');
      showWinDialogue(dialog, won, { dialogue: true });
      const quote = dialog.querySelector('.win-dialogue');
      if (winner === 0 ? quote : !lines[players[winner].characterId][trigger].includes(quote?.textContent))
        throw Error('Incorrect winner dialogue for seat ' + winner);
      quote?.remove();
    }
  }
}

function check(expanded) {
  window.stopLine();
  document.body.classList.toggle('table-expanded', expanded);
  window.paint();
  const rect = sel => document.querySelector(sel).getBoundingClientRect();
  const bounds = rect('.table-surface');
  const controls = rect('.rail-prefs');
  const call = rect('.call-btn');
  const discard = rect('.latest-tile');
  const bubble = () => document.querySelector('.table-dialogue');
  for (const type of ['riichi', 'discard', 'pon']) {
    window.say(0, type);
    if (bubble()) throw Error('Player got a bubble on ' + type);
  }
  for (const seat of [1, 2, 3]) {
    window.say(seat, seat === 2 ? 'riichi' : 'discard');
    const line = bubble();
    const id = '0' + (seat + 1);
    const label = line.querySelector('.dialogue-speaker').textContent;
    if (label !== ['', '下家', '対面', '上家'][seat] + ' ' + id ||
        line.querySelector('.dialogue-portrait text').textContent !== id) throw Error('Wrong speaker ' + label);
    const box = line.getBoundingClientRect();
    if (box.top < bounds.top || box.left < bounds.left || box.right > bounds.right || box.bottom > bounds.bottom)
      throw Error('Outside table ' + JSON.stringify({ seat, box, bounds }));
    const compass = rect('.compass');
    if (box.left < compass.right && box.right > compass.left && box.bottom > compass.top && box.top < compass.bottom)
      throw Error('Obscured score ' + JSON.stringify({ seat, box, compass }));
    const anchor = rect('.nameplate.seat-' + seat);
    if (seat === 2 ? box.top < anchor.bottom : seat === 1 ? box.right > anchor.right + 1 : box.left < anchor.left - 1)
      throw Error('Wrong anchor ' + JSON.stringify({ seat, box, anchor }));
    const outline = line.querySelector('.dialogue-outline path');
    const hit = () => line.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    if (getComputedStyle(outline).fillOpacity !== '0.5' || !outline.getAttribute('d') ||
        getComputedStyle(line).pointerEvents !== 'none' || line.getAnimations().length || hit())
      throw Error('Bubble fill, tail, pointer events or reduced motion');
    // A non-interactive bubble must still paint above the raised felt.
    line.style.pointerEvents = 'auto';
    if (!hit()) throw Error('Bubble hidden behind table');
    line.style.removeProperty('pointer-events');
    if (document.querySelectorAll('.table-dialogue').length !== 1 || controls.left !== rect('.rail-prefs').left ||
        call.top !== rect('.call-btn').top || discard.left !== rect('.latest-tile').left)
      throw Error('Extra dialogue or layout shift');
  }
  window.say(1, 'discard', false);
  if (bubble()) throw Error('Disabled dialogue remained visible');
}

async function verify(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.goto(server.resolvedUrls.local[0]);
    await page.locator('#foyer button').first().waitFor();
    await page.evaluate(mount);
    const sizes = [
      [320, 500], [340, 560], [350, 560], [360, 640], [375, 502], [390, 740], [390, 844], [470, 560],
      [320, 285], [512, 300], [568, 285], [568, 320], [667, 375], [800, 360], [820, 390],
      [844, 390], [820, 1024], [1024, 768], [1280, 760], [1440, 900], [2560, 900],
    ];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const expanded of [false, true]) await page.evaluate(check, expanded);
    }
    // Keep the same utterance across a felt rebuild and orientation change.
    await page.evaluate(() => {
      document.body.classList.remove('table-expanded');
      window.say(1);
      window.paint();
    });
    await page.setViewportSize({ width: 375, height: 502 });
    await page.waitForFunction(() => {
      const line = document.querySelector('.table-dialogue');
      return line && line.getBoundingClientRect().right < innerWidth && line.querySelector('.dialogue-portrait').clientWidth;
    }, null, { timeout: 1800 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const animations = await page.evaluate(() => {
      window.say(2);
      return document.querySelector('.table-dialogue').getAnimations().map(a => a.effect.getComputedTiming().endTime);
    });
    assert.deepEqual(animations, [165, 1900]);
    await page.locator('.table-dialogue').waitFor({ state: 'detached', timeout: 3000 });
    console.log(engine.name() + ' dialogue passed');
  } finally { await browser.close(); }
}
try {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    await verify(({ chromium, firefox, webkit })[name.trim()]);
  }
} finally { await server.close(); }
