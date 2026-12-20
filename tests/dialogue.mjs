// node tests/dialogue.mjs
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, watch: null, hmr: false } });
await server.listen();

async function verify(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage();
    await page.goto(server.resolvedUrls.local[0]);
    await page.locator('#foyer button').first().waitFor();
    await page.evaluate(async () => {
      const { railHTML } = await import('/src/match-menu.js');
      const { showDialogue, resetDialogue, showWinDialogue } = await import('/src/games/current.js');
      document.body.dataset.screen = 'table';
      document.querySelector('#foyer').hidden = true;
      document.querySelector('#match-screen').hidden = false;
      document.querySelector('#game-rail').innerHTML = railHTML();
      document.querySelector('.table-type').textContent = '東風戦';
      const state = { phase: 'playing', players: [{ characterId: '03' }], event: { type: 'riichi', player: 0 } };
      window.say = enabled => showDialogue(state, { dialogue: enabled });
      window.stopLine = resetDialogue;
      const dialog = document.createElement('div');
      dialog.innerHTML = '<div class="score-win"><div class="score-player"></div></div>';
      const { lines } = await import('/src/games/base/dialogue-lines.js');
      for (const [result, trigger] of [[{ yakuman: 1 }, 'yakuman'], [{ han: 13 }, 'yakuman'], [{ han: 12 }, 'win']]) {
        const won = { ...state, result: { winner: 0, ...result } };
        showWinDialogue(dialog, won, { dialogue: false });
        if (dialog.querySelector('.win-dialogue')) throw Error('Winner dialogue was disabled');
        showWinDialogue(dialog, won, { dialogue: true });
        const quote = dialog.querySelector('.win-dialogue');
        if (!lines['03'][trigger].includes(quote?.textContent)) throw Error('Incorrect winner dialogue');
        quote.remove();
      }
    });
    const sizes = [
      [320, 500], [340, 560], [350, 560], [360, 640], [375, 502], [390, 844], [470, 560],
      [320, 285], [512, 300], [568, 285], [568, 320], [667, 375], [800, 360], [820, 390],
      [844, 390], [820, 1024], [1024, 768], [1440, 900],
    ];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const expanded of [false, true]) {
        const metrics = await page.evaluate(async expanded => {
          window.stopLine();
          document.body.classList.toggle('table-expanded', expanded);
          await document.fonts.ready;
          const rail = document.querySelector('#game-rail');
          const controls = () => rail.querySelector('.rail-prefs').getBoundingClientRect();
          const before = controls();
          window.say(true);
          const line = rail.querySelector('.table-dialogue');
          line.lastChild.textContent = ' こんな点数、初めてかも';
          const box = line.getBoundingClientRect();
          const bar = rail.getBoundingClientRect();
          const after = controls();
          window.say(false);
          return {
            inside: box.top >= bar.top && box.left >= bar.left && box.right <= bar.right && box.bottom <= bar.bottom,
            clear: box.right <= after.left || box.bottom <= after.top,
            still: before.left === after.left && before.top === after.top,
            off: !rail.querySelector('.table-dialogue'),
            text: [Math.round(box.width), Math.round(box.height), Math.round(bar.height), Math.round(after.left)],
          };
        }, expanded);
        assert(metrics.inside && metrics.clear && metrics.still && metrics.off, JSON.stringify([engine.name(), width, height, expanded, metrics]));
      }
    }
    console.log(engine.name() + ' dialogue passed');
  } finally { await browser.close(); }
}
try {
  await verify(chromium);
  await verify(webkit);
} finally { await server.close(); }
