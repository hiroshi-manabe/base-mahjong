// Exercise the local scene selector, a real worker and the same actions as a
// player. Observe transitory effects without slowing down the game clock.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { indicators } from './fixtures/kan-hand.js';
import { withGames } from './framework-server.mjs';

function observe() {
  if (window === top) {
    localStorage.setItem('base-mahjong.game','tsukikage');
    localStorage.setItem('tsukikage.v1.checkpoint','sentinel');
    return;
  }
  const seen = window.effects = { hooks: [], strikes: [], pincers: [], standard: false };
  new MutationObserver(changes => {
    for (const record of changes) for (const node of record.addedNodes) {
      if (node.matches?.('img[src$="calls/riichi.svg"]') && node.closest('.riichi-sweep .call-stroke'))
        seen.stick = node.naturalWidth > 0 && node.getBoundingClientRect().width > 0;
      if (node.classList?.contains('riichi-sweep')) seen.declaration = true;
      if (node.dataset?.extension) seen.hooks.push(node.dataset.extension);
      if (node.classList?.contains('source-light')) seen.standard = true;
      const pincer = node.classList?.contains('voltage-pincer');
      if (!pincer && !node.classList?.contains('voltage-strike')) continue;
      const face = document.querySelector(pincer ? '#rack .drawn .winning-source' : '.river .winning-source')?.getBoundingClientRect();
      if (!face) continue;
      const box = node.getBoundingClientRect();
      const offsets = pincer ? seen.pincers : seen.strikes;
      offsets.push(Math.hypot(box.x + Number(node.dataset.x) - face.x - face.width/2,
        box.y + Number(node.dataset.y) - face.y - face.height/2));
    }
  }).observe(document, {subtree:true, childList:true});
}

