import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const checkpoint = JSON.parse(await readFile(new URL('./fixtures/exhaustive-draw.json', import.meta.url)));

// Resume one decision before the end so the real declaration sequence plays.
// West (the human) discards the drawn tile, then waits for East and South.
export async function humanDeclaration(page, url, tenpai) {
  const save = structuredClone(checkpoint);
  if (tenpai) {
    // Exchange three tiles in the same wall to deal West p55777s12356789.
    const wall = save.round.wall;
    for (const [a, b] of [[105, 37], [107, 24], [106, 2]]) [wall[a], wall[b]] = [wall[b], wall[a]];
    save.decisions = [10, 10, 10, 10, 10, 10, 1, 10, 10, 10, 1, 10, 3, 10, 1, 10, 1, 10, 1, 10, 10, 10, 10];
  }
  save.decisions.pop();
  await page.addInitScript(save => {
    localStorage.setItem('tsukikage.v1.checkpoint', JSON.stringify(save));
    localStorage.setItem('tsukikage.v1.prefs', JSON.stringify({ voice: false, music: false, confirm: false }));
  }, save);
  await page.goto(url);
  await page.locator('[data-cmd="resume"]:visible').click();
  const last = page.locator('.hand-tile.drawn:enabled');
  await last.waitFor();
  const original = await page.evaluate(() => {
    const rack = document.getElementById('rack');
    const faces = () => [...rack.querySelectorAll('.hand [data-face]')].filter(el => !el.closest('.drawn')).map(el => el.dataset.face);
    // Sample on redraw, independent of voice duration and test runner speed.
    window.declarations = [];
    const observer = new MutationObserver(() => {
      const seats = document.querySelectorAll('.seat-declaration').length;
      if (!seats) return;
      const hand = rack.querySelector('.hand');
      const speakers = [...document.querySelectorAll('.seat-declaration.speaking')];
      const caption = document.querySelector('.score-draw-title [data-declaration]');
      window.declarations.push({
        seats, faces: faces(), laid: hand.classList.contains('laid-hand'),
        moving: [...document.querySelectorAll('.turning')].map(row =>
          row.closest('.opponent-hand')?.dataset.inspectSeat ?? '0'),
        speakers: speakers.map(el => el.closest('.nameplate').dataset.riverOwner),
        matches: caption ? speakers[0]?.textContent === caption.textContent
          && speakers[0]?.dataset.declaration === caption.dataset.declaration : speakers.length === 0,
      });
      if (seats === 4 && !speakers.length) observer.disconnect();
    });
    observer.observe(rack, { childList: true });
    return faces();
  });
  assert.equal(original.length, 13);
  await last.click();
  await page.locator('#dialog[data-board-draw] [data-show="settled"]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.declarations), [
    { seats: 1, faces: original, laid: false, moving: ['2'], speakers: ['2'], matches: true },
    { seats: 2, faces: original, laid: false, moving: ['3'], speakers: ['3'], matches: true },
    { seats: 3, faces: tenpai ? original : [], laid: true, moving: ['0'], speakers: ['0'], matches: true },
    { seats: 4, faces: tenpai ? original : [], laid: true, moving: ['1'], speakers: ['1'], matches: true },
    { seats: 4, faces: tenpai ? original : [], laid: true, moving: [], speakers: [], matches: true },
  ]);
  const hand = page.locator('#rack .laid-hand');
  assert.equal(await hand.locator('.face-down').count(), tenpai ? 0 : original.length);
}

// Replay a full legal wall to an exhaustive draw. The player across and the
// player on the right finish tenpai. The player on the left and the human do not.
export async function seatReveals(page, url) {
  await page.addInitScript(save => {
    localStorage.setItem('tsukikage.v1.checkpoint', JSON.stringify(save));
    localStorage.setItem('tsukikage.v1.prefs', JSON.stringify({ voice: false, music: false }));
  }, checkpoint);
  await page.goto(url);
  await page.locator('[data-cmd="resume"]:visible').click();
  await page.locator('#dialog[data-board-draw] [data-show="settled"]').waitFor();
  for (const seat of [1, 2]) {
    assert(await page.locator(`.opponent-hand.seat-${seat} .concealed [data-face]`).count() > 0);
  }
  assert.equal(await page.locator('.opponent-hand.seat-3 .concealed [data-face], #rack .hand [data-face]').count(), 0);
  for (const selector of ['.opponent-hand.seat-3 .concealed', '#rack .hand']) {
    const laid = page.locator(selector + '.laid-hand');
    assert(await laid.locator('.meld-piece.face-down').count() > 0);
    assert.equal(await laid.locator('.tile-crown, [data-face]').count(), 0);
  }
  assert.equal(await page.locator('.opponent-hand.seat-3 > .meld .meld-piece.face-down').count(), 0);
  assert.equal(await page.locator('.seat-declaration').count(), 4);
  assert.equal(await page.locator('.seat-declaration.speaking, .nameplate.current').count(), 0);
  const tenpai = page.locator('.seat-declaration[data-declaration="tenpai"]');
  const noten = page.locator('.seat-declaration[data-declaration="noten"]');
  assert.deepEqual(await tenpai.allTextContents(), ['テンパイ', 'テンパイ']);
  assert.deepEqual(await noten.allTextContents(), ['ノーテン', 'ノーテン']);
  const ink = el => getComputedStyle(el).color;
  assert.notEqual(await tenpai.first().evaluate(ink), await noten.first().evaluate(ink));
  const ledger = page.locator('.draw-ledger');
  assert(await ledger.isVisible());
  assert.deepEqual(await ledger.locator('.draw-account strong').allTextContents(),
    ['-1,500', '+1,500', '+1,500', '-1,500']);
  assert.deepEqual(await ledger.locator('.draw-account small').allTextContents(),
    ['25,000 → 23,500', '25,000 → 26,500', '24,000 → 25,500', '25,000 → 23,500']);
  assert.deepEqual(await page.locator('.table-score').allTextContents(), ['23,500', '26,500', '25,500', '23,500']);
  assert.match(await ledger.locator('.draw-context').innerText(), /供託 1 本/);
  await page.locator('.draw-details-button').click();
  assert(await page.locator('.score-pay').isVisible());
  assert(!await ledger.isVisible());
  assert.deepEqual(await page.locator('.score-pay .delta').evaluateAll(els => els.map(el => el.dataset.seat)),
    ['2', '3', '0', '1'], 'Detail hands and player balances must have matching wind order');
  // Measure in the click task. A transition can leave the expanded dialog
  // intercepting taps for a frame even when reduced motion is requested.
  await page.locator('#dialog').evaluate(dialog => {
    dialog.addEventListener('click', () => {
      window.drawRightEdge = dialog.getBoundingClientRect().right;
    }, { once: true });
  });
  await page.locator('.draw-details-button').click();
  const rightEdge = await page.evaluate(() => window.drawRightEdge);
  const hand = page.locator('.opponent-hand.seat-1 .concealed [data-face]');
  const count = await hand.count();
  const rect = await hand.first().boundingBox();
  assert(rightEdge < rect.x + rect.width / 2, 'The score panel still covers the right player’s hand');
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.locator('.record-hand').waitFor();
  assert.equal(await page.locator('.record-hand [data-face]').count(), count);
  await page.locator('.river-tabs [data-seat="3"]').click();
  assert.equal(await page.locator('.record-hand').count(), 0);
  assert(await page.locator('.river-view').getByText('ノーテン', { exact: true }).isVisible());
}
