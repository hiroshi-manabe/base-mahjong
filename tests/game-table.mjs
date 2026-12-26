// Test actual button presses first. The layout-only fixtures then exercise
// hands too long to coexist at all four seats in a completed match.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';
import { touchViewport } from './touch-viewport.mjs';
import { mount, checkGeometry, resizeTable } from './table-layout.mjs';

async function checkOpening({ names, lineup }) {
  const { openingHTML } = await import('/src/table.js');
  const intro = document.querySelector('#round-intro');
  const players = names.map((name, id) => ({
    id, name, characterId: lineup[id], wind: '東南西北'[id], score: 25000,
  }));
  intro.innerHTML = openingHTML({ players, rules: { length: 'east' }, roundWind: '東', handNumber: 1, honba: 1 });
  intro.hidden = false;
  if (intro.querySelector('.opening-art')) throw Error('Unexpected art for a text-only game');
  const title = intro.querySelector('.opening-title').getBoundingClientRect();
  const result = [...intro.querySelectorAll('.opening-player')].map(label => {
    const seat = label.parentElement;
    const box = label.getBoundingClientRect();
    const card = seat.getBoundingClientRect();
    const ribbon = seat.querySelector('.opening-ribbon')?.getBoundingClientRect();
    if (!box.height || box.bottom > card.bottom || box.top < Math.max(card.top, title.bottom, ribbon?.bottom || 0))
      throw Error('Clipped opening name or score');
    return label.querySelector('span').nextSibling.textContent;
  });
  intro.hidden = true;
  return result;
}

async function checkSettlement({ names, lineup }) {
  const { resultHTML, mountScoreShow, stopScoreShow } = await import('/src/win-show.js');
  const dialog = document.querySelector('#dialog');
  const players = names.map((name, id) => ({
    id, name, characterId: lineup[id], wind: '東南西北'[id], score: 25000,
  }));
  const state = {
    players, rules: { length: 'east' }, roundWind: '東', handNumber: 1, honba: 1,
    dora: ['z1'], actions: [{ type: 'next', id: 'next' }],
    result: { kind: 'draw', title: '流局', deltas: [0, 0, 0, 0], revealed: [] },
  };
  dialog.querySelector('.dialog-body').innerHTML = resultHTML(state, state.rules);
  dialog.showModal();
  mountScoreShow(dialog, 'result', state, { autoplay: false, onSeats() {} });
  const cards = [...dialog.querySelectorAll('.draw-account, .score-primary')];
  for (const item of cards) {
    const rect = item.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    if (!rect.width || !item.contains(hit)) throw Error('Blocked settlement ' + item.className);
  }
  stopScoreShow();
  dialog.close();
  return cards.length;
}

function checkPanels({ sides, wall }) {
  const one = s => document.querySelector(s);
  const boxes = [...document.querySelectorAll('.rail-prefs button, .count-wall, .dora, #felt .nameplate')];
  if (one('#felt').hasAttribute('data-perspective')) throw Error('Unexpected camera');
  const top = one('#felt').getBoundingClientRect().top;
  const controls = one('.rail-prefs').getBoundingClientRect();
  if (!(sides ? controls.top > top && controls.left > innerWidth / 2 : controls.bottom <= top + 1))
    throw Error('Assist controls in wrong lane');
  if (Boolean(one('.count-wall')?.offsetWidth) !== wall) throw Error('Unexpected wall visibility');
  if (wall) {
    const count = Number(one('.round-display strong').textContent);
    if (one('.count-wall').querySelectorAll('i:not(.spent)').length !== count) throw Error('Wall count differs');
    if (one('.count-wall [data-face]')) throw Error('Wall must not reveal tiles');
  }
  for (const panel of boxes) {
    const box = panel.getBoundingClientRect();
    if (!box.width) continue;
    if (panel.matches('.count-wall')) continue;
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (!panel.contains(hit)) throw Error('Blocked control ' + panel.className);
    for (const other of boxes) {
      if (other === panel) continue;
      const b = other.getBoundingClientRect();
      if (Math.min(b.right, box.right) - Math.max(b.left, box.left) > .5 &&
        Math.min(b.bottom, box.bottom) - Math.max(b.top, box.top) > .5)
        throw Error(panel.className + ' overlaps ' + other.className);
    }
  }
}

async function check(browser, url, gameId, touch) {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 740 }, hasTouch: touch, reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const saved = { ...presentationCheckpoint(), gameId, version: 2, decisions: [],
    names: ['あなた', '二', '三', '四'], lineup: ['a', 'b', 'c', 'd'] };
  await page.addInitScript(save => {
    const prefix = 'base-mahjong.' + save.gameId + '.v1.';
    localStorage.setItem(prefix + 'checkpoint', JSON.stringify(save));
    localStorage.setItem(prefix + 'prefs', JSON.stringify({ muted: true, music: false, speed: 2 }));
  }, saved);
  await page.goto(url + '?game=' + gameId);
  const view = touch ? await touchViewport(page) : page;
  const press = selector => view.locator(selector)[touch ? 'tap' : 'click']();
  await press('[data-cmd="resume"]');
  await view.locator('.hand-tile.drawn[data-action]:enabled').waitFor();
  const expected = wide => ({ sides: wide && gameId === 'sumire', wall: wide && gameId === 'senpu' });
  for (const [width, height] of [[1200, 740], [375, 515], [502, 375], [1440, 900]]) {
    await resizeTable(view, width, height, page);
    await view.evaluate(checkPanels, expected(width >= 1200));
    for (const pref of ['autoWin', 'noCalls']) {
      const selector = '.rail-prefs [data-pref="' + pref + '"]';
      assert.equal(await view.locator(selector).count(), 1);
      const before = await view.locator(selector).getAttribute('aria-checked');
      await press(selector);
      assert.notEqual(await view.locator(selector).getAttribute('aria-checked'), before);
    }
    await press('.dora-inspect');
    await view.locator('#dialog[open] .dora-guide').waitFor();
    await press('#dialog [data-cmd="close"]');
  }

  const cast = { names: saved.names, lineup: saved.lineup };
  await view.evaluate(mount, cast);
  for (const [width, height] of [[1200, 740], [375, 515], [502, 375], [1440, 900]]) {
    await resizeTable(view, width, height, page);
    assert.deepEqual(await view.evaluate(checkOpening, cast), [...'一二三四']);
    for (const args of [[2, -1, 70], [27, -1, 3], [20, 1, 2, 'kan'], [18, 1, 1], [18, 2, 1], [18, 3, 1], [18, 1, 0, 'draw']]) {
      await view.evaluate(params => window.showTable(...params), args);
      await view.evaluate(checkPanels, expected(width >= 1200));
      assert.deepEqual(await view.evaluate(checkGeometry, width === 375), [],
        gameId + ' ' + width + '×' + height + ' / ' + args);
    }
    assert.equal(await view.evaluate(checkSettlement, cast), 5);
  }
  assert.deepEqual(errors, []);
  await page.close();
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name.trim()].launch();
    try {
      for (const gameId of ['senpu', 'sumire']) await check(browser, url, gameId, name.trim() === 'webkit');
      console.log(name + ' passed the parallel table, side switches and symbolic wall');
    } finally { await browser.close(); }
  }
});
