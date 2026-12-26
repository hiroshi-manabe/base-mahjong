// A response contains the whole meld. Only hand tiles can contribute to
// the focus cue, so omit the incoming tile and preserve red-five codes.
export function callFocusTiles(actions, picker) {
  if (!actions.some(a => a.type === 'pass')) return null;
  if (!picker && actions.some(a => a.type === 'ron')) return null;
  const eligible = new Set();
  for (const { type, tiles, calledIndex } of actions) {
    if (picker && type !== picker) continue;
    if (!['chi', 'pon', 'kan'].includes(type)) continue;
    if (!Number.isInteger(calledIndex) || calledIndex < 0 || !tiles?.[calledIndex]) return null;
    tiles.forEach((code, i) => {
      if (i !== calledIndex) eligible.add(code);
    });
  }
  return eligible.size ? eligible : null;
}
