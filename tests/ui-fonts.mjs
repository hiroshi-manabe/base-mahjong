import assert from 'node:assert/strict';
import { chromium, webkit, firefox } from 'playwright';
import { readFile } from 'node:fs/promises';
import { withGames } from './framework-server.mjs';

// Load only the type module and neutral CSS. No request leaves this server
// or Playwright's stub, even when testing the optional remote font path.
async function check(browser, root) {
  const page = await browser.newPage();
  const remote = 'https://example.invalid/file.woff2';
  const response = { contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } };
  const headers = [];
  await page.route(remote, async route => {
    headers.push(await route.request().allHeaders());
    await route.fulfill({ ...response, body: await readFile('tests/games/voltage/fonts/reading.woff2') });
  });
  await page.route(root + 'bad.woff', route => route.fulfill({ ...response, body: 'invalid' }));
  await page.route(root + 'fonts.html', route => route.fulfill({ contentType: 'text/html', body:
    '<!doctype html><meta charset="utf-8"><style>:root{--sans:sans-serif;--serif:serif}</style>' +
    '<div class="dialogue-content">リーチ</div><b class="seat-name">澪</b>' +
    '<div class="base-profile"><p>門前で手を進める。</p></div><span data-font="prose">牌</span>' }));
  await page.goto(root + 'fonts.html');
  const result = await page.evaluate(async remote => {
    const { installFonts } = await import('/src/games/ui-fonts.js');
    await installFonts({ name: remote, message: remote, prose: 'tests/games/slate/fonts/reading.woff2', ui: 'bad.woff' });
    const family = selector => getComputedStyle(document.querySelector(selector)).fontFamily.split(',')[0];
    const failed = !document.body.hasAttribute('data-font-ui');
    await installFonts({ ui: remote });
    return {
      name: family('b'), message: family('div'), prose: family('p'), custom: family('span'),
      loaded: [...document.fonts].filter(font => font.status === 'loaded').length,
      failed, fallback: getComputedStyle(document.body).fontFamily,
    };
  }, remote);
  assert.equal(headers.length, 1);
  assert(!headers[0].referer && !headers[0].cookie);
  assert.equal(result.loaded, 2);
  assert.match(result.name, /MahjongReading/);
  assert.equal(result.message, result.name);
  assert.notEqual(result.name, result.prose);
  assert.equal(result.prose, result.custom);
  assert(result.fallback.startsWith(result.name) && result.fallback.endsWith('sans-serif'));
  assert(result.failed);
  await page.close();
  console.log(browser.browserType().name(), 'shared, local, remote and invalid fonts passed');
}

await withGames(async root => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit,firefox').split(',')) {
    const browser = await ({chromium,webkit,firefox})[name].launch();
    try { await check(browser, root); } finally { await browser.close(); }
  }
});
