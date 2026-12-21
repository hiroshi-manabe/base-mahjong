// Search only. The referee and every legal action use majiang-core.
// For each suit, store the best number of shanten steps covered by up to
// 0..4 groups without a pair (indices 0..4) and with one (5..9).
// A set covers two steps, a partial set or the pair covers one.
const cache = [new Map(), new Map()]
const profiles = new Map()
const empty = [0,0,0,0,0, -10,-10,-10,-10,-10]
const power = Array.from({ length: 10 }, (_, i) => 5 ** i)

function intern(values) {
  const key = values.join()
  if (!profiles.has(key)) profiles.set(key, { values, joins: [], id: profiles.size })
  return profiles.get(key)
}

const zero = intern(empty)

function profile(key, honors) {
  if (!key) return zero
  const known = cache[honors].get(key)
  if (known) return known
  // Leftmost tile can be isolated, part of a triplet or sequence, the
  // head, or part of an incomplete set. Reuse the smaller suit in each case.
  let code = key
  while (code % 5 === 0) code /= 5
  const n = code % 5
  const best = profile(code - 1, honors).values.slice()
  function add(left, value) {
    const tail = profile(left, honors).values
    for (let k = 1; k <= 4; k++) {
      best[k] = Math.max(best[k], tail[k-1] + value)
      if (tail[k+4] >= 0) best[k+5] = Math.max(best[k+5], tail[k+4] + value)
    }
  }
  if (n >= 2) {
    const tail = profile(code - 2, honors).values
    for (let k = 0; k <= 4; k++) best[k+5] = Math.max(best[k+5], tail[k] + 1)
    add(code - 2, 1)
  }
  if (n >= 3) add(code - 3, 2)
  if (!honors) {
    const next = Math.floor(code / 5) % 5
    const gap = Math.floor(code / 25) % 5
    if (next) add(code - 6, 1)
    if (gap) add(code - 26, 1)
    if (next && gap) add(code - 31, 2)
  }
  const result = intern(best)
  cache[honors].set(key, result)
  return result
}

function join(a, b) {
  if (a === zero) return b
  if (b === zero) return a
  if (a.joins[b.id]) return a.joins[b.id]
  const best = empty.slice()
  for (let k = 0; k <= 4; k++) {
    for (let i = 0; i <= k; i++) {
      best[k] = Math.max(best[k], a.values[i] + b.values[k-i])
      best[k+5] = Math.max(best[k+5], a.values[i+5] + b.values[k-i], a.values[i] + b.values[k-i+5])
    }
    if (best[k+5] < 0) best[k+5] = -10
  }
  return a.joins[b.id] = intern(best)
}

const suits = ['m','p','s','z']

export function shape(hand, withOuts = false) {
  const groups = 4 - hand._fulou.length
  let pairs = 0, unique = 0, ends = 0, head = 0
  const keys = [], parts = []
  for (let i = 0; i < 4; i++) {
    const counts = hand._bingpai[suits[i]]
    let key = 0
    for (let n = counts.length - 1; n > 0; n--) {
      const c = counts[n]
      key = key * 5 + c
      if (groups !== 4 || !c) continue
      unique++
      if (c > 1) pairs++
      if (i === 3 || n === 1 || n === 9) {
        ends++
        if (c > 1) head = 1
      }
    }
    keys.push(key)
    parts.push(profile(key, +(i === 3)))
  }
  const left = join(parts[0], parts[1]), right = join(parts[2], parts[3])
  function ordinary(part) {
    return groups * 2 - Math.max(part.values[groups], part.values[groups+5])
  }
  let distance = ordinary(join(left, right))
  if (groups === 4) distance = Math.min(distance, 6 - pairs + Math.max(0, 7 - unique), 13 - ends - head)
  if (distance === -1 && hand._zimo?.length > 2) distance = 0
  if (!withOuts && (distance || hand._zimo)) return distance
  const outs = []
  for (let i = 0; i < 4; i++) {
    const s = suits[i], counts = hand._bingpai[s]
    const others = join(i < 2 ? right : left, parts[i ^ 1])
    for (let n = 1; n < counts.length; n++) {
      if (counts[n] === 4) continue
      const part = profile(keys[i] + power[n-1], +(i === 3))
      let next = ordinary(join(others, part))
      if (groups === 4) {
        const c = counts[n]
        next = Math.min(next, 6 - pairs - (c === 1) + Math.max(0, 7 - unique - (c === 0)))
        if (i === 3 || n === 1 || n === 9)
          next = Math.min(next, 13 - ends - (c === 0) - (head || c === 1))
      }
      if (next < distance) outs.push(s+n)
    }
  }
  // Four copies committed to this hand, including calls, cannot wait
  // on a fifth. Public discards instead reduce the live count later.
  for (let i = outs.length - 1; i >= 0 && hand._fulou.length; i--) {
    const [s, n] = outs[i]
    let used = hand._bingpai[s][n]
    for (const m of hand._fulou) if (m[0] === s) {
      for (const c of m) if (c === n || (c === '0' && n === '5')) used++
    }
    if (used >= 4) outs.splice(i, 1)
  }
  if (!distance && !outs.length) distance = 1
  return withOuts ? { distance, outs } : distance
}
