import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '../src/engine/core.js'
import { TableGame } from '../src/engine/match.js'
import { roundResult } from '../src/engine/presentation.js'
import { coreRuleOptions } from '../src/engine/rules.js'
import { checkpoint } from './fixtures/pacing.mjs'

const rule = Majiang.rule(coreRuleOptions({ length: 'single' }))

function checkPoints(values, total) {
  assert.ok(values.every(n => Number.isSafeInteger(n) && n % 100 === 0), String(values))
  assert.equal(values.reduce((a, b) => a + b), total)
}

function deal(hands, draws, rinshan = []) {
  const { round: { wall } } = checkpoint(hands, draws)
  // Replacement draws come from the other end. Move existing tiles so
  // the fixture still has all 136 tiles, including the three red fives.
  const unplanned = wall.length - 52 - draws.length
  for (const [i, tile] of rinshan.entries()) {
    const j = wall.indexOf(tile, i)
    assert.ok(j >= i && j < unplanned)
    wall.splice(i, 0, ...wall.splice(j, 1))
  }
  const game = new TableGame(Array(4).fill({ action() {} }), () => {}, rule)
  game.onDeal = shan => {
    shan._pai = wall
    shan._baopai = [wall[4]]
    shan._fubaopai = [wall[9]]
  }
  game._sync = true
  game.kaiju(0)
  game.model.changbang = 1
  game.qipai()
  return game
}

function step(game, replies = {}) {
  for (let id = 0; id < 4; id++) game.reply(id, replies[id])
  game.next()
  // The last settlement has already awarded any outstanding deposits.
  const sticks = game._status === 'jieju' ? 0 : game.model.lizhibang
  checkPoints(game.model.defen, 4 * rule['配給原点'] - 1000 * sticks)
  if (game._status === 'hule' || game._status === 'pingju') {
    const result = roundResult(game.model, game._paipu.log.at(-1).at(-1))
    checkPoints(result.deltas, game._status === 'hule' ? 1000 * sticks : 0)
    return result
  }
}

function drawAndDiscard(game, id, dapai) {
  step(game)
  step(game, { [id]: { dapai } })
  const discard = game._paipu.log[0].findLast(event => event.dapai)
  assert.deepEqual(discard.dapai, { l: id, p: dapai })
}

test('four kans, one honba: South supplies the last dragon, West supplies the fourth kan', () => {
  // Liability example S346, docs/research/sources.md#s346
  const game = deal([
    'm11z55556666777', 'm234678p3468s78z1', 'm234678p4678s34z2', 'm236789p134s179z3',
  ], ['m1', 'z7', 's2', 'm1'], ['p2', 's4', 's6', 'p2'])
  for (const gang of ['z5555', 'z6666']) {
    step(game)
    step(game, { 0: { gang } })
  }
  drawAndDiscard(game, 0, 's4_')
  drawAndDiscard(game, 1, 'z7_')
  step(game, { 0: { fulou: 'z7777+' } })
  drawAndDiscard(game, 0, 's6_')
  drawAndDiscard(game, 1, 's2_')
  drawAndDiscard(game, 2, 'm1_')
  step(game, { 0: { fulou: 'm1111=' } })
  step(game)
  const result = step(game, { 0: { hule: '-' } })
  assert.equal(result.kind, 'tsumo')
  assert.equal(game._paipu.log[0].at(-1).hule.shoupai, 'p2p2,z5555,z6666,z7777+,m1111=')
  assert.equal(result.points, 96000)
  assert.deepEqual(result.deltas, [96300, -64100, -16100, -16100])
  assert.deepEqual(result.yaku.map(y => [y.name, y.liable]), [['大三元', 1], ['四槓子', undefined]])
  step(game)
  assert.equal(game._status, 'jieju')
  assert.deepEqual(game.model.defen, [121300, -39100, 8900, 8900])
})

