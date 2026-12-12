// Lay out opposite seats as a pair reflected through the centre of the felt.
// A slot holds a whole row of six, including room for a sideways riichi.
const ROWS = 5;
const MAIN_ROWS = 3;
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
  const stride = tileHeight + GAP;
  const start = hubDepth + edgeGap;
  const origins = roomForBanks(along, bank, pitch, hubAlong);
  const result = [];
  for (const x of origins) {
    const left = Math.ceil((-along - x - EPS) / pitch);
    const right = Math.floor((along - bank - x + EPS) / pitch);
    // Slack along the long axis can also make room for a neighbouring bank.
    for (let rowCount = ROWS; rowCount >= MAIN_ROWS; rowCount--) {
      const lastY = depth - rowCount * stride + GAP;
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

function overlap(a, b) {
  return a.x1 < b.x2 + GAP - EPS && a.x2 + GAP - EPS > b.x1 &&
    a.y1 < b.y2 + GAP - EPS && a.y2 + GAP - EPS > b.y1;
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
  const pitch = height + GAP;
  const near = hubY + edge;
  const side = hubX + edge;
  const outer = Math.max(near + MAIN_ROWS * pitch, 2 * (bank + GAP) - y);
  const start = Math.min(0, bank + GAP - y);
  const row = (x1, y1) => ({ x1, y1, x2: x1 + bank, y2: y1 + height });
  const main = (along, depth) => Array.from({ length: MAIN_ROWS }, (_, i) => row(along, depth + i * pitch));
  const horizontal = [...main(-bank / 2, near), row(-x, outer), row(-x + bank + GAP, outer)];
  const vertical = [...main(start, side), row(-y, x - height - pitch), row(-y, x - height)];

  const occupied = [{ x1: -hubX, x2: hubX, y1: -hubY, y2: hubY }, ...corners];
  for (const tileRow of [...horizontal, ...vertical.map(rotate)]) {
    for (const r of [tileRow, opposite(tileRow)]) {
      if (r.x1 < -x - EPS || r.x2 > x + EPS || r.y1 < -y - EPS || r.y2 > y + EPS ||
          occupied.some(other => overlap(other, r))) return;
      occupied.push(r);
    }
  }
  return { width, height, horizontal, vertical };
}

function pack(bounds, width) {
  const { x, y, hubX, hubY, edge, corners = [] } = bounds;
  // A sideways riichi takes exactly one tile length in the row.
  const height = Math.round(1.34 * width);
  const bank = 5 * (width + GAP) + height;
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
// reserved obstacle. This still uses all 30 slots, even on the first turn.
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
let badges;
let lastWidth;
let lastHeight;

function updateLayout(felt) {
  const w = felt.clientWidth, h = felt.clientHeight;
  if (!w || !h || (w === lastWidth && h === lastHeight)) return;
  // Read the same responsive clearances as the racks and centre panel once
  // per change of the actual felt dimensions, independent of game state.
  const probe = document.createElement('div');
  probe.className = 'ground river-measure';
  felt.append(probe);
  const [side, far, near, hubW, hubH, edge] = getComputedStyle(probe).gridTemplateColumns.split(' ').map(parseFloat);
  probe.remove();
  const badgeProbe = document.createElement('div');
  badgeProbe.style.display = 'contents';
  badgeProbe.innerHTML = badges();
  felt.append(badgeProbe);
  const box = felt.getBoundingClientRect();
  const cx = box.left + w / 2, cy = box.top + (h + far - near) / 2;
  const corners = [...badgeProbe.querySelectorAll('.nameplate, .riichi-pin')].flatMap(el => {
    const b = el.getBoundingClientRect();
    const rect = { x1: b.left - cx, y1: b.top - cy, x2: b.right - cx, y2: b.bottom - cy };
    return [rect, opposite(rect)];
  });
  badgeProbe.remove();
  const bounds = { x: w / 2 - side, y: (h - far - near) / 2, hubX: hubW / 2, hubY: hubH / 2, edge, corners };
  // Pack whole CSS pixels, including both lengths of a turned tile. Rounding
  // after packing would change which rows fit and where the gaps fall.
  const depth = Math.min(bounds.x - bounds.hubX, bounds.y - bounds.hubY) - edge;
  const maxHeight = (depth - (MAIN_ROWS - 1) * GAP) / MAIN_ROWS;
  let low = 1, high = Math.floor((maxHeight + .5) / 1.34), best;
  while (low <= high) {
    const mid = Math.floor((high + low) / 2);
    const candidate = pack(bounds, mid);
    if (candidate) { low = mid + 1; best = candidate; }
    else high = mid - 1;
  }
  if (!best) return;
  alignInnerBank(best.horizontal, best.vertical, corners, bounds.hubY + edge);
  alignInnerBank(best.vertical, best.horizontal, corners.map(rotate), bounds.hubX + edge);
  felt.style.setProperty('--discard-width', best.width + 'px');
  felt.style.setProperty('--discard-height', best.height + 'px');
  felt.style.setProperty('--river-gap', GAP + 'px');
  for (const axis of ['horizontal', 'vertical']) {
    best[axis].forEach((p, i) => {
      felt.style.setProperty(`--${axis}-x${i}`, p.x1 + 'px');
      felt.style.setProperty(`--${axis}-y${i}`, p.y1 + 'px');
    });
  }
  lastWidth = w;
  lastHeight = h;
}

export function prepareRivers(renderBadges) {
  const felt = globalThis.document?.getElementById('felt');
  if (!felt?.isConnected) return;
  if (observed !== felt) {
    observer?.disconnect();
    observed = felt;
    badges = renderBadges;
    lastWidth = lastHeight = undefined;
    observer = new ResizeObserver(() => updateLayout(felt));
    observer.observe(felt);
  }
  updateLayout(felt);
}
