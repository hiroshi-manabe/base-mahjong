import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';

async function check(browser, url, game, draw, broken = false) {
  const [width, height] = game === 'slate' ? [1024, 768] : [1144, 582];
  const page = await browser.newPage({viewport: {width, height}});
  const errors = [];
  const warns = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => {
    if (/extension unavailable/.test(m.text())) warns.push(m.text());
  });
  if (broken) await page.route('**/tests/games/*/result.js*', route => route.fulfill({
    contentType: 'text/javascript', body: 'export default function fail() { throw Error("broken"); }',
  }));
  page.setDefaultTimeout(15000);
  const view = draw ? 'settlement' : 'win';
  const capture = async tag => {
    if (process.env.SCORE_SHOTS) await page.screenshot({
      path: process.env.SCORE_SHOTS + '/' + game + '-' + tag + '.png', animations: 'disabled',
    });
  };
  try {
    await page.goto(url + 'tests/level2.html?manual=1&game=' + game + '&scene=' + (draw ? 'draw' : 'ron'));
    const f = await (await page.waitForSelector('#game:not([inert])')).contentFrame();
    if (draw) await f.locator('#rack .drawn[data-action]').click();
    else await f.getByRole('button', {name:'ロン', exact:true}).click();
    const dialog = f.locator('#dialog[open]');
    const skip = dialog.locator('[data-score="skip"]');
    const replay = dialog.locator('[data-score="replay"]');
    const result = dialog.locator('[data-target="result.' + view + '"]');
    const sheet = draw ? '.draw-ledger' : '.score-scroll';
    if (draw && game === 'slate') {
      // The document must settle when hidden but should only start loading
      // the replacement once visible. A real navigation never resumes it.
      let requests = 0;
      page.on('request', req => { if (req.url().includes('/slate/result.js')) requests++; });
      await skip.waitFor();
      await f.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await dialog.locator('[data-show="settled"] .draw-ledger').waitFor();
      assert.equal(requests, 0);
      assert.equal(await result.count(), 0);
      await f.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await result.waitFor({state:'attached'});
      assert.equal(requests, 1);
    } else await skip.click();
    await dialog.locator('.score-controls:not([inert])').waitFor();
    await dialog.locator(sheet).waitFor();
    if (!broken) {
      await result.waitFor({state:'attached'});
      assert.equal(await result.locator(sheet).count(), 1);
      const cards = result.locator(draw ? '.draw-account' : '.delta');
      assert.equal(await cards.count(), 4);
      assert(await cards.evaluateAll(cards => {
        const [a,b,c,d] = [0,1,2,3].map(n => cards.find(e => +e.dataset.seat === n).getBoundingClientRect());
        return a.top >= b.bottom && b.left >= d.right && d.top >= c.bottom;
      }));
      await capture(view);
      if (draw) {
        await dialog.locator('.draw-details-button').click();
        await dialog.locator('.score-pay').waitFor();
        assert.equal(await result.locator(sheet).isVisible(), false);
        await dialog.locator('.draw-details-button').click();
        // Measure the other layout of the same ledger too. This is a CSS
        // check only. Both trial works request seats in their manifests.
        const ledger = dialog.locator('.score-draw');
        await ledger.evaluate(el => { el.dataset.payments = 'list'; });
        assert(await cards.evaluateAll(nodes => {
          const rects = nodes.map(e => e.getBoundingClientRect());
          return rects.every((r, i) => r.width > 0 && r.left === rects[0].left &&
            (!i || rects[i - 1].bottom <= r.top)) &&
            document.querySelector('.score-controls').getBoundingClientRect().top >= rects.at(-1).bottom;
        }));
        await capture('list');
        await ledger.evaluate(el => { el.dataset.payments = 'seats'; });
      }
      await replay.click();
      await skip.waitFor();
      assert.equal(await result.count(), 0);
      await skip.click();
      await result.waitFor({state:'attached'});
      assert.equal(await dialog.locator(sheet).count(), 1);
    }
    const finalFallback = broken && page.waitForEvent('console', m =>
      /extension unavailable.*result.final/.test(m.text()));
    await dialog.locator('.score-primary').click();
    const final = f.locator('#dialog[open][data-score-view=final]');
    await final.locator('.standings').waitFor();
    if (broken) {
      assert.equal(await final.locator('.standing').count(),4);
      await finalFallback;
      assert.equal(warns.length, 2);
    } else {
      await final.locator('[data-target="result.final"]').waitFor({state:'attached'});
      await final.evaluate(async el => {
        const transitions = el.getAnimations({subtree:true}).filter(a => Number.isFinite(a.effect.getComputedTiming().endTime));
        await Promise.allSettled(transitions.map(a => a.finished));
      });
      const rows = final.locator('.standings [data-seat]');
      assert.equal(await rows.count(),4);
      const ids = await rows.evaluateAll(nodes => nodes.map(node => +node.dataset.seat));
      const ranks = await f.evaluate(game =>
        JSON.parse(localStorage.getItem('base-mahjong.' + game + '.v1.final')).standings, game);
      assert.deepEqual(ids, ranks.map(p => p.id));
      assert(await rows.evaluateAll((nodes, game) => {
        if (game === 'slate') return nodes.every((e, i) => i === 0 ||
          e.getBoundingClientRect().top >= nodes[i - 1].getBoundingClientRect().bottom - .5);
        const [a,b,c,d] = [0,1,2,3].map(n => nodes.find(e => +e.dataset.seat === n).getBoundingClientRect());
        return a.top >= b.bottom && b.left >= d.right && d.top >= c.bottom;
      }, game));
      for (const [i, row] of ranks.entries()) assert((await rows.nth(i).textContent()).includes(row.score.toLocaleString('ja-JP')));
      assert.deepEqual(warns, []);
      await capture('final');
    }
    await final.locator('[data-cmd="title"]').click();
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(), game, view, broken ? 'fallback' : 'replay and final', 'passed');
  } finally { await page.close(); }
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try {
      for (const game of ['slate','voltage']) {
        await check(browser, url, game, false);
        await check(browser, url, game, true);
      }
      await check(browser, url, 'slate', false, true);
    } finally { await browser.close(); }
  }
});
