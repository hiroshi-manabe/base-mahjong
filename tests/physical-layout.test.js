import test from 'node:test';
import assert from 'node:assert/strict';
import { desktopLayout, riverPieces } from '../src/desktop-layout.js';
import { paintOrder, riverCamera, riverStyles } from '../src/river-renderer.js';
import { resolveRendering } from '../src/games/render-options.js';

// Extreme ratios for a short phone, a tall desktop, and a wall in both
// perspective presets. All dimensions describe the felt, before CSS zoom.
const phone = [488, 228, { layout:'short-lanes', tile:11, axis:64, reach:24.5, center:136, near:4,
  hubW:126, hubH:48, farAxis:15, farSpan:238, across:{ reach:14.5 } }, { inset:4, width:26, height:64 }];
const desktop = [1440, 1182, { layout:'side-lanes', tile:45, axis:190, reach:60, center:674, near:8,
  hubW:270, hubH:116, farAxis:142, across:{ reach:92 } }, { inset:14, width:94, height:208 }];
const wall = deep => [1024, 625, { layout:'side-lanes', tile:30, axis:135, reach:40, center:333, near:73,
  hubW:174, hubH:128, farAxis:35, across:{ reach:40 }, cameraGap:5,
  wall:{ deep, top:73, bottom:615, mid:354, x:166, unit:38 } }, { inset:10, width:44, height:108 }];
const seats = [0,1,2,3];
const physical = (pitch, focal, aspect, thickness, placement) =>
  resolveRendering({ mode:'physical', camera:{ pitch, focal }, tile:{ aspect, thickness }, placement });

test('Only physical perspective changes the solved camera and river poses', () => {
  const custom = physical(40, 1.4, 1.32, .74, 'aligned');
  const classic = desktopLayout(...desktop);
  assert.deepEqual(desktopLayout(...desktop, { ...custom, mode:'classic' }), classic);
  assert.equal(desktopLayout(400, 600, { layout:'compact' }, {}, custom), undefined);
  const aligned = desktopLayout(...desktop, custom);
  const natural = desktopLayout(...desktop, { ...custom, placement:'natural' });
  assert.equal(aligned.focal, classic.focal * 1.4);
  assert.equal(aligned.pitch, 40 * Math.PI / 180);
  assert.equal(aligned.height, aligned.width * 1.32);
  assert.equal(aligned.width, natural.width);
  for (const seat of seats) {
    const slots = riverPieces(aligned, seat, 2);
    assert(slots.every(t => !t.angle));
    assert(riverPieces(natural, seat).some(t => Math.abs(t.angle) > 1));
    // In the first row the turned declaration alone sits half a delta
    // further away from the hub. Every other centre has the same depth.
    const depths = slots.slice(0, 6).map(t => Math.abs(t.center[1 - seat % 2]));
    assert(depths[2] > depths[0]);
    assert(depths.every((d, i) => i === 2 || d === depths[0]));
  }
});

function project(layout, x, y, z) {
  const s = Math.sin(layout.pitch), c = Math.cos(layout.pitch);
  const k = layout.focal / (layout.focal - s*y - c*z);
  return [x*k, (c*y - s*z)*k*layout.stretchY];
}

test('CSS face anchors agree with the authored projection even before Canvas takes over', () => {
  const layout = desktopLayout(...wall(true), physical(40, 1.45, 1.32, .74, 'natural'));
  for (const seat of seats) {
    const styles = riverStyles(layout, seat, 8);
    for (const tile of riverPieces(layout, seat, 8)) {
      const style = styles[tile.index];
      assert.doesNotMatch(style, /NaN|Infinity/);
      const [left,top] = style.match(/^left:(.*?)px;top:(.*?)px/).slice(1).map(Number);
      const [a,b,c,d,x,y] = style.match(/--projection:matrix\(([^)]+)\)/)[1].split(',').map(Number);
      const wide = Boolean(seat % 2) !== tile.sideways;
      const w = (wide ? layout.height : layout.width)/2, h = (wide ? layout.width : layout.height)/2;
      const [X,Y] = project(layout, tile.center[0], tile.center[1], layout.thickness * tile.width / 2);
      assert(Math.abs(left + a*w + c*h + x - X) < .00001);
      assert(Math.abs((top + b*w + d*h + y) * layout.stretchY - Y) < .00001);
    }
  }
});

function bounds(layout, tile, width, height, rack) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const a of [-.5,.5]) for (const b of [-.5,.5]) for (const c of [-.5,.5]) {
    const [x,y] = tile.center.map((v,i) => v + a*layout.width*tile.u[i] + b*layout.height*tile.v[i]);
    const [X,Y] = project(layout, x, y, c*layout.thickness*layout.width);
    assert(Math.abs(X) < width / 2 - (layout.wall?.inside(Y + layout.cy) ?? 0));
    assert(Y + layout.cy > (layout.wall?.far ?? 0) && Y + layout.cy < (layout.wall?.near ?? height));
    left = Math.min(left, X); right = Math.max(right, X);
    top = Math.min(top, Y); bottom = Math.max(bottom, Y);
  }
  assert(Math.max(left, -right) > rack.hubW / 2 || Math.max(top, -bottom) > rack.hubH / 2);
  return { left, right, top, bottom, index:tile.index };
}

test('27 poses per seat clear all neighbours across authored geometry limits and wall fallback', () => {
  for (const args of [desktop, phone, wall(false), wall(true)]) {
    for (const opts of [
      physical(15, 2, 1.25, .55, 'aligned'), physical(40, 1.45, 1.32, .74, 'natural'),
      physical(42, .7, 1.45, .8, 'natural'), physical(24, .7, 1.45, .72, 'natural'),
    ]) {
      const [w,h,rack] = args;
      let layout = desktopLayout(...structuredClone(args), opts);
      // The browser retries with a standard wall if the deep wall does
      // not leave room for the two side racks and player badges.
      if (!layout && rack.wall?.deep) layout = desktopLayout(...wall(false), opts);
      assert(layout);
      const variants = seats.map(seat => {
        const positions = new Map();
        const ordinary = riverPieces(layout, seat);
        for (let turn = -1; turn < 27; turn++) {
          const pieces = riverPieces(layout, seat, turn);
          assert.equal(new Set(paintOrder(pieces, riverCamera(layout))).size, 27);
          if (turn >= 0) assert.deepEqual(pieces.slice(0, turn), ordinary.slice(0, turn));
          for (const tile of pieces) {
            const key = [tile.index,tile.sideways,...tile.center].join();
            if (!positions.has(key)) positions.set(key, bounds(layout, tile, w, h, rack));
          }
        }
        return [...positions.values()];
      });
      for (const seat of seats) for (let other = 0; other < seat; other++) {
        for (const a of variants[seat]) for (const b of variants[other]) {
          const gap = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
          assert(gap > (a.index < 18 && b.index < 18 ? .15 * layout.width : 0));
        }
      }
    }
  }
});
