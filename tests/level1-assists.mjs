import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';
import { touchViewport } from './touch-viewport.mjs';
import { scenario } from './fixtures/game-scenes.mjs';
import { checkpoint } from './fixtures/pacing.mjs';
import { fixedWall } from './sanma-fixture.js';

const { games: { atelier, triad } } = readGames(true);
const save = { ...scenario('base', 'table'), gameId: atelier.id, lineup: ['a','b','c','d'],
  names: ['あなた','焔','碧','月兎'] };
save.round.defen = [24000,32000,32000,12000];

// A native long press exercises the browser's synthetic click on Chromium.
// Playwright's WebKit driver has taps but no touch-start/end API.
async function hold(page, game, tile, code) {
  const session = page.context().browser().browserType() === chromium
    ? await page.context().newCDPSession(page) : null;
  const { x, y, width, height } = await tile.boundingBox();
  const pointer = { pointerType: 'touch', pointerId: 11, isPrimary: true };
  if (session) await session.send('Input.dispatchTouchEvent', { type:'touchStart',
    touchPoints: [{ x:x+width/2, y:y+height/2 }] });
  else await tile.dispatchEvent('pointerdown', pointer);
  await game.locator('.tile-match').first().waitFor();
  const matched = await game.locator('.tile-match').evaluateAll(list=>list.map(t=>t.dataset.face));
  assert(matched.length > 1 && matched.every(c=>c.replace('0','5') === code), JSON.stringify(matched));
  if (session) {
    await session.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
    await session.detach();
  } else {
    await tile.dispatchEvent('pointerup', pointer);
    await tile.dispatchEvent('click', {detail:1});
  }
  assert.equal(await game.locator('.tile-match, dialog[open]').count(), 0);
}

