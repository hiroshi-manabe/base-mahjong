import { orphans } from './terminals.js'

// Count the current discard and one more per uninterrupted lap.
// Never assume that another terminal will arrive in a hidden draw.
export function hasNagashiReserve(hand, remaining) {
  const stock = orphans.reduce((n, [s,r]) => n + hand._bingpai[s][r], 0)
  return stock >= 1 + Math.floor(remaining / 4)
}

// Treat preserving the river as a separate alternative to normal
// hand-building, even if the discard was pruned for losing shanten.
// A declaration would lock us into discarding the next draw.
export function nagashiDiscard(pos, rows, factor) {
  const turns = Math.floor(pos.remaining / 4)
  let best
  for (const row of rows) {
    if (!orphans.includes(row.tile.slice(0,2))) continue
    const reserve = []
    for (const face of orphans) {
      const count = row.hand._bingpai[face[0]][face[1]]
      for (let i = 0; i < count; i++) reserve.push(pos.risk(face))
    }
    if (reserve.length < turns) continue
    // As on the last turn, discount the payment for intervening calls
    // and wins. Price the safest remaining copies at current risk and
    // reassess after each draw. Future pushes may no longer be needed.
    reserve.sort((a,b) => a-b)
    let risk = row.risk
    for (let i = 0; i < turns; i++) risk += reserve[i] * 0.9 ** (4 * (i+1))
    const value = pos.nagashiGain[Number(row.distance === 0)] * 0.9 ** pos.remaining
    const score = value - risk * factor
    if (!best || score > best.score)
      best = { tile: row.tile, hand: row.hand, distance: row.distance, riichi: false, score }
  }
  return best
}
