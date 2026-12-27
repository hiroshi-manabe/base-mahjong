import { desktopLayout, farPitch, projectFarRack, sideWall } from './desktop-layout.js';
import { game } from './games/catalog.js';
import { hubPlane } from './games/display-options.js';
import { authorPlan, fitFarHandOffset, geometryFor, publishGeometry, rackLimit } from './games/geometry-options.js';
import { fitCost, rackPlan } from './games/geometry-policy.js';
import { resolveRendering } from './games/render-options.js';
import { rackFrame } from './physical/rack-frame.js';
import { projectWall } from './games/wall-view.js';
import { riverStyles } from './river-renderer.js';

// Lay out opposite seats as a pair reflected through the centre of the felt.
// Same face and side projection as a laid opponent tile. The whole
// plane rises half a rim so the outer bounds stay symmetric.
const ANGLE = 24 * Math.PI / 180;
const SCALE = Math.cos(ANGLE);
const LIFT = .72 * Math.sin(ANGLE);
const GAP = 1;
const BANK_GAP = 3;
const EPS = 0.0001;

// Each entry describes a bank in its owner's coordinates. After 18, either
// continue below at the same origin, or open a new bank on the RIGHT. In
// particular, never fill a free corner backwards from the last discard.
const layouts = [
  [[6, 6, 6, 6, 3]],
  [[6, 6, 6, 9]],
  [[6, 6, 6], [6, 3]],
  [[6, 6, 6], [3, 3, 3]],
];

function opposite(r) {
  return { x1: -r.x2, x2: -r.x1, y1: -r.y2, y2: -r.y1 };
}

function rotate(r) {
  return { x1: r.y1, x2: r.y2, y1: -r.x2, y2: -r.x1 };
}

function overlap(a, b) {
  return a.x1 < b.x2 + GAP - EPS && a.x2 + GAP - EPS > b.x1 &&
    a.y1 < b.y2 + GAP - EPS && a.y2 + GAP - EPS > b.y1;
}

function configurations(along, depth, hubAlong, hubDepth, width, height, edge, corners) {
  const start = hubDepth + edge;
  // Each row has a fixed leading edge even if the declaration is made in
  // another row. Reserve one turned tile in every possible location.
  const span = count => (count - 1) * width + height;
  const bank = span(6);
  const result = [];
  for (const [rank, banks] of layouts.entries()) {
    if (start + banks[0].length * height > depth + EPS) continue;
    const rows = banks.flatMap((counts, index) => counts.map((count, i) => {
      const x1 = index * (bank + BANK_GAP), y1 = start + i * height;
      return { count, x1, x2: x1 + span(count), y1, y2: y1 + height };
    }));
    const end = Math.max(...rows.map(r => r.x2));
    const min = -along, max = along - end;
    if (min > max + EPS) continue;
    // Slide the complete formation along its edge only. A feasible range
    // ends at the frame, a badge, or the side of a perpendicular row.
    const origins = new Set([min, max, -hubAlong, -bank / 2]);
    const edges = new Set([0, ...rows.flatMap(r => [r.x1, r.x2])]);
    for (const x of edges) {
      for (let i = 0; i <= 5; i++) {
        const wall = hubAlong + edge + height * i;
        origins.add(wall - x - GAP);
        origins.add(-wall - x + GAP);
      }
      for (const c of corners) {
        origins.add(c.x1 - x - GAP);
        origins.add(c.x2 - x + GAP);
      }
    }
    for (const x of origins) {
      if (x < min - EPS || x > max + EPS || x >= 0 || x + bank <= 0) continue;
      const shifted = rows.map(r => ({ ...r, x1: r.x1 + x, x2: r.x2 + x }));
      if (corners.some(c => shifted.some(r => overlap(c, r)))) continue;
      result.push({ rows: shifted, penalty: rank * width + Math.abs(x + hubAlong) });
    }
  }
  return result.sort((a, b) => a.penalty - b.penalty);
}

function pack(space, width) {
  // Undo the vertical projection, leaving half a rim at each edge.
  const half = width * LIFT / 2;
  const { x, hubX, edge } = space;
  const y = (space.y - half) / SCALE, hubY = (space.hubY + half) / SCALE;
  const corners = space.corners.map(r => ({ ...r, y1: (r.y1 - half) / SCALE, y2: (r.y2 + half) / SCALE }));
  const height = Math.round(1.34 * width);
  const horizontal = configurations(x, y, hubX, hubY, width, height, edge, corners);
  if (!horizontal.length) return;
  const vertical = configurations(y, x, hubY, hubX, width, height, edge, corners.map(rotate));
  let best;
  for (const side of vertical) {
    if (best && side.penalty + horizontal[0].penalty >= best.penalty) break;
    const right = side.rows.map(rotate);
    const obstacles = right.concat(right.map(opposite));
    for (const front of horizontal) {
      const penalty = side.penalty + front.penalty;
      if (best && penalty >= best.penalty) break;
      if (front.rows.some(r => obstacles.some(o => overlap(o, r)))) continue;
      best = { width, height, horizontal: front.rows, vertical: side.rows, penalty };
      break;
    }
  }
  return best;
}

const rendering = resolveRendering(game.table?.rendering);
const rackAspect = rendering.mode === 'physical' ? rendering.tile.aspect : 1.34;
let activeCamera;

// The canvas and DOM overlays must refer to the very same solved layout.
// No perspective poses are available while the parallel view is active.
export function currentRiverLayout() {
  return activeCamera;
}

// A declaration changes only later slots. Keep a single plan per seat.
const plans = [];
export function discardStyles(seat, declaration) {
  if (!activeCamera) return [];
  if (plans[seat]?.declaration !== declaration)
    plans[seat] = { declaration, styles: riverStyles(activeCamera, seat, declaration) };
  return plans[seat].styles;
}

let observed;
let observer;
let rackObserver;
let lastWidth;
let lastHeight;
let lastLandscape;
let lastWall;

