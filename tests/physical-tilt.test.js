import test from 'node:test';
import assert from 'node:assert/strict';
import { createPainter } from '../src/physical/painter.js';
import { project } from '../src/physical/flight.js';
import { turnPose } from '../src/physical/rack.js';
import { steps } from '../src/reveal-geometry.js';

const model = {
  W: 100, H: 94, U: 24, S: 2, A: 1.34, T: .76,
  camera: { cx: 50, cy: 48, pitch: 27, f: 780, stretchY: .8, zOrigin: 9 },
  material: { back: '#123348', endRound: .08 },
};
const origin = { x: 0, y: 0, angle: 0, code: 'z5' };
const codes = ['m0', 's1'];
const marks = new Uint8ClampedArray(240 * 320 * 4 * codes.length);
for (let i = 0; i < marks.length; i += 4) {
  // One split mark with known orientation and a second translucent one.
  marks[i + (i < 240 * 160 * 4 ? 0 : 1)] = 255;
  marks[i + 3] = i < marks.length / 2 ? 255 : 112;
}

function pixel(view, sprite, point) {
  const [u, v] = project(view, ...point).map(n => Math.floor(n * view.S));
  const pos = u - sprite.left + (v - sprite.start) * sprite.w;
  const data = new Uint8ClampedArray(sprite.colors.buffer);
  return [...data.subarray(4 * pos, 4 * pos + 4)];
}

test('An open hand keeps the mark on the face throughout its tip and conceals it when requested', () => {
  const paint = createPainter(model, marks, codes);
  for (const step of [0, 1, 12, 23, 24]) {
    const tile = { ...origin, code: 'm0', ...turnPose(model, false, step, 38) };
    const rad = tile.tip * Math.PI / 180;
    const sprite = paint(tile);
    for (const sign of [-1, 1]) {
      const v = model.U * sign / 4, z = model.U * model.T / 2;
      const point = [0, v * Math.cos(rad) - z * Math.sin(rad), tile.z + v * Math.sin(rad) + z * Math.cos(rad)];
      assert.deepEqual(pixel(model, sprite, point), sign < 0 ? [245, 0, 0, 255] : [0, 245, 0, 255]);
    }
    assert.deepEqual(paint({ ...tile, concealed: true }), paint({ ...tile, code: 'z5' }));
  }
});

test('A tipping tile stays solid at all seats and touches its support in the diagnostic side view', () => {
  const side = { ...model, S: 1, camera: { ...model.camera, pitch: 89.99, f: 1e6, stretchY: 1, zOrigin: 0 } };
  const play = createPainter({ ...model, S: 1 }, marks, codes);
  const profile = createPainter(side, marks, codes);
  for (const angle of [0, -90, -180, -270]) for (const down of [false, true]) {
    for (let i = 0; i <= steps; i++) {
      const pose = { ...origin, angle, ...turnPose(model, down, i, angle === 0 ? 38 : 0) };
      const tile = play(pose);
      let samples = 0;
      for (let j = 0; j < tile.h; j++) {
        let end = -1;
        for (let k = 0; k < tile.w; k++) {
          const p = j * tile.w + k;
          if (!tile.colors[p]) continue;
          assert(tile.depth[p] > 0, 'sample under the felt');
          assert(end < 0 || k === end + 1, 'hole in the contour at ' + [angle, down, i]);
          end = k;
          samples++;
        }
      }
      assert(samples > 140);
      // Put the long axis across the diagnostic view. Side seats use
      // the same contact profile in their local frame.
      if (angle === 0 || angle === -180) {
        const { start, w, colors } = profile(pose);
        const bottom = start + Math.floor(colors.findLastIndex(Boolean) / w) + 1;
        assert.equal(bottom, side.camera.cy);
      }
    }
  }
});

test('Two wall courses share the backing color, with a broad, dimmer glint across the leading edge', () => {
  const paint = createPainter(model, marks, codes);
  const matte = createPainter({ ...model, material: { ...model.material, gloss: 0 } }, marks, codes);
  const base = { ...origin, code: 'm0', angle: -90, tip: 180, z: model.T * model.U / 2 };
  const top = { ...base, z: base.z * 3 };
  const a = paint(base), b = paint(top);
  assert.deepEqual(b, paint({ ...top, code: 'z5' }));
  let shared = 0;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x;
    const j = (b.start - a.start + y) * a.w + b.left - a.left + x;
    if (a.depth[j] && b.depth[i]) {
      assert(b.depth[i] > a.depth[j]);
      shared++;
    }
  }
  assert(shared > 300);
  const height = 4 * base.z;
  const [r, g, blue] = pixel(model, b, [0, 0, height]);
  assert(r < g && g < blue);
  const dull = matte(top);
  for (const x of [-5, 0, 5]) {
    const point = [x, .4 * model.U, height];
    const shine = pixel(model, b, point)[0];
    assert(shine > pixel(model, dull, point)[0] + 5 && shine < 180);
  }
});

test('Reusing the player shell preserves ink, pose, visibility, and exact sample depth', () => {
  const direct = createPainter(model, marks, codes);
  const cached = createPainter({ ...model, repeatPose: true }, marks, codes);
  for (const step of [0, 13, 24]) {
    const pose = { ...origin, ...turnPose(model, false, step, 38) };
    const saved = cached({ ...pose, code: 's1' });
    for (const patch of [{}, { code: 'm0' }, { code: 'm0', concealed: true }, { code: 'm0', muted: true }, { x: 3 }]) {
      const tile = { ...pose, ...patch };
      assert.deepEqual(cached(tile), direct(tile));
    }
    assert.deepEqual(saved, direct({ ...pose, code: 's1' }));
  }
  for (const tip of [0, -45, -90, 180])
    assert.equal(direct({ ...origin, x: 400, tip, z: 20 }).colors.length, 0);
});

test('The front-only player rack projects the thickness along the camera axis', () => {
  const pitch = 34, lean = 90 - pitch;
  for (const down of [false, true]) {
    const pose = turnPose(model, down, 0, lean);
    const view = { ...model, camera: { ...model.camera, pitch, f: model.U * 10000, zOrigin: pose.z } };
    const tip = pose.tip * Math.PI / 180;
    for (const sign of [-1, 1]) {
      const d = sign * model.U * model.T / 2;
      const center = project(view, 0, -d * Math.sin(tip), pose.z + d * Math.cos(tip));
      assert.deepEqual(center, [view.camera.cx, view.camera.cy]);
    }
    assert.deepEqual(turnPose(model, down, steps, lean), turnPose(model, down, steps, 38));
  }
});
