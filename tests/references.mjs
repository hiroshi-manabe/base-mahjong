// Run after npm run build. Both readers must work when opened from disk.
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {chromium, webkit} from 'playwright';
import {games, scenes, sources} from '../scripts/reference-atlas/catalog.mjs';

const file = name => pathToFileURL(resolve('dist', name)).href;
const atlas = file('references/index.html');
const archive = file('conversations/index.html');
const articles = readdirSync('dist/references/notes')
  .filter(name => name.endsWith('.html')).map(name => file('references/notes/' + name));
const html = new Map([atlas, archive, ...articles].map(url =>
  [url, readFileSync(fileURLToPath(url), 'utf8')]));
const routes = new Set(['games', 'sources', 'diagrams',
  ...games.map(g => 'game-' + g.id.toLowerCase()),
  ...sources.map(s => s.id.toLowerCase()), ...scenes.map(s => s.key)]);

function checkLink(origin, link) {
  const url = new URL(link, origin);
  if (url.protocol === 'https:') return;
  assert.equal(url.protocol, 'file:', link);
  const anchor = decodeURIComponent(url.hash.slice(1));
  url.hash = '';
  assert.ok(existsSync(fileURLToPath(url)), origin + ' → ' + link);
  if (!anchor) return;
  if (url.href === atlas) return assert.ok(routes.has(anchor), link);
  const document = html.get(url.href);
  assert.ok(document?.includes('id="' + anchor + '"') ||
    document?.includes('name="' + anchor + '"'), origin + ' → ' + link);
}
for (const [url, text] of html) {
  const markup = text.replace(/<script\b[\s\S]*?<\/script>/g, '');
  for (const [, link] of markup.matchAll(/\b(?:href|src)="([^"]+)"/g)) checkLink(url, link);
}
const data = JSON.parse(html.get(atlas).match(/<script id="data"[^>]*>([\s\S]*?)<\/script>/)[1]);
for (const row of [...data.games, ...data.sources])
  for (const [, link] of row.links) checkLink(atlas, link);

