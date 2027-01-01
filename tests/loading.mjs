// Exercise the published assets. Holding the server response also stalls real module workers.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, firefox, webkit } from 'playwright';
import { preview } from 'vite';

const fixture = JSON.parse(await readFile(new URL('./fixtures/v1-hand.json', import.meta.url)));
const builtPage = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const browsers = { chromium, firefox, webkit };
const names = (process.env.BROWSERS || 'chromium,firefox,webkit').split(',').map(name => name.trim());
let held;
const server = await preview({
  base: '/base-mahjong/',
  logLevel: 'error',
  preview: { host: '127.0.0.1', port: 0 },
  plugins: [{
    name: 'hold-loading-assets',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!held?.pattern.test(req.url)) return next();
        const gate = held;
        if (gate.streamPage) {
          const cut = builtPage.indexOf('<symbol id="p6"');
          assert(cut > builtPage.indexOf('id="tile-atlas"') && cut > 0);
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.write(builtPage.slice(0, cut));
          gate.seen.resolve(true);
          gate.response.promise.then(() => { if (!res.destroyed) res.end(builtPage.slice(cut)); });
          return;
        }
        gate.seen.resolve(true);
        gate.response.promise.then(code => {
          if (res.destroyed) return;
          if (code === 200) return next();
          res.writeHead(code, { 'Cache-Control': 'no-store' });
          res.end();
        });
      });
    },
  }],
});
const url = server.resolvedUrls.local[0];
const asset = {
  entry: /\/assets\/index-[^/]+\.js$/,
  style: /\/assets\/main-[^/]+\.css$/,
  worker: /\/assets\/worker-[^/]+\.js$/,
};
function hold(pattern, streamPage = false) {
  const gate = { pattern, streamPage, seen: Promise.withResolvers(), response: Promise.withResolvers() };
  held = gate;
  return {
    async waitForRequest() {
      assert(await Promise.race([gate.seen.promise, delay(6000, false, { ref: false })]), `No request matched ${pattern}`);
    },
    release(code = 200) { held = null; gate.response.resolve(code); },
  };
}
async function ensurePaint(page, name, title = 'ベース麻雀') {
  const splash = page.locator('#boot-screen');
  await splash.waitFor();
  assert.equal(await splash.locator('#boot-title').textContent(), title);
  assert(await page.locator('#boot-default').isVisible());
  assert.equal(await page.locator('#foyer').isVisible(), false);
  assert.equal(await splash.locator('.loading-track').evaluate(el => getComputedStyle(el, '::after').animationName), 'none');
  if (name === 'chromium') {
    await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length);
  }
}

// Check each label separately. A heading and a status can use different
// typefaces, but the characters of a Chinese or Korean word must stay together.
async function checkLoadingFonts(page, name, lang, ...selectors) {
  assert.equal(await page.locator('html').getAttribute('lang'), lang);
  const client = name === 'chromium' && await page.context().newCDPSession(page);
  if (client) {
    await client.send('DOM.enable');
    await client.send('CSS.enable');
  }
  for (const selector of selectors) {
    const el = page.locator(selector);
    await el.waitFor();
    // The entry module may still be withheld. Firefox resolves fonts.ready
    // only after that request completes, so inspect the visible local faces now.
    const stack = await el.evaluate(node => getComputedStyle(node).fontFamily);
    const text = await el.textContent();
    const label = [page.url(), selector, text].join(' ');
    const regional = { 'zh-Hans': /\bSC\b/, 'zh-Hant': /\bTC\b/, ko: /\bKR\b/ };
    assert.match(stack, regional[lang], label);
    assert.doesNotMatch(stack.split(',')[0], /Hiragino|Yu (Mincho|Gothic)|Meiryo|CJK JP|Tsukikage Brush/i, label);
    if (!client) continue;
    const { root } = await client.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const measure = () => client.send('CSS.getPlatformFontsForNode', { nodeId });
    let { fonts } = await measure();
    // A platform can legitimately use a different face for an ellipsis or
    // space. Recheck just the script in the original leaf while loading is held.
    const letters = text.replace(/[^\p{Script=Han}\p{Script=Hangul}]/gu, '');
    assert(letters, label);
    if (fonts.length > 1 && letters !== text) {
      await el.evaluate((node, value) => {
        node.textContent = value;
        // CDP reads the existing layout. Immediately after a text change
        // the old runs are gone and the new ones may not exist yet.
        void node.offsetWidth;
      }, letters);
      try { ({ fonts } = await measure()); }
      finally { await el.evaluate((node, value) => { node.textContent = value; }, text); }
    }
    assert.equal(fonts.length, 1, label + ' ' + JSON.stringify(fonts));
  }
  if (client) await client.detach();
}

