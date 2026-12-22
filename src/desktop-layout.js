// Camera C (scripts/rack-study/presets.json). A point (x, y) in
// table coordinates projects to (x, scale*y) / (1 + convergence*y).
export const pitch = 26 * Math.PI / 180;
export const scale = Math.cos(pitch);
const sin = Math.sin(pitch);
const focal = 2050 / 1440;
const sideAxis = 449 / 1440;
export const thickness = 16.5 / 21;
export const aspect = 1.345;
// Centre spacing from the Natural reference. Staggering is local to each
// slot. Reserve the turned tile only once, including any continuation.
const columnGap = .065;
const rowGap = .075;
// Apparent height of a laid tile's rim in short tile widths at centre.
// Undo each rack's vertical compression when preparing the local image.
export const riverLift = thickness * sin;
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
  const f = focal * viewWidth;
  const convergence = -sin / f;
  const distance = -scale / convergence;
  const lean = sideAxis * viewWidth / (distance - (1.34 - thickness) * tile / sin);
  const outside = Math.ceil(inset + badge + tile + lean * (height / 2 + 28) + 5);
  const project = (y, z) => (y * scale - z * sin) / (1 + convergence * y - z * scale / f);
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
    const long = aspect * t;
    const lift = riverLift * t;
    const half = thickness * t / 2;
    const rim = lift / scale;
    const span = n => (n - 1) * (1 + columnGap) * t + long;
    // The corners of a 1.85° tile plus its maximum displacement extend
    // by less than .047 widths beyond its nominal footprint on either axis.
    const padding = .047 * t;
    const edge = hubH / 2 + Math.max(4, .22 * t);
    // The near edge of the far river is its foot, closer to the hub than
    // the raised surface. Invert that point's projection to find the row.
    const start = (edge * (1 + half * scale / f) + lift / 2) / (scale + edge * convergence) + padding;
    const x = -span(6) / 2;
    // Leave space below the corner where the continuation meets a side river.
    const first = -start + rim + .25 * t;
    const block = (6 * (1 + columnGap) + .12) * t;
    const row = (count, x1, y1) => ({ count, x1, y1, y2: y1 + long });
    const stride = long + rowGap * t;
    const bank = (x, y, counts) => counts.map((n, i) => row(n, x, y + i * stride));
    // A player can declare only once. Reserve one sideways tile across
    // both banks. Their first 18 positions never depend on later play.
    const continuation = (origin, depth, count, after = 18) => bank(origin + block, depth, [count, count, count])
      .map(r => ({ ...r, after }));
    const horizontal = [...bank(x, start, [6, 6, 6]), ...continuation(x, start, 3)];
    const end = horizontal[2].y2 + padding;
    // The panel rim and sticks have fixed pixel widths even on phones.
    const skew = hubW * (.96 * hubH / 2) / (2 * distance + lift);
    const sideGap = Math.max(7 + skew, .25 * t);
    // The outer edge of the compass is widest near its bottom, while
    // the river appears closest to the compass at the far, lower rim.
    const insetX = (hubW / 2 + sideGap) * (1 + half / (scale * f)) / (1 - edge / distance);
    const side = Math.max(3.70 * t, insetX) + padding;
    const main = bank(first, side, [6, 6, 6]);

    // Extra discards may extend toward the owner's right or toward the
    // rack. Try the narrowest formation first at the same tile size.
    for (const extra of [
      continuation(first, side, 3),
      [row(6, first, side + 3 * stride), ...continuation(first, side, 1, 24)],
      bank(first, side + 3 * stride, [6, 3]),
    ]) {
      const vertical = main.concat(extra);
      const radius = r => Math.max(-r.x1, r.x1 + span(r.count)) + padding;
      const limit = Math.max(end, ...vertical.map(radius));
      let minY = far - project(-limit, half);
      // The side rivers can extend past the far rack into the corners.
      // Keep those rows below the indicators and opposite nameplate.
      if (short) {
        for (const r of vertical) {
          if (r.y2 + padding > rack.farSpan / 2)
            minY = Math.max(minY, 44 - project(-radius(r), half));
        }
      }
      const maxY = h - near - project(limit, -half);
      if (minY > maxY) continue;
      const cy = Math.max(minY, Math.min(maxY, .545 * h));

      // The inner edge of each rack and the outer edge of each bank are
      // straight lines. Check both endpoints, allowing for the stacked
      // kan, its projected side and the outermost discard's rim.
      let axis = w / 2 - target;
      for (const r of vertical) {
        const extent = radius(r);
        for (const y of [-extent, extent]) {
          const screenY = cy + project(y, half);
          const screenX = (r.y2 + padding) / (1 + convergence * y - half * scale / f);
          // A full-depth rack can run alongside the entire exposed rim.
          // Use its inward end over that height, including the near bank.
          axis = Math.min(axis, w / 2 - screenX - reach + lean * (screenY - center) - sideWall * tile - (short ? 2 : 4));
        }
      }
      if (axis < outside) continue;
      // On tall tables prefer losing a pixel of tile width to moving a hand out
      // by an entire extra row for the last three possible discards.
      const shift = Math.floor(axis) - rack.axis;
      if (!best) smallest = shallow ? t : Math.ceil(.92 * t);
      // On a roomy table restore the preferred inset if one pixel per
      // discard brings both side racks back in from the frame.
      const insetGoal = .145 * w;
      const restoresInset = best && t === best.width - 1 && rack.axis + best.shift < insetGoal
        && rack.axis + shift >= insetGoal;
      if (best && !restoresInset && shift - best.shift <= (best.width - t) * .6 * tile) break;
      // The far row can move towards the third discard row up to the
      // clearance reserved for a second kan or a stacked added tile.
      const farDown = Math.max(0, Math.min(cy - minY, cy + project(-end, half) - 20 * h / 659 - front));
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

function sample(seed) {
  let x = Math.imul(seed, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 0x80000000 - 1;
}

// All slots are specified in table units before projecting. The basis
// points right and down from the seat owner's view. An earlier declaration
// affects only the rest of its row and the block to the right of that bank.
export function riverPieces(camera, seat, declaration = -1) {
  const { width, height } = camera;
  const ux = [1, 0, -1, 0][seat], uy = [0, -1, 0, 1][seat];
  const delta = height - width;
  const pieces = [];
  for (const row of seat % 2 ? camera.vertical : camera.horizontal) {
    let left = row.x1 + (declaration >= 0 && declaration < row.after ? delta : 0);
    for (let i = 0; i < row.count; i++) {
      const index = pieces.length;
      const sideways = index === declaration;
      const span = sideways ? height : width;
      const depth = sideways ? width : height;
      const seed = (seat * 27 + index) * 3 + 5;
      const angle = sideways ? 0 : 1.85 * sample(seed);
      const along = left + span / 2 + (sideways ? 0 : .012 * width * sample(seed + 1));
      const across = row.y2 - depth / 2 + (sideways ? 0 : .03 * width * sample(seed + 2));
      const a = angle * Math.PI / 180;
      const x = sideways ? uy : ux * Math.cos(a) - uy * Math.sin(a);
      const y = sideways ? -ux : uy * Math.cos(a) + ux * Math.sin(a);
      pieces.push({
        center: [ux * along - uy * across, uy * along + ux * across, 0],
        width, u: [x, y, 0], v: [-y, x, 0], w: [0, 0, 1], raised: 0,
        type: 'river', seat, index, sideways, angle,
      });
      left += span + columnGap * width;
    }
  }
  return pieces;
}