for (const browserType of [chromium, webkit]) {
  const browser = await browserType.launch();
  try {
    const page = await browser.newPage({offline: true, viewport: {width: 1280, height: 820}});
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('request', r => {
      if (!/^(file|data):/.test(r.url())) errors.push(r.url());
    });
    page.on('requestfailed', r => errors.push(r.url()));
    page.setDefaultTimeout(6000);
    const go = async key => {
      await page.evaluate(target => new Promise(resolve => {
        if (location.hash === '#' + target) return resolve();
        window.addEventListener('hashchange', () => resolve(), {once: true});
        location.hash = target;
      }), key);
    };
    const text = selector => page.locator(selector).textContent();
    const fits = async label => assert.ok(await page.evaluate(() =>
      document.documentElement.scrollWidth <= window.innerWidth + 1), label);

    await page.goto(atlas);
    await page.waitForSelector('#graphic svg');
    await page.locator('#legend button').first().click();
    assert.equal(await page.locator('#legend [aria-pressed=true]').count(), 1);
    await page.click('[data-mode=plain]');
    assert.ok(await page.isHidden('#annotation'));
    await page.click('[data-mode=outline]');
    assert.ok(await page.locator('#legend .measure').first().isVisible());
    await page.click('[data-mode=labels]');
    assert.equal(await page.locator('#legend [aria-pressed=true]').count(), 0);

    for (const viewport of [{width: 1280, height: 820}, {width: 375, height: 667}]) {
      await page.setViewportSize(viewport);
      for (const scene of scenes) {
        await go(scene.key);
        assert.equal(await text('#title'), scene.label);
        assert.equal(await page.inputValue('#select'), scene.key);
        assert.equal(await page.locator('#graphic svg').count(), 1);
        assert.equal(await page.isVisible('#transport'), Boolean(scene.frames || scene.rate));
        await fits(scene.key);
      }
    }
    await go('a-clip-s172');
    const shot = page.locator('#events button').nth(1);
    await shot.click();
    const value = Number(await shot.getAttribute('value'));
    assert.equal(await page.inputValue('#position'), String(value));
    await page.click('#step');
    assert.equal(await page.inputValue('#position'), String(value + 1));
    await page.click('#back');
    assert.equal(await page.inputValue('#position'), String(value));
    await page.click('#play');
    await page.waitForFunction(v => Number(document.getElementById('position').value) > v, value);
    await page.click('#play');
    assert.equal(await text('#play'), '再生');
    await go('c-detail-06');
    assert.equal(await text('#clock'), '比較用の静止画');
    await page.locator('#events button').last().click();
    assert.match(await text('#clock'), /^\+\d+ ms$/);
    assert.ok(await page.isDisabled('#step'));
    await go('games');
    await page.fill('#search', 'game a');
    assert.equal(await page.locator('#list article').count(), 1);
    assert.equal(await text('#list .badge'), 'ゲームA');
    await go('sources');
    await page.fill('#search', 'Ｓ１７２');
    await page.click('#list a[href="#s172"]');
    await page.click('#detail a[href$="#turn-193"]');
    await page.waitForURL(archive + '#turn-193');
    const visible = () => page.locator('article:not([hidden])').evaluateAll(els => els.map(el => el.id));
    await page.fill('#q', 'ゲームA');
    const results = await visible();
    assert.ok(results.includes('turn-193'));
    await page.fill('#q', 'Game A');
    assert.deepEqual(await visible(), results);
    await page.fill('#q', 'S172');
    assert.ok(await page.isVisible('#turn-193 details[open] a[data-source=S172]'));
    await page.click('#turn-193 a[data-source=S172]');
    await page.waitForURL(atlas + '#s172');
    await page.waitForSelector('#detail a[href="#a-clip-s172"]');
    await fits('source card');
    await page.click('#detail a[href$="game-transitions.html"]');
    await page.waitForSelector('main a[data-id=S172]');
    await fits('research article');
    const gameD = data.games.find(g => g.id === 'D');
    await page.goto(atlas + '#game-d');
    await page.click('#detail a[href$="conversations/index.html#game-d"]');
    await page.waitForURL(archive + '#game-d');
    assert.equal(await page.inputValue('#q'), 'ゲームD');
    assert.equal((await visible()).length, gameD.turns);
    assert.ok((await visible()).includes('turn-049'));
    await page.click('#turn-049 .subjects a[href$="#game-d"]');
    await page.waitForURL(atlas + '#game-d');
    await page.waitForSelector('#detail a[href="#d-seat-transfer"]');
    await fits('game card');
    // A public upstream title and its earlier code must find the same records.
    const upstream = data.games.find(g => g.id === 'M');
    await go('games');
    for (const term of ['Game M', 'Majiang', '電脳麻将']) {
      await page.fill('#search', term);
      assert.equal(await text('#list .badge'), '電脳麻将');
    }
    await page.click('#list .badge');
    await page.waitForURL(atlas + '#game-m');
    await page.waitForSelector('#detail a[href="https://github.com/kobalab/Majiang"]');
    assert.equal(await page.title(), '電脳麻将 · ベース麻雀 比較資料室');
    await page.click('#detail a[href$="conversations/index.html#game-m"]');
    await page.waitForURL(archive + '#game-m');
    assert.equal(await page.inputValue('#q'), '電脳麻将');
    const related = await visible();
    assert.equal(related.length, upstream.turns);
    for (const id of ['turn-240', 'turn-397', 'turn-414', 'turn-415']) assert.ok(related.includes(id));
    for (const term of ['Game M', 'Majiang', '電脳麻將']) {
      await page.fill('#q', term);
      assert.deepEqual(await visible(), related);
    }
    assert.equal(await text('#turn-240 .subjects a[href$="#game-m"]'), '電脳麻将');
    await page.fill('#q', 'S203');
    await page.click('#turn-240 a[data-source=S203]');
    await page.waitForURL(atlas + '#s203');
    await page.waitForSelector('#detail a[href="https://blog.kobalab.net/entry/2026/04/09/081902"]');
    assert.equal(await text('#detail a[href="#game-m"]'), '電脳麻将');
    await page.fill('#search', '電脳麻将');
    const count = data.sources.filter(s => s.games.includes('M')).length;
    assert.equal(await text('#amount'), count + ' 件 / ' + data.sources.length + ' 件');
    await fits('upstream source card');
    // From the author trials, follow the measured panel and return via its source.
    await page.goto(archive + '#turn-453');
    await page.click('#turn-453 a[href$="#i-power"]');
    await page.waitForURL(atlas + '#i-power');
    assert.equal(await page.inputValue('#select'), 'i-power');
    await go('s444');
    await page.click('#detail a[href$="#turn-454"]');
    await page.waitForURL(archive + '#turn-454');
    await page.fill('#q', 'S444');
    assert.ok(await page.isVisible('#turn-454 details[open] a[data-source=S444]'));
    await page.fill('#q', 'ツモ切り');
    assert.ok((await visible()).includes('turn-450'));
    await page.fill('#q', '');
    await page.goto(archive + '#turn-411');
    await page.locator('#turn-411 img').first().evaluate(img => img.decode());
    await fits('name entry example');
    await page.goto(archive + '#turn-461');
    assert.ok(await page.isVisible('#turn-461'));
    await fits('screen flow discussion');
    assert.deepEqual(errors, []);
    console.log(browserType.name(), scenes.length, 'diagrams, offline navigation, playback and search passed');
  } finally {
    await browser.close();
  }
}