async function check(url, type) {
  const browser = await type.launch();
  try {
    const page = await browser.newPage({viewport:{width:375,height:502}, hasTouch:true, reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.addInitScript(([prefix,save]) => {
      localStorage.setItem(prefix+'checkpoint', JSON.stringify(save));
      localStorage.setItem(prefix+'prefs', JSON.stringify({confirm:false, muted:true}));
    }, [atelier.prefix,save]);
    await page.goto(url+'?game=atelier');
    const game = await touchViewport(page);
    await game.locator('[data-cmd=resume]:visible').click();
    const pass = game.locator('.call-btn.pass');
    await pass.waitFor();
    const round = game.locator('button.round-display');
    const scores = () => game.locator('.center-seat .table-score').allTextContents();
    const original = await scores();
    assert.deepEqual(original, ['24,000','31,000','32,000','12,000']);
    await round.tap();
    assert.deepEqual(await scores(), ['0','+7,000','+8,000','-12,000']);
    const gapColor = await game.locator('.center-seat .table-score').first().evaluate(el=>{
      const table = el.closest('#table');
      table.style.setProperty('--table-skin-ink','#123456');
      const color = getComputedStyle(el).color;
      table.style.removeProperty('--table-skin-ink');
      return color;
    });
    assert.equal(gapColor,'rgb(18, 52, 86)');
    // New draw must preserve the chosen mode, with all four balances intact.
    await pass.tap();
    const drawn = game.locator('.hand-tile.drawn[data-action]');
    await drawn.waitFor();
    assert.equal(await round.getAttribute('data-gap-view'), 'self');
    await round.press('Enter');
    assert.deepEqual(await scores(), ['-8,000','-1,000','0','-20,000']);
    for (const [width, height] of [[502,375], [1200,740], [375,502]]) {
      await page.setViewportSize({ width, height });
      await game.waitForFunction(width => innerWidth === width, width);
      const reachable = await game.locator('.compass-ring button').evaluateAll(nodes => nodes.filter(el => {
        const rect = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      }).length);
      assert.equal(reachable, 5, 'Four rivers and score cycle at ' + width);
    }
    await round.tap();
    assert.deepEqual(await scores(), original);
    const action = await drawn.getAttribute('data-action');
    await hold(page, game, drawn, 'p4');
    assert.equal(await drawn.getAttribute('data-action'), action);
    const red = game.locator('.river [data-face="p0"]');
    await hold(page, game, red, 'p5');
    await red.tap();
    await game.locator('dialog[open]').waitFor();

    const badges = await game.evaluate(async () => {
      const { rackHTML } = await import('/src/table.js');
      const players = [...'東南西北'].map((wind,id) => ({
        id, name: wind, wind, characterId: 'abcd'[id], melds: [], score: 25000,
        riichi: id !== 0, discards: [{tile: id === 1 ? 'p0' : 'p5', called: id === 1}],
      }));
      const state = {phase:'playing', hand:['p5','m5'], players, turn:0, dora:[],
        actions: [{id:'1',type:'discard',tile:'p5'}, {id:'2',type:'discard',tile:'m5'}]};
      const rack = document.createElement('div');
      rack.innerHTML = rackHTML(state,{showHints:true});
      const visible = [...rack.querySelectorAll('.safe-winds')].map(el=>[el.textContent, el.parentElement.ariaLabel]);
      rack.innerHTML = rackHTML(state,{showHints:false});
      return [visible, rack.querySelectorAll('.safe-winds').length];
    });
    assert.deepEqual(badges, [[['南西北','五筒を打牌、南・西・北家の現物']],0]);
    assert.deepEqual(errors, []);
    await page.close();
    await checkDiscard(browser, url);
    await checkNorth(browser, url);
  } finally {
    await browser.close();
  }
}

async function checkDiscard(browser, url) {
  const page = await browser.newPage({ viewport:{width:375,height:502}, hasTouch:true, reducedMotion:'reduce' });
  page.setDefaultTimeout(12000);
  const deal = { ...save, ...checkpoint(['m123456789p34s22','m123p4678s34679z2','m24568p2679s468z3','m13479p467s1358z4'], ['z1']),
    version:2 };
  // Observe actual submissions. Reset the same hand on reload but keep player settings.
  await page.addInitScript(([key, deal]) => {
    if (window === top) {
      localStorage.setItem(key+'checkpoint', JSON.stringify(deal));
      if (!localStorage.getItem(key+'prefs')) localStorage.setItem(key+'prefs', JSON.stringify({muted:true}));
    }
    window.submitted = [];
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(message, ...args) {
      if (message.method === 'act') window.submitted.push(message.id);
      return send.call(this, message, ...args);
    };
  }, [atelier.prefix, deal]);
  await page.goto(url+'?game=atelier');
  const game = await touchViewport(page);
  const $ = selector => game.locator(selector);
  const tap = selector => $(selector).first().tap();
  const drawn = $('.hand-tile.drawn[data-action]');
  const confirm = $('[data-confirm-discard]');
  await tap('[data-cmd=resume]:visible');
  await drawn.waitFor();
  const ordinary = await drawn.getAttribute('data-action');
  assert(await confirm.isDisabled());
  await tap('.hand-tile[data-hand]');
  await drawn.tap();
  await drawn.tap();
  assert.equal(await confirm.getAttribute('data-action'), ordinary);
  assert.equal(await drawn.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await game.evaluate(() => submitted), []);
  await tap('[data-cmd=riichi]');
  assert(await confirm.isDisabled());
  await drawn.tap();
  await tap('[data-cmd=cancel-riichi]');
  assert(await confirm.isDisabled());
  await tap('[data-cmd=riichi]');
  await drawn.tap();
  const action = await drawn.getAttribute('data-action');
  await page.setViewportSize({width:502,height:375});
  await game.waitForFunction(() => innerWidth === 502);
  assert.equal(await confirm.getAttribute('data-action'), action);
  assert(await drawn.evaluate(b => b.classList.contains('selected')));
  // A normal discard is still a valid engine action. In the riichi UI
  // only the declaration corresponding to the selected tile may pass.
  assert.notEqual(action, ordinary);
  await confirm.evaluate((button, ordinary) => {
    const id = button.dataset.action;
    button.dataset.action = ordinary;
    button.click();
    button.dataset.action = id;
    button.addEventListener('click', () => button.click(), { once:true });
  }, ordinary);
  await confirm.tap();
  assert.deepEqual(await game.evaluate(() => submitted), [action]);
  await $('.bet-anchor.seat-0').waitFor({state:'attached'});
  for (const mode of ['repeat','immediate']) {
    await page.reload();
    const frame = await touchViewport(page);
    await frame.locator('[data-cmd=settings]:visible').first().tap();
    await frame.locator('[data-discard-mode]').selectOption(mode);
    await page.reload();
    const fresh = await touchViewport(page);
    await fresh.locator('[data-cmd=resume]:visible').tap();
    const tile = fresh.locator('.hand-tile.drawn[data-action]');
    await tile.waitFor();
    assert.equal(await fresh.locator('[data-confirm-discard]').count(), 0);
    const id = await tile.getAttribute('data-action');
    if (mode === 'repeat') {
      await tile.tap();
      assert.deepEqual(await fresh.evaluate(() => submitted), []);
    }
    await tile.tap();
    assert.deepEqual(await fresh.evaluate(() => submitted), [id]);
  }
  await page.close();
}

async function checkNorth(browser, url) {
  const page = await browser.newPage({ viewport:{width:1200,height:780}, reducedMotion:'reduce' });
  page.setDefaultTimeout(12000);
  const wall = fixedWall({ hands: ['p11112346s3489z5'], draws: 'z4', back:'z4' });
  const deal = {
    version:3, gameId:triad.id, firstDealer:0, rules:{sanma:true,length:'single'},
    lineup:['east','east','west'], names:['あなた','山','海'], decisions:[],
    round:{wall,zhuangfeng:0,jushu:0,changbang:0,lizhibang:0,sequence:0,defen:[35000,35000,35000]},
    record:{id:'north-button',partial:false,hands:[]},
  };
  await page.addInitScript(([key, deal]) => {
    localStorage.setItem(key+'checkpoint', JSON.stringify(deal));
    localStorage.setItem(key+'prefs', JSON.stringify({muted:true}));
  }, [triad.prefix, deal]);
  await page.goto(url+'?game=triad');
  await page.locator('[data-cmd=resume]:visible').click();
  const north = page.getByRole('button',{name:'北抜き',exact:true});
  await north.locator('img.action-image.ready').waitFor();
  const actions = await page.locator('#rack .call-btn').allTextContents();
  assert.match(actions[0], /カン|槓/);
  assert.equal(actions[1], '北抜き');
  assert.equal(actions.filter(label=>label==='北抜き').length, 1);
  await north.click();
  await page.locator('.nuki-row.seat-0[data-north="1"]').waitFor();
  await page.close();
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) await check(url, {chromium,webkit}[name]);
}, () => {
  const registry = readGames(true);
  registry.games.atelier.table.assists.discard = 'button';
  return registry;
});