// With a second full kan behind the first, the widest combination is
// ONE direct kan and three pons (or added kans). Even four direct kans
// then use only three full slots. A pon must stay free to become a kan.
function planRacks(cap, span, farSpan, layout, request) {
  const sideLane = layout === 'side-lanes' || layout === 'short-lanes';
  for (let w = Math.floor(cap); w > 0; w--) {
    const sides = rackPlan(w, span, sideLane, request, rackAspect);
    const across = rackPlan(w, farSpan, false, request, rackAspect);
    if (sides && across) return { tile: w, sides, across };
  }
}

// Measure empty rack limits, never the current tiles. Both side seats
// share the same span, but the opposite seat can be the tighter one.
function measureTable(felt, request, wall, maxTile = Infinity) {
  const probe = document.createElement('div');
  probe.className = 'ground river-measure';
  const rack = document.createElement('div');
  rack.className = 'rack-anchor seat-3 rack-measure';
  const across = document.createElement('div');
  across.className = 'rack-anchor seat-2 rack-measure';
  const hand = document.createElement('div');
  hand.className = 'opponent-hand seat-3';
  rack.append(hand);
  felt.append(probe, rack, across);
  const sanma = felt.hasAttribute('data-sanma');
  const ground = getComputedStyle(probe);
  const frameWidth = parseFloat(ground.getPropertyValue('--frame-width'));
  const layout = ground.getPropertyValue('--rack-layout').trim() || 'wide';
  const css = getComputedStyle(hand);
  const limits = el => getComputedStyle(el).gridTemplateColumns.split(' ').map(parseFloat);
  let [cap, span] = limits(rack);
  let [farCap, farSpan] = limits(across);
  const w = felt.clientWidth, h = felt.clientHeight;
  // Fitting a physical wall takes priority over extending a side lane.
  // Keep the native small-screen limits, including the reserved top strip.
  const custom = layout === 'side-lanes' && rendering.mode === 'physical' &&
    game.table.projection !== 'parallel' && Object.keys(request).some(key=>key !== 'farHandOffset');
  if (!wall && game.table?.projection === 'parallel' && request.rackSpan)
    span = Math.min(request.rackSpan, h);
  if (custom && (!wall || request.priority)) {
    if (request.rackSpan) span = Math.min(request.rackSpan, h * 1.32);
    if (request.farSpan) farSpan = Math.min(request.farSpan, w - 16);
    if (request.rackPitch) {
      const target = sanma ? request.rackPitch : rackLimit(request, w, h, rendering.camera);
      // The stock deep-wall CSS assumes a particular camera. An authored
      // projected pitch can exceed that assumption. Fit the wall jointly.
      cap = farCap = wall ? Math.min(target, .065*h, .05*w) : target;
    }
  } else if (custom && request.rackPitch) {
    cap = Math.min(cap, request.rackPitch);
  }
  // There is no far rack in three-player play. The measured side
  // racks alone limit tile size, even in a very narrow landscape.
  const limit = Math.min(cap,sanma ? Infinity : farCap,maxTile);
  const plan = planRacks(limit, span, sanma ? span : farSpan, layout, custom ? request : undefined);
  if (plan) {
    felt.style.setProperty('--opponent-width', plan.tile + 'px');
    felt.style.setProperty('--far-reach', plan.across.reach + 'px');
    felt.style.setProperty('--far-length', plan.across.length + 'px');
    felt.style.setProperty('--side-length', plan.sides.length + 'px');
    felt.toggleAttribute('data-pair-kans-across', plan.across.pair);
    felt.toggleAttribute('data-pair-kans-sides', plan.sides.pair);
  }

  const north = sanma && plan && layout === 'side-lanes' && felt.clientWidth >= 900 && felt.clientHeight >= 400
    ? Math.round(plan.tile * .85) : 0;
  felt.toggleAttribute('data-north-row', !!north);
  // The wall is a sibling of the felt. Both need the North row's height
  // before measuring the rivers, including when no North has been drawn.
  if (sanma) felt.parentElement.style.setProperty('--north-width', (north || Math.max(14, Math.min(24, Math.round(cap * .8)))) + 'px');
  const [side, far, near, hubW, hubH, edge] = limits(probe);
  const cameraGap = parseFloat(ground.getPropertyValue('--min-camera-gap')) || 0;
  const pitch = parseFloat(css.getPropertyValue('--pitch')) * Math.PI / 180;
  const axis = rack.offsetLeft, center = rack.offsetTop, farAxis = across.offsetTop;
  probe.remove();
  rack.remove();
  across.remove();
  if (!plan) return;
  const { tile, sides, across: top } = plan;
  const long = Math.round(1.34 * tile);
  let margin = side, scale = 1, origin = axis;
  if (layout === 'compact') {
    // Limit foreshortening even when two complete banks extend inward.
    const outside = frameWidth + 1;
    scale = Math.max(.86, Math.min(1, (side - outside - .5) / (sides.reach + long / 2)));
    origin = outside + scale * long / 2;
  }
  // The extra row sits inward of the deepest possible kan, never in
  // a column that a later promotion or a second kan could occupy.
  const reach = scale * sides.reach + (north ? Math.ceil(1.5 * north + .18 * tile) + 10 : 0);
  felt.style.setProperty('--side-clearance', Math.ceil(origin + reach + 1) + 'px');
  const length = sides.length;
  let shift = 0;
  if (layout === 'side-lanes' || layout === 'short-lanes') {
    // Parallel fallback. desktopLayout handles the projected rack
    // and the space needed beside the portrait when a camera fits.
    const { inset, width } = portraitSize(felt.clientWidth, felt.clientHeight, layout);
    const outside = inset + width + long / 2 + .4 * tile + 4;
    shift = Math.max(Math.ceil(outside - axis), Math.min(0, Math.floor(side - axis - reach - 1)));
    margin = Math.max(side, axis + shift + reach + 1);
  } else margin = Math.max(side, origin + reach + .5);
  const extra = sanma ? 0 : Math.max(0, Math.ceil(farAxis + top.reach * SCALE + 1 - far));
  felt.style.setProperty('--far-extra', extra + 'px');
  const result = { side: margin, far: far + extra, near, hubW, hubH, edge, cameraGap, tile, length, pitch, layout, axis: origin, center,
    sides, across: top, farSpan, farAxis, scale, reach, shift, sanma, north };
  if (custom && !wall) {
    if (request.farAxis != null) result.farAxis = Math.max(1.15 * tile + 3, Math.min(h * .24, request.farAxis));
    if (request.sideCenter != null) result.center = Math.max(h * .46, Math.min(h * .60, request.sideCenter));
    if (request.nearRoom != null) result.near = Math.min(h * .2, request.nearRoom);
    // Keep the actual anchors and the hit geometry in sync on both
    // renderers, even when the physical layer takes over a frame later.
    result.sideOffset = result.center - center;
    result.farOffset = result.farAxis - farAxis;
  }
  if (custom) {
    result.preferences = request;
    result.capacity = {cap:Math.min(cap, sanma ? Infinity : farCap),span,farSpan};
  }
  return result;
}

