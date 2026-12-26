// A sparring partner for reading the wall. Keep the deal, decline calls,
// and discard the drawn tile. Hand the remaining decisions to the default CPU.
export function decide({ legalActions, defaultAction }) {
  return legalActions.find(a => a.type === 'discard' && a.drawn)
    ?? legalActions.find(a => a.type === 'pass')
    ?? defaultAction
}
