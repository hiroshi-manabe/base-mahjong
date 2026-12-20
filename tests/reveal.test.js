import test from 'node:test';
import assert from 'node:assert/strict';
import { views, pose, steps, cell, settle } from '../src/reveal-geometry.js';

for (const view of views) for (const down of [false, true]) {
  test(`${view} ${down ? 'noten' : 'tenpai'} keeps the lower fillet on the felt`, () => {
    const direction = down ? 1 : -1;
    let previous = -Infinity;
    for (let i = 0; i <= steps + settle; i++) {
      const p = pose(view, down, i);
      const h = p.length / 2 - p.radius;
      const d = p.depth / 2 - p.radius;
      const bottomY = p.cy + p.s * h + direction * p.c * d;
      const bottomZ = p.cz - p.c * h + direction * p.s * d;
      assert.ok(Math.abs(bottomY) < 1e-9 && Math.abs(bottomZ - p.radius) < 1e-9);
      const top = direction * (p.cy - p.s * h + direction * p.c * d);
      assert.ok(top >= previous);
      previous = top;
      // Check all corners, including both extremes of the visible side.
      const rise = Math.abs(p.c) * h + Math.abs(p.s) * d;
      assert.ok(Math.abs(p.cz - rise - p.radius) < 1e-9);
      assert.ok(.5 + p.lift * (rise + p.radius) < cell / 2);
      assert.ok(h * Math.abs(p.scale) + d * Math.abs(p.c * p.y + p.s * p.z) +
        p.radius * Math.hypot(p.y, p.z) < cell / 2);
      if (i === steps) {
        assert.equal(p.s, -direction);
        assert.ok(down ? p.scale < 0 : p.scale > 0);
      }
    }
  });
}
