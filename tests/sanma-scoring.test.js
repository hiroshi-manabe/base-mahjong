import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '../src/engine/core.js'
import { dora, scoreWin, winPayments } from '../src/engine/sanma/scoring.js'

function win(code, tile, options = {}) {
  const hand = Majiang.Shoupai.fromString(code)
  const from = options.from ?? null
  if (from == null) hand.zimo(tile)
  const before = hand.toString()
  const result = scoreWin({ hand, seat: 1, tile, ...options })
  assert.equal(hand.toString(), before)
  return result
}

function checkPayment(wins, expected, honba = 0, sticks = 0) {
  const delta = winPayments(wins, honba, sticks)
  assert.deepEqual(delta, expected)
  assert.ok(delta.every(n => Number.isInteger(n / 100)))
  assert.equal(delta.reduce((a, b) => a + b), 1000 * sticks)
}

const pinfu = 'p12345699s34789'
const dragons = 'p12s22,z5555,z666-,z777+'

test('sanma indicators cycle through the two manzu, red fives and all seven honors', () => {
  assert.deepEqual(['m1', 'm9', 'p0', 'p9', 's0', 's4', 'z3', 'z4', 'z7'].map(dora),
    ['m9', 'm1', 'p6', 'p1', 's6', 's5', 'z4', 'z1', 'z5'])
  for (const [indicator, pair] of [['m1', 'm99'], ['m9', 'm11']]) {
    const result = win(pair + 'p123s12,z555+,p5550', 's3', { from: 0, indicators: [indicator, 'p4'] })
    assert.deepEqual(result.yaku, [
      { name: '翻牌 白', fanshu: 1 }, { name: 'ドラ', fanshu: 6 }, { name: '赤ドラ', fanshu: 1 },
    ])
    assert.equal(result.points, 16000)
  }
  assert.equal(Majiang.Shan.zhenbaopai('m1'), 'm2') // four-player core remains unchanged
})

test('the winning red five can be both red and ordinary dora, and 4 han 30 fu stays below mangan', () => {
  const result = win(pinfu, 's0', { from: 2, north: 1, indicators: ['s4'] })
  assert.equal(result.tile, 's0')
  assert.deepEqual([result.fu, result.han, result.points], [30, 4, 7700])
  checkPayment([result], [0, 7900, -7900], 1)
})

test('only extracted North adds nuki, all North tiles stack with West indicators, ura needs riichi', () => {
  const bonus = { from: 0, north: 2, indicators: ['z3'], ura: ['z3'] }
  const result = win(pinfu, 's5', { ...bonus, riichi: 1 })
  assert.deepEqual(result.yaku.slice(-3), [
    { name: 'ドラ', fanshu: 2 }, { name: '裏ドラ', fanshu: 2 }, { name: '抜きドラ', fanshu: 2 },
  ])
  assert.equal(result.han, 8)
  const pairs = 'p112244s336688z4'
  const dama = win(pairs, 'z4', bonus)
  assert.deepEqual(dama.yaku, [
    { name: '七対子', fanshu: 2 }, { name: 'ドラ', fanshu: 4 }, { name: '抜きドラ', fanshu: 2 },
  ])
  const counted = win(pairs, 'z4', { ...bonus, riichi: 1 })
  assert.deepEqual([counted.fu, counted.han, counted.yakuman, counted.points], [25, 13, 0, 32000])
  assert.equal(win(pairs, 'z4', { ...bonus, riichi: 1, ippatsu: true }).points, 32000)
})

test('extractions and their indicators promote an ordinary ron through each limit', () => {
  for (const [north, riichi, indicators, ura, han, points] of [
    [4, 0, [], [], 5, 8000],
    [4, 1, [], [], 6, 12000],
    [3, 1, ['z3'], [], 8, 16000],
    [3, 1, ['z3'], ['z3'], 11, 24000],
    [4, 1, ['z3'], ['z3'], 14, 32000],
  ]) {
    const result = win(pinfu, 's5', { from: 0, north, riichi, indicators, ura })
    assert.deepEqual([result.han, result.points], [han, points])
  }
})

test('a West pair receives four fu for West in the extended West round', () => {
  const options = { seat: 2, from: 0, riichi: 1 }
  // 30 fu for a closed ron, eight for concealed 111p and two or four for West.
  const hand = 'p111456s78934z33'
  assert.equal(win(hand, 's5', options).fu, 40)
  assert.equal(win(hand, 's5', { ...options, roundWind: 2 }).fu, 50)
})

