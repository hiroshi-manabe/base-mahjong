import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';
import { touchViewport } from './touch-viewport.mjs';
import { scenario } from './fixtures/game-scenes.mjs';

const { games: { atelier } } = readGames(true);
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
  } finally {
    await browser.close();
  }
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) await check(url, {chromium,webkit}[name]);
});
