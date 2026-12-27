// All rack centres are fixed in table space before the deal. Invert the
// table camera at felt height. The side lanes are bounded at BOTH ends,
// since a short lens magnifies the near end much more than the far end.
export function rackFrame(layout, model) {
  const { rack, pitch, wall } = layout;
  const { scale, camera, A, H } = model;
  const { f, zOrigin, stretchY, cy, cx } = camera;
  const c = Math.sin(pitch), s = Math.cos(pitch);
  function worldY(py, z = 0) {
    const y = (py - cy) / stretchY;
    return (y*f + (z-zOrigin)*(c*f - s*y)) / (s*f + c*y);
  }
  const middle = scale*rack.center;
  const sideEdge = scale*(rack.axis + rack.shift);
  const left = (cx - sideEdge)*(1-(c*worldY(middle)+s*(-zOrigin))/f);
  const farLine = (rack.farAxis + layout.farDown)*scale;
  const halfLength = rack.sides.length/(2*rack.tile);
  const halfAcross = rack.across.length/(2*rack.tile);
  const nominal = rack.tile*scale;
  const reach = (rack.sides.pair ? 1.5*A + 2/rack.tile : 2 - A/2);
  // Reserve the full span of a four-kan rack. Never fit to its occupants.
  const half = rack.sides.length * (rack.wall?.deep ? .425 : .44) * scale;
  const top = Math.max(4*scale, middle - half - A*nominal*c);
  const bottom = Math.min(H-5*scale, middle + half);
  const plane = worldY(farLine);
  let U = nominal;
  const farReach = rack.across.pair ? 1.5*A + 2/rack.tile : 2 - A/2;
  const target = rack.preferences?.rackPitch;
  // Invert the requested pitch at the centre of the upright backs.
  // All three racks still use the SAME world-space short edge.
  if (target != null && !rack.sanma) {
    const u = target * scale;
    U = Math.min(U, u * (f - c*plane + s*zOrigin) / (f + s*A*u/2));
  }
  if (wall) {
    const single = !rack.north && layout.overflow?.kanAgainst.includes('wall');
    U = Math.min(U, (left-(17+A)*wall.unit*scale/2-4*scale)/(single ? 2 - A/2 : reach));
    if (!rack.sanma) U = Math.min(U, (wall.y*scale-plane-3*scale)/(single ? 2 - A/2 : farReach));
  }
  let afterFar;
  if (!wall && rack.preferences && !rack.sanma) {
    // Extending the far and side lanes at once can put the ends of
    // their four-kan formations in the same corner. Separate the full
    // lanes in the table plane before fitting the first concealed tile.
    if (worldY(top) < plane + farReach*U) {
      const beside = (left-4*scale)/(halfAcross+reach);
      if (rack.preferences.priority && beside < U) {
        // A side rack may instead start below the entire opposite row.
        // Project the furthest possible foot then invert at crown height.
        // Neither bound depends on an opponent's current calls.
        const room = size => {
          const end = plane + farReach*size;
          const foot = cy + stretchY*(s*end+c*zOrigin)*f/(f-c*end+s*zOrigin);
          return worldY(foot+3*scale,size*A);
        };
        let low=0, high=U;
        for (let i=0; i<16; i++) {
          const mid=(low+high)/2;
          if (room(mid)+2*halfLength*mid <= worldY(bottom)) low=mid;
          else high=mid;
        }
        if (low>beside) { afterFar=room; U=low; }
        else U=beside;
      } else U = Math.min(U,beside);
    }
  }
  // Preserve clearance for the highest crown and the lower corners
  // throughout a reveal. Solve for the shared short edge once.
  for (let n=0; n<4; n++) {
    U = Math.min(U, (worldY(bottom) - worldY(top, U*A))/(2*halfLength));
    if (!rack.sanma) U = Math.min(U, (plane-worldY(4*scale, U*A))/(A/2),
      rack.farSpan*scale*(1-(c*(plane+U*farReach)+s*(U*A-zOrigin))/f)/(2*halfAcross));
  }
  U = Math.max(.5*nominal,U);
  const middleY = (worldY(bottom) + worldY(top, U*A))/2;
  const y = afterFar ? Math.max(middleY,afterFar(U)+halfLength*U) : middleY;
  const rackPitch = rack.sanma ? U : U * f/(f - c*plane - s*(U*A/2-zOrigin));
  const farWidth = U * 2 * halfAcross * f / (f - c*(plane+U*farReach) - s*(U*A-zOrigin));
  return { U, x:left, y, far:plane, halfLength, halfAcross, rackPitch, farWidth };
}
