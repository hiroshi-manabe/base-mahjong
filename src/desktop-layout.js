// Camera C (scripts/rack-study/presets.json). A point (x, y) in
// table coordinates projects to (x, scale*y) / (1 + convergence*y).
const pitch = 26 * Math.PI / 180;
export const scale = Math.cos(pitch);
const focal = 2050 / 1440;
const sideAxis = 449 / 1440;
export const thickness = 16.5 / 21;
// Apparent height of a laid tile's rim in short tile widths at centre.
// Undo each rack's vertical compression when preparing the local image.
export const riverLift = thickness * Math.sin(pitch);
export const sideLift = riverLift / .88;
export const sideWall = sideAxis / (focal * scale);
// The top of a laid tile foreshortens towards the far edge. The height
// above the felt still projects to the same lift as the centre river.
export const farPitch = 34;
export const farLift = riverLift / Math.cos(farPitch * Math.PI / 180);

export function desktopLayout(w, h, rack, portrait) {
  const short = rack.layout === 'short-lanes';
  if (!short && rack.layout !== 'side-lanes') return;
  // CSS selects the camera from the game orientation. Fit the actual
  // felt after reserving the toolbar and the player’s rack.
  const shallow = h < 410;
  const { inset, width: badge, height } = portrait;
  const { tile, reach, center, hubW, hubH, near, farAxis, across } = rack;
  // Keep the lens tied to the playing area after tile sizes reach
  // their cap on large screens. Allow up to 48 tile widths for the
  // full table including the nameplates on short desktops.
  const viewWidth = Math.min(w, 48 * tile);
  const target = sideAxis * Math.min(w, 1440 * h / 659, 1440 * tile / 36);
  // The ends can lean beyond the portrait. Keep even the standing crowns
  // clear at the lower edge of the badge, including the declaration label.
  const convergence = -Math.sin(pitch) / (focal * viewWidth);
  const distance = -scale / convergence;
  const lean = sideAxis * viewWidth / (distance - (1.34 - thickness) * tile / Math.sin(pitch));
  const outside = Math.ceil(inset + badge + tile + lean * (height / 2 + 28) + 5);
  const project = y => y * scale / (1 + convergence * y);
  // Use the actual back edge of the deepest legal far rack. The general
  // CSS reservation also includes padding for the parallel layouts.
  const cosFar = Math.cos(farPitch * Math.PI / 180);
  const far = farAxis + across.reach * cosFar + 4;
  const front = farAxis + Math.round(1.34 * tile) / 2 * cosFar;

  // Reserve the complete rivers, sideways declarations and deepest possible
  // melds before play. Only the opponents' perspective and the available
  // felt determine this choice, never the number of discards on screen.
  let best;
  // On shallow tables prioritize the discard size over the width of
  // the outside lanes. The upper bound still has to fit all 27 slots.
  const largest = shallow ? Math.round(h * .08) : Math.min(Math.round(tile / .77), Math.round(h * .069));
  let smallest = 1;
  for (let t = largest; t >= smallest; t--) {
    const long = Math.round(1.34 * t);
    const lift = riverLift * t;
    const rim = lift / scale;
    const span = n => (n - 1) * t + long;
    const padding = .045 * t;
    const edge = hubH / 2 + Math.max(4, .24 * t) + lift / 2;
    const start = Math.ceil(edge / (scale * (1 - edge / distance)));
    const x = -Math.round(3.18 * t);
    // On the short rack, start nearer the adjacent river to leave
    // room for one extra discard beyond the six-tile row.
    const first = -Math.floor(start - rim - (short ? .15 : .25) * t);
    const block = Math.ceil(6 * t + .12 * t);
    const row = (count, x1, y1) => ({ count, x1, y1, y2: y1 + long });
    const bank = (x, y, counts) => counts.map((n, i) => row(n, x, y + i * long));
    // A player can declare only once. Reserve one sideways tile across
    // both banks. Their first 18 positions never depend on later play.
    const continuation = (origin, depth, count, after = 18) => bank(origin + block, depth, [count, count, count])
      .map(r => ({ ...r, after }));
    const horizontal = [...bank(x, start, [6, 6, 6]), ...continuation(x, start, 3)];
    const end = horizontal[2].y2 + padding;
    // The panel rim and sticks have fixed pixel widths even on phones.
    const sideGap = short ? 8 : Math.max(9, .25 * t);
    const side = Math.ceil(Math.max(3.56 * t, (hubW / 2 + sideGap) * (1 - convergence * end)));
    const main = bank(first, side, [6, 6, 6]);

    // Extra discards may extend toward the owner's right or toward the
    // rack. Try the narrowest formation first at the same tile size.
    for (const extra of [
      continuation(first, side, 3),
      [row(6, first, side + 3 * long), ...continuation(first, side, 1, 24)],
      bank(first, side + 3 * long, [6, 3]),
    ]) {
      const vertical = main.concat(extra);
      const radius = r => Math.max(-r.x1, r.x1 + span(r.count)) + padding;
      const limit = Math.max(end, ...vertical.map(radius));
      let minY = far + lift / 2 - project(-limit);
      // The side rivers can extend past the far rack into the corners.
      // Keep those rows below the indicators and opposite nameplate.
      if (short) {
        for (const r of vertical) {
          if (r.y2 + padding > rack.farSpan / 2)
            minY = Math.max(minY, 44 + lift / 2 - project(-radius(r)));
        }
      }
      const maxY = h - near + lift / 2 - project(limit + rim);
      if (minY > maxY) continue;
      const cy = Math.max(minY, Math.min(maxY, .545 * h));

      // The inner edge of each rack and the outer edge of each bank are
      // straight lines. Check both endpoints, allowing for the stacked
      // kan, its projected side and the outermost discard's rim.
      let axis = w / 2 - target;
      for (const r of vertical) {
        const extent = radius(r) + rim;
        for (const y of [-extent, extent]) {
          const screenY = cy - lift / 2 + project(y);
          const screenX = (r.y2 + padding) / (1 + convergence * y);
          // A full-depth rack can run alongside the entire exposed rim.
          // Use its inward end over that height, including the near bank.
          axis = Math.min(axis, w / 2 - screenX - reach + lean * (screenY - lift - center) - sideWall * tile - 4);
        }
      }
      if (axis < outside) continue;
      // On tall tables prefer losing a pixel of tile width to moving a hand out
      // by an entire extra row for the last three possible discards.
      const shift = Math.floor(axis) - rack.axis;
      if (!best) smallest = shallow ? t : Math.ceil(.92 * t);
      if (best && shift - best.shift <= (best.width - t) * .6 * tile) break;
      // The far row can move towards the third discard row up to the
      // clearance reserved for a second kan or a stacked added tile.
      const farDown = Math.max(0, Math.min(cy - minY, cy - lift / 2 + project(-end) - 20 * h / 659 - front));
      best = { width: t, height: long, horizontal, vertical, scale, convergence, lift, distance,
        cy, shift, lean, farDown };
      break;
    }
  }
  return best;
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
    // The continuation begins after six ordinary tiles unless one of
    // the earlier rows already contains a sideways declaration.
    const advance = row.after && declaration >= 0 && declaration < row.after ? height - width : 0;
    const along = row.x1 + advance + (index - start) * width + extra + length / 2;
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
    const projected = -x * k * thickness / (camera.distance * Math.sin(pitch)) + Math.sin(a) * rim;
    // The inside shoulder is rounded on both edges. Leave four CSS
    // pixels for the side wall so it survives 1× rasterization.
    const wall = side ? Math.sign(projected) * Math.max(Math.abs(projected), 4 / width) : projected;
    // A wall extends down AND inwards. Across a common baseline the
    // inner tile hides the outer one's flank, independent of tilt or
    // insertion order. The top surfaces still use their actual depth.
    const bodyDepth = Math.round(y + h / 2 - Math.abs(x) / 2);
    const gap = advance && !lane ? `margin-${['left', 'bottom', 'right', 'top'][seat]}:${advance}px;` : '';
    return gap + `${wallPose(wall)};--wall-row:${(seat === 2 ? 5 : seat === 0 ? 7 : 0) + Number(w > h)};`
      + `--body-depth:${bodyDepth};`
      + `--tilt:${angle.toFixed(3)}deg;--nudge:${offset.toFixed(3)}px;`
      + `--projection:matrix(${matrix.map(n => n.toFixed(6))});--projected-depth:${Math.round(bottom)}`;
  }
  return '';
}
