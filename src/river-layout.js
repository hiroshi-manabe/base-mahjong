// Lay out opposite seats as a pair reflected through the centre of the felt.
// A slot holds a whole row of six, including room for a sideways riichi.
// Same face and side projection as a laid opponent tile. The whole
// plane rises half a rim so the outer bounds stay symmetric.
const ANGLE = 24 * Math.PI / 180;
const SCALE = Math.cos(ANGLE);
const LIFT = .72 * Math.sin(ANGLE);
const ROWS = 5;
const MAIN_ROWS = 3;
// Clearance between separate banks only. Within a bank tile faces touch.
const GAP = 1;
const BANK_GAP = 3 * GAP;
const EPS = 0.0001;

function roomForBanks(halfLength, bank, pitch, hubHalf) {
  // Include positions flush with either board edge or with the score panel.
  // All candidate origins keep the first bank beside the panel.
  const origins = [-hubHalf, -bank / 2, hubHalf - bank];
  for (let i = -4; i <= 4; i++) {
    origins.push(-halfLength + i * pitch, halfLength - bank + i * pitch);
  }
  return [...new Set(origins.filter(x => x < 0 && x + bank > 0 && x >= -halfLength - EPS && x + bank <= halfLength + EPS))];
}

function order(a, b) {
  // Fill one continuation at a time, in the same direction as the main rows.
  return Math.abs(a.col) - Math.abs(b.col) || b.col - a.col || a.row - b.row;
}

function configurations(along, depth, hubAlong, hubDepth, bank, tileHeight, edgeGap, corners) {
  const pitch = bank + BANK_GAP;
  const stride = tileHeight;
  const start = hubDepth + edgeGap;
  const origins = roomForBanks(along, bank, pitch, hubAlong);
  const result = [];
  for (const x of origins) {
    const left = Math.ceil((-along - x - EPS) / pitch);
    const right = Math.floor((along - bank - x + EPS) / pitch);
    // Slack along the long axis can also make room for a neighbouring bank.
    for (let rowCount = ROWS; rowCount >= MAIN_ROWS; rowCount--) {
      const lastY = depth - rowCount * stride;
      if (lastY < 0 || (right - left + 1) * rowCount < ROWS) continue;
      for (const y of new Set([start, lastY, Math.max(0, start - stride), Math.max(0, start - 2 * stride)])) {
        if (y > lastY + EPS) continue;
        const slots = [];
        for (let col = left; col <= right; col++) {
          for (let row = 0; row < rowCount; row++) {
            const x1 = x + pitch * col, y1 = y + stride * row;
            if (y1 < start - EPS && x1 + bank > -hubAlong - edgeGap && x1 < hubAlong + edgeGap) continue;
            const slot = { col, row, x1, y1, x2: x1 + bank, y2: y1 + tileHeight };
            if (!corners.some(rect => overlap(slot, rect))) slots.push(slot);
          }
        }
        slots.sort(order);
        if (slots.length < ROWS) continue;
        const first = slots[0];
        result.push({ slots, penalty: Math.abs(first.x1 + hubAlong) * .2 + Math.abs(first.y1 - hubDepth) });
      }
      // With the same starting edge a configuration with more rows subsumes
      // all shallower ones, but a flush outer edge can differ for each count.
    }
  }
  return result.sort((a, b) => a.penalty - b.penalty);
}

function overlap(a, b, clearance = GAP) {
  return a.x1 < b.x2 + clearance - EPS && a.x2 + clearance - EPS > b.x1 &&
    a.y1 < b.y2 + clearance - EPS && a.y2 + clearance - EPS > b.y1;
}

function opposite(r) {
  return { x1: -r.x2, x2: -r.x1, y1: -r.y2, y2: -r.y1 };
}

function rotate(r) {
  return { x1: r.y1, x2: r.y2, y1: -r.x2, y2: -r.x1 };
}

function intersectsVertical(h, v) {
  // The right river rotates -90 degrees, and the left river mirrors it.
  return (h.x1 < v.y2 + GAP && h.x2 + GAP > v.y1 &&
    h.y1 < -v.x1 + GAP && h.y2 + GAP > -v.x2) ||
    (h.x1 < -v.y1 + GAP && h.x2 + GAP > -v.y2 &&
    h.y1 < v.x2 + GAP && h.y2 + GAP > v.x1);
}

