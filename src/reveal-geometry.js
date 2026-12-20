// Coordinates in tile widths. x runs along the rack, y towards the owner,
// z above the felt. Both the offline tracer and browser use these poses.
export const steps = 24;
export const views = ['player', 'far', 'side', 'desktopPlayer', 'desktopFar', 'desktopSide'];
export const cell = 2.5;

// Invert the reference tip's angular progress (.42t + .58t²). Keep the
// first 165 ms, then stretch the last 55 ms to 100 ms without a pause.
export function revealTime(step) {
  if (step === steps) return 265;
  const t = (Math.sqrt(.42 ** 2 + 2.32 * step / steps) - .42) / 1.16;
  const ms = 220 * t;
  return ms + 45 * (Math.max(0, ms - 165) / 55) ** 2;
}

export function pose(view, down, step, drop = 0) {
  const desktop = view.startsWith('desktop');
  const player = view === 'player' || view === 'desktopPlayer';
  const side = view === 'side' || view === 'desktopSide';
  const depth = desktop && !player ? 16.5 / 21 : .72;
  const radius = .066;
  const length = 1.34;
  const t = step / steps;
  const angle = (down ? -1 : 1) * t * Math.PI / 2;
  const c = Math.cos(angle), s = Math.sin(angle);
  // Rotate in place. The rounded corner in contact with the felt moves
  // along it, while the centre rises just enough to keep the body clear.
  const height = length / 2 - radius, half = depth / 2 - radius;
  const cy = 0;
  const cz = radius + c * height + Math.abs(s) * half;

  const from = 20 * Math.PI / 180, to = 52 * Math.PI / 180;
  const pitch = from + (to - from) * (down ? t ** 2.5 : t);
  const y = player ? Math.sin(pitch) : 1;
  const z = player ? -Math.cos(pitch) : side ? (desktop ? .244 : 0) : desktop ? .53 : .445;
  const lift = side ? (desktop ? .438 : .445) : 0;
  // Reconcile the two fixed rack slots during the tip. The player's
  // camera follows the centre, including any extra touch-target height.
  const offset = (length - depth) / 2;
  const standing = view === 'desktopFar' ? -offset : view === 'desktopSide' ? 0 : offset;
  let center = player ? drop * (1 - t * t * (3 - 2 * t)) : standing * (1 - Math.abs(s)) + cz * z;
  if (view === 'side') {
    // The straight side racks can sit flush against the outer rail.
    const reach = radius + height * Math.abs(s) + half * c;
    center = Math.min(center, length / 2 + .015 - reach);
  }
  const face = center + depth / 2 * (c * y + s * z);
  const scale = s * y - c * z;
  return { length, depth, radius, c, s, cy, cz, y, z, lift, center,
    face, scale, skew: -lift * c, dx: lift * (cz + s * depth / 2) };
}
