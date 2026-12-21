// Build first, or point SMOKE_URL at a published copy. Send physical touches
// to the outer page independently of how Playwright maps transformed frames.
import assert from 'node:assert/strict';
import { chromium, devices, webkit } from 'playwright';
import { preview } from 'vite';
import { presentationCheckpoint } from './fixtures/presentation.mjs';
import { touchViewport } from './touch-viewport.mjs';

async function metadata(page, url) {
  const manifest = await page.locator('link[rel="manifest"]').evaluate(l => l.href);
  const response = await page.request.get(manifest);
  assert(response.ok());
  const { display, start_url, scope, icons, orientation } = await response.json();
  assert.equal(display, 'standalone');
  assert.equal(orientation, undefined, 'Installing must not force either orientation');
  assert.equal(new URL(start_url, manifest).href, url);
  assert.equal(new URL(scope, manifest).href, url);
  assert(icons.some(icon => icon.purpose === 'maskable'));
  const touch = await page.locator('link[rel="apple-touch-icon"]').evaluate(l => l.href);
  for (const { src, sizes } of [...icons, { src: touch, sizes: '180x180' }]) {
    const png = await page.request.get(new URL(src, manifest).href);
    assert(png.ok());
    const data = await png.body();
    assert.equal(data.toString('ascii', 1, 4), 'PNG');
    assert.equal(data.readUInt32BE(16) + 'x' + data.readUInt32BE(20), sizes);
  }
}

