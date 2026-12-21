import { bonusTile } from '../../dora.js'
import { tileFace } from './position.js'

function combinations(n, k) {
  let c = 1
  for (let i = 1; i <= k; i++) c = c * (n + 1 - i) / i
  return c
}

// Conditional on drawing/receiving one winning tile. Group the unknown
// tiles by the han each would add as an ura indicator. Within a group
// only the count matters, so the scorer can use a representative face.
// This is a uniform approximation for concealed tiles, not a wall read.
export function uraOutcomes(pos, hand, tile) {
  if (!pos.rule['裏ドラあり']) return [{ weight: 1, indicators: [] }]
  const n = pos.rule['カン裏あり'] ? pos.dora.length : 1
  const counts = {}
  for (const suit of ['m','p','s','z']) counts[suit] = [...hand._bingpai[suit]]
  for (const m of hand._fulou) for (const c of m.match(/\d/g)) counts[m[0]][+c || 5]++
  const face = tileFace(tile)
  counts[face[0]][face[1]]++

  const groups = []
  for (const [s, pool] of Object.entries(pos.pool)) for (let i = 1; i < pool.length; i++) {
    const indicator = s + i
    const left = pool[i] - Number(indicator === face)
    if (left <= 0) continue
    const [suit, rank] = bonusTile(indicator)
    const han = counts[suit][rank]
    const bucket = groups[han] ??= { size: 0, indicator }
    bucket.size += left
  }

  // Draw up to five indicators without replacement. Merge combinations
  // with identical total han before asking the referee to score them.
  const outcomes = new Map()
  function visit(han, left, total, ways, indicators) {
    if (left === 0) {
      const entry = outcomes.get(total) ?? { weight: 0, indicators }
      entry.weight += ways
      outcomes.set(total, entry)
      return
    }
    if (han < 0) return
    const bucket = groups[han]
    visit(han-1, left, total, ways, indicators)
    if (bucket) for (let k = 1; k <= Math.min(bucket.size, left); k++) {
      visit(han-1, left-k, total + han*k, ways * combinations(bucket.size, k),
        han ? indicators.concat(Array(k).fill(bucket.indicator)) : indicators)
    }
  }
  visit(groups.length-1, n, 0, 1, [])
  const total = combinations(pos.unseen-1, n)
  for (const o of outcomes.values()) o.weight /= total
  return [...outcomes.values()]
}