async function withoutJavaScript(browser) {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto(url);
    assert(await page.getByRole('heading', { name: 'ベース麻雀' }).isVisible());
    assert(await page.getByText('ベース麻雀を遊ぶにはブラウザのJavaScriptを有効にしてください。').isVisible());
    assert.equal(await page.locator('#boot-status').isVisible(), false);
    assert.equal(await page.locator('#boot-screen .loading-track').isVisible(), false);
  } finally { await page.close(); }
}
async function boot(browser, name, file, fail, game) {
  const page = await browser.newPage({ locale: 'ja-JP', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(6000);
  // Hold the worker message steady rather than measuring a changing BGM percentage.
  if (game) await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({music:false})),
    game === 'base' ? 'tsukikage.v1.prefs' : 'base-mahjong.tsukikage.v1.prefs');
  const gate = hold(asset[file]);
  try {
    await page.goto(game ? url + '?game=' + game + '&lang=zh-Hans' : url, { waitUntil: 'commit' });
    await ensurePaint(page, name, { base: '基础麻将', tsukikage: '月影麻将' }[game]);
    await gate.waitForRequest();
    if (game) await checkLoadingFonts(page, name, 'zh-Hans', '#boot-title', '#boot-default');
    if (fail) {
      gate.release(503);
      await page.locator('#boot-error').waitFor();
      if (game) await checkLoadingFonts(page, name, 'zh-Hans', '#boot-error', '#boot-retry');
      await page.keyboard.press('Tab');
      assert(await page.locator('#boot-retry').evaluate(el => el === document.activeElement));
      await page.keyboard.press('Enter');
    } else {
      await page.locator('#boot-slow').waitFor({ timeout: 12000 });
      assert(await page.locator('#boot-retry').isVisible());
      if (game) await checkLoadingFonts(page, name, 'zh-Hans', '#boot-slow', '#boot-retry');
      gate.release();
    }
    await page.locator('#foyer [data-cmd="choose"]').waitFor();
    await page.locator('#boot-screen').waitFor({ state: 'detached' });
    if (game) await engineFonts(page, name);
  } finally {
    gate.release();
    await page.close();
  }
}

async function engineFonts(page, name) {
  const gate = hold(asset.worker);
  try {
    // A wide table also shows the title while the worker loads.
    await page.setViewportSize({ width: 1152, height: 720 });
    await checkLoadingFonts(page, name, 'zh-Hans', '#foyer h1');
    await page.locator('#foyer [data-cmd="choose"]').click();
    await page.locator('[data-cmd="sit"]').click();
    await gate.waitForRequest();
    await checkLoadingFonts(page, name, 'zh-Hans', '.rail-name h1', '[data-loading-stage]', '[data-loading-detail]');
    gate.release(503);
    await page.locator('[data-loading-retry]').waitFor();
    await checkLoadingFonts(page, name, 'zh-Hans', '[data-loading-stage]', '[data-loading-detail]',
      '[data-loading-retry]', '#table-loading [data-cmd="title"]');
  } finally { gate.release(); }
}

