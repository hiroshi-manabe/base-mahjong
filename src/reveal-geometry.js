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
  // In the player's separate panel the camera goes from a frontal view
  // to the 38-degree rack view. A face-down turn finishes edge-on first.
  const start = desktop ? 20 : -15;
  const end = down ? 20 + 32 * Math.max(0, step - steps) / settle : 52;
  const pitch = (start + (end - start) * t) * Math.PI / 180;
  const y = player ? Math.sin(pitch) : 1;
  const z = player ? -Math.cos(pitch) : side ? (desktop ? .244 : 0) : desktop ? .53 : .445;
  const lift = side ? (desktop ? .438 : .445) : 0;
  // Rotate about the centre of the lower fillet. The tangent to the
  // felt stays at z=0, including between the two flat resting poses.
  const height = length / 2 - radius, half = depth / 2 - radius;
  const cy = -s * height + c * sign * half;
  const cz = radius + c * height + s * sign * half;
  const center = cy * y + cz * z;
  const face = center + depth / 2 * (c * y + s * z);
  const scale = s * y - c * z;
  return { length, depth, radius, c, s, cy, cz, y, z, lift, center,
    face, scale, skew: -lift * c, dx: lift * (cz + s * depth / 2) };
}
