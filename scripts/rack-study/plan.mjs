// The units on the felt are CSS pixels at the optical centre. World +y points
// towards the player. Laid river faces are at z=0 and the felt is at -T.
import assert from 'node:assert/strict';
export const radians = a => (a * Math.PI) / 180;
export const dimensions = { aspect: 1.345, thickness: 16.5 / 21, roll: 0.066, corner: 0.083 };
// Anchor the study to the 1440 × 900 fixture at 3235a25. A preset's shift
// is measured from this point even after it becomes the game's default.
export const baseScoreY = 396.2;

export function project({ cx, cy, f, s, c }, x, y, z) {
  const k = f / (f - c * y - s * z);
  return [cx + x * k, cy + (s * y - c * z) * k];
}

// Width and depth on the felt, before the rotation for each seat.
export function footprint(t) {
  return [t.width, t.width * (t.type === 'standing' ? dimensions.thickness : dimensions.aspect)];
}
export function extent(t, angle) {
  const a = radians(t.angle - angle);
  const [w, d] = footprint(t);
  return (w * Math.abs(Math.cos(a)) + d * Math.abs(Math.sin(a))) / 2;
}
function separation(a, b) {
  return Math.max(
    ...[a.angle, b.angle, a.angle + 90, b.angle + 90].map(deg => {
      const r = radians(deg);
      return Math.abs((a.x - b.x) * Math.cos(r) + (a.y - b.y) * Math.sin(r)) - extent(a, deg) - extent(b, deg);
    }),
  );
}
export function bounds(camera, t) {
  const points = [];
  const [w, d] = footprint(t),
    angle = radians(t.angle);
  for (const z of [camera.floor, t.z])
    for (const x of [-w / 2, w / 2])
      for (const y of [-d / 2, d / 2]) {
        points.push(
          project(
            camera,
            t.x + x * Math.cos(angle) - y * Math.sin(angle),
            t.y + x * Math.sin(angle) + y * Math.cos(angle),
            z,
          ),
        );
      }
  const xx = points.map(p => p[0]),
    yy = points.map(p => p[1]);
  return [Math.min(...xx), Math.min(...yy), Math.max(...xx), Math.max(...yy)];
}
export const union = boxes => [0, 1, 2, 3].map(n => (n < 2 ? Math.min : Math.max)(...boxes.map(b => b[n])));