async function check(browser, url, phone) {
  const page = await browser.newPage({ viewport:phone ? {width:375,height:608} : {width:1200,height:780},
    hasTouch:phone, isMobile:phone });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => {
    if (/Invalid keyframe|extension unavailable|Trial table stage unavailable/.test(m.text())) errors.push(m.text());
  });
  await page.addInitScript(observe);
  async function visit(game, scene, stock = false) {
    const params = new URLSearchParams({ game, scene, stock:stock?'1':'0' });
    await page.goto(url+'tests/level2.html?'+params,{waitUntil:'domcontentloaded'});
    const view = await page.waitForSelector('#game:not([inert])');
    const frame = await view.contentFrame();
    assert.equal(await frame.locator('body').getAttribute('data-game'),game);
    assert.equal(await frame.locator('[data-target="table.stage"]').count(), stock || game === 'slate' ? 0 : 1);
    assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('base-mahjong.game'),
      localStorage.getItem('tsukikage.v1.checkpoint'),localStorage.length]), ['tsukikage','sentinel',2]);
    return frame;
  }
  try {
    // Simulate an invalid graphic. The player must still be able to win
    // after choosing a candidate from the illustrated kan button.
    await page.route('**/games/slate/buttons/tsumo.svg', route => route.fulfill({
      contentType:'image/svg+xml', body:'invalid image',
    }));
    const slate = await visit('slate','kan');
    const kan = slate.getByRole('button',{name:'カン',exact:true});
    await kan.locator('.action-image.ready').waitFor({state:'attached'});
    assert.deepEqual(await kan.evaluate(button => {
      const image = button.querySelector('.action-image');
      const painted = innerWidth>=650 && matchMedia('(forced-colors:none)').matches;
      return [image.naturalWidth>0, (getComputedStyle(image).display!=='none')===painted,
        (getComputedStyle(button.querySelector('span')).opacity==='0')===painted];
    }), [true,true,true]);
    const wall = slate.locator('.tiles-wall');
    assert(await wall.evaluate(el => el.inert && getComputedStyle(el).pointerEvents === 'none'));
    // Geometry is reserved even for unoccupied slots. Verify that glints
    // follow the long shoulders and that adding kans never shifts the wall.
    const geometry = () => wall.evaluate(el => [...el.querySelectorAll('[data-run] > div')].map(pair => {
      const r = pair.getBoundingClientRect();
      return [r.left,r.top,r.width,r.height];
    }));
    const initial = await geometry();
    if (await slate.locator('#felt[data-perspective]').count()) {
      assert.equal(await wall.locator('.wall-glint').count(),136);
      assert(await wall.evaluate(el => [...el.querySelectorAll('.wall-glint')].every(line => {
        const [p,q] = line.points;
        const side = +line.closest('[data-run]').dataset.run % 2;
        const dx = Math.abs(p.x-q.x), dy = Math.abs(p.y-q.y);
        return (side ? dy > 3*dx : dx > 3*dy) && getComputedStyle(line).stroke !== 'none';
      })));
    }
    for (let n = 0; n <= 4; n++) {
      await slate.locator('#rack .hand-tile[data-action]').first().waitFor();
      const snapshot = await wall.evaluate(el => ({
        runs: [...el.querySelectorAll('[data-run]')].map(run => run.children.length),
        tiles: [...el.querySelectorAll('[data-run] i')].filter(i => i.getClientRects().length).length,
        faces: [...el.querySelectorAll('[data-indicator]')].map(i => i.dataset.indicator),
        live: Number(document.querySelector('.round-display strong').textContent),
      }));
      assert.deepEqual(snapshot, {runs:[17,17,17,17],tiles:83-n,faces:indicators.slice(0,n+1),live:69-n});
      assert.deepEqual(await geometry(),initial);
      assert(await wall.evaluate(el => [...el.querySelectorAll('[data-indicator]')].every(tile =>
        tile.querySelector('use').getAttribute('href') === '#' + tile.dataset.indicator)));
      if (n === 4) break;
      const picker = slate.locator('[data-call-picker="kan"]');
      if (await picker.count()) {
        await picker.click();
        assert.equal(await slate.locator('.call-btn.variant .action-image').count(),0);
        const tile = ['m1','z1','s1','p1'][n];
        await slate.locator('.call-btn.variant:has([data-face="'+tile+'"])').click();
      } else await slate.getByRole('button',{name:'カン',exact:true}).click();
      await wall.locator('[data-indicator]').nth(n+1).waitFor();
    }
    const tsumo = slate.getByRole('button',{name:'ツモ',exact:true});
    await slate.waitForFunction(()=>document.querySelector('.call-btn.win img')?.complete);
    assert.equal(await tsumo.locator('img').evaluate(img=>img.naturalWidth),0);
    assert.equal(await tsumo.locator('span').evaluate(el=>getComputedStyle(el).opacity),'1');
    await page.unroute('**/games/slate/buttons/tsumo.svg');
    await tsumo.click();
    await slate.locator('#dialog[data-score-view=win]').waitFor();

    const table = await visit('slate','table');
    assert.equal(await table.locator('[data-run] i:visible').count(),43);
    assert(await table.locator('.river .mj-tile').evaluateAll(tiles =>
      tiles.length > 0 && tiles.every(t => Number.isFinite(Number(getComputedStyle(t).zIndex)))));
    await table.locator('[data-extension=slate-scores] button').click();
    await table.locator('[data-extension=slate-scores] aside').waitFor();
    const declaration = await visit('slate','riichi');
    await declaration.waitForFunction(()=>window.effects.stick);
    assert.equal(await declaration.locator('[data-target="table.riichi"]').count(),0);
    const baseline = await visit('slate','riichi',true);
    await baseline.waitForFunction(()=>window.effects.declaration);
    assert.equal(await baseline.locator('[data-run]').count(),0);

    const score = async (stock) => {
      const f = await visit('voltage','ron',stock);
      await f.locator('#dialog[data-score-view=win]').waitFor();
      const { standard, strikes } = await f.evaluate(()=>window.effects);
      assert.equal(standard,stock);
      if (!stock) {
        assert.equal(strikes.length,1);
        assert(strikes[0] < 1, 'strike must be centred on the winning face');
        assert.match(await f.locator('.voltage-feed').textContent(),/ロン/);
      }
      await f.locator('.voltage-strike').waitFor({state:'detached'});
      const skip = f.locator('[data-score=skip]');
      if (await skip.isVisible()) await skip.click();
      await f.locator('.score-primary').click();
      await f.locator('#dialog[data-score-view=final]').waitFor();
      return f.evaluate(()=>JSON.parse(localStorage.getItem('base-mahjong.voltage.v1.final')).standings);
    };
    const result = await score(false);
    assert.equal(result[0].score,37600);
    assert.deepEqual(await score(true),result);
    const riichi = await visit('voltage','riichi');
    await riichi.waitForFunction(()=>window.effects.hooks.includes('overdrive'));
    const yakuman = await visit('voltage','yakuman');
    await yakuman.waitForFunction(()=>window.effects.hooks.includes('supernova'));
    const opening = await yakuman.evaluate(()=>window.effects);
    assert.equal(opening.standard,false);
    assert.equal(opening.pincers.length,1);
    assert(opening.pincers[0] < 1, 'the high tsumo effect must frame the actual drawn tile');
    assert.equal(await yakuman.locator('.voltage-pincer').count(),0);
    await page.emulateMedia({reducedMotion:'reduce'});
    // Reducing motion mid-opening settles the existing hand. Verify its
    // replacement before navigating away and cancelling an in-flight import.
    await yakuman.locator('[data-show="settled"] [data-target="result.win"] .score-verdict').waitFor();
    assert.equal(await yakuman.locator('[data-extension="supernova"]').count(),0);
    const brief = await visit('voltage','ron');
    await brief.locator('#dialog[data-score-view=win] [data-target="result.win"] .score-verdict').waitFor();
    assert.deepEqual(await brief.evaluate(()=>window.effects.strikes),[]);
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),'wall, four kans, riichi, targeted ron, yakuman, scores and isolated storage passed');
  } finally { await page.close(); }
}

await withGames(async url => {
  for (const engine of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[engine].launch();
    try { await check(browser,url,engine==='webkit'); }
    finally { await browser.close(); }
  }
});
