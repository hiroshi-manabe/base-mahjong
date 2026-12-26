import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '../src/engine/core.js'
import { chooseAction } from '../src/engine/sanma/cpu.js'
import { kinds } from '../src/engine/sanma/wall.js'

function viewOf(hand, options = []) {
  const own = Majiang.Shoupai.fromString(hand)
  const actions = own.get_dapai()?.map(p => ({
    type: 'discard', tile: p.slice(0, 2), drawn: p.endsWith('_'),
  })) ?? [{ type: 'pass' }]
  const seats = Array.from({ length: 3 }, () => ({
    river: [], melds: [], north: 0, riichi: 0, score: 35000,
  }))
  seats[0].melds = own._fulou
  const unseen = Object.fromEntries(kinds.map(p => [p, 4 - own._bingpai[p[0]][p[1]]]))
  return { hand, seat: 0, roundWind: 0, actions: [...actions, ...options],
    remaining: 34, indicators: [], seats, unseen }
}

const north = { type: 'nuki', tile: 'z4' }
const nine = { type: 'nine' }

test('sanma CPU takes a win over extraction or passing, without changing the view', () => {
  const tsumo = { type: 'tsumo' }, ron = { type: 'ron' }
  const view = viewOf('p112244s336688z4z4', [north, tsumo])
  const before = structuredClone(view)
  assert.equal(chooseAction(view), tsumo)
  assert.deepEqual(view, before)
  assert.equal(chooseAction(viewOf('p112244s336688z4', [ron])), ron)
})

test('sanma CPU extracts a spare North but keeps the pair and the kokushi wait', () => {
  assert.equal(chooseAction(viewOf('p123456s2346799z4', [north])), north)
  assert.equal(chooseAction(viewOf('p123456s245789z4z4', [north])).tile, 's2')
  assert.equal(chooseAction(viewOf('m19p19s19z1123456p3', [north, nine])).tile, 'p3')
  assert.equal(chooseAction(viewOf('m19p13579s149z125s6', [nine])), nine)
})

test('sanma CPU opens for a value honor but never relies on North being a yaku', () => {
  const white = { type: 'pon', meld: 'z555-' }
  assert.equal(chooseAction(viewOf('p234567s22688z55', [white])), white)
  const view = viewOf('p234567s22688z44', [{ type: 'pon', meld: 'z444-' }])
  view.indicators = ['z3']
  assert.equal(chooseAction(view).type, 'pass')
})

test('sanma CPU chooses the live wait, avoiding riichi on an exhausted tile or a called discard', () => {
  const east = { type: 'riichi', tile: 'z1', drawn: false }
  const south = { type: 'riichi', tile: 'z2', drawn: true }
  const view = viewOf('p340567s123567z1z2', [east, south])
  view.unseen.z1 = 0
  assert.equal(chooseAction(view), east)
  view.unseen.z1 = 3
  view.seats[0].river.push({ tile: 'z2', called: true })
  assert.equal(chooseAction(view), south)
  view.unseen.z1 = 0
  assert.equal(chooseAction(view).type, 'discard')
})

test('sanma CPU keeps dora and prefers a safe discard against riichi', () => {
  const view = viewOf('p222345s223566z1z5')
  view.indicators = ['z4']
  assert.equal(chooseAction(view).tile, 'z5')
  view.seats[1].riichi = 1
  view.seats[1].river.push({ tile: 'z1', called: true })
  assert.equal(chooseAction(view).tile, 'z1')
})

test('sanma CPU declines a split fourth kan', () => {
  const kan = { type: 'kan', meld: 'p7777' }
  const view = viewOf('p1234567777s238s9', [kan])
  assert.equal(chooseAction(view), kan)
  view.seats[1].melds = ['z5555', 'z6666', 's4444']
  assert.equal(chooseAction(view).type, 'discard')
})

test('sanma CPU takes a direct kan without opening a closed tenpai hand', () => {
  const kan = { type: 'kan', kind: 'daiminkan', meld: 'p1111+', tile: 'p1' }
  assert.equal(chooseAction(viewOf('p111234s3379,z555-', [kan])), kan)
  assert.equal(chooseAction(viewOf('p111234s3379z555', [kan])).type, 'pass')
})
