// Authored timing applies to the visual beat only. The engine owns the
// following action, the balance transfer and the order of seat declarations.
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export function validAnnouncements(value) {
  return record(value) && Object.entries(value).every(([key, spec]) =>
    ['riichi', 'call', 'win'].includes(key) && record(spec) &&
    Object.keys(spec).every(k => ['anchor', 'durationMs', 'motion'].includes(k) ||
      (k === 'order' && key === 'riichi' && ['beforeDiscard', 'afterDiscard'].includes(spec.order))) &&
    ['seat', 'center'].includes(spec.anchor) &&
    Number.isInteger(spec.durationMs) && spec.durationMs >= 200 && spec.durationMs <= 2000 &&
    (!('motion' in spec) || ['shrink', 'stamp'].includes(spec.motion)));
}