function largestRivers(bounds) {
  // Pack whole CSS pixels, including both lengths of a turned tile. Rounding
  // after packing would change which rows fit and where the gaps fall.
  const depth = Math.min(bounds.x - bounds.hubX, (bounds.y - bounds.hubY) / SCALE) - bounds.edge;
  const maxHeight = depth / 3;
  let low = 1, high = Math.floor((maxHeight + .5) / 1.34), best;
  while (low <= high) {
    const mid = Math.floor((high + low) / 2);
    const candidate = pack(bounds, mid);
    if (candidate) { low = mid + 1; best = candidate; }
    else high = mid - 1;
  }
  return best;
}

function portraitSize(w, h, layout) {
  if (layout === 'short-lanes') {
    const width = Math.max(26, Math.min(42, Math.floor(.052 * w)));
    return { inset: 4, width, height: Math.round(2.45 * width) };
  }
  const inset = Math.round(Math.min(16, Math.max(5, w * .01)));
  const width = Math.round(Math.max(44, Math.min(.072 * w, .14 * h, 94)));
  const height = Math.round(Math.min(width * 2.8, h * .48, 208));
  return { inset, width, height };
}

function placeSeats(felt, bounds, best, rack, portrait, freeSides) {
  const w = felt.clientWidth, h = felt.clientHeight;
  const { side, far, tile, length, pitch, layout, axis, center } = rack;
  const { inset, width, height } = portrait;
  const field = felt.style;
  function place(mode, x, y, width, height, shift = 0, down = 0) {
    felt.dataset.sideSeats = mode;
    field.setProperty('--seat-inset', x + 'px');
    field.setProperty('--seat-top', Math.floor(y) + 'px');
    field.setProperty('--seat-width', width + 'px');
    field.setProperty('--seat-height', height + 'px');
    field.setProperty('--rack-shift', shift + 'px');
    field.setProperty('--rack-down', down + 'px');
  }
  field.setProperty('--river-offset', '0px');
  // Try an alternative arrangement of the same-size banks first.
  function reserve(next) {
    const solution = pack(next, best.width);
    if (!solution) return false;
    Object.assign(bounds, next);
    best = solution;
    return true;
  }
  // The wide racks already reserve a dedicated outside lane.
  if (layout === 'side-lanes' || layout === 'short-lanes') {
    const cardHeight = Math.min(height, Math.round(width * 2.45));
    place('middle', inset, center - cardHeight / 2, width, cardHeight, rack.shift, rack.sideOffset);
    return best;
  }

  // Project the longest row including seams and draw gap onto the felt.
  // The crown of a standing back projects past the row.
  const long = Math.round(1.34 * tile);
  const crown = Math.ceil(long * Math.sin(pitch));
  const span = length * Math.cos(pitch);
  const half = Math.ceil(span / 2);
  const top = Math.floor(center - half - crown);
  // Very short landscape tables have their dora beside the left hand.
  // Keep those racks fixed and use the gap on their inner side.
  if (layout === 'short') {
    for (const slim of [Math.min(42, Math.floor(.15 * h)), 32, 28, 24]) {
      if (reserve({ ...bounds, x: bounds.x - slim - 2 })) {
        place('middle', Math.ceil(side), center - slim * 1.12, slim, Math.round(slim * 2.24));
        return best;
      }
    }
    felt.dataset.seatStrip = 'landscape';
    place('upper', Math.ceil(side), Math.floor(far) - 22, Math.floor(.25 * w - side), 20);
    return best;
  }

  // Leave the far rack's full span clear. When it shares the top edge
  // with the dora, we can also use the existing outside margin as-is.
  const sharedTop = layout === 'wide';
  const spare = h - center - half - 6;
  const down = sharedTop ? 0 : Math.max(0, Math.ceil(far + 2 - top));
  // Reserve the far rack plus a 3px gap above and 5px below the side hands.
  const along = Math.min(1, (h - far - 8) / (span + crown));
  const loweredCenter = h - 5 - along * span / 2;
  if (layout === 'compact') {
    if (freeSides && along >= .8) {
      field.setProperty('--side-along', along);
      place('middle', 2, loweredCenter - 34, 32, 68, 0, loweredCenter - center);
      return best;
    }
    // Tall phones have room at the heads of the side racks. Reserve
    // their full height, including any declaration, before the first draw.
    const start = Math.ceil(far) + 4;
    const available = h - start - 10;
    const above = Math.floor(available - .88 * (span + crown));
    // A parallel side wall can start beside the bottom of this badge.
    const preferred = Math.min(45, above - 20, rack.wall ? rack.wall.x - 5 : Infinity);
    for (const size of [preferred, Math.min(preferred, Math.floor(side) - 4)]) {
      const tall = size + 20;
      const y = Math.max(start, top - tall - 6);
      if (size < 26 || (size + 4 > side && !reserveCorners(size + 1, tall, y))) continue;
      felt.dataset.seatStrip = 'ends';
      const fit = Math.min(1, (available - tall) / (span + crown));
      const drop = fit < 1 ? h - 6 - fit * span / 2 - center : Math.max(0, y + tall + 4 - top);
      field.setProperty('--side-along', fit);
      place('upper', 3, y, size, tall, 0, drop);
      return best;
    }

    // With the browser bars showing, place the badges outside the hands.
    // Reserve a complete second kan and the raised end of the standing
    // row even when the first actual hand is short. Project the rack as
    // a unit so the relative lift and the pivot stay attached to each tile.
    const depth = rack.sides.reach + long / 2;
    // Allow up to a quarter of the discard width for the two badges.
    // Keep the rack at least four fifths of its natural depth.
    const minimum = Math.floor(best.width * .76);
    for (let t = best.width; along >= .8 && t >= minimum; t--) {
      const room = w / 2 - bounds.hubX - bounds.edge - 3 * Math.round(1.34 * t) - 1;
      const size = Math.min(32, Math.floor(room - 3.5 - .8 * depth));
      if (size < 19) continue;
      const outside = size + 3.5;
      const scale = Math.min(rack.scale, (room - outside) / depth);
      const clearance = Math.max(side, outside + scale * depth);
      const fit = pack({ ...bounds, x: w / 2 - clearance }, t);
      if (!fit) continue;
      rack.scale = scale;
      rack.axis = outside + scale * long / 2;
      field.setProperty('--side-along', along);
      felt.dataset.seatStrip = 'outside';
      place('middle', 2, loweredCenter - 34, size, 68, 0, loweredCenter - center);
      return fit;
    }
  }
  for (const size of new Set([width, Math.max(44, Math.round(width * .75))])) {
    const shift = Math.max(0, Math.ceil(inset + size + 6 + .67 * tile - axis));
    const clearance = Math.max(side, axis + shift + rack.reach + 3);
    if (down > spare && clearance > .08 * w) continue;
    if (clearance === side || reserve({ ...bounds, x: w / 2 - clearance })) {
      const drop = down > spare ? 0 : down;
      const cardHeight = Math.min(height, Math.round(2.8 * size));
      place('middle', inset, center + drop - cardHeight / 2, size, cardHeight, shift, drop);
      return best;
    }
  }
  // A two-row kan can use the entire inner margin on portrait tablets.
  // Fit a smaller portrait in the existing outer lane before moving it
  // above the rack. Leave 5px by the frame and 2px by the longest tile.
  if (layout === 'stacked') {
    const slim = Math.floor(axis - 5 - .67 * tile - 2);
    const clearance = Math.max(side, axis + rack.reach + 3);
    if (slim >= 34 && along >= .89 && reserve({ ...bounds, x: w / 2 - clearance })) {
      const drop = down <= spare ? down : loweredCenter - center;
      if (down > spare) field.setProperty('--side-along', along);
      const cardHeight = Math.min(height, Math.round(2.8 * slim));
      place('middle', 5, center + drop - cardHeight / 2, slim, cardHeight, 0, drop);
      return best;
    }
  }
  if (sharedTop) {
    const slim = Math.floor(axis - inset - .67 * tile - 4);
    place('middle', inset, center - 1.4 * slim, slim, Math.round(2.8 * slim));
    return best;
  }
  // Use the lane above each rack when the overflow banks fill the rest
  // of the width. Keep the declaration inside the badge in this case.
  if (side >= 100) {
    const y = Math.ceil(far + 4);
    const drop = Math.max(0, y + 64 - top);
    if (drop <= spare) {
      felt.dataset.seatStrip = 'lane';
      place('upper', inset, y, Math.min(132, Math.floor(side) - inset - 3), 56, 0, drop);
      return best;
    }
  }
  // Reserve the complete tenpai label, even if nobody has declared yet.
  // The solver mirrors each obstacle to keep opposite rivers symmetric.
  const card = Math.min(132, Math.max(92, Math.round(.264 * w)));
  const tall = Math.min(Math.round(.54 * card), top - far - 10);
  const y = top - tall - 6;
  function reserveCorners(width, height, y) {
    const y1 = y - far - bounds.y;
    const left = { x1: -w / 2, x2: -w / 2 + inset + width, y1, y2: y1 + height };
    const right = { ...left, x1: -left.x2, x2: -left.x1 };
    return reserve({ ...bounds, corners: [left, right, opposite(left), opposite(right)] });
  }
  if (tall >= card * .39 && reserveCorners(card * 1.62, tall, y)) {
    place('upper', inset, y, card, tall);
    return best;
  }
  // Overflow banks sometimes occupy the upper corners even when there is
  // vertical slack. Test the same discard size below a full-width strip.
  if (tall >= card * .39) {
    const strip = tall + 10;
    if (reserve({ ...bounds, y: bounds.y - strip / 2 })) {
      field.setProperty('--river-offset', strip / 2 + 'px');
      const start = Math.ceil(far) + 5;
      place('upper', inset, start, card, tall, 0, start + tall + 7 - top);
      return best;
    }
  }
  // A compact card with the declaration inside it may still fit above
  // the rack, using a little of the slack below the last concealed tile.
  const start = Math.ceil(far) + 3;
  const drop = Math.max(0, start + 44 + 7 - top);
  if (layout === 'compact' && drop <= spare && reserveCorners(72, 44, start)) {
    felt.dataset.seatStrip = 'lane';
    place('upper', inset, start, 72, 44, 0, drop);
    return best;
  }
  // In a shallow viewport the only continuous space above both hands is
  // the header already reserved for the dora and the opposite player.
  felt.dataset.seatStrip = 'header';
  place('upper', 3, 3, Math.max(48, Math.min(108, Math.floor((w - 244) / 2))), 27, 0,
    Math.max(0, Math.min(spare, down)));
  return best;
}

