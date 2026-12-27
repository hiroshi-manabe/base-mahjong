import { clearance } from './games/geometry-policy.js';
import { fitWall, wallPlane } from './games/wall-projection.js';
import { fitRiverOffsets } from './river-offsets.js';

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

const standard = { pitch, scale, sin, aspect, thickness, riverLift, sideLift, farLift,
  lens: 1, placement: 'natural' };

// Resolve this before fitting a single slot. A changed camera or tile must
// participate in the same reservations as the projected corners it paints.
function geometry(rendering) {
  if (rendering?.mode !== 'physical') return standard;
  const { camera, tile, placement } = rendering;
  const pitch = camera.pitch * Math.PI / 180;
  const sin = Math.sin(pitch);
  const riverLift = tile.thickness * sin;
  return { ...tile, placement, pitch, sin, scale: Math.cos(pitch), lens: camera.focal,
    riverLift, sideLift: riverLift / .88, farLift: riverLift / Math.cos(farPitch * Math.PI / 180) };
}

export function desktopLayout(w, h, rack, portrait, rendering) {
  const short = rack.layout === 'short-lanes';
  if (!short && rack.layout !== 'side-lanes') return;
  const { pitch, scale, sin, aspect, thickness, riverLift, sideLift, farLift, lens, placement } = geometry(rendering);
  // CSS selects the camera from the game orientation. Fit the actual
  // felt after reserving the toolbar and the player’s rack.
  const shallow = h < 410;
  const { inset, width: badge, height } = portrait;
  const { tile, reach, center, hubW, hubH, near, farAxis, across } = rack;
  const preferences = rack.preferences ?? {};
  const overflow = clearance(preferences);
  // Optional clearance only applies to the named pair. The permanently
  // exposed first kan, added kan, Norths and all standing tiles still fit.
  const kan = item => overflow?.kanAgainst.includes(item);
  const ordinary = 2 * tile - Math.min(aspect * tile,Math.round(1.34 * tile))/2;
  const keep = (plan, item) => plan.pair && kan(item) ? ordinary : plan.reach;
  const rackReach = item => reach - (!rack.north && rack.sides?.pair && kan(item) ? rack.sides.reach-ordinary : 0);
  const wallReach = rackReach('wall'), riverReach = rackReach('river');
  const paired = rack.wall ? 'wall' : 'river';
  const over = target => overflow?.against.includes(target);
  function protectedRows(rows, target) {
    // The North rail is a separate CSS layer and never an authorized rack.
    if (!over(target) || (target === 'rack' && rack.north)) return rows;
    let n = overflow.discards;
    return rows.flatMap(r => {
      const count = Math.min(n, r.count);
      n -= count;
      return count ? [{...r,count}] : [];
    });
  }
  // Keep the lens tied to the playing area after tile sizes reach
  // their cap on large screens. Allow up to 48 tile widths for the
  // full table including the nameplates on short desktops.
  const viewWidth = Math.min(w, 48 * tile);
  const target = sideAxis * Math.min(w, 1440 * h / 659, 1440 * tile / 36);
  // A deeper wall table has a shorter lens. Compress the whole river
  // projection vertically, including the rims. The physical tile
  // footprints remain disjoint.
  const deep = rack.wall?.deep;
  const solidWall = rack.wall && rendering?.mode === 'physical';
  // In sanma the far inset already starts below the indicators.
  // rack.far includes a whole wall stack for the *parallel* rivers.
  // The perspective fitter places that stack itself.
  const cosFar = Math.cos(farPitch * Math.PI / 180);
  const rackEnd = rack.sanma ? rack.wall?.top ?? rack.far : farAxis + keep(across, paired) * cosFar + 4;
  if (rack.wall) rack.wall.top = Math.max(rack.wall.top, rackEnd);
  // On short felt the square wall would otherwise leave almost no
  // space beside the hub. Compress all projected tiles together.
  let stretchY = deep ? .80 : 1;
  // Cropping the view after packing would leave the river hit targets
  // and racks in another coordinate system. Apply the author's scale
  // before solving. A wall has its own joint fit for all four runs.
  if (!rack.wall && rendering?.mode === 'physical') stretchY = rendering.camera.verticalScale ?? 1;
  if (solidWall && !deep) {
    const span = 17 + aspect;
    // On wide, shallow tables a square sized from the flat wall strips
    // leaves little room beside the centre panel. Let all projected
    // tiles share a modest vertical compression before giving up width.
    if (rack.wall.autoUnit) {
      const room = rack.wall.bottom - rack.wall.top;
      const compression = Math.max(.60, Math.min(.82, room / 300));
      const target = room / (compression * (span * scale + 2 * thickness * sin));
      rack.wall.unit = Math.max(rack.wall.unit, Math.min(44, target));
    }
    const unit = Math.min(rack.wall.unit, (w - 2 * rack.wall.x) / span);
    const fullHeight = (span * scale + 2 * thickness * sin) * unit;
    stretchY = Math.max(.60, Math.min(1, (rack.wall.bottom - rack.wall.top) / fullHeight));
  }
  const verticalScale = scale * stretchY;
  const f = (deep ? 1.27 : focal) * viewWidth * lens;
  const convergence = -sin / f;
  const distance = -verticalScale / convergence;
  // Keep standing crowns clear of the lower edge of the portrait and
  // its declaration label, even when the ends lean beyond it.
  const lean = sideAxis * viewWidth / (distance - (1.34 - thickness) * tile / sin);
  // For an authored axis the outer corner is a constraint, even after
  // the river or wall pushes the rack outwards. Reserve the side controls
  // independently of the requested angle at the middle of the rack.
  const nearCorner = Math.ceil(lean * (h - center) + 1.2 * tile + 8);
  const outside = Math.max(Math.ceil(inset + badge + tile + lean * (height / 2 + 28) + 5),
    preferences.sideMin ?? 0, preferences.sideAngle != null ? nearCorner : 0);
  const project = (y, z) => stretchY * (y * scale - z * sin) / (1 + convergence * y - z * scale / f);
  const view = {distance, focal:f, lift:farLift * (deep ? 1.04 : 1), thickness, scale, aspect, stretchY};
  const available = y => w / 2 - outside + lean * (y-center) - wallReach - tile * sideWall - 5;
  const envelope = rack.wall && !solidWall && wallPlane(w, rack.wall, {...view, cy:rack.wall.mid});
  const far = envelope ? envelope.far + 5 : rack.wall && !rack.sanma && kan('wall') && !kan('river')
    ? farAxis + across.reach*cosFar + 4 : rackEnd;
  const front = farAxis + Math.round(1.34 * tile) / 2 * cosFar;

  // Reserve the complete rivers, sideways declarations and deepest possible
  // melds before play. Only the opponents' perspective and the available
  // felt determine this choice, never the number of discards on screen.
  let best;
  // On shallow tables prioritize the discard size over the width of
  // the outside lanes. The upper bound still has to fit all 27 slots.
  const largest = preferences.riverPitch
    ? Math.ceil(Math.min(h * .12, preferences.riverPitch / (1 + columnGap)))
    : shallow ? Math.round(h * .08) : Math.min(Math.round(tile / .77), Math.round(h * .069));
  // A wall in a portrait override can mathematically fit by squeezing
  // each river tile to a few pixels. If the fitted width is under 10px
  // or half a rack tile, let the parallel layout use its side lanes.
  let smallest = solidWall && w < h ? Math.max(10, Math.ceil(tile / 2)) : 1;
  // The corners of a 1.85° tile plus its maximum displacement extend
  // by less than .047 widths beyond its nominal footprint on either axis.
  const paddingRatio = placement === 'aligned' && preferences.priority ? .01 : .047;
  for (let t = largest; t >= smallest; t--) {
    const long = aspect * t;
    const lift = riverLift * t * stretchY;
    const half = thickness * t / 2;
    const rim = lift / verticalScale;
    const span = n => (n - 1) * (1 + columnGap) * t + long;
    const padding = paddingRatio*t;
    const edge = hubH / 2 + Math.max(4, .22 * t, rack.cameraGap ?? 0);
    // The near edge of the far river is its foot, closer to the hub than
    // the raised surface. Invert that point's projection to find the row.
    const start = (edge * (1 + half * scale / f) + lift / 2) / (verticalScale + edge * convergence) + padding;
    // The target describes two adjacent ordinary faces at the near edge.
    // Account for the gap, raised face and perspective magnification.
    const riverPitch = (1 + columnGap) * t / (1 + convergence * (start + long/2) - half * scale/f);
    if (preferences.riverPitch && riverPitch > preferences.riverPitch + .6) continue;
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
    const horizontal = [...bank(x, start, [6, 6, 6]), ...(preferences.continuation === 'long'
      ? [{...row(9, x + block, start + 2*stride),after:18}] : continuation(x, start, 3))];
    // Long tails point right from the owner's third row. Keep the frame
    // and all ordinary positions protected even when a rack can cover a tail.
    const horizontalEdge = rows => Math.max(...rows.map(r=>Math.abs(r.x1+span(r.count)))) + padding;
    const outer = rows => horizontalEdge(rows)/(1 + convergence*(horizontal[2].y2+padding) - half*scale/f);
    if (preferences.continuation === 'long' && outer(horizontal) > w/2 - 4) continue;
    const end = horizontal[2].y2 + padding;
    // The panel rim and sticks have fixed pixel widths even on phones.
    const skew = rack.projectHub ? hubW * hubH / (4 * distance) : hubW * (.96 * hubH / 2) / (2 * distance + lift);
    const sideGap = Math.max(7 + skew, .25 * t, rack.cameraGap ?? 0);
    // The outer edge of the compass is widest near its bottom, while
    // the river appears closest to the compass at the far, lower rim.
    const insetX = (hubW / 2 + sideGap) * (1 + half / (scale * f)) / (1 - edge / distance);
    // With a short lens the near corner of one tile can project well
    // past its centre. Reserve the change in magnification across two
    // meeting footprints plus a rim, before choosing a continuation.
    let separation = 3.70 * t;
    if (rendering?.mode === 'physical') {
      const end = start + 2 * stride + long + padding;
      const near = 1 + convergence * end - half * scale / f;
      if (near <= 0) continue;
      const change = ((2 * aspect + .3) * sin + thickness / scale) * t / f;
      separation = Math.max(separation, (span(6) / 2 + padding) * (1 + change / near) + .15 * t * (2 - near));
    }
    const side = Math.max(separation, insetX) + padding;
    const main = bank(first, side, [6, 6, 6]);

    // Extra discards may extend toward the owner's right or toward the
    // rack. Try the narrowest formation first at the same tile size.
    const choices = [
      continuation(first, side, 3),
      [row(6, first, side + 3 * stride), ...continuation(first, side, 1, 24)],
      bank(first, side + 3 * stride, [6, 3]),
    ];
    const tail = preferences.continuation;
    for (const extra of tail === 'rows' ? [choices[2]] : tail && tail !== 'auto' ? [choices[0]] : choices) {
      const vertical = main.concat(extra);
      const radius = r => Math.max(-r.x1, r.x1 + span(r.count)) + padding;
      const reachY = target => Math.max(end, ...protectedRows(vertical,target).map(radius));
      const limit = reachY('rack');
      const wallLimit = reachY('wall');
      const frameLimit = Math.max(end,...vertical.map(radius));
      let minY = Math.max(far - project(-limit, half), (rack.sanma ? rackEnd : 3)-project(-frameLimit,half));
      // The side rivers can extend past the far rack into the corners.
      // Keep those rows below the indicators and opposite nameplate.
      if (short) {
        for (const r of vertical) {
          if (r.y2 + padding > rack.farSpan / 2)
            minY = Math.max(minY, 44 - project(-radius(r), half));
        }
      }
      const maxY = (envelope ? envelope.near - 5 : h - near) - project(frameLimit, -half);
      const fitted = solidWall && fitWall(w, rack.wall, view, half, wallLimit, available);
      if (solidWall ? !fitted || fitted.cy < minY || fitted.cy + project(frameLimit,-half) > h-3 : minY > maxY) continue;
      // Without an opposite player, centre on the usable felt between
      // the indicators and the player's reserved North row.
      const preferredY = preferences.hubY ?? (rack.sanma ? .48 : .545) * h;
      const cy = fitted ? fitted.cy : Math.max(minY, Math.min(maxY, preferredY));

      // The inner edge of each rack and the outer edge of each bank are
      // straight lines. Check both endpoints, allowing for the stacked
      // kan, its projected side and the outermost discard's rim.
      // A physical wall occupies space on both sides of the river.
      // Check both ends of the rack against the wall's outer silhouette.
      // Its lower course protrudes further towards the river.
      const wall = fitted || (rack.wall && wallPlane(w, rack.wall, {...view, cy}));
      let axis = Math.max(preferences.sideMin ?? 0, w / 2 - target);
      if (preferences.sideInset != null || preferences.sideAngle != null) {
        const requestedInset = preferences.sideAngle == null ? preferences.sideInset :
          w/2 - Math.tan(preferences.sideAngle*Math.PI/180)*(distance + center-cy);
        axis = Math.max(outside, nearCorner, Math.min(w / 3, requestedInset));
      }
      if (wall) {
        for (const y of [rack.wall.top,rack.wall.bottom])
          axis = Math.min(axis, wall.outside(y) + lean * (y-center) - wallReach - tile * sideWall - 5);
      }
      const check = (extent, depth, obstacle) => {
        for (const y of [-extent,extent]) {
          const screenY = cy + project(y,half);
          const screenX = depth / (1 + convergence*y - half*scale/f);
          const room = w/2 - screenX;
          if (obstacle === 'frame' && room < 3) axis = -1;
          if (obstacle === 'wall' && room < wall.inside(screenY) + (deep ? 8 : 4)) axis = -1;
          if (obstacle === 'rack')
            axis = Math.min(axis, room - riverReach + lean*(screenY-center) - sideWall*tile - (short ? 2 : 4));
        }
      };
      for (const obstacle of wall ? ['rack','wall','frame'] : ['rack','frame']) {
        for (const r of protectedRows(vertical,obstacle)) check(radius(r),r.y2+padding,obstacle);
        if (tail === 'long') check(end, horizontalEdge(protectedRows(horizontal,obstacle)), obstacle);
      }
      if (axis < outside) continue;
      // On tall tables prefer losing a pixel of tile width to moving a hand out
      // by an entire extra row for the last three possible discards.
      const shift = Math.floor(axis) - rack.axis;
      if (!best) smallest = shallow ? t : Math.max(smallest, Math.ceil(.92 * t));
      // On a roomy table restore the preferred inset if one pixel per
      // discard brings both side racks back in from the frame.
      const insetGoal = .145 * w;
      const restoresInset = best && t === best.width - 1 && rack.axis + best.shift < insetGoal
        && rack.axis + shift >= insetGoal;
      if (best) {
        if (preferences.hubY != null || preferences.riverPitch) {
          // Anticipate the largest bank. Spend at most the usual 8%
          // of tile size when a smaller bank restores the desired centre.
          const cost = (size, y) => Math.max(0, Math.abs(y - preferredY) - (preferences.hubDrift ?? 0))
            * (preferences.hubY == null ? 0 : preferences.priority === 'center' ? 4 : 1)
            - (preferences.priority === 'river' ? 20 : 5) * size;
          if (cost(riverPitch, cy) >= cost(best.riverPitch, best.cy)) break;
        } else if (!restoresInset && shift - best.shift <= (best.width - t) * .6 * tile) break;
      }
      // The far row can move towards the third discard row up to the
      // clearance reserved for a second kan or a stacked added tile.
      const farDown = wall || (preferences.priority && preferences.farAxis != null) ? 0 : Math.max(0, Math.min(cy - minY, cy + project(-end, half) - 20 * h / 659 - front));
      best = { width: t, height: long, horizontal, vertical, riverPitch, ...(overflow && {overflow}), scale:verticalScale, stretchY, convergence, lift, distance,
        pitch, focal: f, aspect, thickness, placement, sideLift, farLift, cy, shift, lean, farDown, wall };
      break;
    }
  }
  if (best && rendering?.mode==='physical' && preferences.riverOffsets) {
    fitRiverOffsets(best, rack, {
      width:w, height:h, pitchX:(1+columnGap)*best.width, pad:paddingRatio*best.width,
      rackTop:far+best.farDown,
      rackSide:y=>w/2-(rack.axis+best.shift)-riverReach+lean*(y-center)-tile*sideWall-2,
    });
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
  const [dx,dy] = camera.riverShifts?.[seat] ?? [0,0];
  for (const row of camera.seatRows?.[seat] ?? (seat % 2 ? camera.vertical : camera.horizontal)) {
    let left = row.x1 + (declaration >= 0 && declaration < row.after ? delta : 0);
    for (let i = 0; i < row.count; i++) {
      const index = pieces.length;
      const sideways = index === declaration;
      const span = sideways ? height : width;
      const depth = sideways ? width : height;
      const seed = (seat * 27 + index) * 3 + 5;
      const stagger = !sideways && camera.placement !== 'aligned';
      const angle = stagger ? 1.85 * sample(seed) : 0;
      const along = left + span / 2 + (stagger ? .012 * width * sample(seed + 1) : 0);
      const across = row.y2 - depth / 2 + (stagger ? .03 * width * sample(seed + 2) : 0);
      const a = angle * Math.PI / 180;
      const x = sideways ? uy : ux * Math.cos(a) - uy * Math.sin(a);
      const y = sideways ? -ux : uy * Math.cos(a) + ux * Math.sin(a);
      pieces.push({
        center: [ux * along - uy * across + dx, uy * along + ux * across + dy, 0],
        width, u: [x, y, 0], v: [-y, x, 0], w: [0, 0, 1], raised: 0,
        type: 'river', seat, index, sideways, angle,
      });
      left += span + columnGap * width;
    }
  }
  return pieces;
}
