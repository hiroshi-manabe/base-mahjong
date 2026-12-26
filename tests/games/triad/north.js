// A short example, not an evaluation of playing strength. Both profiles
// take wins and use the first axis when choosing whether to extract North.
export function decide({ id, players, strength, style, legalActions, defaultAction }) {
  if (['tsumo','ron'].includes(defaultAction.type)) return defaultAction
  const [extract, defense] = style?.stats ?? []
  const north = legalActions.find(a => a.type === 'nuki')
  if (north && extract !== undefined) return extract >= 4 ? north
    : legalActions.find(a => a.type === 'discard' && a.tile === 'z4') ?? defaultAction

  if (strength === 'easy') return legalActions.find(a => a.type === 'discard' && a.drawn)
    ?? legalActions.find(a => a.type === 'pass') ?? defaultAction

  const threats = players.filter(p => p.id !== id && p.riichi)
  if (threats.length && (defense >= 4 || strength === 'strong')) {
    const safe = legalActions.find(a => a.type === 'discard' &&
      threats.every(p => p.discards.some(d => d.tile === a.tile)))
    if (safe) return safe
  }
  return defaultAction
}
