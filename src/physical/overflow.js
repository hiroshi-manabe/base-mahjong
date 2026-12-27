// Each supersample records the tile groups that actually cover it. The
// extra two bits distinguish authored exceptions from the ordinary rows.
const river = 1, rack = 2, wall = 4, late = 8, upper = 16;

export function overflowOrder(policy) {
  if (policy?.front !== 'river' && policy?.front !== 'rack') return;
  const { discards = 27, kans = 4, against = ['rack','wall'], kanAgainst = ['river','wall'] } = policy;
  // A pair can be authorized by either exceptional tile. Keep physical
  // depth within a group and between every other pair. In particular,
  // approving a late discard over a rack does not hide the wall.
  const hidden = new Uint8Array(32);
  for (let mask = 0; mask < hidden.length; mask++) {
    if ((mask & late && against.includes('rack') && mask & rack) ||
        (mask & upper && kanAgainst.includes('river') && mask & river))
      hidden[mask] |= policy.front === 'river' ? rack : river;
    if ((mask & late && against.includes('wall')) ||
        (mask & upper && kanAgainst.includes('wall'))) hidden[mask] |= wall;
  }
  return {
    river: index => index >= discards ? river | late : river,
    rack: tier => tier > kans ? rack | upper : rack,
    wall, hidden, exceptions: late | upper,
  };
}