// Rotate the table so South wins and West is player 0. The core, rather
// than the test, determines which yaku (if any) carry liability.
function southWins(code, tile, from = null) {
  const hand = Majiang.Shoupai.fromString(code)
  const param = Majiang.Util.hule_param({ rule, menfeng: 1, changbang: 1 })
  const score = from ? Majiang.Util.hule(hand, tile + from, param)
    : Majiang.Util.hule(hand.zimo(tile), null, param)
  if (from) hand.zimo(tile)
  const model = { player_id: [2, 3, 0, 1], defen: Array(4).fill(25000) }
  const hule = { ...score, shoupai: hand.toString(), l: 1, baojia: from ? { '+': 2, '=': 3, '-': 0 }[from] : null }
  const result = roundResult(model, { hule })
  checkPoints(result.deltas, 0)
  assert.equal(result.winner, 3)
  return result
}

test('liability follows the supplying player across seat rotation, ron and added kan', () => {
  const dragons = 'm12s22,z555-,z666=,z777+'
  for (const [from, loser, deltas] of [
    [null, null, [-32300, 0, 0, 32300]],
    ['+', 0, [-32300, 0, 0, 32300]],
    ['=', 1, [-16000, -16300, 0, 32300]],
  ]) {
    const result = southWins(dragons, 'm3', from)
    assert.equal(result.loser, loser)
    assert.equal(result.yaku[0].liable, 0)
    assert.deepEqual(result.deltas, deltas)
  }
  assert.equal(southWins(dragons + '7', 'm3').yaku[0].liable, 0)
  for (const [source, payer] of [['+', 0], ['=', 1], ['-', 2]]) {
    const winds = southWins('p9,z111-,z222-,z333=,z444' + source, 'p9')
    assert.deepEqual(winds.yaku.map(y => [y.name, y.liable]), [['大四喜', payer]])
    assert.equal(winds.deltas[payer], -64300)
    assert.equal(winds.deltas[3], 64300)
  }
})

test('the all-honors component is settled normally alongside liable big three dragons', () => {
  const honors = 'z1112,z555-,z666=,z777+'
  const tsumo = southWins(honors, 'z2')
  assert.deepEqual(tsumo.yaku.map(y => [y.name, y.liable]), [['大三元', 0], ['字一色', undefined]])
  assert.deepEqual(tsumo.deltas, [-40100, -8100, -16100, 64300])
  assert.deepEqual(southWins(honors, 'z2', '=').deltas, [-16000, -48300, 0, 64300])
})

test('hidden dragon triplets, a final concealed kan and ron completing the set incur no liability', () => {
  for (const result of [
    southWins('m12s22z555,z666=,z777+', 'm3'),
    southWins('m12s22,z555-,z666=,z7777', 'm3'),
    southWins('m123s22z77,z555-,z666=', 'z7', '+'),
  ]) {
    assert.deepEqual(result.yaku.map(y => [y.name, y.liable]), [['大三元', undefined]])
  }
})

test('riichi deposit is paid once on double ron or awarded at the end after an exhaustive draw', () => {
  for (const ron of [true, false]) {
    const game = deal([
      'm123456789p34s22', 'm123p123s123z5551', 'm789p789s789z6661', 'm248p4678s34679z4',
    ], ['z2', 's4', 'm7', 'z1'])
    drawAndDiscard(game, 0, 'z2_*')
    drawAndDiscard(game, 1, 's4_')
    assert.equal(game.model.lizhibang, 1)
    drawAndDiscard(game, 2, 'm7_')
    drawAndDiscard(game, 3, 'z1_')
    if (ron) {
      const first = step(game, { 1: { hule: '-' }, 2: { hule: '-' } })
      assert.equal(first.winner, 1)
      assert.equal(step(game).winner, 2)
    } else {
      for (let i = 0; i < 140 && game._status !== 'pingju'; i++) step(game)
      assert.equal(game._status, 'pingju')
      assert.equal(game.model.lizhibang, 1)
    }
    step(game)
    assert.equal(game._status, 'jieju')
    assert.deepEqual(game.model.defen, ron ? [24000, 34300, 33000, 8700] : [25000, 27000, 26000, 22000])
  }
})
