import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '@kobalab/majiang-core'
import { legalActions } from '../src/engine/actions.js'
import { TableGame } from '../src/engine/match.js'
import { discardPreviews, visibleTable } from '../src/engine/presentation.js'
import { coreRuleOptions } from '../src/engine/rules.js'

// After discarding North, 2s completes sanshoku and 5s does not.
function table({ hand = 'm234567p234s34z11z4', seat = 1, rules } = {}) {
  const players = Array.from({ length: 4 }, () => ({ action() {} }))
  const game = new TableGame(players, () => {}, Majiang.rule(coreRuleOptions(rules)))
  game.onDeal = () => {}
  game._sync = true
  game.kaiju((4 - seat) % 4)
  game.qipai()
  game._diyizimo = false
  game._status = 'zimo'
  game.model.lunban = seat
  game.model.shan._baopai = ['z5']
  game.model.shoupai[seat] = Majiang.Shoupai.fromString(hand)
  return game
}

function previews(game) {
  const l = game.model.lunban
  const actions = legalActions(game, { zimo: { l, p: game.model.shoupai[l]._zimo } })
  return discardPreviews(game, visibleTable(game, game.model), actions)
}

test('each wait has separate dama and riichi scores based only on public information', () => {
  const game = table()
  game.model.changbang = 3
  game.model.lizhibang = 2
  game.model.shoupai[2] = Majiang.Shoupai.fromString('m123p123s25550z66')
  const options = previews(game)
  assert.deepEqual(Object.keys(options), ['z4'])
  const preview = options.z4
  assert.deepEqual(preview.scores, [
    { tile: 's2', remaining: 4, ron: 2600, tsumo: 4000, payments: [1000, 2000] },
    { tile: 's5', remaining: 3, ron: null, tsumo: 1100, payments: [300, 500] },
    { tile: 's0', remaining: 1, ron: null, tsumo: 2000, payments: [500, 1000] },
  ])
  assert.equal(preview.riichiLevel, 1)
  assert.deepEqual(preview.riichiScores, [
    { tile: 's2', remaining: 4, ron: 5200, tsumo: 7900, payments: [2000, 3900] },
    { tile: 's5', remaining: 3, ron: 1300, tsumo: 2000, payments: [500, 1000] },
    { tile: 's0', remaining: 1, ron: 2600, tsumo: 4000, payments: [1000, 2000] },
  ])
  assert.equal(game.model.shoupai[1].toString(), 'm234567p234s34z11z4')
  assert(!visibleTable(game, game.model).waitPreview)
})

test('dealer quotes all-pay amounts and respects disabled reds and insufficient riichi points', () => {
  const game = table({ seat: 0, rules: { redFives: false } })
  game.model.defen[0] = 900
  const preview = previews(game).z4
  assert(!preview.riichiScores)
  assert.deepEqual(preview.scores, [
    { tile: 's2', remaining: 4, ron: 3900, tsumo: 6000, payments: [2000] },
    { tile: 's5', remaining: 4, ron: null, tsumo: 1500, payments: [500] },
  ])
})

test('open tanyao is optional and a red winning tile alone cannot give an open hand yaku', () => {
  const hand = 'm567p234s3488z4,m2-34'
  const open = previews(table({ hand })).z4
  assert(!open.riichiScores)
  assert.deepEqual(open.scores.map(s => s.ron), [2000, 1000, 2000])
  const closedOnly = previews(table({ hand, rules: { openTanyao: false } })).z4
  assert.deepEqual(closedOnly.scores, [
    { tile: 's2', remaining: 4, ron: 1000, tsumo: 1100, payments: [300, 500] },
    { tile: 's5', remaining: 3, ron: null, tsumo: null, payments: null },
    { tile: 's0', remaining: 1, ron: null, tsumo: null, payments: null },
  ])
})

test('discarding a red five or keeping it yields different scores for the same wait', () => {
  const options = previews(table({ hand: 'm234p234s34z11m406m5' }))
  assert.equal(options.m0.scores[0].ron, 2600)
  assert.equal(options.m5.scores[0].ron, 5200)
})

test('a seven-pairs wait with a red five in hand remains tenpai even with no copies left', () => {
  const game = table({ hand: 'm3344p33088s1188z4' })
  const score = { tile: 'p5', remaining: 3, ron: 3200, tsumo: 6400, payments: [1600, 3200] }
  assert.deepEqual(previews(game).z4.scores, [score])
  game.model.he[2].dapai('p5').dapai('p5')
  game.model.shan._baopai.push('p5')
  assert.deepEqual(previews(game).z4.scores, [{ ...score, remaining: 0 }])
})

test('a pon of all three ordinary fives leaves one red five for the standing hand', () => {
  const game = table()
  game.dapai('z4_')
  game.model.he[2].dapai('s5').fulou('s555-')
  game.model.shoupai[3] = Majiang.Shoupai.fromString('m123p123z1122,s555-')
  const preview = visibleTable(game, game.model).waitPreview
  assert.deepEqual(preview.waits[1], { tile: 's5', remaining: 1, ronYaku: false })
  assert.deepEqual(preview.scores.slice(1), [
    { tile: 's0', remaining: 1, ron: null, tsumo: 2000, payments: [500, 1000] },
  ])
})

test('furiten on a red five applies to all waits without removing tsumo or changing yaku', () => {
  const game = table()
  game.model.he[1].dapai('s0')
  const preview = previews(game).z4
  assert(preview.furiten)
  assert.deepEqual(preview.scores.map(s => s.tile), ['s2', 's5'])
  assert.deepEqual(preview.scores.map(s => s.tsumo), [4000, 1100])
  assert.deepEqual(preview.waits.map(w => w.ronYaku), [true, false])
  game.dapai('z4_')
  const standing = visibleTable(game, game.model).waitPreview
  assert(standing.furiten)
  assert.deepEqual(standing.scores, preview.scores)
})

test('standing riichi keeps the declared level without adding ippatsu or hidden dora', () => {
  for (const firstTurn of [false, true]) {
    const game = table()
    game._diyizimo = firstTurn
    game.model.shan._fubaopai = ['s4']
    const preview = previews(game).z4
    assert.equal(preview.riichiLevel, firstTurn ? 2 : 1)
    assert.equal(preview.riichiScores[1].ron, firstTurn ? 2600 : 1300)
    game.dapai('z4_*')
    const standing = visibleTable(game, game.model).waitPreview
    assert.deepEqual(standing.scores, preview.riichiScores)
    assert.equal(standing.riichiLevel, preview.riichiLevel)
    assert(!standing.riichiScores)
    game._status = 'pingju'
    assert(!visibleTable(game, game.model).waitPreview)
  }
})

test('kiriage and extra visible dora indicators affect the applicable waits', () => {
  const game = table({ rules: { kiriage: true } })
  game.model.shan._baopai.push('s4')
  const scores = previews(game).z4.riichiScores
  assert.deepEqual(scores[0].payments, [2000, 4000])
  assert.deepEqual(scores.map(s => s.ron), [5200, 2600, 5200])
})

test('a liable player pays for big three dragons so no ordinary tsumo split is shown', () => {
  const game = table({ hand: 'm12s22z4,z555+,z666-,z777=' })
  assert.deepEqual(previews(game).z4.scores, [
    { tile: 'm3', remaining: 4, ron: 32000, tsumo: 32000, payments: null },
  ])
})
