// Coordinates in tile widths. x runs along the rack, y towards the owner,
// z above the felt. Both the offline tracer and browser use these poses.
export const steps = 24;
export const settle = 5;
export const views = ['player', 'far', 'side', 'desktopPlayer', 'desktopFar', 'desktopSide'];
export const cell = 2.5;

export function pose(view, down, step) {
  const desktop = view.startsWith('desktop');
  const player = view === 'player' || view === 'desktopPlayer';
  const side = view === 'side' || view === 'desktopSide';
  const depth = desktop && !player ? 16.5 / 21 : .72;
  const radius = .066;
  const length = 1.34;
  const sign = down ? -1 : 1;
  const t = Math.min(1, step / steps);
  const angle = sign * t * Math.PI / 2;
  const c = Math.cos(angle), s = Math.sin(angle);
  // The separate player panel has two framing constraints. Orbit a
  // stationary point in the scene, finishing at contact, never afterwards.
  const from = 20 * Math.PI / 180, to = 52 * Math.PI / 180;
  const pitch = from + (to - from) * (down ? t ** 2.5 : t);
  const y = player ? Math.sin(pitch) : 1;
  const z = player ? -Math.cos(pitch) : side ? (desktop ? .244 : 0) : desktop ? .53 : .445;
  const lift = side ? (desktop ? .438 : .445) : 0;
  // Rotate about the centre of the lower fillet. The tangent to the
  // felt stays at z=0, including between the two flat resting poses.
  const height = length / 2 - radius, half = depth / 2 - radius;
  const cy = -s * height + c * sign * half;
  const cz = radius + c * height + s * sign * half;
  // Choose the fixed world-space camera target whose projection passes
  // through the tile centre in both endpoint poses. Project it on the
  // same screen axis as the tile. The contact axis stays fixed in 3D.
  const standing = sign * half * Math.sin(from) - length / 2 * Math.cos(from);
  const resting = -sign * height * Math.sin(to) - depth / 2 * Math.cos(to);
  const target = player ? (standing * Math.sin(to - pitch) +
    resting * Math.sin(pitch - from)) / Math.sin(to - from) : 0;
  const center = cy * y + cz * z - target;
  const face = center + depth / 2 * (c * y + s * z);
  const scale = s * y - c * z;
  return { length, depth, radius, c, s, cy, cz, y, z, lift, target, center,
    face, scale, skew: -lift * c, dx: lift * (cz + s * depth / 2) };
}
