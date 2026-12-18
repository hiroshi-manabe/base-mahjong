// Camera 3. The felt narrows towards the far seat. A point (x, y) in
// table coordinates projects to (x, scale*y) / (1 + convergence*y).
export const scale = .806;
// Apparent height of a laid tile's rim in short tile widths at centre.
// Undo each rack's vertical compression when preparing the local image.
export const riverLift = .49;
export const sideLift = riverLift / .88;
// The top of a laid tile foreshortens towards the far edge. The height
// above the felt still projects to the same lift as the centre river.
export const farPitch = 41;
export const farLift = riverLift / Math.cos(farPitch * Math.PI / 180);
const lean = .214;

export function desktopLayout(w, h, rack, portrait) {
  if (rack.layout !== 'diagonal' || w < 1000 || h < 410) return;
  const { inset, width: badge, height } = portrait;
  const { tile, reach, center, hubW, hubH, far, near } = rack;
  // The ends can lean beyond the portrait. Keep even the standing crowns
  // clear at the lower edge of the badge, including the declaration label.
  const outside = Math.ceil(inset + badge + 1.08 * tile + lean * (height / 2 + 28) + 5);
  const distance = .307 * w / lean;
  const convergence = -scale / distance;
  const project = y => y * scale / (1 + convergence * y);

  // Reserve the complete rivers, sideways declarations and deepest possible
  // melds before play. Only the opponents' perspective and the available
  // felt determine this choice, never the number of discards on screen.
  for (let t = Math.min(Math.round(tile / .77), Math.floor(h / 10)); t > 0; t--) {
    const long = Math.round(1.34 * t);
    const lift = riverLift * t;
    const rim = lift / scale;
    const span = n => (n - 1) * t + long;
    const padding = .045 * t;
    const edge = hubH / 2 + .24 * t + lift / 2;
    const start = Math.ceil(edge / (scale * (1 - edge / distance)));
    const x = -Math.round(3.18 * t);
    const first = -Math.floor(start - rim - .32 * t);
    const block = Math.ceil(span(6) + .16 * t);
    const row = (count, x1, y1) => ({ count, x1, y1, y2: y1 + long });
    const bank = (x, y, counts) => counts.map((n, i) => row(n, x, y + i * long));
    const horizontal = [...bank(x, start, [6, 6, 6]), ...bank(x + block, start, [3, 3, 3])];
    const end = horizontal[2].y2 + padding;
    const side = Math.ceil(Math.max(3.83 * t, (hubW / 2 + .25 * t) * (1 - convergence * end)));
    const main = bank(first, side, [6, 6, 6]);

    // Extra discards may extend toward the owner's right or toward the
    // rack. Try the narrowest formation first at the same tile size.
    for (const extra of [
      bank(first + block, side, [3, 3, 3]),
      [row(6, first, side + 3 * long), ...bank(first + block, side, [1, 1, 1])],
      bank(first, side + 3 * long, [6, 3]),
    ]) {
      const vertical = main.concat(extra);
      const radius = r => Math.max(-r.x1, r.x1 + span(r.count)) + padding;
      const limit = Math.max(end, ...vertical.map(radius));
      const minY = far + lift / 2 - project(-limit);
      const maxY = h - near + lift / 2 - project(limit + rim);
      if (minY > maxY) continue;
      const cy = (minY + maxY) / 2;

      // The inner edge of each rack and the outer edge of each bank are
      // straight lines. Check both endpoints, allowing for the stacked
      // kan, its projected side and the outermost discard's rim.
      let axis = .193 * w;
      for (const r of vertical) {
        const extent = radius(r) + rim;
        for (const y of [-extent, extent]) {
          const screenY = cy - lift / 2 + project(y);
          const screenX = (r.y2 + padding) / (1 + convergence * y);
          // A full-depth rack can run alongside the entire exposed rim.
          // Use its inward end over that height, including the near bank.
          axis = Math.min(axis, w / 2 - screenX - reach + lean * (screenY - lift - center) - .39 * tile - 4);
        }
      }
      if (axis < outside) continue;
      return { width: t, height: long, horizontal, vertical, scale, convergence, lift, distance,
        cy, shift: Math.floor(axis) - rack.axis, lean };
    }
  }
}

// Each column in the desktop atlas adds .04 of a short edge to the
// horizontal distance between shoulder and foot. Mirror the body only,
// never the engraved face. Positive displacement points to screen right.
function wallPose(displacement) {
  const view = Math.min(6, Math.round(Math.abs(displacement) / .04));
  return `--wall-view:${view};--wall-sign:${displacement < 0 ? -1 : 1}`;
}

