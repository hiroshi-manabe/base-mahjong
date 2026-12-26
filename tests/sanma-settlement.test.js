import assert from 'node:assert/strict'
import test from 'node:test'
import { drawPayments, endsMatch, settlement } from '../src/engine/sanma/settlement.js'

const none = [false, false, false]
const all = [true, true, true]

test('sanma noten payments split 2,000 points, irrespective of the dealer', () => {
  assert.deepEqual(drawPayments(none), [0, 0, 0])
  assert.deepEqual(drawPayments(all), [0, 0, 0])
  for (let seat = 0; seat < 3; seat++) {
    const solo = none.map((_, i) => i === seat)
    const pair = solo.map(t => !t)
    assert.deepEqual(drawPayments(solo, none), solo.map(t => t ? 2000 : -1000))
    assert.deepEqual(drawPayments(pair, none), pair.map(t => t ? 1000 : -2000))
  }
})

test('nagashi replaces noten and pays each qualifying seat a sanma mangan tsumo', () => {
  const tenpai = [false, true, false]
  assert.deepEqual(drawPayments(tenpai, [true, false, false]), [8000, -4000, -4000])
  assert.deepEqual(drawPayments(tenpai, [false, true, false]), [-4000, 6000, -2000])
  assert.deepEqual(drawPayments(tenpai, [false, false, true]), [-4000, -2000, 6000])
  assert.deepEqual(drawPayments(tenpai, [true, false, true]), [4000, -6000, 2000])
  assert.deepEqual(drawPayments(tenpai, [false, true, true]), [-8000, 4000, 4000])
  assert.deepEqual(drawPayments(tenpai, all), [0, 0, 0])
})

test('single games end even on an abortive draw, and only negative points trigger a bust', () => {
  const hand = { length:'east', hand:0, first:0, scores:[0, 65000, 40000], repeat:true }
  assert(!endsMatch(hand))
  assert(endsMatch({ ...hand, length:'single', abortive:true }))
  assert(endsMatch({ ...hand, scores:[-100, 65100, 40000] }))
})

test('sanma case 20 checks the target before giving the leader the remaining deposit', () => {
  const east3 = { length:'east', hand:2, first:1, repeat:false }
  const short = [31000, 39900, 33100]
  const enough = [31000, 40000, 33000]
  assert(!endsMatch({ ...east3, scores:short }))
  assert(endsMatch({ ...east3, scores:enough }))
  assert.deepEqual(settlement(enough, east3.first, 1).defen, [31000, 41000, 33000])
})

test('only a leading dealer at the target may stop a scheduled repeat', () => {
  for (const [length, hand] of [['east', 2], ['south', 5]]) {
    const final = { length, hand, first:2, repeat:true, scores:[32000, 40000, 33000] }
    assert(!endsMatch({ ...final, hand:hand-1, repeat:false }))
    assert(endsMatch(final)) // player 1 deals
    assert(!endsMatch({ ...final, abortive:true }))
    assert(!endsMatch({ ...final, scores:[32100, 39900, 33000] }))
    assert(!endsMatch({ ...final, scores:[40000, 40000, 25000] })) // player 0 wins tie
    assert(!endsMatch({ ...final, scores:[24000, 40000, 41000] }))
  }
})

test('extensions end at the target even on repeats, or when the last dealer changes', () => {
  for (const [length, hand] of [['east', 3], ['south', 6]]) {
    const extra = { length, hand, first:0, repeat:false, scores:[35000, 35000, 35000] }
    assert(!endsMatch(extra))
    assert(endsMatch({ ...extra, scores:[34000, 40000, 31000], repeat:true }))
    assert(!endsMatch({ ...extra, hand:hand+1 }))
    assert(!endsMatch({ ...extra, hand:hand+2, repeat:true }))
    assert(endsMatch({ ...extra, hand:hand+2 }))
  }
})

test('sanma standings use 40,000 return, 15 oka, 20/0/-20 uma and initial wind tiebreaks', () => {
  assert.deepEqual(settlement([45000, 35000, 25000], 1, 0), {
    defen:[45000, 35000, 25000], rank:[1, 2, 3], point:['40.0', '-5.0', '-35.0'],
  })
  const scores = Object.freeze([34000, 34000, 34000])
  assert.deepEqual(settlement(scores, 2, 3), {
    defen:[34000, 34000, 37000], rank:[2, 3, 1], point:['-6.0', '-26.0', '32.0'],
  })
  assert.deepEqual(settlement([35200, -100, 67900], 0, 2), {
    defen:[35200, -100, 69900], rank:[2, 3, 1], point:['-4.8', '-60.1', '64.9'],
  })
})
