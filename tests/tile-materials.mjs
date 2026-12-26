// Compare rendered game tiles across material swaps with the same hand,
// same backing colour and no JavaScript extensions.
import assert from 'node:assert/strict';
import { chromium, webkit, firefox } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';

const registry = readGames(true);
const { slate } = registry.games;
const shell = slate.themeOptions.shell.material;
function addTheme(id, material) {
  slate.themes.push([id, id, 'tide', '#123348']);
  slate.themeOptions[id] = { material };
}
// Use new URLs for intercepted requests. A decoded SVG can otherwise
// come directly from the browser's image cache without a network event.
function alias(name, source) {
  const url = 'games/slate/tiles/' + name + '.svg';
  registry.assets.set(url, registry.assets.get(source));
  return url;
}
addTheme('slow', { markings: { p1: alias('slow', shell.markings.p1) } });
addTheme('errors', { ...shell, backTexture: alias('missing', shell.backTexture),
  markings: { ...shell.markings, p1: alias('empty', shell.markings.p1) } });
addTheme('front', { faceTexture: shell.faceTexture });
addTheme('reverse', { backTexture: shell.backTexture });
// Use uniform red pips for this test alone, so a stock or omitted mark is
// immediately apparent. All 37 cells have separate symbols and code keys.
const codes = ['m','p','s','z'].flatMap(suit => [...(suit === 'z' ? '1234567' : '0123456789')].map(d => suit + d));
addTheme('all', { markings: Object.fromEntries(codes.map(code => [code, shell.markings.p0])) });

function snapshot() {
  const hash = canvas => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let value = 1;
    for (const byte of data) value = Math.imul(value ^ byte, 16777619);
    return value;
  };
  const all = s => [...document.querySelectorAll(s)];
  return {
    hand: all('#rack .hand .physical-piece').map(hash),
    surface: hash(document.querySelector('.physical-river')),
    cells: all('#tile-atlas symbol > image').length,
    changes: all('#tile-atlas symbol > image[href^="blob:"]').map(el => el.parentNode.id).sort(),
    visible: all(':is(.rack-pieces,.river,.opponent-hand) .mj-tile__material').filter(el => el.getClientRects().length).length,
    codes: all('#rack .hand .mj-tile').map(el => el.dataset.face),
    secret: all('.mj-tile--hidden use,.mj-tile--back use,.tiles-wall i:not([data-indicator]) use[href]').length,
    finish: document.body.dataset.finish,
  };
}

