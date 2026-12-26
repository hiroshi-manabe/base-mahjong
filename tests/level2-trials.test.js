import assert from 'node:assert/strict';
import test from 'node:test';
import { wallStacks, wallOrder } from '../src/games/wall.js';
import { indicators } from './fixtures/kan-hand.js';

test('the live and dead ends consume exactly one physical tile per draw', () => {
  for (let replaced = 0; replaced <= 4; replaced++) {
    const faces = indicators.slice(0, replaced + 1);
    for (let left = 70 - replaced; left >= 0; left--) {
      const stacks = wallStacks(left, faces, replaced);
      assert.equal(stacks.length, 68);
      assert(stacks.every(s => [0,1,2].includes(s.count)));
      assert.equal(stacks.reduce((sum,s) => sum + s.count, 0), left + 14);
      assert.deepEqual(stacks.filter(s => s.indicator && s.count === 2).map(s => s.indicator), faces);
      assert.equal(stacks.filter(s => s.next).length, Number(left > 0));
      if (!left) continue;
      const occupied = s => s.map(p => p.count);
      const after = wallStacks(left - 1, faces, replaced);
      assert.deepEqual(occupied(after), stacks.map(s => s.count - Number(s.next)));
      if (replaced === 4) continue;
      // A just-turned indicator cannot move the draw end or take a tile.
      const flipped = wallStacks(left, indicators.slice(0, replaced + 2), replaced);
      assert.deepEqual(occupied(flipped), occupied(stacks));
      const replacement = wallStacks(left - 1, faces, replaced + 1);
      assert.deepEqual(occupied(replacement), stacks.map((s,i) => s.count - Number(i === Math.floor(replaced/2))));
    }
  }
});


test('all 68 physical stacks can be visited from either end without changing paint order', () => {
  for (let start = 0; start < 68; start++) {
    for (const direction of ['clockwise','counterclockwise']) {
      const indexes = wallOrder({ start, direction });
      assert.equal(indexes[0], start);
      assert.equal(new Set(indexes).size, 68);
      assert(indexes.every(i => i >= 0 && i < 68));
      assert.equal(indexes[1], (start + (direction === 'clockwise' ? 67 : 1)) % 68);
    }
  }
});

test('wall corners join in the table plane and only the inward flank faces the viewer', async () => {
  const {footprint, wallPlane, projectStack} = await import('../src/games/wall-projection.js');
  const {scale, thickness, farLift} = await import('../src/desktop-layout.js');
  const focal = 1458;
  const camera = {focal, cy:327, scale, thickness, lift:farLift, distance:focal*scale/Math.sqrt(1-scale*scale)};
  const plane = wallPlane(1024, {x:185, top:96, bottom:594, mid:354, unit:36}, camera);
  const footprints = [];
  for (let run = 0; run < 4; run++) {
    for (let i = 0; i < 17; i++) {
      const rect = footprint(run,i);
      const [x,y,right,bottom] = rect;
      for (const [l,t,r,b] of footprints) {
        assert(Math.min(right,r) <= Math.max(x,l) || Math.min(bottom,b) <= Math.max(y,t));
      }
      footprints.push(rect);
      const box = projectStack(plane,run,i);
      assert(box.y >= 96 - 1e-6 && box.y+box.h <= 594 + 1e-6);
      for (const z of [0,1]) {
        const [a,b,c,d] = box.layers[z];
        assert(a[1] < d[1] && a[0] < b[0]);
        assert(c[0]-d[0] > b[0]-a[0]); // the nearer edge is wider
        if (run%2) {
          const inner = run === 1 ? 0 : 1;
          const [u,v] = box.layers[z+1][inner];
          const projectedSide = plane.point(run === 1 ? x : right,y,z+1);
          assert(Math.abs(box.x+u-projectedSide[0]) < 1e-6);
          assert(v > a[1]);
          const upper = box.layers[z][inner];
          const lower = box.layers[z][3-inner];
          const edge = upper[0]+(lower[0]-upper[0])*(v-upper[1])/(lower[1]-upper[1]);
          assert((edge-u)*(run === 1 ? 1 : -1) > 4, 'each ivory course has a visible inside face');
        }
      }
    }
  }
  // Each outer corner belongs to just one run, with the adjacent
  // stack meeting its long edge. Combined area leaves no corner gap.
  const side = Math.max(...footprints.map(r => r[2]));
  const area = footprints.reduce((sum,[x,y,r,b]) => sum+(r-x)*(b-y),0);
  assert(Math.abs(area - (side**2-(34-side)**2)) < 1e-7);
  assert.equal(footprints[16][1],footprints[33][3]);
  assert.equal(footprints[50][2],footprints[17][0]);
  assert.equal(footprints[51][1],footprints[34][3]);
  assert.equal(footprints[67][2],footprints[0][0]);
});
