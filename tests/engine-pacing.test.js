import assert from 'node:assert/strict'
import test from 'node:test'
import { createLocalMatch } from '../src/engine/match.js'
import { checkpoint } from './fixtures/pacing.mjs'

function table(t, options = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const states = []
  let save
  const match = createLocalMatch({ firstDealer: 0, speedMs: 0, presentation: true, ...options },
    state => states.push(state), data => { save = data })
  t.after(() => match.dispose())
  const tick = (ms = 0) => {
    t.mock.timers.tick(ms)
    return states.at(-1)
  }
  match.start()
  tick()
  return {
    match, states, tick,
    checkpoint: () => save,
    play(type) {
      const action = states.at(-1).actions.find(a => a.type === type && (type !== 'riichi' || a.drawn))
      assert(action, 'expected ' + type)
      assert(match.act(action.id))
      return tick()
    },
    release() {
      const state = states.at(-1)
      assert(state.awaitingPresentation)
      assert(match.presented(state.event.seq))
      return tick()
    },
  }
}

test('table presentation and CPU dwell overlap, while manual choices still require a reply', t => {
  const { match, states, release, tick } = table(t, { speedMs: 195 })
  const deal = states[0]
  assert.equal(deal.event.type, 'deal')
  assert.equal(match.presented(deal.event.seq + 1), false)
  assert.equal(tick(1500), deal)
  const draw = release() // Dwell has elapsed, so the first draw needs no additional delay.
  assert.equal(draw.event.type, 'draw')
  assert.equal(match.presented(deal.event.seq), false)
  const move = draw.actions.find(a => a.type === 'discard')
  assert.equal(match.act(move.id), false)
  assert.equal(release(), draw)
  assert.equal(match.presented(draw.event.seq), false)
  assert(match.act(move.id))
  assert.equal(match.act(move.id), false)
  const accepted = tick(194)
  assert.equal(accepted.event.seq, draw.event.seq)
  assert.equal(accepted.awaitingPresentation, false)
  assert.deepEqual(accepted.actions, [])
  const discard = tick(1)
  assert.equal(discard.event.type, 'discard')
  assert.equal(tick(5000), discard)
  match.dispose()
  assert.equal(match.presented(discard.event.seq), false)
})

test('checkpoint replay skips holds, live riichi and forced tsumogiri wait for the display', t => {
  const resume = checkpoint(['m123456789p34s22', 'm123p4678s34679z2', 'm24568p2679s468z3',
    'm13479p467s1358z4'], ['z1', 'z5', 'z6', 'z7', 's9'])
  const { states, tick, play, release } = table(t, { resume })
  assert.equal(states.length, 1)
  assert.equal(states[0].awaitingPresentation, false)
  const riichi = play('riichi')
  assert.equal(riichi.event.type, 'riichi')
  assert.equal(tick(5000), riichi)
  assert.equal(riichi.riichiSticks, 0)
  assert.equal(riichi.players[0].riichi, false)
  assert(riichi.players[0].discards.at(-1).riichi)
  for (let player = 1; player <= 3; player++) {
    const draw = release()
    assert.equal(draw.event.type, 'draw')
    assert.equal(draw.event.player, player)
    assert.equal(draw.riichiSticks, 1)
    assert(draw.players[0].riichi)
    assert.equal(draw.players[0].score, 24000)
    assert.equal(release().event.type, 'discard')
  }
  const forced = release()
  assert.equal(forced.drawn, 's9')
  assert.deepEqual(forced.actions, [])
  assert.equal(tick(5000), forced)
  const discard = release()
  assert.equal(discard.event.tile, 's9')
  assert(discard.players[0].discards.at(-1).tsumogiri)
})

