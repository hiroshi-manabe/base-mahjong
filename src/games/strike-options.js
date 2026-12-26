// The schema names complete events. The mixer uses "doraDiscard" to
// distinguish that impact from the engine's "dora" (indicator) event.
export const strikeNames = ['discard','dora','deal','draw','indicator','available',
  'meld','chi','pon','kan','riichi','stick','ron','tsumo','chankan','largeWin','yakuman',
  'transfer','even'];

const fallback = { chi:'meld', pon:'meld', kan:'meld', chankan:'ron', available:'offer', indicator:'draw' };

export function strikeFor(buffers, kind, grade) {
  const standard = fallback[kind] ?? kind;
  const buffer = buffers.get(grade) || (grade === 'yakuman' && buffers.get('largeWin')) ||
    buffers.get(kind) || buffers.get(standard);
  return { standard, buffer };
}
