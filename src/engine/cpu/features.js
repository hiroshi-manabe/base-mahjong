import { bonusCount } from '../../dora.js'
import { isValue, tileFace } from './position.js'
import { shape } from './shape.js'

// These vectors are the shared input schema of the browser and the
// offline training script. Keep the feature order and scaling in sync
// with weights.json. Changing either requires refitting the coefficients.
const flag = value => value ? 1 : 0

// The trainer and the player use these same measurements. Melds are
// fixed, so a four-tile kan occupies three slots when assessing shape
// but awards a bonus for each of the four tiles.
function summarize(hand, pos) {
  const held = hand._bingpai
  const suits = { m: 0, p: 0, s: 0, z: 0 }
  let pairs = 0, ends = 0, kinds = 0, honorSets = 0, honorPairs = 0
  let triples = 0, sides = 0, dora = held.m[0] + held.p[0] + held.s[0]
  for (const s of 'mpsz') {
    const a = held[s]
    for (let n = 1; n < a.length; n++) {
      if (!a[n]) continue
      kinds++
      suits[s] += a[n]
      if (a[n] >= 2) pairs++
      if (a[n] >= 3) triples++
      if (n === 1 || n === 9 || s === 'z') ends += a[n]
      if (s !== 'z' && n >= 2 && n <= 7 && a[n + 1]) sides++
      if (isValue(s, n, pos.seat, pos.wind)) {
        if (a[n] === 2 && pos.pool[s][n]) honorPairs++
        if (a[n] >= 3) honorSets++
      }
    }
  }
  for (const p of pos.dora) dora += held[p[0]][p[1]]
  for (const m of hand._fulou) {
    suits[m[0]] += 3
    if (isValue(m[0], +m[1], pos.seat, pos.wind)) honorSets++
    // Weight each fixed group that disallows tanyao like two loose
    // terminals. The scorer checks the actual tiles when valuing a win.
    if (/^z|[19]/.test(m)) ends += 2
    if (/^[mpsz](\d)\1\1/.test(m.replaceAll('0', '5'))) triples++
    for (const n of m.match(/\d/g)) dora += bonusCount(m[0] + n, pos.dora)
  }
  const longest = Math.max(suits.m, suits.p, suits.s)
  return {
    pairs,
    ends,
    kinds,
    honorSets,
    honorPairs,
    triples,
    sides,
    dora,
    suits,
    longest,
    flush: longest + suits.z,
  }
}

function details(hand, pos) {
  const h = summarize(hand, pos)
  return [
    h.dora / 3, h.ends / 6, h.pairs / 5, flag(h.honorSets), flag(h.honorPairs), h.triples / 3,
    h.sides / 5, h.flush / 12,
  ]
}

function situation(pos) {
  const me = pos.scores[pos.seat]
  return [
    pos.remaining / 70, pos.threat, +pos.opponents.some(o => o.riichi), flag(pos.seat === 0),
    (pos.rank - 1) / 3, flag(!pos.left), (me - 25000) / 20000,
    (me - Math.max(...pos.scores)) / 20000, (me - Math.min(...pos.scores)) / 20000, pos.sticks / 2,
    pos.honba / 3, pos.turns / 12,
  ]
}

// Call and riichi are binary classifiers. Include the expected return
// from declining the call or staying silent, and how the action changes
// it. The units of value, score and risk here are table points.
export function callFactors(pos, pass, row, meld, tile) {
  const [s, rank] = tileFace(tile)
  const n = +rank
  return [
    +pass.hand.menqian, pass.distance / 4, flag(pass.distance === 1),
    pass.live / (pass.distance * 15 + 6), Math.asinh(pass.value / 1000), row.distance / 4,
    flag(pass.distance > row.distance),
    // Quality of the resulting hand after calling and discarding.
    flag(row.distance === 0), row.live / (row.distance * 15 + 6), Math.asinh(row.score / 1000),
    Math.asinh(row.value / 1000), Math.sqrt(row.risk / 1000), flag(row.ron), flag(row.furiten),
    flag(row.potential?.route), flag(row.potential?.tanyao), flag(row.potential?.mixed),
    // The offered tile and who discarded it.
    +isValue(s, n, pos.seat, pos.wind), flag(s === 'z'), flag(n === 1 || n === 9),
    +/^[mpsz](\d)\1\1/.test(meld.replaceAll('0', '5')), bonusCount(tile.slice(0, 2), pos.dora),
    flag(!pos.pool[s][n]), flag(pos.turn === (pos.seat + 3) % 4),
    // Cost of opening and quality of the new wait.
    flag(pass.hand.menqian && row.distance === 0), flag(pass.hand.menqian && row.distance > 1),
    flag(pass.hand.menqian && pass.potential?.valuePair),
    flag(pass.hand.menqian && pass.potential?.mixed),
    flag(row.distance && row.potential?.fixedYaku), flag(row.distance && row.potential?.valuePair),
    flag(row.distance === 0 && row.live >= 5), flag(row.distance === 0 && row.live <= 2),
    flag(row.distance === 1 && row.live >= 12), flag(pos.threat === 1 && row.risk > 300),
    Math.tanh((row.score - pass.value) / 1700), Math.asinh((row.score - pass.value) / 1000),
    ...details(pass.hand, pos),
    ...details(row.hand, pos),
    ...situation(pos),
  ]
}

