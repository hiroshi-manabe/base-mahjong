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

// Hold the original slots through lift-off (the 3D throw clears the rack
// at .18). Switch the whole hand in one frame, without sliding any tile.
export const rackSwapAt = .22;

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

// In the solid reference the tile lifts clear before it moves sideways.
// Keep the inward component moving through both changes of direction.
export const liftAt = .18;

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

// Screen offsets from the target. The next empty slot is on the right
// from the thrower's point of view. When coming across earlier discards,
// bend toward that side early enough to clear the last visible face.
export function discardPath(seat, dx, dy, face, originWidth, dora) {
  const side = seat % 2;
  const distance = side ? dx : dy;
  const lateral = side ? dy : dx;
  const open = [1, -1, -1, 1][seat];
  const crossing = open * lateral < 0;
  const span = Math.max(face.width, face.height);
  const short = Math.min(face.width, face.height);
  const run = Math.abs(distance);
  const exit = Math.min(run * .32, originWidth * (seat ? .87 : 1.07));
  const entry = crossing ? Math.min(run * .38, span * 1.18) : 0;
  const carry = run - exit - entry;

  // One degree-six Bézier for the lateral sweep. Repeating both
  // endpoints three times leaves zero lateral velocity and acceleration
  // there. Only the middle control is free. Limit its reach in tile units
  // and give even an axially aligned throw a small, open-side bow.
  const reach = Math.abs(lateral);
  const control = crossing ? reach / 4 + Math.min(reach / 4, short * 1.5) : reach;
  const bow = Math.min(span * .29, run * .085) * Math.max(0, 1 - reach / span);
  // A late row can be only two tile lengths from the rack. Finish
  // crossing sooner there, before the last face fills the approach.
  const finish = crossing ? Math.min(1,
    .72 + .2 * Math.max(0, run / span - 2),
    .84 + .16 * (6.5 * short / reach)) : 1;
  return t => {
    if (t <= 0) return { x: dx, y: dy };
    if (t >= 1) return { x: 0, y: 0 };
    const u = Math.max(0, Math.min(1, (t - liftAt) / (finish - liftAt)));
    const v = 1 - u;
    const arc = (4 * u * v)**3;
    const across = lateral * v**4 * (1 + 4*u + 10*u*u)
      + open * (control * 20/64 + bow) * arc;
    // Keep moving inward as the sweep turns. Reserve more of the inward
    // travel for landing when crossing the occupied end of the row.
    const remaining = exit * (1 - glide(t / .32, .45))
      + carry * (1 - glide(t, .16) + (crossing ? .07 : -.135) * arc)
      + entry * glide((1 - t) / .44, dora ? .33 : .46);
    const normal = Math.sign(distance) * remaining;
    return side ? { x: normal, y: across } : { x: across, y: normal };
  };
}