// Hold the initial HTML inside the inline atlas. The requested title
// should already be visible, even before the app module can start.
async function selectedTitle(browser, name) {
  for (const [query, storage, title] of [
    ['?game=tsukikage', false, '月影麻雀'], ['', true, '月影麻雀'],
    ['?game=base', true, 'ベース麻雀'], ['?game=constructor', true, 'ベース麻雀'],
    ['?game=base&lang=zh-Hant', false, '基礎麻將'], ['?game=tsukikage&lang=ko', false, '월영 마작'],
  ]) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.addInitScript(allow => {
      if (allow) localStorage.setItem('base-mahjong.game', 'tsukikage');
      else Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage blocked'); } });
    }, storage);
    const gate = hold(/^\/base-mahjong\/($|\?game=)/, true);
    try {
      await page.goto(url + query, { waitUntil: 'commit' });
      await ensurePaint(page, name, title);
      await gate.waitForRequest();
      const lang = new URLSearchParams(query).get('lang');
      if (lang) await checkLoadingFonts(page, name, lang, '#boot-title', '#boot-default');
      gate.release();
      await page.locator('#foyer [data-cmd="choose"]').waitFor();
      assert.equal(await page.locator('#foyer h1').textContent(), title);
    } finally {
      gate.release();
      await page.close();
    }
  }
}

async function delayedTileArt(browser) {
  const gate = hold(/^\/base-mahjong\/\?slow-art$/, true);
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  let externalFaces = 0;
  try {
    await page.route('**/tiles/faces.svg*', route => { externalFaces++; return route.abort(); });
    await page.addInitScript(save => {
      localStorage.setItem('tsukikage.v1.checkpoint', JSON.stringify(save));
      // An inline image can have a non-empty bounding box before its pixels exist.
      const decode = SVGImageElement.prototype.decode;
      SVGImageElement.prototype.decode = async function () {
        await decode.call(this);
        if (this.id === 'marks-6p') await new Promise(resolve => { window.finishFace = resolve; });
      };
      new MutationObserver((_, observer) => {
        if (!document.querySelector('.hand-tile[data-action]')) return;
        observer.disconnect();
        requestAnimationFrame(() => {
          const ink = [...document.querySelectorAll('.hand-tile [data-face]:not([data-face="z5"]) use')];
          window.firstHandPainted = ink.length > 0 && ink.every(el => el.getBBox().width > 0);
        });
      }).observe(document, { subtree: true, childList: true });
    }, fixture.storage.checkpoint);
    await page.goto(url + '?slow-art', { waitUntil: 'commit' });
    await gate.waitForRequest();
    await page.locator('#boot-default').waitFor();
    assert.equal(await page.locator('button[data-cmd="resume"], .hand-tile').count(), 0);
    gate.release();
    await page.waitForFunction(() => !!window.finishFace);
    assert(await page.locator('#boot-screen').isVisible());
    assert.equal(await page.locator('button[data-cmd="resume"], .hand-tile').count(), 0);
    await page.evaluate(() => window.finishFace());
    await page.locator('button[data-cmd="resume"]:visible').click();
    await page.waitForFunction(() => window.firstHandPainted !== undefined);
    assert.equal(await page.evaluate(() => window.firstHandPainted), true, 'Tile ink missing on the first playable frame');
    assert.equal(externalFaces, 0, 'The table still requested an external tile sprite');
  } finally {
    gate.release();
    await page.close();
  }
}