export function declarationFactors(pos, hand, outs, dama, reach) {
  const tiles = outs.filter(p => pos.pool[p[0]][p[1]])
  const edge = tiles.some(p => p[0] === 'z' || /[1289]/.test(p[1]))
  return [
    dama.live / 8, dama.ron / 8, flag(dama.ron), flag(dama.furiten), Math.asinh(dama.value / 4000),
    Math.asinh(reach.value / 4000), (reach.value - dama.value) / 4000, dama.probability,
    reach.probability, +edge, flag(tiles.length > 1), +tiles.some(p => pos.dora.includes(p)),
    flag(!hand._fulou.length), flag(dama.live >= 5), flag(dama.live <= 2), flag(dama.live === 1),
    // Cases where the hand can already win without declaring.
    flag(dama.ron && dama.live >= 5), flag(dama.ron && dama.live <= 2),
    flag(dama.ron && pos.threat === 1), flag(dama.ron && pos.remaining < 16),
    flag(dama.ron && pos.rank === 1), flag(dama.ron && pos.seat === 0), flag(dama.ron && !pos.left),
    flag(dama.ron && dama.ron < dama.live), Math.tanh((reach.value - dama.value) / 1000),
    ...details(hand, pos),
    ...situation(pos),
  ]
}

// Counts for every legal cut are needed to distinguish an absolute
// shortage of improving tiles from a poor choice among many good ones.
function acceptance(pos, row) {
  let honors = 0,
    bonus = 0,
    kinds = 0,
    discarded = 0,
    sets = 0,
    pairs = 0,
    center = 0
  let live = 0
  const code = tileFace(row.tile)
  row.outs ??= shape(row.hand, true).outs
  for (const p of row.outs) {
    const s = p[0],
      n = +p[1],
      count = pos.pool[s][n]
    if (!count) continue
    kinds++
    live += count
    if (p === code || pos.river.find(p)) discarded += count
    if (isValue(s, n, pos.seat, pos.wind)) honors += count
    if (pos.dora.includes(p)) bonus += count
    if (s !== 'z' && n === 5) bonus += pos.pool[s][0]
    const held = row.hand._bingpai[s]
    if (held[n] >= 2) sets += count
    else if (held[n] === 1) pairs += count
    if (s !== 'z' && n > 1 && n < 9 && held[n - 1] && held[n + 1]) center += count
  }
  row.live = live
  return [discarded / (live || 1), kinds / 12, bonus / 5, honors / 5, sets / 5, pairs / 10, center / 10]
}

// Reflect the numbered suits around the 5 so that the features for
// a cut near either end have the same meaning. A missing neighbor is
// different from an unseen one. Honors have no neighbors at all.
function neighbors(s, n, a, pos) {
  const dir = n > 5 || (n === 5 && a[6] * 5 + a[7] > a[4] * 5 + a[3]) ? -1 : 1
  const index = i => n + i * dir
  const at = (counts, i) => (s !== 'z' && index(i) > 0 ? counts[index(i)] || 0 : 0)
  const h = i => at(a, i)
  const unseen = i => at(pos.pool[s], i)
  const dora = i => s !== 'z' && pos.dora.includes(s + index(i))
  const groups = flag(h(-2) && h(-1)) + flag(h(-1) && h(1)) + flag(h(1) && h(2))
  const surrounding = h(-1) + h(1) + h(-2) + h(2)
  return [
    +dora(-1) + +dora(1), +dora(-2) + +dora(2), h(-3), h(-2), h(-1), h(1), h(2), h(3), h(-4), h(4),
    unseen(-2) / 4, unseen(-1) / 4, unseen(1) / 4, unseen(2) / 4, flag(!(h(-1) + h(1))),
    flag(!surrounding), groups, surrounding / 4, flag(h(-1) && h(1)),
    flag(a[n] === 1 && !surrounding), flag(n >= 3 && n <= 7 && h(-1)),
    flag(n >= 2 && n <= 8 && h(1)),
  ]
}