async function play(browser, url) {
  const page = await browser.newPage({ ...devices['iPhone SE (3rd gen)'], reducedMotion: 'reduce',
    viewport: { width: 375, height: 502 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(process.env.SMOKE_URL ? 60000 : 15000);
  await page.addInitScript(checkpoint => {
    if (window !== top) return;
    localStorage.setItem('tsukikage.v1.checkpoint', JSON.stringify(checkpoint));
    localStorage.setItem('tsukikage.v1.prefs', JSON.stringify({ muted: true, music: false, confirm: true }));
    Object.defineProperty(navigator, 'standalone', { value: false });
    window.requests = [];
    // Cover both a missing API and a browser that denies the request.
    if (Element.prototype.requestFullscreen)
      Element.prototype.requestFullscreen = async () => { requests.push('full'); throw Error('denied'); };
    Object.defineProperty(screen, 'orientation', { value: {
      lock: async value => { requests.push(value); throw Error('denied'); },
      unlock: () => requests.push('unlock'),
    } });
  }, presentationCheckpoint());
  await page.goto(url);
  const game = await touchViewport(page);
  await metadata(page, url);
  assert.equal(await game.locator('.home-help').count(), 1);
  await game.locator('[data-cmd="resume"]').tap();
  const tiles = game.locator('.hand-tile[data-hand]');
  const riichi = game.locator('[data-cmd="riichi"]');
  await riichi.waitFor();
  const snapshot = () => game.evaluate(() => ({
    tiles: [...document.querySelectorAll('.hand-tile, .river .mj-tile')].map(el => el.dataset.action || el.dataset.face),
    save: localStorage.getItem('tsukikage.v1.checkpoint'),
  }));
  const initial = await snapshot();
  // The orientation of the game after rotation and safe-area removal
  // determines the camera, even when the device stays upright.
  async function view(width, height) {
    await game.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h &&
      document.querySelector('#felt').hasAttribute('data-perspective') === (w > h) &&
      Math.abs(document.querySelector('#table').offsetHeight - h) < 1, [width, height]);
    const lean = await game.evaluate(() => {
      const transform = getComputedStyle(document.querySelector('.compass-ring'), '::before').transform;
      return transform === 'none' ? 0 : new DOMMatrix(transform).c;
    });
    assert.equal(Math.abs(lean) > .001, width > height, `Score panel projection at ${width}×${height}`);
    const missed = await game.evaluate(() => [...document.querySelectorAll('#game-rail button,.hand-tile,.call-actions button')]
      .filter(el => {
        const r = el.getBoundingClientRect();
        return r.width && (r.left < -.5 || r.right > innerWidth + .5 || r.top < -.5 || r.bottom > innerHeight + .5 ||
          !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)));
      }).map(el => [el.dataset.cmd || el.dataset.pref || el.className, el.getBoundingClientRect().toJSON()]));
    assert.deepEqual(missed, [], `Outside ${width}×${height} or covered`);
  }
  async function tap(locator, angle) {
    const [x, y] = await locator.evaluate(el => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    });
    const box = await page.locator('#play-area').boundingBox();
    const [left, top] = angle === 90 ? [box.width - y, x] : angle === -90 ? [y, box.height - x] : [x, y];
    await page.touchscreen.tap(box.x + left, box.y + top);
  }
  async function checkScoreTaps(angle) {
    for (let seat = 0; seat < 4; seat++) {
      await tap(game.locator(`.center-seat[data-river-owner="${seat}"] .table-score`), angle);
      await game.locator(`dialog[open] [data-seat="${seat}"][aria-pressed=true]`).waitFor();
      await tap(game.locator('dialog [data-cmd="close"]'), angle);
      await game.locator('dialog[open]').waitFor({ state: 'hidden' });
    }
  }
  await view(375, 502);
  const drawn = game.locator('.hand-tile.drawn[data-preview]');
  const preview = game.locator('#wait-preview');
  await drawn.tap();
  await game.locator('.hand-tile.selected.drawn').waitFor();
  assert(await preview.isVisible());
  const waits = await preview.textContent();
  assert.match(waits, /打 東 → 聴牌/);
  await game.locator('#felt').tap({ position: { x: 125, y: 100 } });
  assert(await game.locator('.hand-tile.selected.drawn').isVisible());
  assert(await preview.isVisible(), 'Tapping the felt hid the selected discard preview');
  assert.equal(await preview.textContent(), waits);
  // Rotate the browser first, then exercise the game's own rotation at
  // the same size below. Only the latter requests fullscreen.
  await page.setViewportSize({ width: 502, height: 375 });
  await view(502, 375);
  assert(await game.locator('.hand-tile.selected.drawn').isVisible());
  assert(await preview.isVisible());
  assert.equal(await preview.textContent(), waits);
  await page.setViewportSize({ width: 375, height: 502 });
  await view(375, 502);
  await tiles.first().tap();
  const chosen = game.locator('.hand-tile.selected');
  await chosen.waitFor();
  assert(await preview.isHidden(), 'A non-tenpai discard kept the previous waits');
  const first = await chosen.getAttribute('data-hand');
  const rotate = game.locator('#game-rail [data-cmd="orient"]');
  await rotate.tap();
  await view(502, 375);
  const supported = await page.evaluate(() => !!document.documentElement.requestFullscreen);
  assert.deepEqual(await page.evaluate(() => requests), supported ? ['full', 'landscape'] : ['landscape']);
  assert.equal(await chosen.getAttribute('data-hand'), first);
  await checkScoreTaps(90);
  assert.equal(await chosen.getAttribute('data-hand'), first);
  await tap(tiles.last(), 90);
  await game.locator('.hand-tile.selected.drawn').waitFor();
  for (const [width, height] of [[375, 667], [667, 375], [844, 390], [932, 430], [375, 667]]) {
    await page.setViewportSize({ width, height });
    await view(Math.max(width, height), Math.min(width, height));
  }
  await checkScoreTaps(90);
  await tap(game.locator('#game-rail [data-cmd="table-menu"]'), 90);
  const reverse = game.locator('[data-display="reverse"]');
  await reverse.waitFor();
  await tap(reverse, 90);
  await game.locator('[data-display="reverse"][aria-pressed="true"]').waitFor();
  await tap(game.locator('dialog [data-cmd="close"]'), -90);
  await tap(tiles.first(), -90);
  await game.waitForFunction(value => document.querySelector('.hand-tile.selected')?.dataset.hand === value, first);
  await tap(rotate, -90);
  await view(375, 667);
  assert.equal(await page.evaluate(() => requests.at(-1)), 'unlock');
  assert.deepEqual(await snapshot(), initial);
  assert(await riichi.isVisible());
  // A camera cutout and home bar belong to physical edges even after rotation.
  await page.addStyleTag({ content: '#play-area { top: 42px; height: calc(100dvh - 67px); left: 5px; right: 5px; }' });
  await view(365, 600);
  await rotate.tap();
  await view(600, 365);
  await tap(tiles.last(), 90);
  await game.locator('.hand-tile.selected.drawn').waitFor();
  await tap(rotate, 90);
  await view(365, 600);
  assert(await preview.isVisible(), 'Changing orientation hid the selected discard preview');
  assert.equal(await preview.textContent(), waits);
  assert.deepEqual(await snapshot(), initial);
  await riichi.tap();
  const cancel = game.locator('[data-cmd="cancel-riichi"]');
  await cancel.waitFor();
  assert(await preview.isHidden());
  await drawn.tap();
  await preview.locator('.wait-title strong').waitFor();
  assert.equal(await preview.locator('.wait-title strong').innerText(), '立直');
  await cancel.tap();
  await riichi.waitFor();
  assert(await preview.isHidden());
  await drawn.tap();
  await game.locator('.hand-tile.selected.drawn').waitFor();
  assert.equal(await preview.textContent(), waits);
  await drawn.tap();
  await game.locator('.river-anchor.seat-0 [data-face="z1"]').waitFor();
  assert(await preview.isHidden());
  assert.deepEqual(errors, []);
  await page.close();
}