export function plan(scene, preset) {
  const { key, pitch, focal: f, side, farGap, scoreShift } = preset;
  const { aspect, thickness } = dimensions;
  const w = preset.opponentWidth ?? 41.5,
    rw = preset.riverWidth ?? 45.45;
  const s = Math.cos(radians(pitch)),
    c = Math.sin(radians(pitch)),
    floor = -rw * thickness;
  const cx = scene.score.cx,
    scoreY = baseScoreY + scoreShift,
    cy = scoreY + (floor * c) / 2;
  const camera = { cx, cy, s, c, f, floor };
  const inverseY = (v, z = 0) => ((v - cy) * (1 - (s * z) / f) + c * z) / (s + ((v - cy) * c) / f);
  const score = [
    scene.score.x,
    scoreY - scene.score.h / 2,
    scene.score.x + scene.score.w,
    scoreY + scene.score.h / 2,
  ];
  const tiles = [];
  const group = (seat, type) => scene.tiles.filter(t => t.type === type && t.seat === seat);
  const add = (t, x, y, width = w) => {
    const { seat, index, code, angle, type, sideways, meld } = t;
    tiles.push({
      seat,
      index,
      code,
      angle,
      type,
      sideways,
      meld,
      x,
      y,
      z: floor + width * (type === 'standing' ? aspect : thickness),
      width,
    });
  };
  // Keep the original river origins (46 px short edge, first centres at
  // -123 along the near river and (208, 38) on the right). Use differences
  // from the first tile for the lane spacing and small positional variations.
  const scoreGap = 13;
  const near = inverseY(score[3] + scoreGap),
    far = inverseY(score[1] - scoreGap, floor);
  const sourceW = scene.camera.riverWidth,
    sourceL = scene.camera.riverHeight;
  for (let seat = 0; seat < 4; seat++) {
    const river = group(seat, 'river'),
      [x0, y0] = river[0].plane;
    const sign = seat < 2 ? 1 : -1;
    for (const t of river) {
      const [x, y] = t.plane;
      if (seat % 2 === 0) {
        add(
          t,
          ((x - x0) / sourceW - (sign * 123) / 46) * rw,
          (seat === 0 ? near : far) + (sign * rw * aspect) / 2 + ((y - y0) * rw * aspect) / sourceL,
          rw,
        );
      } else {
        add(
          t,
          sign * 208 + ((x - x0) * rw * aspect) / sourceL,
          ((y - y0) / sourceW + (sign * 38) / 46) * rw,
          rw,
        );
      }
    }
  }
  // The small rotations in the game can overlap by a fraction of a pixel.
  // Resolve only that overlap before sending the identical poses to both paths.
  for (let n = 0; n < 18; n++)
    for (const [i, a] of tiles.entries())
      for (const b of tiles.slice(0, i)) {
        const gap = separation(a, b);
        if (gap >= 0.01) continue;
        const correction = (0.014 - gap) / Math.hypot(a.x - b.x, a.y - b.y) / 2;
        for (const k of ['x', 'y']) {
          const delta = correction * (a[k] - b[k]);
          a[k] += delta;
          b[k] -= delta;
        }
      }
  const farRiver = Math.min(...tiles.filter(t => t.seat === 2).map(t => bounds(camera, t)[1]));
  const height = w * aspect,
    depth = w * thickness;
  // Align the viewer-facing edges of the opposite melds with the standing row.
  // Reserve the full three-row river, including the wall on the forward side.
  const farFront = inverseY(farRiver - farGap, floor);
  const seam = 0.08;
  // Keep the far player's first call visually separate from the top
  // of the left rack, including its inward-projecting bamboo side.
  const callsAcross = group(2, 'meld');
  const rowLength =
    callsAcross.reduce((l, t) => l + (t.sideways ? height : w) + seam, 0) +
    (new Set(callsAcross.map(t => t.meld)).size - 1) * 5;
  const inside = Math.min(145, side - depth / 2 - rowLength - 28);
  const farX = Math.max(77, 3.5 * w + 42 - inside);
  for (const t of group(2, 'standing')) add(t, farX + (3 - t.index) * (w + seam), farFront - depth / 2);
  let x = -inside,
    last;
  for (const t of callsAcross) {
    if (last !== undefined && last !== t.meld) x -= 5;
    last = t.meld;
    const along = t.sideways ? height : w;
    add(t, x - along / 2, farFront - (t.sideways ? w : height) / 2);
    x -= along + seam;
  }
  // The two side seats face one another. Their whole rack including melds
  // moves in on the same axis. Limit only the gap, never the tile width.
  const end = inverseY(690, floor),
    start = inverseY(83, floor + depth);
  for (const seat of [1, 3]) {
    const sign = seat === 1 ? 1 : -1;
    const rack = group(seat, 'standing'),
      calls = group(seat, 'meld');
    const run = rack.length * (w + seam);
    const length = calls.reduce((n, t) => n + (t.sideways ? height : w) + seam, 0);
    const gap = Math.min((seat === 1 ? 1.86 : 0.94) * w, end - start - run - length);
    assert(gap > 3, 'Too little room between hand and melds for ' + key);
    const head = seat === 1 ? end : end - length - gap - run;
    for (const t of rack) add(t, sign * side, head - sign * (t.index + 0.5) * (w + seam));
    let y = seat === 1 ? head - run - gap : end - length;
    for (const t of calls) {
      const along = t.sideways ? height : w;
      add(t, sign * (side + (height - (t.sideways ? w : height)) / 2), y - (sign * along) / 2);
      y -= sign * (along + seam);
    }
  }
  const obstacles = [
    score,
    [10, 320, 106, 535],
    [1333, 320, 1430, 535],
    [25, 67, 272, 127],
    [1245, 65, 1414, 137],
  ];
  for (const [i, a] of tiles.entries()) {
    const [l, t, r, b] = (a.bounds = bounds(camera, a));
    const label = key + ' ' + a.seat + ' ' + a.type + ' ' + a.index;
    assert(
      l >= 6 && t > scene.felt.y + 4 && r <= 1434 && b <= scene.felt.y + scene.felt.h - 4,
      label + ' outside felt ' + a.bounds,
    );
    for (const [x1, y1, x2, y2] of obstacles)
      assert(r < x1 || l > x2 || b < y1 || t > y2, label + ' over UI ' + a.bounds + ' vs ' + [x1, y1, x2, y2]);
    for (const other of tiles.slice(0, i)) {
      assert(separation(a, other) > -0.001, label + ' intersects ' + JSON.stringify(other));
      if (a.type === 'river' || other.type !== 'river') continue;
      const [ll, tt, rr, bb] = other.bounds;
      assert(l > rr || r < ll || b < tt || t > bb, label + ' overlaps a river');
    }
  }
  assert.equal(tiles.length, scene.tiles.filter(t => t.seat !== 0 || t.type === 'river').length);
  const groups = {};
  for (const seat of [1, 2, 3])
    groups[seat] = union(tiles.filter(t => t.seat === seat && t.type !== 'river').map(t => t.bounds));
  // Keep the distinction between a camera setting and the angle of the
  // projected rack. Moving a row inwards reduces its lean at fixed focal length.
  const lean = (Math.atan((c * side) / (s * f - (floor + height))) * 180) / Math.PI;
  return { ...preset, lean, width: scene.width, height: scene.height, camera, score, groups, tiles };
}