async function table(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  await page.addInitScript(storage => {
    if (localStorage.getItem('tsukikage.v1.checkpoint') === null) {
      localStorage.setItem('tsukikage.v1.checkpoint', JSON.stringify(storage.checkpoint));
    }
  }, fixture.storage);
  let gate;
  try {
    await page.goto(url);
    const stage = page.locator('[data-loading-stage]');
    const panel = page.locator('#table-loading');
    const checkpoint = () => page.evaluate(() => JSON.parse(localStorage.getItem('tsukikage.v1.checkpoint')));
    const cmd = name => page.locator(`[data-cmd="${name}"]:visible`);
    await cmd('resume').waitFor();
    // Record the actual worker-ready messages, even when replay/dealing takes only one frame.
    await stage.evaluate(el => {
      window.stages = [];
      new MutationObserver(() => window.stages.push(el.textContent)).observe(el, { childList: true });
    });
    gate = hold(/audio\/music\/table\.mp3$/);
    await cmd('resume').click();
    await gate.waitForRequest();
    assert.match(await panel.innerText(), /BGM/);
    assert.equal(page.workers().length, 0, 'The match started before the recording finished downloading');
    assert.equal(await page.locator('.hand-tile').count(), 0);
    gate.release(503);
    await panel.locator('[data-loading-retry]').waitFor();
    await panel.getByRole('button', { name: 'タイトルに戻る' }).click();
    assert.deepEqual(await checkpoint(), fixture.storage.checkpoint);

    // A failed song can only be bypassed by an explicit choice.
    gate = hold(/audio\/music\/table\.mp3$/);
    await cmd('resume').click();
    await gate.waitForRequest();
    gate.release(503);
    const silent = panel.getByRole('button', { name: 'BGMなしで始める' });
    await silent.waitFor();
    assert.equal(page.workers().length, 0);
    gate = hold(asset.worker);
    await silent.click();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('tsukikage.v1.prefs')).music), false);
    await panel.waitFor();
    assert.equal(await stage.innerText(), '対局を再開します');
    assert.equal(await page.locator('#felt').getAttribute('aria-busy'), 'true');
    await gate.waitForRequest();
    // Exercise the error before serving any successful worker script.
    // WebKit may use a cancelled load's still-arriving 200 response for
    // the next resume, in which case there is no second request to fail.
    gate.release(503);
    const retry = panel.getByRole('button', { name: 'もう一度試す' });
    await retry.waitFor();
    assert(!await silent.isVisible(), 'A worker failure cannot be bypassed by skipping music');
    assert(await retry.evaluate(el => el === document.activeElement));
    assert.equal(await page.locator('#felt').getAttribute('aria-busy'), null);
    assert.deepEqual(await checkpoint(), fixture.storage.checkpoint);
    gate = hold(asset.worker);
    await page.keyboard.press('Enter');
    await gate.waitForRequest();
    // The worker cannot acknowledge suspend until its blocked script loads.
    const back = panel.getByRole('button', { name: 'タイトルに戻る' });
    await back.waitFor({ timeout: 12000 });
    assert(await back.evaluate(el => el === document.activeElement));
    await page.keyboard.press('Enter');
    await cmd('resume').waitFor();
    assert.deepEqual(await checkpoint(), fixture.storage.checkpoint);
    gate.release();

    await cmd('resume').click();
    await page.locator('.table-score').first().waitFor();
    assert.equal(await panel.isVisible(), false);
    assert.equal(await page.locator('#felt').getAttribute('aria-busy'), null);
    assert(await page.evaluate(() => window.stages.includes('保存した局面を復元中…')));

    await page.reload();
    await cmd('choose').click();
    await cmd('sit').click();
    await stage.evaluate(el => {
      window.stages = [];
      new MutationObserver(() => window.stages.push(el.textContent)).observe(el, { childList: true });
    });
    await cmd('replace').click();
    await page.locator('.table-score').first().waitFor();
    assert(await page.evaluate(() => window.stages.includes('卓を準備しています') && window.stages.includes('配牌中…')));
    assert(!await panel.isVisible());
  } finally {
    gate?.release();
    await page.close();
  }
}

try {
  for (const name of names) {
    const browser = await browsers[name].launch();
    try {
      await withoutJavaScript(browser);
      await boot(browser, name, 'entry', false, 'base');
      await boot(browser, name, 'entry', true, 'tsukikage');
      await boot(browser, name, 'style', true);
      await selectedTitle(browser, name);
      await delayedTileArt(browser);
      await table(browser);
      console.log(`${name}: first paint, slow tile art and failed assets, worker cancellation, retry, resume and deal passed`);
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
