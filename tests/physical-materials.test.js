import test from 'node:test';
import assert from 'node:assert/strict';
import { createPainter } from '../src/physical/painter.js';
import { project } from '../src/physical/flight.js';

const model = {
  W: 120, H: 104, U: 34, S: 2, A: 1.34, T: .76,
  camera: { cx: 60, cy: 54, pitch: 31, f: 750, zOrigin: 13 },
  material: { ivory: '#f2ebcf', back: '#c3813a' },
};
const tile = { x: 0, y: 0, angle: 0, z: model.U * model.T / 2, code: 'z5' };

function texture(color) {
  const width = 240, height = 320;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
    data.set(color(x, y), (y * width + x) * 4);
  return { width, height, data };
}

// Red, green, blue, clear. The asymmetry detects a mirror as well as a turn.
const quadrants = texture((x, y) => y < 160
  ? x < 120 ? [230, 20, 20, 255] : [20, 230, 20, 255]
  : x < 120 ? [20, 20, 230, 255] : [230, 20, 230, 0]);
const textures = { face: quadrants, back: quadrants };
const red = texture(() => [255, 0, 0, 255]);
const paint = options => createPainter({ ...model, ...options }, red.data, ['z5']);

// Points in the plane as seen by the tile's owner when laid flat.
function pixel(sprite, pose, x, y, back = false) {
  const tip = (pose.tip ?? 0) * Math.PI / 180, yaw = pose.angle * Math.PI / 180;
  const z = model.T / 2 * (back ? -1 : 1);
  const v = back ? -y : y;
  const run = v * Math.cos(tip) - z * Math.sin(tip);
  const [a, b] = project(model,
    pose.x + model.U * (x * Math.cos(yaw) - run * Math.sin(yaw)),
    pose.y + model.U * (x * Math.sin(yaw) + run * Math.cos(yaw)),
    pose.z + model.U * (v * Math.sin(tip) + z * Math.cos(tip)));
  const i = Math.floor(a * model.S) - sprite.left + (Math.floor(b * model.S) - sprite.start) * sprite.w;
  return [...new Uint8ClampedArray(sprite.colors.buffer, 4 * i, 4)];
}

test('Face and back maps follow the tile in all four rows and through a hand turn', () => {
  const original = paint();
  const face = paint({ textures: { face: quadrants } });
  const back = paint({ textures: { back: quadrants } });
  for (const [tip, angles] of [
    [0, [2, -90, -180, -270]], [180, [0, -90, -180, -270]],
    [-56, [0]], [-90, [-180]], [-126, [-180]], [-180, [0]],
  ]) for (const angle of angles) {
    const pose = { ...tile, tip, angle, z: 25 };
    const reverse = Math.abs(tip) >= 90;
    const sprite = (reverse ? back : face)(pose);
    const plain = original(pose);
    assert.deepEqual(sprite.depth, plain.depth);
    // The opposite material must never appear on the visible side.
    assert.deepEqual((reverse ? face : back)(pose), plain);
    for (const [x, y, channel] of [[-.24, -.29, 0], [.24, -.29, 1], [-.24, .29, 2], [.24, .29, -1]]) {
      const rgba = pixel(sprite, pose, x, y, reverse);
      assert.equal(rgba[3], 255);
      if (channel < 0) assert.deepEqual(rgba, pixel(plain, pose, x, y, reverse));
      else assert(rgba[channel] > 100 && rgba[channel] > 2 * rgba[(channel + 1) % 3],
        JSON.stringify({ tip, angle, x, y, rgba }));
    }
  }
});

test('Material layers blend over the selected colour before diffuse light and gloss', () => {
  const half = texture(() => [0, 0, 0, 128]);
  for (const back of [false, true]) {
    const pose = { ...tile, tip: back ? 180 : 0 };
    const layers = { textures: { face: half, back: half } };
    const sample = options => pixel(paint(options)(pose), pose, 0, 0, back)[0];
    const middle = sample(layers);
    assert(Math.abs(middle - sample({}) / 2) <= 3);
    assert(sample({ ...layers, light: { brightness: .65 } }) < middle);
    assert(sample({ ...layers, material: { ivory: '#888888', back: '#888888' } }) < middle);

    // Compare opaque paint on the same curved body under two lights.
    const render = overrides => paint({
      textures: { face: red, back: red },
      material: { ...model.material, ...overrides },
    })(pose);
    const matte = render({ gloss: 0 });
    const glossy = render({ gloss: 0, [back ? 'backGloss' : 'faceGloss']: 2 });
    assert(visibleDifference(glossy, matte) > 10);
    const other = render({ gloss: 0, [back ? 'faceGloss' : 'backGloss']: 2 });
    // Even on a face-down tile the ivory side still catches the face light.
    for (const y of [-.57, -.22, .34, .57])
      assert.deepEqual(pixel(other, pose, 0, y, back), pixel(matte, pose, 0, y, back));
    assert.deepEqual(render({ gloss: 1, faceGloss: 0, backGloss: 0 }), matte);
  }
});

function visibleDifference(a, b) {
  return a.colors.reduce((count, value, i) => count + (value !== b.colors[i]), 0);
}

test('A cached shell carries its map beneath optional white dragon art and never leaks marks', () => {
  const direct = paint({ textures, customWhite: true });
  const cached = paint({ textures, customWhite: true, repeatPose: true });
  const blank = paint({ textures });
  for (const tip of [0, -50, 180]) {
    const pose = { ...tile, tip, z: 22 };
    const hidden = { ...pose, concealed: true };
    const stamped = cached(pose);
    assert.deepEqual(cached(hidden), blank(pose));
    assert.deepEqual(cached(pose), direct(pose));
    assert.deepEqual(stamped, direct(pose));
    if (tip === 180) assert.deepEqual(stamped, blank(pose));
    else assert.deepEqual(pixel(stamped, pose, .24, -.29), [245, 0, 0, 255]);
  }
});