// Replay legal CPU commands to distinguish which of two identical fives
// left the hand, independent of the stock player's choice of discard.
for (const [label, hand, draws, commands, expected, opponentTedashi = 'actual'] of [
  ['first ordinary copy, draw matches', 'm123p3055s34579z2', ['z1','p5'], ['p5'], 5],
  ['red five', 'm123p3055s34579z2', ['z1','p5'], ['p0'], 4],
  ['draw matching a pair', 'm123p3055s34579z2', ['z1','p5'], ['p5_'], 'draw'],
  ['only ordinary five is the draw', 'm123p3067s34579z2', ['z1','p5'], ['p5'], 'draw'],
  ['chi leaves eleven standing tiles', 'm123p4567s118z222', ['p3'], ['p3-45','z2'], 8],
  ['riichi declaration', 'm123456789p34s2z6', ['z1','s2'], ['z6*'], 12],
  ['random keeps the slot private', 'm123p3055s34579z2', ['z1','p5'], ['p5'], null, 'random'],
  ['center keeps the slot private', 'm123p3055s34579z2', ['z1','p5'], ['p5'], null, 'center'],
]) test('opponent discard origin: ' + label, t => {
  const resume = {
    ...checkpoint(['m123456789p34s22', hand, 'm24568p2679s468z3', 'm13479p467s1358z4'], draws),
    gameId: 'base', version: 3, cpu: [null, null, null], cpuLog: [commands, [], []],
  }
  const { match, states, tick, release, checkpoint: saved } = table(t, { resume, opponentTedashi })
  const draw = states.at(-1).actions.find(a => a.type === 'discard' && a.drawn)
  assert(match.act(draw.id))
  assert(!('handIndex' in tick().event))
  assert(!('handIndex' in release().event))
  const { event, players } = release()
  assert.equal(event.player, 1)
  assert.equal(event.tile, commands.at(-1).slice(0, 2))
  assert.equal(event.type, commands.at(-1).endsWith('*') ? 'riichi' : 'discard')
  assert.equal(players[1].discards.at(-1).tsumogiri, expected === 'draw')
  if (typeof expected === 'number') assert.equal(event.handIndex, expected)
  else assert(!('handIndex' in event))
  assert(!JSON.stringify([players, saved()]).includes('"handIndex"'))
})

test('kan dora reveals only the indicator, leaving the hold to the replacement draw', t => {
  const resume = checkpoint(['m111p134s289z4567', 'm234567p123s123z1', 'm678p234567s789z1',
    'm248p4678s34679z4'], ['m1'])
  const { match, states, play, release } = table(t, { resume })
  const kan = play('kan')
  assert.equal(kan.event.type, 'kan')
  const draw = release()
  const notice = states.at(-2)
  assert.equal(notice.event.type, 'dora')
  assert.equal(notice.awaitingPresentation, false)
  assert.equal(match.presented(notice.event.seq), false)
  assert.deepEqual(notice.dora, [...kan.dora, notice.event.tile])
  assert.equal(notice.remaining, kan.remaining)
  assert.equal(notice.drawn, null)
  assert.equal(draw.event.type, 'draw')
  assert(draw.drawn && draw.awaitingPresentation)
  assert.equal(draw.remaining, kan.remaining - 1)
})

test('the fourth accepted riichi debits the stick before the immediate draw result', t => {
  const resume = checkpoint(['m123456789p34s22', 'm123456789s34p22', 'm123456789s67p88',
    'm123406789p67s88'], ['z1', 'z1', 'z1', 'z1'], 1)
  const { play, release, tick } = table(t, { resume, speedMs: 195 })
  const fourth = play('riichi')
  assert.equal(fourth.event.type, 'riichi') // No silent core call delay.
  assert.equal(fourth.riichiSticks, 3)
  release()
  assert.equal(tick(195), fourth)
  assert.equal(tick(499), fourth) // The non-call pause before 四家立直 is unchanged.
  const draw = tick(1)
  assert.equal(draw.result.title, '四家立直')
  assert.equal(draw.awaitingPresentation, false)
  assert.equal(draw.riichiSticks, 4)
  assert.deepEqual(draw.players.map(p => p.score), [24000, 24000, 24000, 24000])
  assert.equal(play('next').phase, 'finished')
})

test('double ron cancels a declaration stake and preserves both breakdowns on resume', t => {
  const resume = checkpoint(['m123456789p34s22', 'm123p123s123z5551', 'm789p789s789z6661',
    'm248p4678s34679z4'], ['z1'])
  const { match, play, release, tick, checkpoint: saved } = table(t, { resume, speedMs: 195 })
  play('riichi')
  release()
  const first = tick(195)
  assert.equal(first.awaitingPresentation, false)
  assert.equal(first.riichiSticks, 0)
  assert.equal(first.players[0].score, 25000)
  assert.equal(first.players[0].riichi, false)
  assert(first.result.moreWinners)
  const second = play('next')
  assert.equal(second.players[0].riichi, false)
  assert.equal(second.result.moreWinners, false)
  assert.equal(second.result.previousWins.length, 1)
  assert.deepEqual(second.result.previousWins[0].deltas, first.result.deltas)
  assert.equal(second.result.previousWins[0].previousWins, undefined)
  const restore = saved()
  assert.deepEqual(play('next').players.map(p => p.score), [9000, 33000, 33000, 25000])
  match.dispose()
  let restored
  const replay = createLocalMatch({ resume: restore, presentation: true }, s => { restored = s })
  t.after(() => replay.dispose())
  replay.start()
  t.mock.timers.tick(0)
  assert.deepEqual(restored, second)
})
