import assert from 'node:assert/strict';
import { kanHand, indicators } from './fixtures/kan-hand.js';

const bonuses = ['m5', 'm5', 'z5', 's1', 'p5'];

export async function fourKans(page, url) {
  await page.addInitScript(save => {
    localStorage.setItem('tsukikage.v1.checkpoint', JSON.stringify(save));
    localStorage.setItem('tsukikage.v1.prefs', JSON.stringify({ speed: 2, muted: true, confirm: false }));
  }, kanHand());
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('button[data-cmd="resume"]:visible').click();

  const faces = locator => locator.evaluateAll(tiles => tiles.map(el => el.dataset.face));
  const kans = ['m1', 'z1', 's1', 'p1'];
  const inspector = await page.waitForSelector('.dora-inspect');
  for (let count = 0; count <= 4; count++) {
    const shown = page.locator('.dora-line [data-face]');
    await shown.nth(count).waitFor();
    assert.deepEqual(await faces(shown), indicators.slice(0, count + 1));
    assert.equal(await page.locator('.dora-line .dora-slot').count(), 4 - count);
    // The third kan reveals 9s, making the middle two faces of the 1s kan dora.
    assert.equal(await page.locator('.own-melds [data-face="s1"].hand-dora').count(), count >= 3 ? 2 : 0);
    assert.equal(await page.locator('.own-melds .face-down .hand-dora').count(), 0);
    assert(await inspector.evaluate(b => b === document.querySelector('.dora-inspect')),
      'Replacing the dora inspector can cancel a press during a draw');
    if (count === 1) {
      // Start at the indicator and release only once the replacement
      // draw is visible. The original button must receive the click.
      await inspector.hover();
      await page.mouse.down();
      await page.locator('#rack .hand-tile[data-action]').first().waitFor();
      await page.mouse.up();
    } else await inspector.click();
    const rows = page.locator('dialog[open] .dora-guide tbody tr');
    await rows.first().waitFor();
    assert.equal(await rows.count(), count + 1);
    assert.equal(await rows.locator('.hand-dora').count(), count + 1);
    assert.equal(await rows.locator('.multi-dora').count(), count ? 2 : 0);
    for (let i = 0; i <= count; i++) {
      assert.equal(await rows.nth(i).locator('th').innerText(), i ? '槓ドラ ' + i : '表ドラ');
      assert.deepEqual(await faces(rows.nth(i).locator('[data-face]')), [indicators[i], bonuses[i]]);
    }
    await page.locator('dialog [data-cmd="close"]').click();
    if (count === 4) break;
    // The indicator can now be inspected before the replacement draw arrives.
    await page.locator('#rack .hand-tile[data-action]').first().waitFor();
    const picker = page.locator('[data-call-picker="kan"]');
    if (await picker.count()) {
      const hand = page.locator('#rack .hand');
      const before = await hand.boundingBox();
      await picker.click();
      assert.deepEqual(await hand.boundingBox(), before, 'Opening the call picker moved the hand');
      if (count === 0) {
        assert((await page.locator('.call-btn.variant').count()) > 1);
        await page.getByRole('button', { name: '戻る', exact: true }).click();
        assert.equal(await page.locator('.call-btn.variant').count(), 0);
        await picker.click();
      }
      await page.locator('.call-btn.variant').filter({ has: page.locator('[data-face="' + kans[count] + '"]') }).click();
    } else {
      await page.getByRole('button', { name: 'カン', exact: true }).click();
    }
  }
  await page.locator('.call-btn').filter({ hasText: 'ツモ' }).click();
  const scored = page.locator('.score-dora .score-indicators');
  await scored.first().waitFor();
  assert.deepEqual(await faces(scored.locator('[data-face]')), indicators);
}