function firstFive(slots, allowed) {
  // A perpendicular river may have removed a slot in the middle. Require
  // three consecutive rows at the same origin *after* rejecting collisions.
  const remaining = slots.filter(allowed);
  if (remaining.length < ROWS) return;
  const chosen = remaining.splice(0, MAIN_ROWS);
  if (chosen.some((slot, i) => slot.col !== 0 || slot.row !== chosen[0].row + i)) return;
  // Only the 19th and later visible tiles may continue to one side.
  while (chosen.length < ROWS) {
    const next = remaining.findIndex(slot => chosen.some(other =>
      Math.abs(slot.row - other.row) + Math.abs(slot.col - other.col) === 1));
    if (next < 0) return;
    chosen.push(remaining.splice(next, 1)[0]);
  }
  return chosen;
}

// On nearly square tables the corners can hold the two overflow rows.
// Keep all four main rectangles intact and stagger only the overflow.
function cornerBanks({ x, y, hubX, hubY, edge, corners = [] }, width, bank, height) {
  const pitch = height;
  const near = hubY + edge;
  const side = hubX + edge;
  const outer = Math.max(near + MAIN_ROWS * pitch, 2 * (bank + GAP) - y);
  const start = Math.min(0, bank + GAP - y);
  const row = (x1, y1) => ({ x1, y1, x2: x1 + bank, y2: y1 + height });
  const main = (along, depth) => Array.from({ length: MAIN_ROWS }, (_, i) => row(along, depth + i * pitch));
  const vertical = [...main(start, side), row(-y, x - height - pitch), row(-y, x - height)];
  function fits(horizontal, sides = vertical) {
    const occupied = [{ x1: -hubX, x2: hubX, y1: -hubY, y2: hubY }, ...corners];
    for (const tileRow of [...horizontal, ...sides.map(rotate)]) {
      for (const r of [tileRow, opposite(tileRow)]) {
        if (r.x1 < -x - EPS || r.x2 > x + EPS || r.y1 < -y - EPS || r.y2 > y + EPS ||
            occupied.some((other, i) => overlap(other, r, i <= corners.length ? GAP : 0))) return false;
        occupied.push(r);
      }
    }
    return true;
  }

  // Put the full six-tile continuation outside. The inner column
  // needs just 25–27, anchored at the end closest to the side river.
  const origin = Math.min(-bank / 2, x - height - bank - 3 * width);
  const horizontalRun = main(origin, near);
  const strip = { ...row(origin, outer), x2: origin + bank + 3 * width };
  const inner = vertical[3];
  const short = { ...inner, x1: inner.x2 - (2 * width + height) };
  if (fits([...horizontalRun, strip], [...vertical.slice(0, 3), vertical[4], short])) {
    horizontalRun.push(row(origin, outer), row(origin + bank, outer));
    return { width, height, horizontal: horizontalRun,
      vertical: [...vertical.slice(0, 3), vertical[4], inner], run: 9 };
  }
  const horizontal = [...main(-bank / 2, near), row(-x + bank + GAP, outer), row(-x, outer)];
  if (fits(horizontal)) return { width, height, horizontal, vertical };
}

function project(bounds, width) {
  const half = width * LIFT / 2;
  return { ...bounds, y: (bounds.y - half) / SCALE, hubY: (bounds.hubY + half) / SCALE,
    corners: bounds.corners.map(r => ({ ...r, y1: (r.y1 - half) / SCALE, y2: (r.y2 + half) / SCALE })) };
}

function pack(space, width) {
  const bounds = project(space, width);
  const { x, y, hubX, hubY, edge, corners = [] } = bounds;
  // A sideways riichi takes exactly one tile length in the row.
  const height = Math.round(1.34 * width);
  const bank = 5 * width + height;
  const horizontal = configurations(x, y, hubX, hubY, bank, height, edge, corners);
  const vertical = configurations(y, x, hubY, hubX, bank, height, edge, corners.map(rotate));
  if (!horizontal.length || !vertical.length) return cornerBanks(bounds, width, bank, height);
  let best;
  // Try both placements first: the scarce direction gets first use of its
  // available slots, and the perpendicular rivers fill around those slots.
  for (const swap of [false, true]) {
    const first = swap ? vertical : horizontal;
    const second = swap ? horizontal : vertical;
    for (const a of first) {
      if (best && a.penalty + second[0].penalty >= best.penalty) break;
      const aRows = firstFive(a.slots, () => true);
      if (!aRows) continue;
      for (const b of second) {
        const penalty = a.penalty + b.penalty;
        if (best && penalty >= best.penalty) break;
        const bRows = firstFive(b.slots, bSlot =>
          aRows.every(aSlot => !(swap ? intersectsVertical(bSlot, aSlot) : intersectsVertical(aSlot, bSlot))));
        if (bRows) best = { width, height, horizontal: swap ? bRows : aRows, vertical: swap ? aRows : bRows, penalty };
      }
    }
  }
  return best || cornerBanks(bounds, width, bank, height);
}

