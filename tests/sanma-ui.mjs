// Run after building. SMOKE_URL can also point at the public site.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { preview } from 'vite';
import { games } from '../src/games/catalog.js';
import { SanmaMatch } from '../src/engine/sanma/index.js';
import { fixedWall } from './sanma-fixture.js';

// Use real saved walls. No mocked worker, referee or score data.
function checkpoint(gameId, rob) {
  const wall = rob
    ? fixedWall({ hands: ['', 'p112244s336688z4'], draws: 'z4', indicators: 'm1' })
    : fixedWall({ hands: ['p112244s336688z5'], draws: 'z4', back: 'z4z5', indicators: 'z3' });
  return {
    version: 3, gameId, firstDealer: rob ? 2 : 0, rules: { sanma: true, length: 'single' },
    names: ['あなた', '下家', '上家'],
    lineup: gameId === 'base' ? ['00', '01', '02'] : ['ayano', 'traveler', 'crane'],
    round: { zhuangfeng: 0, jushu: 0, changbang: 0, lizhibang: 0, sequence: 0, defen: [35000,35000,35000], wall },
    decisions: [], record: { id: crypto.randomUUID(), partial: false, hands: [] },
  };
}

async function run(browser, url, gameId, rob) {
  const viewport = rob ? { width: 1280, height: 740 } : { width: 375, height: 502 };
  const prefix = games[gameId].prefix;
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce', storageState: {
    cookies: [], origins: [{ origin: new URL(url).origin, localStorage: [
      { name: prefix+'prefs', value: JSON.stringify({ muted:true, speed:2, concise:true, noCalls:true }) },
      { name: prefix+'checkpoint', value: JSON.stringify(checkpoint(gameId,rob)) },
    ] }],
  } });
  const errors = [];
  page.setDefaultTimeout(process.env.SMOKE_URL ? 60000 : 20000);
  page.on('pageerror', e => errors.push(String(e.stack)));
  const command = action => page.locator('[data-cmd="'+action+'"]:visible').first().click();
  const button = label => page.locator('#rack .call-btn').filter({ hasText: label });
  const saved = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)),prefix+key);
  try {
    await page.goto(new URL('?game='+gameId, url).href);
    await command('resume');
    await button(rob ? 'ロン' : '北抜き').waitFor();
    assert.equal(await page.locator('#felt .center-seat').count(), 3);
    await command('table-menu');
    await command('help');
    assert.match(await page.locator('.guide-help').innerText(), /北抜きへのロン/);
    await page.locator('.guide-group[data-group=score]').click();
    assert.match(await page.locator('.guide-help').innerText(), /合計2,000点/);
    await page.keyboard.press('Escape');
    await command('table-menu');
    await page.locator('#dialog [data-cmd=yaku]').click();
    await page.locator('.guide-group[data-group=two]').click();
    const two = await page.locator('.guide-yaku').innerText();
    assert.match(two, /三色同刻/);
    assert.doesNotMatch(two, /三色同順/);
    await page.locator('.guide-group[data-group=bonus]').click();
    assert.match(await page.locator('.guide-yaku').innerText(), /抜きドラ/);
    assert.equal(await page.locator('.guide-yaku [data-face=m0]').count(), 0);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#felt .opponent-hand.seat-2').count(), 0);
    assert.equal(await page.locator('#felt .opponent-hand.seat-3[data-inspect-seat="2"]').count(), 1);
    if (rob) {
      await page.locator('.nuki-row.seat-3[data-north="0"] .nuki-pending').waitFor();
      await command('dora');
      assert.match(await page.locator('.dora-guide').innerText(), /九萬/);
      await page.keyboard.press('Escape');
    } else {
      await button('北抜き').click();
      await page.locator('.nuki-row.seat-0[data-north="1"]').waitFor();
      await button('北抜き').waitFor();
      const decisions = (await saved('checkpoint')).decisions;
      assert(decisions.length > 0);
      await page.reload();
      await command('resume');
      await button('北抜き').waitFor();
      assert.deepEqual((await saved('checkpoint')).decisions, decisions);
      await page.setViewportSize({ width:502,height:375 });
      await button('北抜き').click();
      await button('ツモ').waitFor();
      await page.setViewportSize(viewport);
      await page.locator('.nuki-row.seat-0[data-north="2"]').waitFor();
      await page.locator('.center-seat.seat-0').click();
      assert.match(await page.locator('.river-view').innerText(), /抜き北\s*2/);
      await page.keyboard.press('Escape');
    }
    if (process.env.SANMA_SHOTS) await page.screenshot({path:process.env.SANMA_SHOTS+'/'+gameId+'.png'});
    await button(rob ? 'ロン' : 'ツモ').click();
    await page.locator('#dialog .score-win').waitFor();
    const score = await page.locator('.score-scroll').textContent();
    assert.match(score,/七対子/);
    if (rob) {
      assert.match(score, /北抜きにロン/);
      assert.doesNotMatch(score,/抜きドラ|槍槓/);
    } else {
      const bonuses = await page.locator('.yaku-lines > div').allTextContents();
      assert(bonuses.includes('ドラ2 翻') && bonuses.includes('抜きドラ2 翻'));
    }
    await page.locator('#dialog .score-primary[data-action]').click();
    await page.locator('.score-final').waitFor();
    assert.equal(await page.locator('.standing').count(), 3);
    const final = await saved('final');
    assert.equal(final.record.rules.sanma,true);
    assert.equal(final.standings.reduce((sum,p) => sum+p.score,0),105000);
    assert.equal(await saved('checkpoint'), null);
    await command('title');
    await command('stats');
    await command('last-result');
    await page.locator('.score-final').waitFor();
    assert.deepEqual(errors,[]);
    console.log(gameId, rob ? 'robbed North' : 'two Norths + resume + rotation', 'passed');
  } catch (error) {
    console.error(errors, (await page.locator('body').innerText()).slice(-450));
    if (process.env.SANMA_SHOTS) await page.screenshot({path:process.env.SANMA_SHOTS+'/error.png'});
    throw error;
  } finally { await page.close(); }
}