async function check(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const visit = async (theme, scene = 'kan', game = 'slate') => {
    await page.goto(url+'tests/level2.html?level=1&manual=1&game='+game+'&scene='+scene+'&theme='+theme);
    return (await page.waitForSelector('#game:not([inert])')).contentFrame();
  };
  const switchTheme = (f, theme, back) => f.evaluate(async prefs => {
    const { applyTheme } = await import('/src/games/themes.js');
    await applyTheme(prefs);
  }, { theme, back });
  try {
    const f = await visit('inlet');
    await f.locator('.physical-river').waitFor();
    const stock = await f.evaluate(snapshot);
    assert.equal(stock.hand.length, 14);
    assert.equal(stock.cells, 36);
    await switchTheme(f, 'reverse');
    const reverse = await f.evaluate(snapshot);
    assert.notEqual(reverse.surface, stock.surface, 'unseen wall faces use the back texture');
    assert.deepEqual(reverse.hand, stock.hand, 'no print on a standing ivory crown');
    await switchTheme(f, 'front');
    const front = await f.evaluate(snapshot);
    assert.notDeepEqual(front.hand, stock.hand);
    assert.notEqual(front.surface, stock.surface, 'the exposed kan indicator uses the face texture');
    assert.equal(front.visible, 0, 'only the physical layer paints the table');

    await f.evaluate(async () => {
      const { tile } = await import('/src/tiles.js');
      document.body.insertAdjacentHTML('beforeend', '<aside id="guide">'+tile('z5')+tile('p0')+tile('_')+'</aside>');
    });
    await switchTheme(f, 'all');
    const all = await f.evaluate(snapshot);
    assert.deepEqual(all.changes, codes.slice().sort());
    assert.equal(all.cells, 37);
    assert.equal(all.secret, 0);
    assert.deepEqual(all.codes, stock.codes);
    assert.equal(await f.locator('#guide [data-face=z5] use[href="#z5"]').count(), 1);
    assert.equal(await f.locator('#guide .mj-tile--hidden use').count(), 0);
    assert.equal(await f.locator('#guide [data-face=p0]').getAttribute('aria-label'), '赤五筒');
    assert.equal(new Set(all.hand.slice(0, 13)).size, 1, 'all the same diagnostic marking');

    await switchTheme(f, 'shell');
    const pearl = await f.evaluate(snapshot);
    assert.equal(pearl.visible, 0);
    assert.deepEqual(pearl.changes, ['p0','p1']);
    assert.equal(await f.locator('#guide [data-face=z5] use').count(), 0);
    assert.equal(await f.locator('#guide .mj-tile__material:visible').count(), 3);
    await switchTheme(f, 'shell', 'honey');
    assert.equal(await f.evaluate(() => document.body.style.getPropertyValue('--tile-back-texture')), 'none');
    assert.equal((await f.evaluate(snapshot)).finish, 'honey');
    assert.equal(await f.locator('#tile-back-pattern').count(), 0);
    await switchTheme(f, 'shell');
    assert.deepEqual(await f.evaluate(snapshot), pearl);
    await switchTheme(f, 'inlet');
    assert.deepEqual(await f.evaluate(snapshot), stock, 'restore the original engravings and paint');

    const path = '**/games/slate/tiles/slow.svg';
    let resume;
    const entered = page.waitForRequest(path);
    const hold = new Promise(resolve => { resume = resolve; });
    await page.route(path, async route => { await hold; await route.continue(); });
    const slow = switchTheme(f, 'slow');
    await entered;
    await switchTheme(f, 'reverse');
    resume();
    await slow;
    assert.deepEqual(await f.evaluate(snapshot), reverse, 'late artwork must not replace another theme');
    await page.unroute(path);

    // Failure of one asset never leaves a blank hand or disables the rest.
    await page.route('**/games/slate/tiles/empty.svg', route => route.fulfill({
      contentType:'image/svg+xml', body:'<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40"/>',
    }));
    await page.route('**/games/slate/tiles/missing.svg', route => route.abort());
    const incomplete = await visit('errors');
    const partial = await incomplete.evaluate(snapshot);
    assert.deepEqual(partial.changes, ['p0']);
    assert.equal(partial.cells, 36);
    assert.equal(await incomplete.locator('#tile-atlas #p1 image[id=marks-1p]').count(), 1);
    assert.equal(await incomplete.locator('#tile-back-pattern').count(), 0);
    await page.unrouteAll();
    await switchTheme(incomplete, 'errors');
    assert.deepEqual(await incomplete.evaluate(snapshot), pearl, 'reselecting an incomplete theme retries it');

    const score = await visit('shell', 'yakuman');
    await score.locator('#rack .call-btn.win').click();
    await score.locator('#dialog .win-hand [data-face=p1] .mj-tile__material').first().waitFor();
    assert(await score.locator('#dialog .win-hand [data-face=p1] use').count());
    assert.equal(await score.locator('#dialog .win-hand [data-face=z5] use').count(), 0);

    const voltage = await visit('bolt', 'table', 'voltage');
    assert.equal(await voltage.locator('#felt .ground[data-physical]').count(), 1);
    assert.equal(await voltage.locator('#tile-atlas #p1 image[id=marks-1p]').count(), 1);
    assert.equal(await voltage.locator('body[data-tile-face][data-tile-back]').count(), 1);
    await voltage.evaluate(() => document.querySelector('.physical-river').dispatchEvent(new Event('contextlost')));
    await voltage.locator('#rack .hand .mj-tile__material').first().waitFor();
    assert(await voltage.locator('.river .mj-tile__material:visible').count() > 12);
    await voltage.locator('#rack .drawn[data-action]').click();
    await voltage.locator('#felt .latest-tile').first().waitFor();
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), 'tile materials, 37 markings, stale/invalid assets, result and fallback passed');
  } finally { await page.close(); }
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit,firefox').split(',')) {
    const browser = await ({chromium, webkit, firefox})[name].launch();
    try { await check(browser, url); } finally { await browser.close(); }
  }
}, () => registry);