async function nativeFullscreen(browser, url) {
  const page = await browser.newPage({ ...devices['Pixel 5'] });
  await page.goto(url);
  const game = await touchViewport(page);
  await game.getByRole('button', { name: '横画面でプレイ' }).tap();
  await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
  await game.waitForFunction(() => innerWidth > innerHeight);
  await game.locator('[data-cmd="choose"]').waitFor();
  await page.evaluate(() => document.exitFullscreen());
  await game.getByRole('button', { name: '横画面でプレイ' }).waitFor();
  await game.waitForFunction(() => innerWidth < innerHeight);
  await page.close();
}

async function installed(browser, url) {
  const page = await browser.newPage({ ...devices['iPhone SE (3rd gen)'], viewport: { width: 667, height: 375 } });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
    Element.prototype.requestFullscreen = () => { window.requested = true; };
  });
  await page.goto(url);
  const game = await touchViewport(page);
  assert.equal(await game.locator('.home-help').count(), 0);
  await game.locator('[data-cmd=choose]').tap();
  const start = await game.locator('[data-cmd=sit]').boundingBox();
  assert(start.y + start.height <= 375, 'Start must be visible in landscape');
  await game.locator('#foyer [data-cmd=settings]').tap();
  await game.locator('[data-display="portrait"]').tap();
  await game.waitForFunction(() => innerWidth === 375 && innerHeight === 667);
  assert.equal(await page.evaluate(() => window.requested), undefined);
  assert(await game.locator('dialog[open]').isVisible());
  await page.close();
}

let server;
try {
  if (!process.env.SMOKE_URL)
    server = await preview({ base: '/base-mahjong/', preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const url = process.env.SMOKE_URL || server.resolvedUrls.local[0];
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',').map(name => name.trim())) {
    const browser = await ({ chromium, webkit })[name].launch();
    try {
      await play(browser, url);
      await installed(browser, url);
      if (name === 'chromium') await nativeFullscreen(browser, url);
      console.log(name + ': installation metadata, rotation, reverse, physical touches and decision continuity passed');
    } finally { await browser.close(); }
  }
} finally { await server?.close(); }