// The existing right nameplate lane extends to the top edge on wide
// tables. Use that space only. Moving a switch must never affect packing,
// and a nearly empty wall needs the same space as a full one.
function placeSidePanels(felt, rack, portrait) {
  const { controls, wall } = game.table ?? {};
  if (controls !== 'sides' && wall !== 'count') return;

  const table = felt.closest('#table');
  const { width, inset, height } = portrait;
  const room = rack.layout === 'side-lanes' && width >= 70
    ? rack.center - height / 2 - inset - 8 : 0;
  // Two 44px buttons and a 6px gap. The wall diagram takes 96px.
  const sides = controls === 'sides' && room >= 94;
  const count = wall === 'count' && room >= (sides ? 198 : 96);
  table.toggleAttribute('data-side-controls', sides);
  felt.toggleAttribute('data-count-wall', count);
  if (sides || count) {
    table.style.setProperty('--panel-inset', inset + 'px');
    table.style.setProperty('--panel-width', width + 'px');
  }
}

// Only the live physical renderer can opt out of full reservations. Losing
// that renderer invalidates the fit, including any previously stacked kans.
const planners = new WeakMap();
export function enablePlanner(felt, plan, signal) {
  const entry = {plan};
  planners.set(felt,entry);
  const remove = () => {
    if (planners.get(felt) !== entry) return;
    planners.delete(felt);
    if (felt === observed && activeCamera?.overflow && !signal.aborted) updateLayout(felt);
  };
  signal.addEventListener('abort',remove,{once:true});
  return remove;
}
let lastPlanner;