export function measurements(pos, hand, rows, d, silent) {
  const h = summarize(hand, pos)
  const opponents = pos.opponents.slice().sort((a, b) => b.ready * b.price - a.ready * a.price)
  const [most, second, third] = opponents
  const outs = rows.map(row => acceptance(pos, row))
  let safe = Infinity, best = 0, biggest = 0, numSafe = 0, width = 0
  for (const r of rows) {
    safe = Math.min(safe, r.risk)
    if (r.distance === d) {
      best = Math.max(best, r.live)
      width = Math.max(width, r.outs.length)
    }
    biggest = Math.max(biggest, r.risk)
    if (r.risk < 50) numSafe++
  }
  const pairs = !hand._fulou.length && d === 6 - h.pairs + Math.max(0, 7 - h.kinds)
  const safest = rows.filter(r => r.risk === safe).length
  // Shared by every candidate for this discard. Index opponents in
  // order of estimated threat, irrespective of the current seat.
  const context = [
    ...situation(pos),
    hand._fulou.length / 3, +hand.menqian, d / 4, flag(d === 1), flag(d === 2), h.pairs / 5,
    h.ends / 6, h.kinds / 12, flag(h.honorSets), flag(h.honorPairs), h.dora / 3, h.longest / 10,
    h.flush / 11, best / (18 * d + 6), numSafe / 8, safe / 1000, biggest / 2000, most.price / 10000,
    second.ready, flag(most.flush), width / 10, +pairs, h.sides / 5, h.triples / 3,
    Math.min(1, safest / 5), flag(h.longest >= 9), flag(d === 0),
    opponents.filter(o => o.riichi).length / 2, flag(pos.seat === 0 && pos.threat === 1),
    flag(most.seat === 0), (pos.scores[pos.seat] - pos.scores[most.seat]) / 20000,
    flag(pos.left === 1), flag(pos.left > 3), numSafe < 3 ? (3 - numSafe) / 3 : 0,
  ]
  return rows.map((row, i) => {
    const key = tileFace(row.tile),
      s = key[0],
      n = +key[1]
    const a = hand._bingpai[s],
      count = a[n],
      unknown = pos.pool[s][n]
    const value = isValue(s, n, pos.seat, pos.wind)
    const honor = s === 'z',
      terminal = n === 1 || n === 9 || honor
    const rank = honor ? 0 : Math.min(n, 10 - n)
    const delta = row.distance - d
    const suji = !honor && (most.risk[s + (n - 3)] === 0 || most.risk[s + (n + 3)] === 0)
    // For tenpai compare the possible silent waits, before deciding on
    // riichi. A winning shape with no yaku can have entirely live outs.
    const wait = row.distance ? null : silent(row, row.outs)
    const route = row.potential
    return [
      // Shanten and the difference from the widest live acceptance.
      flag(delta), delta, row.live / (row.distance * 16 + 6), Math.sqrt(row.live / 30),
      delta ? 0 : (best - row.live) / 12, flag(delta === 0 && row.live === best),
      delta ? 0 : (row.outs.length - width) / 5,
      ...outs[i],
      // Loss relative to the safest legal discard.
      Math.log1p(row.risk / 50) / 4, Math.sqrt((row.risk - safe) / 1000), flag(row.risk === safe),
      flag(!most.risk[key]), flag(!second.risk[key]), flag(!third.risk[key]),
      // Identity, visible copies and utility for making yaku.
      +value, flag(honor && n === pos.seat + 1), flag(honor && n === pos.wind + 1),
      flag(honor && n >= 5), +honor, flag(rank === 1), flag(rank === 2), flag(rank === 3), rank / 5,
      flag(row.tile[1] === '0'), bonusCount(row.tile.slice(0, 2), pos.dora), h.suits[s] / 8,
      flag(h.suits[s] === h.longest && !honor), flag(count >= 2), flag(count >= 3), unknown / 3,
      +row.tile.includes('_'), (4 - count - unknown) / 3, flag(pairs && count === 2),
      flag(n === 5 && count > 1 && !honor && a[0] > 0), +suji, flag(terminal && h.ends === 1),
      flag(terminal && h.ends <= d + 1), flag(value && unknown === 3), flag(value && unknown === 2),
      flag(value && count === 2 && unknown > 0), flag(pos.river.find(key)), flag(s === most.flush),
      Math.sqrt(row.risk / (biggest || 1)), flag(!row.risk), flag(most.riichi && !!most.risk[key]),
      // Value of the silent wait and routes toward a yaku.
      flag(row.distance === 0), flag(row.distance === 1), flag(row.distance === 2),
      flag(row.live >= 5 && !row.distance), flag(wait?.ron > 0), flag(wait?.furiten),
      wait ? wait.ron / 8 : 0, wait ? Math.asinh(wait.value / 4000) : 0, flag(row.live === 0),
      Math.log1p(row.importance) / 4, Math.min(1, row.importance / 35), flag(route?.tanyao),
      flag(route?.mixed), flag(route?.fixedYaku), flag(route?.valuePair), flag(route?.route),
      (route?.fan ?? 0) / 5, Math.sqrt(row.live / (best || 1)), flag(row.live > best && delta > 0),
      flag(row.risk === safe && safest === 1), flag(pos.threat === 1 && row.risk < 30),
      // Suit reads and conditional danger against each player.
      ...opponents.map(o => +(o.flush === s || (honor && !!o.flush))),
      ...opponents.map(o => ((o.ready * o.risk[key]) / o.sum) * 10),
      ...(honor
        ? [0, 0]
        : ['m', 'p', 's']
            .map(suit => (suit === s ? 0 : hand._bingpai[suit][n]))
            .sort((a, b) => b - a)
            .slice(0, 2)),
      (most.risk[key] / most.sum) * 10, (second.risk[key] / second.sum) * 10,
      flag(count > 1 && !most.risk[key]), flag(most.risk[key] && !second.risk[key]),
      flag(honor && unknown === 1), flag(honor && unknown === 0),
      ...neighbors(s, n, a, pos),
      ...context,
    ]
  })
}
