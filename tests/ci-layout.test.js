import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { select } from '../scripts/test-plan.mjs';
import { check, groups, plan } from '../scripts/check-layout.mjs';

test('Pages runs every layout suite once in each browser', () => {
  const suites = ['tile-art', 'meld-layout', 'meld-shadows', 'kan-layout', 'river-shadows',
    'river-motion', 'river-stability', 'desktop-layout', 'table-layout', 'seat-positions'];
  const workflow = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
  assert.match(workflow, /suite: .*fromJSON\(needs.plan.outputs.matrix\)/);
  const { matrix } = select(['src/board.css']);
  assert.deepEqual(matrix.sort(), ['game', ...Object.keys(groups)].sort());
  const actual = Object.keys(groups).flatMap(plan).flatMap(({ suite, browsers }) =>
    browsers.split(',').map(browser => suite + '/' + browser));
  const expected = suites.flatMap(suite => ['chromium', 'firefox', 'webkit'].map(browser => suite + '/' + browser));
  assert.deepEqual(actual.sort(), expected.sort());
  assert.throws(() => plan('typo'), /Unknown layout group/);
});

test('a failed suite fails the group after both workers finish', async () => {
  let active = 0, peak = 0;
  const seen = [];
  await assert.rejects(check('kans', async task => {
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve));
    seen.push(task);
    active--;
    if (task.browsers === 'webkit') throw Error('failed geometry');
  }), error => error.errors.length === 1 && error.errors[0].message === 'failed geometry');
  assert.equal(peak, 2);
  assert.equal(active, 0);
  assert.deepEqual(seen, plan('kans'));
});