function frameFor(camera, w, h) {
  return rackFrame(camera, {
    scale:1, A:camera.aspect, H:h,
    camera:{ f:camera.focal, cy:camera.cy, cx:w/2, stretchY:camera.stretchY,
      zOrigin:camera.width * camera.thickness / 2 },
  });
}

function candidate(felt, request, wall, freeSides, deep, maxTile) {
  const rack = measureTable(felt, request, wall, maxTile);
  if (!rack) return;
  rack.projectHub = felt.closest('#table').dataset.displayHubProjection === 'table';
  const w = felt.clientWidth, h = felt.clientHeight;
  const portrait = portraitSize(w, h, rack.layout);
  let cameraPortrait = freeSides ? { inset: 4, width: 0, height: 0 } : portrait;
  if (wall) {
    const left = wall.querySelector('[data-run="3"]');
    const top = wall.querySelector('[data-run="2"]');
    const bottom = wall.querySelector('[data-run="0"]');
    rack.wall = { deep, autoUnit: !game.table.wallOptions?.unit, x: left.offsetLeft, mid: left.offsetTop, top: top.offsetTop,
      bottom: bottom.offsetTop + bottom.offsetHeight, unit: game.table.wallOptions?.unit ?? bottom.offsetWidth / 17 };
  }
  if (!freeSides && rack.wall && rack.layout === 'side-lanes') {
    // Let the two side nameplates yield space to the physical wall.
    const room = rack.wall.x - rack.reach - rack.tile * (1 + sideWall) - portrait.inset - 22;
    const width = Math.min(portrait.width, Math.max(44, Math.floor(room - (deep ? 12 : 0))));
    cameraPortrait = { ...portrait, width, height: Math.min(portrait.height, Math.round(2.45 * width)) };
  }
  const originalTop = rack.wall?.top;
  let camera = game.table?.projection === 'parallel' ? null : desktopLayout(w, h, rack, cameraPortrait, rendering);
  if (deep && !camera && rack.sides.pair) {
    // A slightly shorter canvas can force the second kan behind the
    // first. Keep the rack size and yield the extra depth from the wall
    // only if the requested inset could not clear the full rack.
    const single = 2 * rack.tile - Math.round(1.34 * rack.tile) / 2;
    rack.wall.top = originalTop;
    rack.wall.x += Math.ceil(rack.reach - single);
    camera = desktopLayout(w, h, rack, cameraPortrait, rendering);
  }
  return {rack,camera,portrait,cameraPortrait};
}

// Size the table once. Test pitch changes and both inline thresholds
// without reading the current hands. Re-apply the chosen CSS probe last.
function chooseFit(felt, request, wall, freeSides, deep) {
  const sample = max => candidate(felt,request,wall,freeSides,deep,max);
  const initial = sample();
  if (!initial?.rack.preferences || !request.priority || !request.rackPitch || !request.riverPitch)
    return initial;
  const {tile,capacity:{span,farSpan}} = initial.rack;
  const widths = new Set([tile,tile-1,Math.floor(.95*tile),Math.floor(.9*tile)]);
  for (const [room,side] of [[span,true],[farSpan,false]]) {
    for (let w=tile; w>=.75*tile; w--) {
      const lane = rackPlan(w,room,side,request,rackAspect);
      if (lane && !lane.pair) { widths.add(w); break; }
    }
  }
  const trials = [];
  let best, last;
  for (const w of widths) {
    if (w<8) continue;
    const choice = w===tile ? initial : sample(w);
    last = choice;
    if (!choice?.camera) continue;
    const {rack,camera} = choice;
    rack.shift = camera.shift;
    camera.rack = rack;
    const {rackPitch} = frameFor(camera,felt.clientWidth,felt.clientHeight);
    const cost = fitCost(request,camera.riverPitch,rackPitch,camera.cy);
    trials.push(Object.freeze({tile:rack.tile, rackPitch,riverPitch:camera.riverPitch,hubY:camera.cy,
      sideTier:rack.sides.pair,farTier:!rack.sanma && rack.across.pair,cost}));
    if (!best || cost < best.cost) best = {choice,cost};
  }
  const chosen = best?.choice ?? initial;
  const fit = chosen === last ? chosen : sample(chosen.rack.tile);
  fit.trials = Object.freeze(trials);
  return fit;
}

// A tiny positive viewport can temporarily have no solution. Never keep
// a previous game's paint order or report stale dimensions in that case.
function invalidateLayout(felt) {
  lastWidth = lastHeight = activeCamera = undefined;
  plans.length = 0;
  publishGeometry(felt, null);
  felt.removeAttribute('data-perspective');
  for (const slot of felt.querySelectorAll('.river-slot')) slot.style.cssText = '';
}