test('North is a guest wind, an extracted North spoils neither all simples nor full flush', () => {
  const guest = win('p123456s34789z44', 's5', { seat: 2, roundWind: 2, from: 0 })
  assert.deepEqual(guest.yaku, [{ name: '平和', fanshu: 1 }])
  const flush = win('p2233445676788', 'p8', { from: 2, north: 1 })
  assert.ok(flush.yaku.some(y => y.name === '清一色'))
  assert.ok(flush.yaku.some(y => y.name === '断幺九'))
  assert.equal(win('p456789s123z5,z444+', 'z5', { from: 2, north: 1, indicators: ['z3'] }), null)
})

test('dora alone never allow ron, a last replacement tsumo gives rinshan and its discard gives houtei', () => {
  const open = 'p456789s123z4,p333-'
  assert.equal(win(open, 'z4', { from: 0, north: 2, indicators: ['z3'] }), null)
  const draw = win(open, 'z4', { rinshan: true, last: true })
  assert.deepEqual(draw.yaku, [{ name: '嶺上開花', fanshu: 1 }])
  assert.deepEqual([draw.fu, draw.points], [30, 800])
  checkPayment([draw], [-500, 800, -300])
  assert.equal(win(open, 'z4', { from: 0, last: true }).yaku[0].name, '河底撈魚')
  assert.equal(win(open, 'z4', { last: true }).yaku[0].name, '海底摸月')
  assert.equal(win(open, 'z4', { from: 0, chankan: true }).yaku[0].name, '槍槓')
})

test('pinfu tsumo and mangan tsumo remove only the absent payer, with rounding per payer', () => {
  const draw = win(pinfu, 's5')
  assert.deepEqual([draw.fu, draw.han, draw.points], [20, 2, 1100])
  checkPayment([draw], [-700, 1100, -400])
  const south = win(pinfu, 's5', { north: 3 })
  const east = win(pinfu, 's5', { north: 3, seat: 0 })
  assert.deepEqual([south.points, east.points], [6000, 8000])
  checkPayment([south], [-4200, 8400, -2200], 2, 2)
  checkPayment([east], [8200, -4100, -4100], 1)
})

test('a first-draw win scores heavenly or earthly hand, yakuman ignore all bonuses', () => {
  for (const [seat, name, points] of [[0, '天和', 32000], [1, '地和', 24000]]) {
    const result = win(pinfu, 's0', { first: true, seat, indicators: ['s4'] })
    assert.deepEqual(result.yaku, [{ name, fanshu: '*' }])
    assert.equal(result.points, points)
  }
  const kokushi = win('m19p19s19z1234567', 'z4', { from: 0, north: 1, indicators: ['z3'] })
  assert.deepEqual(kokushi.yaku, [{ name: '国士無双十三面', fanshu: '**' }])
  assert.deepEqual([kokushi.yakuman, kokushi.points], [2, 64000])
})

test('pao counts earlier concealed kans and remembers the original pon supplier after kakan', () => {
  const pao = win(dragons + '7', 'p3')
  assert.deepEqual(pao.yaku, [{ name: '大三元', fanshu: '*', baojia: '+' }])
  checkPayment([pao], [0, 24200, -24200], 1)
  checkPayment([win(dragons, 'p3', { from: 2 })], [0, 32200, -32200], 1)
  checkPayment([win(dragons, 'p3', { from: 0 })], [-16200, 32200, -16000], 1)
  // No one supplied the last group when it was a concealed kan.
  checkPayment([win('p12s22,z555-,z666+,z7777', 'p3')], [-16100, 24200, -8100], 1)
})

test('a double-yakuman pao follows the minus direction across the dealer boundary', () => {
  const hand = 'p9,z1111,z222-,z333+,z444-'
  const draw = win(hand, 'p9', { seat: 0 })
  assert.deepEqual(draw.yaku, [{ name: '大四喜', fanshu: '**', baojia: '-' }])
  checkPayment([draw], [64200, 0, -64200], 1)
  checkPayment([win(hand, 'p9', { seat: 0, from: 1 })], [96200, -48200, -48000], 1)
})

test('the all-honors portion and honba remain separate from the liable dragons', () => {
  const honors = 'z1112,z555-,z666+,z777+'
  const draw = win(honors, 'z2')
  assert.equal(draw.points, 48000)
  checkPayment([draw], [-16100, 48200, -32100], 1)
  checkPayment([win(honors, 'z2', { from: 0 })], [-48200, 64200, -16000], 1)
})

test('double ron awards deposits and honba only once even when the second winner owes pao', () => {
  const south = win(dragons, 'p3', { from: 0 })
  const west = win('p4078999s123456', 'p3', { seat: 2, from: 0, north: 3 })
  assert.equal(west.points, 8000)
  checkPayment([south, west], [-24200, 32200, -8000], 1)
  checkPayment([south, west], [-24200, 34200, -8000], 1, 2)
})