// A continuation column can force the grid against the outer edge. Slide
// the main column back towards the scores as a unit, stopping at the first
// reserved obstacle. This still uses all 27 slots, even on the first turn.
function alignInnerBank(rows, perpendicular, corners, start) {
  if (rows[0].col !== 0 || rows[0].y1 <= start) return;
  const bank = rows.filter(row => row.col === 0);
  const cross = perpendicular.map(rotate);
  let shift = bank[0].y1 - start;
  for (const obstacle of [...cross, ...cross.map(opposite), ...corners]) {
    if (obstacle.x1 >= bank[0].x2 + GAP || obstacle.x2 + GAP <= bank[0].x1) continue;
    for (const row of bank) {
      if (obstacle.y2 <= row.y1) shift = Math.min(shift, row.y1 - obstacle.y2 - GAP);
    }
  }
  if (shift <= EPS) return;
  for (const row of bank) {
    row.y1 -= shift;
    row.y2 -= shift;
  }
}

let observed;
let observer;
let lastWidth;
let lastHeight;

// Opponents always put the called tile of a direct kan above three tiles.
// A pon or added kan takes more space. Only the concealed kan can be wider.
function rackPlan(width, room, angled) {
  const long = Math.round(1.34 * width);
  const draw = Math.round(.23 * width);
  const seam = Math.max(1, Math.round(.12 * width));
  // The right-hand standing tiles project towards the first open group.
  const first = angled ? Math.ceil(.55 * long) : 1;
  const hand = 2 * width + 1 + draw;
  const fourClosed = hand + 4 * (4 * width);
  const foldClosed = fourClosed + first + 3 > room;
  const base = foldClosed ? hand + 4 * (2 * width + long) : fourClosed;
  const gap = Math.min(seam, Math.floor((room - base - first) / 3));
  if (gap < 1 || 14 * width + 13 + draw > room) return;
  const start = Math.min(Math.floor(room) - base - 3 * gap, Math.round(width * (angled ? .85 : .5)));
  return { foldClosed, gap, start, length: base + start + 3 * gap };
}

function planRacks(cap, span, farSpan, layout) {
  const angled = layout === 'diagonal';
  for (let w = Math.floor(cap); w > 0; w--) {
    const sides = rackPlan(w, span, angled);
    const across = rackPlan(w, farSpan, false);
    if (sides && across) return { tile: w, sides, across };
  }
}

// Measure empty rack limits, never the current tiles. Both side seats
// share the same span, but the opposite seat can be the tighter one.
function measureTable(felt) {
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
  const ground = getComputedStyle(probe);
  const frameWidth = parseFloat(ground.getPropertyValue('--frame-width'));
  const layout = ground.getPropertyValue('--rack-layout').trim() || 'wide';
  const css = getComputedStyle(hand);
  const limits = el => getComputedStyle(el).gridTemplateColumns.split(' ').map(parseFloat);
  const [cap, span] = limits(rack);
  const [farCap, farSpan] = limits(across);
  const plan = planRacks(Math.min(cap, farCap), span, farSpan, layout);
  if (plan) {
    felt.style.setProperty('--opponent-width', plan.tile + 'px');
    felt.toggleAttribute('data-fold-closed-across', plan.across.foldClosed);
    felt.toggleAttribute('data-fold-closed-sides', plan.sides.foldClosed);
  }
  const [side, far, near, hubW, hubH, edge] = limits(probe);
  const pitch = parseFloat(css.getPropertyValue('--pitch')) * Math.PI / 180;
  const axis = rack.offsetLeft, center = rack.offsetTop, farAxis = across.offsetTop;
  probe.remove();
  rack.remove();
  across.remove();
  if (!plan) return;
  const { tile, sides, across: top } = plan;
  const long = Math.round(1.34 * tile);
  // A compact direct kan reaches one short edge past a laid tile.
  const depth = long + tile;
  let margin = side, scale = 1, origin = axis;
  if (layout === 'compact') {
    // Retain the existing allowance for a foreshortened kan at a 24° pitch.
    // Moving only the axis would shrink the rivers. Fit the whole rack
    // between 1px of felt inside the frame and 0.5px before the river.
    margin = Math.max(side, depth * .89 + 1);
    const outside = frameWidth + 1;
    scale = Math.min(1, (margin - outside - .5) / depth);
    origin = outside + scale * long / 2;
  }
  const reach = scale * (depth - long / 2);
  if (layout !== 'compact' && layout !== 'diagonal') margin = Math.max(side, origin + reach + .5);
  const length = Math.max(sides.length, 14 * tile + 13 + Math.round(.23 * tile));
  // Reserve the called tile's reach toward the viewer from the deal.
  const farDepth = depth - long / 2;
  const extra = Math.max(0, Math.ceil(farAxis + farDepth * SCALE + 1 - far));
  felt.style.setProperty('--far-extra', extra + 'px');
  return { side: margin, far: far + extra, near, hubW, hubH, edge, tile, length, pitch, layout, axis: origin, center,
    sides, across: top, scale, reach };
}

