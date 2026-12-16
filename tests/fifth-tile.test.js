import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '@kobalab/majiang-core'
import { legalActions } from '../src/engine/actions.js'
import { TableGame } from '../src/engine/match.js'
import { discardPreviews, roundResult, visibleTable } from '../src/engine/presentation.js'
import { coreRuleOptions } from '../src/engine/rules.js'

function table(hand, drawn = 'z4') {
  const players = Array.from({ length: 4 }, () => ({ action() {} }))
  const game = new TableGame(players, () => {}, Majiang.rule(coreRuleOptions({ tenpaiRenchan: true })))
  game.onDeal = () => {}
  game._sync = true
  game.kaiju(0)
  game.qipai()
  game._diyizimo = false
  game._status = 'zimo'
  const model = game.model
  model.lunban = 0
  model.shan._baopai = ['z6']
  // East is the player. All opponents start noten and no river qualifies for nagashi.
  model.shoupai[0] = Majiang.Shoupai.fromString(hand).zimo(drawn)
  for (let i = 1; i < 4; i++) model.shoupai[i] = Majiang.Shoupai.fromString('m6789p36s1589z123')
  model.he.forEach((river, i) => river.dapai(['s2', 's3', 's4', 's6'][i]))
  return game
}

function drawActions(game) {
  return legalActions(game, { zimo: { l: 0, p: game.model.shoupai[0]._zimo } })
}

function discardDrawn(game, waits, riichi) {
  const actions = drawActions(game)
  const before = visibleTable(game, game.model)
  const preview = discardPreviews(game, before, actions)[before.drawn]
  assert.equal(actions.some(a => a.type === 'riichi' && a.drawn), riichi)
  assert.equal(game.allow_lizhi(before.drawn + '_'), riichi)
  if (waits.length) assert.deepEqual(preview.waits.map(w => w.tile), waits)
  else assert.equal(preview, undefined)

  game.dapai(before.drawn + '_')
  const standing = visibleTable(game, game.model)
  assert.equal(standing.shanten, waits.length ? 0 : 1)
  assert.deepEqual(standing.waits, waits)
  if (!waits.length) assert.equal(standing.waitPreview, null)
  return { preview, standing }
}

function exhaust(game) {
  game.model.shan._pai.length = 14
  game.pingju('')
  const result = roundResult(game.model, game._paipu.log[0].at(-1))
  assert.equal(result.title, '流局')
  return result
}

test('123 222 13 can regroup to 123 123 22 when the triplet is concealed', () => {
  const game = table('m11222233p789z55')
  discardDrawn(game, ['z5'], true)
  const result = exhaust(game)
  assert.deepEqual(result.revealed.map(r => r.waits), [['z5']])
  assert.deepEqual(result.deltas, [3000, -1000, -1000, -1000])
  assert.equal(game._lianzhuang, true)
})

for (const [kind, hand] of [
  ['pon', 'm11233p789z55,m222+'],
  ['chi and pon', 'm13p789z55,m123-,m222+'],
  ['four concealed copies', 'm1111p123456789'],
  ['concealed kan', 'm13p123789z55,m2222'],
  ['open kan', 'm13p123789z55,m2222+'],
  ['added kan', 'm13p123789z55,m222+2'],
  ['kan with a red five', 'm46p123789z55,m5550'],
  ['red five in hand alongside a pon of ordinary fives', 'm44066p789z55,m555+'],
]) {
  test(`a fifth copy is the only completion after discarding North (${kind})`, () => {
    const game = table(hand)
    discardDrawn(game, [], false)
    const result = exhaust(game)
    assert.deepEqual(result.revealed, [])
    assert.deepEqual(result.deltas, [0, 0, 0, 0])
    assert.equal(game._lianzhuang, false)
  })
}

test('drawn-hand shanten checks every discard for a legal wait', () => {
  const blocked = table('m13p123789z55,m2222')
  const before = visibleTable(blocked, blocked.model)
  assert.equal(before.shanten, 1)
  assert.deepEqual(discardPreviews(blocked, before, drawActions(blocked)), {})

  // Keeping North and discarding one of the four 1m gives a real North wait.
  const alternative = table('m1111p123456789')
  const drawn = visibleTable(alternative, alternative.model)
  assert.equal(drawn.shanten, 0)
  const previews = discardPreviews(alternative, drawn, drawActions(alternative))
  assert.deepEqual(previews.m1.waits.map(w => w.tile), ['z4'])
})

test('a fixed chi and three concealed twos still allow the hand to wait on White', () => {
  const game = table('m12223p789z55,m12-3')
  discardDrawn(game, ['z5'], false)
  assert.deepEqual(exhaust(game).revealed.map(r => r.waits), [['z5']])
})

test('a blocked dealer pays a tenpai nondealer and passes the dealership', () => {
  const game = table('m11233p789z55,m222+')
  game.model.shoupai[1] = Majiang.Shoupai.fromString('m678p456s123789z1')
  game.dapai('z4_')
  const result = exhaust(game)
  assert.deepEqual(result.revealed.map(r => [r.id, r.waits]), [[1, ['z1']]])
  assert.deepEqual(result.deltas, [-1000, 3000, -1000, -1000])
  assert.equal(game._lianzhuang, false)
})

test('34 after a kan of twos retains only the five, including its red score', () => {
  const game = table('m34p123789z55,m2222')
  const { preview, standing } = discardDrawn(game, ['m5'], true)
  for (const scores of [preview.scores, preview.riichiScores, standing.waitPreview.scores]) {
    assert.deepEqual(scores.map(s => s.tile), ['m5', 'm0'])
  }
  assert.deepEqual(exhaust(game).revealed.map(r => r.waits), [['m5']])
})

test('four copies in an opponent’s river still allow riichi', () => {
  const game = table('m13p123456789z55')
  game.model.he[1].dapai('m2').dapai('m2').dapai('m2').dapai('m2')
  const { preview, standing } = discardDrawn(game, ['m2'], true)
  assert.equal(preview.waits[0].remaining, 0)
  assert.equal(standing.furiten, false)
  assert.deepEqual(exhaust(game).deltas, [3000, -1000, -1000, -1000])
})

test('discarding the fourth copy after a pon leaves a real wait in furiten', () => {
  const game = table('m13p123789z55,m222+', 'm2')
  const { preview, standing } = discardDrawn(game, ['m2'], false)
  assert.equal(preview.waits[0].remaining, 0)
  assert.equal(preview.furiten, true)
  assert.equal(standing.furitenReason, '捨て牌フリテン')
  assert.deepEqual(exhaust(game).revealed.map(r => r.waits), [['m2']])
})

test('post-riichi kans compare the actual waits before and after the kan', () => {
  // A kan of 2m would reduce the 2m/5m wait to just 5m.
  const changed = table('m1112223455p123*', 'm2')
  assert(!drawActions(changed).some(a => a.type === 'kan'))
  // 4m is already locked in a kan. The only wait is 5m either way.
  const same = table('m1112223335*,m4444', 'm3')
  assert(drawActions(same).some(a => a.type === 'kan' && a.reply.gang === 'm3333'))
})