async function checkDraw(browser, url) {
  // Restore the end of an actual 55-discard hand. The dealer to our
  // left (ID 2) is the only tenpai player.
  const save = checkpoint('base',true);
  save.round.wall = fixedWall({ hands: ['p112244s336688z5'] });
  const game = new SanmaMatch({ length:'single', first:save.firstDealer, wall:save.round.wall });
  while (!game.final) {
    for (const id of game.actors) {
      const choices = game.view(id).actions;
      const index = choices.findIndex(a => a.type === 'pass' || (a.type === 'discard' && a.drawn));
      save.decisions.push(index);
      game.act(id,choices[index].id);
    }
  }
  const prefix = games.base.prefix;
  const page = await browser.newPage({ viewport:{ width:920, height:640 },
    storageState:{ cookies:[], origins:[{ origin:new URL(url).origin, localStorage:[
      { name: prefix+'prefs', value:JSON.stringify({ muted:true }) },
      { name: prefix+'checkpoint', value:JSON.stringify(save) },
    ] }] } });
  page.setDefaultTimeout(process.env.SMOKE_URL ? 60000 : 20000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(url);
    await page.locator('[data-cmd="resume"]').click();
    const accounts = page.locator('.draw-ledger .draw-account');
    await page.locator('.score-draw[data-show="settled"] .draw-ledger').waitFor();
    assert.equal(await accounts.count(),3);
    assert.equal(await page.locator('.laid-hand').count(),3);
    const left = page.locator('.draw-account[data-seat="2"]');
    assert.match(await left.innerText(),/テンパイ/);
    assert.match(await left.innerText(),/\+2,000/);
    assert((await left.boundingBox()).x < (await page.locator('.draw-account[data-seat="0"]').boundingBox()).x);
    if (process.env.SANMA_SHOTS) await page.screenshot({path:process.env.SANMA_SHOTS+'/draw.png'});
    await page.locator('#dialog .score-primary[data-action]').click();
    await page.locator('.score-final').waitFor();
    assert.equal(await page.locator('.standing').count(),3);
    assert.deepEqual(errors,[]);
    console.log('Three-seat draw reveal, payments and final standings passed');
  } catch (error) {
    console.error(errors, (await page.locator('body').innerText()).slice(-350));
    throw error;
  } finally { await page.close(); }
}

const server = process.env.SMOKE_URL ? null : await preview({ base:'/base-mahjong/', preview:{host:'127.0.0.1',port:0}, logLevel:'error' });
try {
  const url = process.env.SMOKE_URL || server.resolvedUrls.local[0];
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({ chromium, webkit, firefox })[name].launch();
    try {
      await run(browser,url,'base',false);
      await run(browser,url,'tsukikage',true);
      await checkDraw(browser,url);
    } finally { await browser.close(); }
  }
} finally { await server?.close(); }