function updateLayout(felt, retryParallel = false, standard = false, nativeSize = false) {
  const w = felt.clientWidth, h = felt.clientHeight;
  if (!w || !h) return;
  // Rotating can change the camera without changing the felt size when
  // the toolbar or the hand uses the difference in viewport height.
  const landscape = matchMedia('(orientation: landscape)').matches;
  // Returning from the title can replace just the wall at the same felt size.
  const wall = felt.parentElement.querySelector('.tiles-wall');
  const planner = planners.get(felt);
  if (planner === lastPlanner && w === lastWidth && h === lastHeight && landscape === lastLandscape && wall === lastWall) return;
  // Perspective requires the same side lanes for the racks and the camera.
  // Resolve the layout before measuring any of the reserved spaces.
  const portraitLens = !landscape && !retryParallel && game.table?.projection === 'perspective';
  const table = felt.closest('#table');
  table.toggleAttribute('data-lanes', landscape || portraitLens);
  const sanma = felt.hasAttribute('data-sanma');
  const input = geometryFor(game.table?.geometry, landscape, sanma);
  const authored = nativeSize ? {} : authorPlan(input, {width:w,height:h,landscape,sanma,wall:!!wall}, planner?.plan);
  const request = !planner && authored.policy === 'overflow'
    ? {...authored,policy:'strict',overflow:undefined} : authored;
  // The probe and visible ground must use the same reserves. Drop
  // overrides on fallback or rotation before computing either layout.
  const parallel = !wall && game.table?.projection === 'parallel';
  for (const [key, variable] of [['farRoom','--parallel-far'], ['nearRoom','--parallel-near'], ['edgeGap','--parallel-edge']]) {
    if (parallel && request[key] != null) felt.style.setProperty(variable, request[key] + 'px');
    else felt.style.removeProperty(variable);
  }
  const deep = !!wall && !standard && landscape && w >= 900 && h >= 550 &&
    game.table?.projection !== 'parallel' && game.table?.wallOptions?.perspective === 'deep';
  felt.toggleAttribute('data-deep-wall', deep);
  felt.removeAttribute('data-seat-strip');
  felt.style.removeProperty('--side-along');
  const freeSides = request.sideInset === 0 && table.dataset.displayPortraits === 'event' && (!wall || request.priority);
  const fit = chooseFit(felt,request,wall,freeSides,deep);
  if (!fit) {
    if (!nativeSize && Object.keys(request).length) return updateLayout(felt, retryParallel, standard, true);
    return invalidateLayout(felt);
  }
  const {rack,camera,portrait,cameraPortrait} = fit;
  for (const key of ['sides', 'across']) {
    const { start, gap } = rack[key];
    felt.style.setProperty('--' + key + '-start', start + 'px');
    felt.style.setProperty('--' + key + '-gap', gap + 'px');
  }
  const { side, far, near, hubW, hubH, edge } = rack;
  const bounds = { x: w / 2 - side, y: (h - far - near) / 2, hubX: hubW / 2, hubY: hubH / 2, edge, corners: [] };
  if (deep && !camera) return updateLayout(felt, false, true);
  if (!camera && rack.preferences) return updateLayout(felt, retryParallel, standard, true);
  // A wall can leave too little room between the projected side hands
  // and the rivers. Reserve the compact lanes again before laying out the
  // parallel view, otherwise the wall can cover a hand on a narrow phone.
  if (portraitLens && !camera) return updateLayout(felt, true);
  felt.toggleAttribute('data-perspective', !!camera);
  if (wall) {
    projectWall(wall, camera?.wall);
    // A wide North row sits inward of the deepest kan. On a parallel
    // table use the same narrower nameplates as the camera before
    // moving the wall and giving up space for discards.
    // A compact portrait rack can also extend beyond the default
    // side inset when the fourth tile lies across the other three.
    const clearance = rack.axis + rack.shift + rack.reach + (rack.layout === 'compact' ? 3 : 0);
    let inset = camera ? 0 : Math.max(0, Math.ceil(clearance - rack.wall.x));
    if (inset && rack.north) {
      const spare = Math.min(inset, portrait.width - cameraPortrait.width);
      rack.shift -= spare;
      inset -= spare;
    }
    // Transforms leave the unshifted offsets intact for the next resize.
    for (const seat of [1, 3]) {
      const run = wall.querySelector('[data-run="' + seat + '"]');
      run.style.transform = inset ? 'translateX(' + (seat === 3 ? inset : -inset) + 'px)' : '';
    }
    // The parallel view keeps the flat strips between the side runs.
    const inner = rack.wall.x + inset + wall.querySelector('[data-run="3"]').offsetWidth;
    if (inset) bounds.x = Math.min(bounds.x, w / 2 - inner - 4);
    for (const seat of [0, 2]) {
      const run = wall.querySelector('[data-run="' + seat + '"]');
      const span = Math.min(1, Math.max(0, (w - 2 * (inner + 4)) / run.offsetWidth));
      run.style.transform = camera ? '' : 'scaleX(' + span + ')';
    }
  }
  if (camera) {
    rack.shift = camera.shift;
    if (rendering.mode === 'physical') camera.rack = rack;
  }
  // A five-slot indicator above the centre is part of the reservation,
  // even when only the first slot is exposed. The score buttons sit in
  // the lower part of the resulting virtual rectangle. If the requested
  // space leaves no playable bank, restore the regular indicator rail.
  let above = !camera ? request.aboveHub ?? 0 : 0;
  let largest = camera;
  if (above) {
    bounds.hubY += above / 2;
    largest = largestRivers(bounds);
    if (!largest || largest.width < 8) {
      bounds.hubY -= above / 2;
      above = 0;
      largest = null;
    }
  }
  felt.toggleAttribute('data-above-hub', !!above);
  felt.style.setProperty('--reserved-above-hub', above + 'px');
  largest ??= largestRivers(bounds);
  // A fixed reserve can exceed the available felt after rotating. Let
  // the native rack planner try again before giving up the whole table.
  if (!largest && parallel && !nativeSize && Object.keys(request).length)
    return updateLayout(felt, retryParallel, standard, true);
  if (!largest) return invalidateLayout(felt);
  // Keep the two-tier mock's proportions on wide tables. Never sacrifice
  // more than a tenth of the river width or reduce small phone faces.
  if (!camera && rack.layout === 'side-lanes' && largest.width > 30 && rack.tile < .77 * largest.width) {
    const target = Math.max(30, Math.ceil(.9 * largest.width), Math.round(rack.tile / .77));
    largest = pack(bounds, target) ?? largest;
  }
  const card = !freeSides && (camera || rack.north) ? cameraPortrait : portrait;
  const best = placeSeats(felt, bounds, largest, rack, card, freeSides);
  placeSidePanels(felt, rack, card);
  const style = felt.style;
  // The physical camera can fit a longer rack than the CSS fallback.
  // Reserve its standing crown before a context loss, without moving
  // the river or waiting for another resize to restore the hit targets.
  if (rack.preferences && !rack.wall) {
    const room = Math.min(rack.center - .65 * rack.tile, h - rack.center) - 6;
    style.setProperty('--rack-step-scale', Math.min(.88, 2 * room / rack.length));
  } else style.removeProperty('--rack-step-scale');
  style.setProperty('--side-scale', rack.scale);
  style.setProperty('--rack-axis', rack.axis + 'px');
  if (rack.north) {
    // Locate each right end on the same sloping line as its owner's rack.
    const offset = (rack.length / 2 - 2) * .88;
    const inset = rack.axis + rack.shift + rack.reach - 4;
    const lean = camera?.lean ?? 0;
    if (!camera) style.removeProperty('--rack-lean');
    style.setProperty('--north-left', inset - lean * offset + 'px');
    style.setProperty('--north-right', inset + lean * offset + 'px');
    style.setProperty('--north-low', rack.center + offset + 'px');
    style.setProperty('--north-high', rack.center - offset + 'px');
  }
  felt.dataset.rackLayout = rack.layout === 'short-lanes' ? 'short' : rack.layout;
  // A horizontal toolbar can share its centre with the opposite
  // portrait. Stop above the projected edge of a full far rack.
  style.setProperty('--far-headroom', Math.max(0, Math.floor(rack.farAxis + (camera?.farDown ?? 0) - 1.13 * rack.tile - 3)) + 'px');
  const scale = camera?.scale ?? SCALE;
  const lift = camera?.lift ?? best.width * LIFT;
  felt.toggleAttribute('data-compressed', !!camera && camera.stretchY !== 1);
  if (camera) {
    // Option A's hardwood strips are 256 × 659 in CSS pixels at the
    // reference size. The inner edge runs from x=186 to x=94. Both
    // rack and rail edges are straight, so check the two endpoints.
    // Reserve the standing crown and the widest laid tile before play.
    const clearance = rack.axis + camera.shift - 1.2 * rack.tile - 8;
    // On a tall, fixed-perspective table the rack's projected line might
    // leave the felt far below its last tile. Test only the occupied span.
    const end = landscape ? h : Math.min(h, rack.center + rack.length / 2 + rack.tile);
    const railScale = Math.min(w / 1440, (clearance + camera.lean * rack.center) / 186,
      (clearance - camera.lean * (end - rack.center)) / (186 - 92 * end / h));
    style.setProperty('--rail-width', Math.max(0, Math.floor(256 * railScale)) + 'px');
    style.setProperty('--camera-y', camera.cy + 'px');
    style.setProperty('--camera-stretch', camera.stretchY);
    style.setProperty('--far-down', (camera.farDown + (rack.farOffset ?? 0)) + 'px');
    style.setProperty('--camera-thickness', camera.thickness);
    style.setProperty('--camera-wall', sideWall);
    // The projected face fills the reserved height. Keep the legacy
    // screen panel's rim offset and 96% vertical scale otherwise.
    const taper = rack.projectHub ? 1 / (2 * camera.distance) : .96 / (2 * camera.distance + lift);
    style.setProperty('--plane-distance', camera.distance);
    if (rack.projectHub) style.setProperty('--hub-plane', hubPlane(camera.distance, hubH));
    else style.removeProperty('--hub-plane');
    style.setProperty('--compass-lean', taper * hubW);
    style.setProperty('--compass-spread', taper * hubH);
    style.setProperty('--rack-lean', camera.lean);
    style.setProperty('--side-lift', camera.sideLift * rack.tile + 'px');
    style.setProperty('--far-lift', camera.farLift * rack.tile + 'px');
    style.setProperty('--far-pitch', farPitch + 'deg');
    // Reserve the full row including four kans before enlarging it.
    // Never use current meld widths to calculate the projection.
    const spare = (rack.farSpan - .5 * rack.tile) / rack.across.length;
    // The one-pixel seams of the upright backs must project onto a
    // whole-pixel pitch, including at 1× device scale.
    const step = rack.tile + 1;
    const stretch = Math.max(0, Math.min(Math.round(.077 * step), Math.floor((spare - 1) * step))) / step;
    style.setProperty('--far-scale', 1 + stretch);
    // Widening the row also widens its central opening. Take the
    // excess out of the fixed separator, retaining draw clearance.
    const trim = Math.max(0, Math.min(rack.across.start - Math.ceil(.1 * rack.tile),
      Math.round(5.5 * stretch * rack.tile)));
    style.setProperty('--far-length', (rack.across.length - trim) + 'px');
    style.setProperty('--across-start', (rack.across.start - trim) + 'px');
  }
  style.setProperty('--river-scale', scale);
  style.setProperty('--river-lift', lift + 'px');
  style.setProperty('--river-rim', lift / scale + 'px');
  style.setProperty('--river-step', best.width);
  style.setProperty('--turn-delta', best.height - best.width);
  style.setProperty('--discard-width', best.width + 'px');
  style.setProperty('--discard-height', best.height + 'px');
  for (const [direction, rows] of [best.horizontal, best.vertical].entries()) {
    rows.forEach(({ x1, y1, y2 }, i) => {
      style.setProperty('--river-x-' + direction + '-' + i, x1 + 'px');
      style.setProperty('--river-y-' + direction + '-' + i, y1 + 'px');
      // Paint in order of each face's bottom edge in the shared table plane.
      for (const seat of [direction, direction + 2]) {
        style.setProperty('--depth-' + seat + '-' + i, [y2, -x1, -y1, x1 + best.width][seat]);
      }
    });
    const counts = rows.map(r => r.count);
    if (counts.join() === rowCounts[direction].join()) continue;
    rowCounts[direction] = counts;
    // A browser rotation can change the breaks without another game event.
    // Keep the original tile nodes (including any animation in progress).
    for (const seat of [direction, direction + 2]) {
      const river = felt.querySelector('.river-anchor.seat-' + seat + ' .river');
      if (!river || river.children.length <= 3) continue;
      const slots = [...river.querySelectorAll('.river-slot')];
      const groups = riverRows(seat, slots);
      for (const row of [...river.children].slice(3)) row.remove();
      for (const group of groups.slice(3)) {
        const row = document.createElement('div');
        row.className = 'river-row';
        row.style.cssText = group.style;
        row.append(...group.tiles);
        river.append(row);
      }
    }
  }
  const frame = camera?.rack && frameFor(camera,w,h);
  const farScale = camera ? Number(style.getPropertyValue('--far-scale')) : 1;
  const farLength = parseFloat(style.getPropertyValue('--far-length'));
  const farHandOffset = fitFarHandOffset(request.farHandOffset, rack, farLength, farScale, frame);
  if (farHandOffset) {
    rack.farHandOffset = farHandOffset;
    style.setProperty('--far-hand-offset', farHandOffset + 'px');
  } else style.removeProperty('--far-hand-offset');
  if (camera || activeCamera) {
    activeCamera = camera;
    plans.length = 0;
    projectFarRack(felt, camera);
    for (let seat = 0; seat < 4; seat++) {
      const slots = [...felt.querySelectorAll('.river-anchor.seat-' + seat + ' .river-slot')];
      const declaration = slots.findIndex(s => s.querySelector('.mj-tile--sideways'));
      const styles = discardStyles(seat, declaration);
      slots.forEach((slot, i) => { slot.style.cssText = styles[i] ?? ''; });
    }
  }
  const farWidth = frame?.farWidth ?? farLength * farScale;
  const rackPitch = frame?.rackPitch ?? (rack.tile + 1)*farScale;
  const riverPitch = camera?.riverPitch ?? best.width;
  const reasons = [];
  if (input.policy === 'custom' && authored.plannerFailed) reasons.push('planner-failed');
  if (nativeSize) reasons.push('native-fit');
  if (authored.policy === 'overflow' && !camera?.overflow) reasons.push(planner ? 'parallel' : 'renderer-unavailable');
  if (request.rackPitch > rackPitch+.6) {
    if (rack.capacity?.cap < request.rackPitch) reasons.push('rack-cap');
    if (rack.tile < Math.floor(rack.capacity?.cap)) reasons.push('rack-span-or-tradeoff');
    if (frame && frame.U < rack.tile-.5) reasons.push('projected-clearance');
  }
  if (request.riverPitch > riverPitch+.6) {
    if (rack.wall) reasons.push('wall');
    if (rack.sides.pair || (!sanma && rack.across.pair)) reasons.push('second-tier');
    reasons.push('river-fit');
  }
  const diagnostics = Object.freeze({
    requested:input.policy ?? 'strict', effective:camera?.overflow ? 'overflow' : 'strict',
    ...(camera?.overflow && {overflow:camera.overflow}),
    targets:Object.freeze({rackPitch:request.rackPitch,riverPitch:request.riverPitch,hubY:request.hubY}),
    reasons:Object.freeze(reasons), candidates:fit.trials ?? Object.freeze([]),
    nominal:rack.tile, sideTier:rack.sides.pair, farTier:!sanma && rack.across.pair,
    sideAngle:frame ? Math.atan(frame.x/(camera.focal*camera.stretchY/Math.tan(camera.pitch)))*180/Math.PI : null,
  });
  publishGeometry(felt, {
    diagnostics,
    ...(camera?.riverOffsets && { riverOffsets:camera.riverOffsets }),
    width: w, height: h, perspective: !!camera, aboveHub: above,
    hubY: camera?.cy ?? (h + far - near + above) / 2 + parseFloat(style.getPropertyValue('--river-offset')),
    riverPitch, rackPitch,
    rackScale: frame ? frame.U / rack.tile : 1,
    farRight: rack.sanma ? null : (w + farWidth) / 2,
    ...(input.farHandOffset != null && {farHandOffset}),
    farAxis: rack.sanma ? null : rack.farAxis + (camera?.farDown ?? 0),
    sideInset: rack.axis + parseFloat(style.getPropertyValue('--rack-shift')),
  });
  lastPlanner = planner;
  lastWidth = w;
  lastHeight = h;
  lastLandscape = landscape;
  lastWall = wall;
}

