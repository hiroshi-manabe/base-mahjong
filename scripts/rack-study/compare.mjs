// node scripts/rack-study/compare.mjs [directory] [A B C D]
// Approximate visible silhouettes on the dark green felt. IoU measures
// placement and outline. RGB error also includes the seams and engravings.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { presets } from './presets.mjs';

const [dir, ...keys] = process.argv.slice(2);
const output = resolve(dir || fileURLToPath(new URL('../../test-results/rack-study/', import.meta.url)));
const file = name => join(output, name);
const [width, height] = [2880, 1800],
  dpr = 2;
const size = width * height * 3;
function pixels(name) {
  const path = file(name + '.png');
  const dimensions = execFileSync('magick', ['identify', '-format', '%wx%h', path]).toString();
  assert.equal(dimensions, width + 'x' + height, name);
  return execFileSync('magick', [path, '-alpha', 'off', '-depth', '8', 'rgb:-'], { maxBuffer: size + 1024 });
}
// Presets may move the score panel. The felt under the racks is unchanged.
const stage = pixels('stage');

function mask(image, boxes) {
  // Cast shadows darken the felt. Ivory and bamboo both increase its red
  // channel substantially. Keep two CSS pixels around each tile for drift.
  const body = new Uint8Array(width * height);
  let left = width,
    top = height,
    right = 0,
    bottom = 0;
  for (const [l, t, r, b] of boxes) {
    assert(l < r && t < b && l >= 0 && t >= 0 && r <= width / dpr && b <= height / dpr, 'Invalid rack bounds');
    const x0 = Math.max(1, Math.floor((l - 2) * dpr)),
      x1 = Math.min(width - 1, Math.ceil((r + 2) * dpr));
    const y0 = Math.max(1, Math.floor((t - 2) * dpr)),
      y1 = Math.min(height - 1, Math.ceil((b + 2) * dpr));
    // One guaranteed empty pixel at the perimeter seeds the flood fill.
    left = Math.min(left, x0 - 1);
    right = Math.max(right, x1);
    top = Math.min(top, y0 - 1);
    bottom = Math.max(bottom, y1);
    for (let y = y0; y < y1; y++) {
      for (let i = y * width + x0; i < y * width + x1; i++) {
        if (image[3 * i] - stage[3 * i] >= 60) body[i] = 1;
      }
    }
  }

  // Flood exposed felt from the outside. Enclosed dark lettering belongs
  // to the tile and should count towards colour error, not missing area.
  const queue = [];
  function visit(i) {
    if (body[i]) return;
    body[i] = 2;
    queue.push(i);
  }
  visit(top * width + left);
  while (queue.length) {
    const i = queue.pop();
    if (i % width > left) visit(i - 1);
    if (i % width < right) visit(i + 1);
    if (i >= (top + 1) * width) visit(i - width);
    if (i < bottom * width) visit(i + width);
  }
  return { body, left, top, right, bottom };
}

function compare(reference, pseudo, boxes, diff) {
  assert(boxes.length, 'No tiles for this opponent');
  const { body: a, left, top, right, bottom } = mask(reference, boxes);
  const { body: b } = mask(pseudo, boxes);
  let union = 0,
    overlap = 0,
    error = 0;
  for (let y = top; y <= bottom; y++) {
    for (let i = y * width + left; i <= y * width + right; i++) {
      if (a[i] === 2 && b[i] === 2) continue;
      union++;
      const k = i * 3;
      if (a[i] === 2 || b[i] === 2) {
        // Red only in 3D, cyan only in pseudo-3D. Grey is 4× RGB error.
        diff.writeUIntBE(a[i] === 2 ? 0x00cfff : 0xff4b28, k, 3);
        continue;
      }
      overlap++;
      let delta = 0;
      for (let j = k; j < k + 3; j++) delta += Math.abs(reference[j] - pseudo[j]);
      error += delta;
      diff.fill(Math.min(255, Math.round((4 * delta) / 3)), k, k + 3);
    }
  }
  assert(union, 'Both racks are missing');
  return { iou: overlap / union, mae: overlap ? error / (3 * overlap) : null, overlap, union };
}

const metrics = {};
for (const { key } of presets) {
  if (keys.length && !keys.includes(key)) continue;
  const { tiles } = JSON.parse(readFileSync(file(key + '.json')));
  const reference = pixels(key + '-3d'),
    pseudo = pixels(key + '-pseudo');
  const diff = Buffer.alloc(size);
  metrics[key] = {};
  for (const [seat, name] of [
    [3, 'left'],
    [2, 'far'],
    [1, 'right'],
  ]) {
    const rack = tiles.filter(t => t.seat === seat && ['standing', 'meld'].includes(t.type));
    const m = compare(
      reference,
      pseudo,
      rack.map(t => t.bounds),
      diff,
    );
    metrics[key][name] = m;
    console.log(key, name, 'rack IoU', m.iou.toFixed(4), 'RGB MAE', m.mae?.toFixed(2) ?? 'n/a');
  }
  execFileSync('magick', ['-size', width + 'x' + height, '-depth', '8', 'rgb:-', file(key + '-diff.png')], {
    input: diff,
  });
}
writeFileSync(file('metrics.json'), JSON.stringify(metrics, null, 2) + '\n');
