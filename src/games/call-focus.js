// A response contains the whole meld. Omit the incoming tile by position
// (even on a pon) and keep red and ordinary fives distinct.
function heldTiles({ tiles, calledIndex }) {
  if (!Array.isArray(tiles) || !Number.isInteger(calledIndex) || calledIndex < 0 || !tiles[calledIndex]) return null;
  return tiles.filter((_, i) => i !== calledIndex);
}

export function callFocusTiles(actions, picker) {
  if (!actions.some(a => a.type === 'pass')) return null;
  if (!picker && actions.some(a => a.type === 'ron')) return null;
  const eligible = new Set();
  for (const action of actions) {
    const { type } = action;
    if (picker && type !== picker) continue;
    if (!['chi', 'pon', 'kan'].includes(type)) continue;
    const tiles = heldTiles(action);
    if (!tiles) return null;
    for (const code of tiles) eligible.add(code);
  }
  return eligible.size ? eligible : null;
}

// Index the referee's choices by visible hand slot. Several copies may
// complete the same action, but one physical tile cannot be used twice.
export function handCallOptions(hand, actions, picker, mode, first = null) {
  if (mode !== 'hand' && mode !== 'both') return null;
  if (picker !== 'chi' && picker !== 'pon') return null;
  const variants = actions.filter(a => a.type === picker);
  if (variants.length < 2 || !actions.some(a => a.type === 'pass')) return null;

  const slots = new Map();
  const matching = new Set();
  for (const action of variants) {
    const pair = heldTiles(action);
    // Keep the button picker available if a hand cannot express every choice.
    if (pair?.length !== 2) return null;
    let available = false;
    for (const [index, code] of hand.entries()) {
      const side = pair.indexOf(code);
      if (side < 0) continue;
      const other = pair[1 - side];
      const partner = hand.findIndex((tile, i) => i !== index && tile === other);
      if (partner < 0) continue;
      available = true;
      if (first !== null && (index === first || hand[first] !== other)) continue;
      matching.add(action);
      // An empty entry is selectable, but needs another tile to decide.
      slots.set(index, slots.has(index) ? {} : { action, partner: first ?? partner });
    }
    if (!available) return null;
  }
  if (first !== null) {
    if (!slots.size) return null;
    slots.set(first, {}); // Tap the same slot to cancel.
  }
  return { slots, matching };
}