const rowCounts = [[6, 6, 6, 6, 3], [6, 6, 6, 6, 3]];

export function riverRows(seat, visible) {
  const direction = seat % 2;
  const rows = [];
  let index = 0;
  for (const [i, count] of rowCounts[direction].entries()) {
    if (index >= visible.length) break;
    const key = direction + '-' + i;
    const style = '--row-depth:var(--depth-' + seat + '-' + i + ');--bank-x:var(--river-x-' + key + ');--bank-y:var(--river-y-' + key + ')';
    rows.push({ style, tiles: visible.slice(index, index + count) });
    index += count;
  }
  return rows;
}

export function prepareRivers(sanma = false) {
  const felt = globalThis.document?.getElementById('felt');
  if (!felt?.isConnected) return;
  if (felt.hasAttribute('data-sanma') !== sanma) {
    felt.toggleAttribute('data-sanma', sanma);
    lastWidth = lastHeight = undefined;
  }
  if (observed !== felt) {
    observer?.disconnect();
    rackObserver?.disconnect();
    observed = felt;
    lastWidth = lastHeight = undefined;
    observer = new ResizeObserver(() => updateLayout(felt));
    observer.observe(felt);
    observer.observe(felt.closest('#table'));
    // A new round or call replaces the felt contents without necessarily
    // changing its size. Ignore all mutations inside a rack or river.
    rackObserver = new MutationObserver(() => projectFarRack(felt, activeCamera));
    rackObserver.observe(felt, { childList: true });
  }
  updateLayout(felt);
}
