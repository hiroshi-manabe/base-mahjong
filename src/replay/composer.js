import { rulesForMatch } from '../engine/rules.js'
import { SCORE_PAIRS } from '../engine/scoring.js'
import { tileSet } from '../engine/sanma/wall.js'

const seats = { 3: ['あなた', '下家', '上家'], 4: ['あなた', '下家', '対面', '上家'] }
const goals = ['practice', 'win', 'points', 'yaku']
const valid = (n, max) => Number.isInteger(n) && n >= 0 && n <= max

// Hand arrays and scores use fixed player IDs. Only the physical deal uses
// wind order. Keep a player's hand attached to them when changing the dealer.
export function windOf({ names, dealer }, id) {
  return (id + names.length - dealer) % names.length
}

// sanma draws from the front, majiang-core pops from the back.
const dealIndex = (count, offset) => count === 3 ? offset : 135 - offset
const doraIndex = count => count === 3 ? 99 : 4

export function draftDeal(count, record, handIndex = 0) {
  if (![3, 4].includes(count)) throw Error('人数を選んでください。')
  const source = record?.hands[handIndex ?? 0]?.round
  const rules = count === 3
    ? { sanma: true, length: 'single', level: record?.rules.level ?? 'normal' }
    : rulesForMatch({ ...record?.rules, length: 'single' })
  const start = count === 3 ? 35000 : SCORE_PAIRS[rules.points][0]
  const names = [...(record?.names ?? seats[count])]
  const dealer = source ? (record.firstDealer + source.jushu) % count : 0
  const original = source && [...source.wall]
  // Older estimated files only flag the whole record. The opening hands
  // and first indicator are visible at the deal, later draws are uncertain.
  const knownWall = source?.knownWall?.slice() ?? (source && record.estimated ? original.map(() => false) : undefined)
  const take = (offset, size) => Array.from({ length: size }, (_, i) =>
    original?.[dealIndex(count, offset + i)] ?? null)
  const hands = names.map((_, id) => take(13 * windOf({ names, dealer }, id), 13))
  const draws = take(13 * count, 12).map((tile, i) =>
    knownWall && !knownWall[dealIndex(count, 13 * count + i)] ? null : tile)
  return {
    rules, names, dealer, original, knownWall, estimated: !!record?.estimated,
    hands, draws, indicator: original?.[doraIndex(count)] ?? null,
    zhuangfeng: source?.zhuangfeng ?? 0, jushu: source?.jushu ?? 0,
    changbang: source?.changbang ?? 0, lizhibang: source?.lizhibang ?? 0,
    defen: source ? [...source.defen] : names.map(() => start),
    scenario: { title: '', goal: 'practice', points: 8000, yaku: '立直', ...record?.scenario },
  }
}

export function balance(draft) {
  const { rules, defen, lizhibang } = draft
  const total = rules.sanma ? 105000 : 4 * SCORE_PAIRS[rules.points][0]
  return total - defen.reduce((sum, points) => sum + points, lizhibang * 1000)
}

export function tilePool(rules) {
  if (rules.sanma) return tileSet()
  const pool = []
  for (const suit of 'mpsz') {
    for (let n = 1; n <= (suit === 'z' ? 7 : 9); n++) {
      const code = suit + n
      pool.push(code, code, code, rules.redFives && suit !== 'z' && n === 5 ? suit + '0' : code)
    }
  }
  return pool
}

// Count the red copy separately. Reservations cover all players, the
// indicator and the fixed draws before the first empty slot can be filled.
export function remaining(draft) {
  const stock = new Map()
  for (const tile of tilePool(draft.rules)) stock.set(tile, (stock.get(tile) ?? 0) + 1)
  for (const tile of [...draft.hands.flat(), ...draft.draws, draft.indicator]) {
    if (tile === null) continue
    if (!stock.get(tile)) throw Error('使えない牌か、枚数を超えた牌があります。')
    stock.set(tile, stock.get(tile) - 1)
  }
  return stock
}

function makeWall(draft, random) {
  const { names, original, hands, draws, indicator, knownWall } = draft
  const count = names.length
  const stock = remaining(draft)
  const wall = Array(count === 3 ? 108 : 136)
  const place = (offset, row) => row.forEach((tile, i) => {
    const slot = dealIndex(count, offset + i)
    // An untouched unknown draw retains its private completion if available.
    if (row !== draws || tile || knownWall?.[slot] !== false) wall[slot] = tile
  })
  hands.forEach((row, id) => place(windOf(draft, id) * 13, row))
  place(count * 13, draws)
  wall[doraIndex(count)] = indicator
  const confirmed = knownWall?.map((known, i) => wall[i] === undefined ? known : !!wall[i])

  const pool = [...stock].flatMap(([tile, copies]) => Array(copies).fill(tile))
  const pick = () => pool.splice(Math.floor(random() * pool.length), 1)[0]
  // Preserve observed slots outside the editor before filling explicit
  // blanks (null) or reusing any earlier guesses for unknown positions.
  if (original) {
    function retain(observed) {
      for (let i = 0; i < wall.length; i++) {
        const slot = dealIndex(count, i)
        if (wall[slot] !== undefined || !!confirmed?.[slot] !== observed) continue
        const copy = pool.indexOf(original[slot])
        if (copy >= 0) wall[slot] = pool.splice(copy, 1)[0]
      }
    }
    if (confirmed) retain(true)
    for (let i = 0; i < wall.length; i++) if (wall[i] === null) wall[i] = pick()
    retain(false)
  }
  for (let i = 0; i < wall.length; i++) if (!wall[i]) {
    wall[i] = pick()
    if (confirmed) confirmed[i] = false
  }
  return { wall, ...(confirmed && { knownWall: confirmed }) }
}

export function compose(draft, random = Math.random) {
  const { names, rules, dealer, zhuangfeng, jushu, changbang, lizhibang, defen } = draft
  const count = names.length
  if (!valid(zhuangfeng, count - 1) || !valid(jushu, count - 1) || !valid(dealer, count - 1)
      || !valid(changbang, 999) || !valid(lizhibang, 999)) throw Error('局・親・本場・供託を確認してください。')
  if (defen.length !== count || defen.some(n => !valid(Math.abs(n), 1000000) || n % 100 || rules.sanma && n < 0)
      || balance(draft) !== 0) throw Error('持ち点は100点単位で、供託を含む合計を合わせてください。')
  const { goal, points, yaku, title } = draft.scenario
  if (title.length > 40 || /[\u0000-\u001f\u007f]/.test(title)) throw Error('タイトルは40文字以内で入力してください。')
  if (!goals.includes(goal) || goal === 'points' && (!valid(points, 999900) || !points || points % 100)
      || goal === 'yaku' && !yaku.trim()) throw Error('練習の目標を確認してください。')
  const round = {
    zhuangfeng, jushu, changbang, lizhibang, defen: [...defen],
    ...(rules.sanma ? { sequence: 0 } : { maxHand: 0 }),
    ...makeWall(draft, random),
  }
  return {
    format: 'base-mahjong', version: 1, gameId: 'base', rules: { ...rules }, names: [...names],
    firstDealer: (dealer + count - jushu) % count, hands: [{ round, moves: [] }],
    ...(draft.estimated && { estimated: true }),
    scenario: {
      title: title.trim() || '練習局', goal,
      points: goal === 'points' ? points : 8000, yaku: goal === 'yaku' ? yaku : '立直',
    },
  }
}