function largestRivers(bounds) {
  // Pack whole CSS pixels, including both lengths of a turned tile. Rounding
  // after packing would change which rows fit and where the gaps fall.
  const depth = Math.min(bounds.x - bounds.hubX, (bounds.y - bounds.hubY) / SCALE) - bounds.edge;
  const maxHeight = depth / MAIN_ROWS;
  let low = 1, high = Math.floor((maxHeight + .5) / 1.34), best;
  while (low <= high) {
    const mid = Math.floor((high + low) / 2);
    const candidate = pack(bounds, mid);
    if (candidate) { low = mid + 1; best = candidate; }
    else high = mid - 1;
  }
  return best;
}

function placeSeats(felt, bounds, best, rack) {
  const w = felt.clientWidth, h = felt.clientHeight;
  const { side, far, tile, length, pitch, layout, axis, center } = rack;
  const inset = Math.round(Math.min(16, Math.max(5, w * .01)));
  const width = Math.round(Math.max(44, Math.min(.072 * w, .14 * h, 94)));
  const height = Math.round(Math.min(width * 2.8, h * .48, 208));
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
  felt.removeAttribute('data-far-inset');
  field.setProperty('--river-offset', '0px');
  // Keep the maximum discard size as a hard constraint. A different
  // arrangement of the five banks at that same size is acceptable.
  function reserve(next) {
    const solution = pack(next, best.width);
    if (!solution) return false;
    Object.assign(bounds, next);
    best = solution;
    return true;
  }
  // The wide, slanted racks already reserve a dedicated outside lane.
  if (layout === 'diagonal') {
    place('middle', inset, center - height / 2, width, height);
    return best;
  }

  // Project the longest row including seams and draw gap onto the felt.
  // The crown of a standing back projects past the row.
  const half = Math.ceil(length * Math.cos(pitch) / 2);
  const top = Math.floor(center - half - Math.round(1.34 * tile) * Math.sin(pitch));
  // Very short landscape tables have their dora beside the left hand.
  // Keep those racks fixed and use the gap on their inner side.
  if (layout === 'short') {
    for (const slim of [Math.min(42, Math.floor(.12 * h)), 28, 24]) {
      if (reserve({ ...bounds, x: bounds.x - slim - 2 })) {
        place('middle', Math.ceil(side), center - 1.5 * slim, slim, slim * 3);
        return best;
      }
    }
    felt.dataset.seatStrip = 'landscape';
    place('upper', Math.ceil(side), Math.floor(far) - 18, Math.floor(.25 * w - side), 16);
    return best;
  }

  // Leave the far rack's full span clear. When it shares the top edge
  // with the dora, we can also use the existing outside margin as-is.
  const sharedTop = layout === 'wide';
  const spare = h - center - half - 6;
  const down = sharedTop ? 0 : Math.max(0, Math.ceil(far + 2 - top));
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
  if (layout === 'stacked' && down <= spare) {
    const slim = Math.floor(axis - 5 - .67 * tile - 2);
    const clearance = Math.max(side, axis + rack.reach + 3);
    if (slim >= 38 && reserve({ ...bounds, x: w / 2 - clearance })) {
      const cardHeight = Math.min(height, Math.round(2.8 * slim));
      place('middle', 5, center + down - cardHeight / 2, slim, cardHeight, 0, down);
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
    // Tall phones can place the opposite portrait directly under its hand.
    if (layout === 'compact' && y - far >= 63) {
      const across = { x1: -59, x2: 122, y1: -bounds.y, y2: -bounds.y + 59 };
      if (reserve({ ...bounds, corners: [...bounds.corners, across, opposite(across)] }))
        felt.setAttribute('data-far-inset', '');
    }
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

function updateLayout(felt) {
  const w = felt.clientWidth, h = felt.clientHeight;
  if (!w || !h || (w === lastWidth && h === lastHeight)) return;
  felt.removeAttribute('data-seat-strip');
  const rack = measureTable(felt);
  if (!rack) return;
  for (const key of ['sides', 'across']) {
    const { start, gap } = rack[key];
    felt.style.setProperty('--' + key + '-start', start + 'px');
    felt.style.setProperty('--' + key + '-gap', gap + 'px');
  }
  felt.style.setProperty('--side-scale', rack.scale);
  felt.style.setProperty('--rack-axis', rack.axis + 'px');
  const { side, far, near, hubW, hubH, edge } = rack;
  const bounds = { x: w / 2 - side, y: (h - far - near) / 2, hubX: hubW / 2, hubY: hubH / 2, edge, corners: [] };
  let largest = largestRivers(bounds);
  if (!largest) return;
  // On wide tables aim for roughly 80–85% without sacrificing more
  // than a tenth of the river width or reducing small phone faces.
  if (rack.layout === 'diagonal' && largest.width > 30 && rack.tile < .8 * largest.width) {
    const target = Math.max(30, Math.ceil(.9 * largest.width), Math.round(rack.tile / .83));
    largest = pack(bounds, target) ?? largest;
  }
  const best = placeSeats(felt, bounds, largest, rack);
  if (best.run) felt.dataset.joinedRiver = best.run;
  else felt.removeAttribute('data-joined-river');
  const { corners, hubY } = project(bounds, best.width);
  alignInnerBank(best.horizontal, best.vertical, corners, hubY + edge);
  alignInnerBank(best.vertical, best.horizontal, corners.map(rotate), bounds.hubX + edge);
  const style = felt.style;
  style.setProperty('--river-scale', SCALE);
  style.setProperty('--river-lift', best.width * LIFT + 'px');
  style.setProperty('--river-rim', best.width * LIFT / SCALE + 'px');
  style.setProperty('--river-step', best.width);
  style.setProperty('--turn-delta', best.height - best.width);
  for (let i = 0; i < ROWS; i++) {
    // Populate a displaced continuation from the end closest to the
    // previous rows. Never use the current discard count for positioning.
    const hRow = best.horizontal[i], vRow = best.vertical[i];
    const reverseH = i >= MAIN_ROWS && hRow.x2 <= best.horizontal[0].x2 - best.width;
    const reverseV = i >= MAIN_ROWS && vRow.x2 <= best.vertical[0].x2 - best.width;
    const y = hRow.y1, x = reverseV ? vRow.x2 - best.width : vRow.x1;
    if (i >= MAIN_ROWS) {
      const flows = ['row', 'column-reverse', 'row-reverse', 'column'];
      if (reverseH) [flows[0], flows[2]] = [flows[2], flows[0]];
      if (reverseV) [flows[1], flows[3]] = [flows[3], flows[1]];
      flows.forEach((flow, seat) => style.setProperty('--flow-' + seat + '-' + i, flow));
      style.setProperty('--vertical-step-' + i, reverseV ? -1 : 1);
    }
    [y + best.height, -x, -y, x + best.width].forEach((depth, seat) =>
      style.setProperty('--depth-' + seat + '-' + i, depth));
  }
  felt.style.setProperty('--discard-width', best.width + 'px');
  felt.style.setProperty('--discard-height', best.height + 'px');
  for (const axis of ['horizontal', 'vertical']) {
    best[axis].forEach((p, i) => {
      felt.style.setProperty(`--${axis}-x${i}`, p.x1 + 'px');
      felt.style.setProperty(`--${axis}-y${i}`, p.y1 + 'px');
    });
  }
  lastWidth = w;
  lastHeight = h;
}

export function prepareRivers() {
  const felt = globalThis.document?.getElementById('felt');
  if (!felt?.isConnected) return;
  if (observed !== felt) {
    observer?.disconnect();
    observed = felt;
    lastWidth = lastHeight = undefined;
    observer = new ResizeObserver(() => updateLayout(felt));
    observer.observe(felt);
  }
  updateLayout(felt);
}
