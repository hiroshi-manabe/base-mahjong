import test from 'node:test';
import assert from 'node:assert/strict';
import { views, pose, steps, cell, revealTime } from '../src/reveal-geometry.js';

for (const view of views) for (const down of [false, true]) {
  test(`${view} ${down ? 'noten' : 'tenpai'} rotates in place and keeps contact with the felt`, () => {
    const direction = down ? 1 : -1;
    let previous = -Infinity;
    for (let i = 0; i <= steps; i++) {
      const p = pose(view, down, i);
      const h = p.length / 2 - p.radius;
      const d = p.depth / 2 - p.radius;
      assert.equal(p.cy, 0);
      const top = direction * (p.cy - p.s * h);
      assert.ok(top > previous);
      previous = top;
      // Lowest rounded corner touches at z=0 for either direction.
      const low = Math.min(...[-h, h].flatMap(u => [-d, d].map(v => p.cz - p.c * u + p.s * v)));
      assert.ok(Math.abs(low - p.radius) < 1e-9);
      const reach = h * Math.abs(p.scale) + d * Math.abs(p.c * p.y + p.s * p.z) +
        p.radius * Math.hypot(p.y, p.z);
      assert.ok(.5 + p.lift * p.cz < cell / 2 && reach < cell / 2);
      if (view === 'side') assert.ok(p.center + reach <= p.length / 2 + .015 + 1e-9);
      if (i === steps) {
        assert.equal(p.s, -direction);
        assert.ok(down ? p.scale < 0 : p.scale > 0);
      }
    }
  });
}

test('player starts with the same visible crown on both table projections', () => {
  for (const down of [false, true]) {
    const first = pose('player', down, 0);
    assert.deepEqual(first, pose('desktopPlayer', down, 0));
    const crown = first.depth * first.y;
    assert.ok(Math.abs(crown / (crown + first.length * first.scale) - .165) < .005);
  }
});

test('player stays centered and any extra touch height is absorbed during the turn', () => {
  for (const down of [false, true]) for (const drop of [0, .2]) {
    let previous = drop;
    for (let i = 0; i <= steps; i++) {
      const p = pose('player', down, i, drop);
      assert.ok(p.center >= 0 && p.center <= previous && previous - p.center < .015);
      if (!i) assert.equal(p.center, drop);
      if (i === steps) assert.equal(p.center, 0);
      previous = p.center;
    }
  }
});

test('both outcomes follow the same projected centre line on all opponent racks', () => {
  for (const view of ['far', 'side', 'desktopFar', 'desktopSide']) {
    for (let i = 0; i <= steps; i++) {
      const up = pose(view, false, i), down = pose(view, true, i);
      assert.equal(up.center, down.center);
      if (i === steps) assert.ok(Math.abs(up.center - up.depth * up.z / 2) < 1e-9);
    }
  }
});

test('only the last 55 ms of the 220 ms reference are slowed, landing at 265 ms', () => {
  assert.equal(revealTime(0), 0);
  assert.equal(revealTime(steps), 265);
  for (const ms of [0, 55, 110, 165, 192.5, 220]) {
    const t = ms / 220;
    const step = steps * (.42 * t + .58 * t ** 2);
    const expected = ms <= 165 ? ms : ms === 192.5 ? 203.75 : 265;
    assert.ok(Math.abs(revealTime(step) - expected) < 1e-9);
  }
  let interval = 0;
  for (let i = 1; i <= steps; i++) {
    const elapsed = revealTime(i) - revealTime(i - 1);
    assert.ok(elapsed > 0);
    if (i > 15) assert.ok(elapsed > interval);
    interval = elapsed;
  }
});
