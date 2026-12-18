// Smoke-test the packaged comparison and the standalone sprite renderer.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { presets as cases } from './presets.mjs';
import { baseScoreY, plan } from './plan.mjs';

const dir = resolve(process.argv[2] || 'test-results/rack-study');
const url = name => pathToFileURL(join(dir, name)).href;
const metrics = JSON.parse(readFileSync(join(dir, 'metrics.json')));
// Adopting a new camera moves the score and the river origins in the game.
// The archived alternatives must stay put when the study is rerun.
const moved = JSON.parse(readFileSync(join(dir, 'scene.json')));
moved.score.cy += 14;
for (const tile of moved.tiles) {
  if (tile.type === 'river') tile.plane = tile.plane.map(coord => coord + 12);
}
for (const p of cases) {
  const { score, tiles } = JSON.parse(readFileSync(join(dir, p.key + '.json')));
  assert(Math.abs((score[1] + score[3]) / 2 - baseScoreY - p.scoreShift) < 0.01, 'Score shift applied twice');
  const again = plan(moved, p);
  assert.deepEqual(again.score, score);
  assert(
    tiles.every((t, i) => Math.hypot(t.x - again.tiles[i].x, t.y - again.tiles[i].y) < 0.01),
    'Preset moved with game layout ' + p.key,
  );
  assert.deepEqual(Object.keys(metrics[p.key]).sort(), ['far', 'left', 'right']);
  for (const [seat, m] of Object.entries(metrics[p.key])) {
    assert(
      m.iou > 0.975 && m.mae != null && m.mae < 6,
      p.key + ' ' + seat + ' — inspect the silhouette and colours',
    );
  }
}
const stable = async p => {
  await p.evaluate(async () => {
    await Promise.all(Array.from(document.images, i => i.decode()));
  });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Viewer overflow');
};
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', r => errors.push(r.url().slice(0, 100)));
    const pair = page.locator('.frame img');
    await page.goto(url('comparison.html'));
    await pair.first().waitFor();
    await stable(page);
    assert.equal(await pair.count(), 2);
    await page.screenshot({ path: join(dir, 'preview-' + engine.name() + '.png') });
    await page.locator('[data-key="all"]').click();
    await stable(page);
    assert.equal(await pair.count(), 2 * cases.length);
    for (const p of cases) {
      await page.locator('[data-key="' + p.key + '"]').click();
      await stable(page);
      assert((await page.locator('h2').textContent()).includes(p.label));
      assert.equal(await pair.count(), 2);
    }
    await page.locator('#area').selectOption('far');
    await page.locator('#compare').selectOption('live,3d');
    await stable(page);
    assert.deepEqual(await page.locator('.caption .label').allTextContents(), ['本体', '3D']);
    await page.locator('#compare').selectOption('live,pseudo');
    await stable(page);
    await page.locator('.frame').first().dblclick();
    assert(Number(await page.locator('#scale').inputValue()) > 1);
    const positions = await pair.evaluateAll(list => list.map(el => el.style.cssText));
    assert.equal(positions[0], positions[1]);
    await page.locator('#reset').click();
    await page.locator('#compare').selectOption('pseudo');
    assert.equal(await pair.count(), 1);
    for (const width of [820, 375, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await stable(page);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const p of cases) {
      await page.goto(url('board.html') + '?preset=' + p.key);
      await page.locator('body[data-painted="yes"]').waitFor();
      const items = await page
        .locator('div[data-id]')
        .evaluateAll(nodes => nodes.map(n => [n.dataset.id, n.dataset.face]));
      const tiles = JSON.parse(readFileSync(join(dir, p.key + '.json'))).tiles;
      assert.deepEqual(items.sort(), tiles.map(t => [[t.seat, t.type, t.index].join('-'), t.code]).sort());
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'All views, focus, scale, responsive widths and game tiles passed');
  } finally {
    await browser.close();
  }
}
