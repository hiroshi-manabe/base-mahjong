import { discardMotion, dropHeights } from './discard-motion.js';

// Immediately after chi/pon the player has the same tile count as after
// a replacement draw, but has no draw slot to exclude from a hand discard.
export function hasOpponentDraw({ event, turn }, player) {
  if (event?.type === 'dora')
    return turn === player.id && player.concealedCount === 14 - 3 * player.melds.length;
  return event?.player === player.id && ['draw', 'tsumo'].includes(event.type);
}

// Selection is a display decision. Do not consume game RNG or use private
// hand data to choose a public animation. The same public history produces
// the same choice after a checkpoint replay, independently of frame rate.
export function discardSlot(state, count, mode = 'random') {
  const {event, players, roundWind, handNumber, honba, dora} = state;
  const middle = Math.floor(count / 2);
  if (mode === 'center') return middle;
  if (mode === 'actual') {
    const i = event.handIndex;
    return Number.isInteger(i) && i >= 0 && i < count ? i : middle;
  }
  const seed = [roundWind, handNumber, honba, dora, event.player,
    ...players.map(p => p.discards.map(d => d.tile).join(''))].join('/');
  let hash = 2166136261;
  for (const c of seed) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return ((hash ^ (hash >>> 16)) >>> 0) % count;
}

// Match retained copies in display order. A kept draw is inserted only
// after the original standing copies have been matched, including red fives.
export function retainedSlots(before, index, after) {
  const result = [];
  for (const [i, code] of before.entries()) {
    if (i === index) continue;
    const j = after.findIndex((value, k) => value === code && result[k] == null);
    if (j >= 0) result[j] = i;
  }
  return result;
}

// The physical rack and the DOM have different coordinate systems. Retain
// the preceding solid poses only for the lifetime of their visible slots.
export const standingPoses = new WeakMap();

// Integral of a smoothstep speed ramp. Position, velocity and
// acceleration meet continuously at the ends and the cruise section.
export function glide(t, ramp = .35) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const u = Math.min(t, 1 - t);
  const q = u / ramp;
  const s = (u < ramp ? ramp * q**3 * (1 - q/2) : u - ramp/2) / (1 - ramp);
  return t <= .5 ? s : 1 - s;
}

// The DOM anchors are the standing crown and the laid face. In the 3D
// study the centre rises from 14 mm to 2.34 widths (21 mm each). Express
// that change in 16 mm thicknesses, relative to the straight chord between
// anchors. A clipped rack can limit the initial rise, never the final drop.
export function discardPath(dx, dy, rim, headroom = Infinity) {
  const rise = Math.min((2.34*21 - 14)/16, Math.max(0, headroom) / rim.y);
  return t => {
    const { carry, lift, tip, lower } = discardMotion(t);
    const height = rise*(lift - carry) + dropHeights*(carry - lower);
    const groundX = dx*(1 - carry), groundY = dy*(1 - carry);
    return { x:groundX - rim.x*height, y:groundY - rim.y*height, groundX, groundY, height, tip };
  };
}
