import test from 'node:test';
import assert from 'node:assert/strict';
import { createCompositor } from '../src/physical/compositor.js';
import { project } from '../src/physical/flight.js';

const model = {
  W: 176, H: 152, U: 36, T: .75, A: 1.34, S: 3,
  camera: { cx: 86, cy: 76, f: 640, pitch: 40, zOrigin: 13.5, stretchY: .8 },
  light: { shadow: 0 },
};
const tile = { x: 0, y: 0, z: 13.5, angle: 0, code: 'p1' };
// Red above the midpoint, green below it. Include a deliberately nonblank
// white dragon to verify that its mark is never sampled.
const codes = ['p1', 'z5'];
const marks = new Uint8ClampedArray(codes.length * 240 * 320 * 4);
for (let i = 0; i < marks.length; i += 4) {
  marks[i + (i < 240 * 160 * 4 ? 0 : 1)] = 255;
  marks[i + 3] = 255;
}

// Exercise the same straight RGBA output in Node without a native canvas.
// The browser checks also enable path shadows.
function surface({ W, H }) {
  const data = new Uint8ClampedArray(W * H * 4);
  return {
    data,
    createImageData(width, height) {
      return { data: new Uint8ClampedArray(width * height * 4), width, height };
    },
    putImageData({ data: bytes, width, height }, x, y) {
      for (let i = 0; i < height; i++) {
        const start = i * width * 4;
        data.set(bytes.subarray(start, start + width * 4), ((i + y) * W + x) * 4);
      }
    },
    pixel([x, y]) {
      const p = (Math.floor(y) * W + Math.floor(x)) * 4;
      return [...data.subarray(p, p + 4)];
    },
  };
}

test('The face and ink follow projection at all seats, including the tilted ends', () => {
  for (const pitch of [15, 42]) for (const S of [2, 3]) {
    const m = { ...model, S, camera: { ...model.camera, pitch } };
    const render = createCompositor(m, marks, codes);
    const ctx = surface(m);
    for (const angle of [1.85, 90, 178.15, -90]) {
      const t = { ...tile, x: -16, y: 17, angle };
      render(ctx, [t]);
      const a = angle * Math.PI / 180;
      const sample = y => ctx.pixel(project(m, t.x - Math.sin(a) * y, t.y + Math.cos(a) * y, t.z + m.U * m.T / 2));
      assert.deepEqual(sample(-9), [245, 0, 0, 255]);
      assert.deepEqual(sample(9), [0, 245, 0, 255]);
      assert.deepEqual(ctx.pixel([0, 0]), [0, 0, 0, 0]);
    }
  }
});

test('Front face covers a rear rim independent of discard order or active seat', () => {
  const render = createCompositor(model, marks, codes);
  const rear = { ...tile, code: 'z5', y: -25 }, front = { ...tile, y: 25 };
  const a = surface(model), b = surface(model), both = surface(model), reversed = surface(model);
  render(a, [rear]);
  render(b, [front]);
  render(both, [rear, front]);
  render(reversed, [front, rear], undefined, 1, { ...rear });
  assert.deepEqual(both.data, reversed.data);
  let overlap = 0, edges = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (a.data[i + 3] === 255 && b.data[i + 3] === 255 && b.data[i] === 245) {
      assert.equal(both.data[i], 245);
      overlap++;
    }
    if (b.data[i + 3] > 0 && b.data[i + 3] < 255) {
      assert(b.data[i] + b.data[i + 1] > 80);
      edges++;
    }
  }
  assert(overlap > 100);
  assert(edges > 40);
});

test('A reused pose can change ink, status and position. Dirty rects reproduce a complete repaint', () => {
  // Put a tile across the working buffer boundary in a multi-strip repaint.
  const m = { ...model, W: 400, H: 350, camera: { ...model.camera, cy: 291 } };
  const render = createCompositor(m, marks, codes);
  const ctx = surface(m), t = { ...tile }, box = [4, 229, 155, 115];
  const sample = () => ctx.pixel(project(m, t.x, t.y - 9, t.z + m.U * m.T / 2));
  render(ctx, [t]);
  assert.deepEqual(sample(), [245, 0, 0, 255]);
  t.muted = true;
  render(ctx, [t], box);
  assert.deepEqual(sample(), [203, 0, 0, 255]);
  t.muted = false;
  t.called = true;
  render(ctx, [t], box);
  assert(sample()[1] > 70 && sample()[0] > 240);
  t.code = 'z5';
  t.x = 30;
  t.called = false;
  render(ctx, [t], box);
  assert(sample()[2] > 180);
  const expected = surface(m);
  createCompositor(m, marks, codes)(expected, [t]);
  assert.deepEqual(ctx.data, expected.data);
  render(ctx, [], box);
  assert(!ctx.data.some(Boolean));
});

test('Material changes affect the intended surfaces and retain the selected backing', () => {
  function shell(material, brightness = 1) {
    const m = { ...model, material, light: { shadow: 0, brightness } };
    const ctx = surface(m);
    createCompositor(m, marks, codes)(ctx, [{ ...tile, code: 'z5' }]);
    return ctx;
  }
  const standard = shell({});
  const face = project(model, 0, 0, model.U * model.T);
  const rim = project(model, 0, model.U * model.A / 2, 4);
  const blue = shell({ back: '#164bb0' });
  assert.deepEqual(standard.pixel(face), blue.pixel(face));
  assert(standard.pixel(rim)[0] > standard.pixel(rim)[2]);
  assert(blue.pixel(rim)[0] < blue.pixel(rim)[2]);
  assert(shell({ ivory: '#fdcc9d' }).pixel(face)[2] < standard.pixel(face)[2]);
  assert(shell({}, .65).pixel(face)[0] < standard.pixel(face)[0]);
  for (const material of [{ gloss: 0 }, { sideRound: .02 }, { endRound: .14 }])
    assert(!shell(material).data.every((v, i) => v === standard.data[i]));
});

test('The cache refreshes a shared bevel when a neighbour arrives and leaves', () => {
  const render = createCompositor(model, marks, codes);
  const a = { ...tile, code:'z5', kind:'river' };
  const b = { ...a, x:model.U };
  const alone = surface(model), neighbour = surface(model), pair = surface(model), restored = surface(model);
  render(neighbour, [b]);
  render(alone, [a]);
  render(pair, [a, b]);
  render(restored, [a]);
  assert.deepEqual(restored.data, alone.data);
  const center = project(model, 0, 0, model.U*model.T);
  assert.deepEqual(pair.pixel(center), alone.pixel(center));
  let joint = 0;
  for (let i = 0; i < alone.data.length; i += 4) {
    // The change must be visible on the original tile, away from any
    // projected overlap, and leave the horizontal face at full intensity.
    if (alone.data[i + 3] !== 255 || neighbour.data[i + 3]) continue;
    if (alone.data[i] - pair.data[i] > 2) joint++;
  }
  assert(joint > 10, 'Missing ambient shade on the shared bevel');
});