// The far rack is laid out by flex/grid, including two-tier kans. Sample
// the final centres together before updating the art, never the spacing.
export function projectFarRack(felt, camera) {
  if (!camera) return;
  const bounds = felt.getBoundingClientRect();
  const cx = bounds.left + bounds.width / 2;
  const pieces = felt.querySelectorAll('.opponent-hand.seat-2 :is(.mj-tile--back, .meld-piece)');
  const upright = felt.querySelector('.opponent-hand.seat-2 .concealed:not(.laid-hand)');
  upright?.style.removeProperty('--snap-rack');
  const first = upright?.querySelector('.mj-tile--back');
  if (first) {
    const rect = first.getBoundingClientRect();
    // The rack faces the other way. Snap only the upright backs.
    const dx = (rect.left - Math.round(rect.left)) * first.offsetWidth / rect.width;
    upright.style.setProperty('--snap-rack', dx + 'px');
  }
  const views = Array.from(pieces, piece => {
    const rect = piece.getBoundingClientRect();
    const x = rect.left + rect.width / 2 - cx;
    if (piece.matches('.mj-tile--back')) return `--crown-lean:${x * -camera.convergence}`;
    // At the far edge the face runs along the long axis of a tile.
    // Convert local shear per unit depth to displacement across the face.
    const depth = piece.classList.contains('sideways') ? 1 : 1.34;
    return wallPose(x * camera.convergence * depth / camera.scale) + ';--wall-order:' + (-1 - Math.round(Math.abs(x)));
  });
  pieces.forEach((piece, i) => { piece.style.cssText = views[i]; });
}

// The WebKit screenshot renderer paints a flattened matrix3d even though
// its hit tests follow the perspective. Use the tangent plane at each
// face centre instead. Project the centre exactly, then apply the local
// scale and shear to the whole tile, its rim and its shadow together.
export function projectDiscard(camera, seat, index, declaration) {
  if (!camera) return '';
  const { width, height, convergence } = camera;
  const side = seat % 2;
  const sideways = index === declaration;
  const length = sideways ? height : width;
  const depth = sideways ? width : height;
  let start = 0;
  for (const row of side ? camera.vertical : camera.horizontal) {
    if (index >= start + row.count) {
      start += row.count;
      continue;
    }
    // The pose belongs to the visible slot. Only an earlier sideways
    // declaration in this row contributes an extra length.
    const extra = declaration >= start && declaration < index ? height - width : 0;
    const along = row.x1 + (index - start) * width + extra + length / 2;
    const across = row.y2 - depth / 2;
    // Hold the small cross-row shift for the whole lane and keep the
    // rotation just above a quarter degree at its most pronounced.
    const lane = index - start;
    const seed = (seat * 27 + index + 1) * 0x9e3779b1 | 0;
    const bits = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
    const angle = sideways ? 0 : .335 * Math.tanh(((bits & 255) - 128) / 49);
    const offset = !sideways && ((lane + 2*seat) % 6 === 3 || (lane + 2*seat) % 6 === 4)
      ? (seat < 2 ? -1 : 1) * .0075 * width : 0;
    const x = [along, across, -along, -across][seat] + (side ? offset : 0);
    const y = [across, -along, -across, along][seat] + (side ? 0 : offset);
    const k = 1 / (1 + convergence * y);
    const matrix = [k, 0, -convergence * x * k * k, k * k, x * (k - 1), y * (k - 1)];
    // Sort on the lowest projected face corner. The shared scaleY is
    // applied afterwards, including during the discard animation.
    const a = angle * Math.PI / 180;
    const [w, h] = side ? [depth, length] : [length, depth];
    const bottom = y * k + k * k * (w * Math.abs(Math.sin(a)) + h * Math.cos(a)) / 2;
    // The foot leans toward the centre. Undo the shear that the common
    // transform would otherwise apply to a vertical rim, and account for
    // the small yaw of this tile. Riichi changes the face, not the camera.
    const rim = camera.lift / scale / width;
    const wall = convergence * x * k * (1 + rim) + Math.sin(a) * rim;
    // A wall extends down AND inwards. Across a common baseline the
    // inner tile hides the outer one's flank, independent of tilt or
    // insertion order. The top surfaces still use their actual depth.
    const bodyDepth = Math.round(y + h / 2 - Math.abs(x) / 2);
    return `${wallPose(wall)};--wall-row:${(seat === 2 ? 5 : seat === 0 ? 7 : 0) + Number(w > h)};`
      + `--body-depth:${bodyDepth};`
      + `--tilt:${angle.toFixed(3)}deg;--nudge:${offset.toFixed(3)}px;`
      + `--projection:matrix(${matrix.map(n => n.toFixed(6))});--projected-depth:${Math.round(bottom)}`;
  }
  return '';
}
