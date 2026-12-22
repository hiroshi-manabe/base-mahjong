import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '../src/engine/core.js'
import { coreRuleOptions, rulesForMatch } from '../src/engine/rules.js'
import { SCORE_PAIRS, UMA, PRESETS, bonuses, endsMatch, settlement } from '../src/engine/scoring.js'
import { TableGame, createLocalMatch } from '../src/engine/match.js'
import { checkpoint } from './fixtures/pacing.mjs'

const rule = options => Majiang.rule(coreRuleOptions(options))

test('starting scores and return points are independent of the extension target', () => {
  for (const length of ['single','east','south']) {
    for (const points of Object.keys(SCORE_PAIRS)) for (const uma of Object.keys(UMA)) {
      const r = rule({ points, uma, length, target: 35000 })
      const [start, base] = SCORE_PAIRS[points]
      assert.equal(r['配給原点'], start)
      assert.equal(r['返し点'], base)
      assert.equal(r['終局点'], 35000)
      const scores = [start - 700, start - 1400, start, start + 1100]
      const result = settlement(r, scores, 1, 1)
      assert.deepEqual(result.defen, [start - 700, start - 1400, start, start + 2100])
      assert.deepEqual(result.rank, [3,4,2,1])
      assert.equal(result.point[2], ((start - base) / 1000 + UMA[uma][1]).toFixed(1))
      assert.equal(result.point[3], (2.1 + 3 * (base - start) / 1000 + UMA[uma][0]).toFixed(1))
      assert.equal(result.point.reduce((sum, p) => sum + Math.round(10 * p), 0), 0)
      assert.equal(scores[3], start + 1100)
    }
  }
  assert.deepEqual(bonuses(rule({})), [40,10,-10,-20])
  assert.deepEqual(bonuses(rule({points: '25/25', uma: 'none'})), [0,0,0,0])
  for (const [,points,uma] of PRESETS) {
    assert(Object.hasOwn(SCORE_PAIRS, points))
    assert(Object.hasOwn(UMA, uma))
  }
})

test('the settled score includes residual sticks, awarded after breaking ties by initial seat', () => {
  assert.deepEqual(settlement(rule({}), [24000,24000,24000,24000], 2, 4), {
    defen: [24000,24000,28000,24000], rank: [3,4,1,2], point: ['-16.0','-26.0','38.0','4.0'],
  })
})

test('a custom 20,000-point game reports the matching final scores and placement points', t => {
  t.mock.timers.enable({ apis:['setTimeout'] })
  const resume = checkpoint(['m123456789p34s22','m123p4678s34679z2',
    'm24568p2679s468z3','m13479p467s1358z4'], ['p2'])
  resume.version = 2
  resume.rules = rulesForMatch({length:'single',points:'20/25',uma:'10-30',level:'strong'})
  resume.round.defen.fill(20000)
  let state, saved
  const game = createLocalMatch({resume,speedMs:0}, s => {state = s}, s => {saved = s})
  t.after(() => game.dispose())
  game.start()
  t.mock.timers.tick(0)
  assert.equal(state.legacyCPU,false)
  for (const type of ['tsumo','next']) {
    assert(game.act(state.actions.find(a => a.type === type).id))
    t.mock.timers.tick(0)
  }
  assert.equal(state.phase,'finished')
  // Dealer's heavenly hand pays 16,000 all. First takes 20 oka and 30 uma.
  assert.deepEqual(state.standings.map(s => s.score),[68000,4000,4000,4000])
  assert.deepEqual(state.standings.map(s => s.points),[93,-11,-31,-51])
  assert.equal(saved,null)
})

test('the referee and the search use the same sudden death, dealer stop and bust rules', () => {
  const scores = [27000,29000,20000,24000]
  const east = rule({ length:'east', target:25000, extension:true })
  const south = rule({ length:'south', points:'25/25', target:30000 })
  assert(endsMatch(east, 3, scores, 2, true)) // id 1 is the dealer.
  assert(!endsMatch(east, 3, scores, 2, true, true))
  assert(!endsMatch(east, 3, scores, 1, true))
  assert(!endsMatch(south, 7, scores, 2, false))
  assert(!endsMatch(south, 10, scores, 2, false))
  assert(!endsMatch(south, 11, scores, 2, true))
  assert(endsMatch(south, 11, scores, 2, false))
  assert(endsMatch(south, 8, [30000,29000,17000,24000], 2, true))
  assert(!endsMatch(south, 1, [0,50000,25000,25000], 2, false))
  assert(endsMatch(south, 1, [-100,50100,25000,25000], 2, false))
  assert(!endsMatch(rule({bustEnd:false}), 1, [-100,50100,25000,25000], 2, false))

  for (const target of [25000,30000,35000]) {
    const game = new TableGame(Array.from({length:4}, () => ({action(){}})), () => {},
      rule({length:'east', points:'30/30', uma:'5-10', target, extension:true}))
    game.onDeal = () => {}
    game._sync = true
    game.kaiju(1)
    assert.deepEqual(game.model.defen, Array(4).fill(30000))
    game.model.jushu = 3
    game.qipai()
    game.last()
    if (target > 30000) {
      assert.equal(game.model.zhuangfeng, 1)
      assert.equal(game.model.jushu, 0)
    } else {
      assert.equal(game._status, 'jieju')
      assert.deepEqual(game._paipu.rank, [4,1,2,3])
      assert.deepEqual(game._paipu.point, ['-10.0','10.0','5.0','-5.0'])
    }
  }
})

test('bad option keys fall back to defaults and cannot become rule values', () => {
  const defaults = rulesForMatch()
  for (const bad of ['__proto__', 'constructor', '30/35', 100000, null, [], ['strong'], ['30/30'], false]) {
    const r = rulesForMatch({points:bad, uma:bad, level:bad, target:bad})
    assert.deepEqual(r, defaults)
  }
})

test('replay persists the policy, nonstandard starting total and lineup through CPU decisions', t => {
  t.mock.timers.enable({ apis:['setTimeout'] })
  function open(options) {
    const log = {}
    const match = createLocalMatch({ firstDealer:0, speedMs:0, ...options },
      state => { log.state = state }, save => { log.save = structuredClone(save) })
    t.after(() => match.dispose())
    match.start()
    t.mock.timers.tick(0)
    return { log, match }
  }
  for (const [level, points] of [['easy','20/25'],['normal','25/25'],['strong','30/30']]) {
    const options = { rules:{length:'south', level, points, uma:'10-30', target:35000}, lineup:['10','05','03','15'] }
    const { match, log } = open(options)
    assert.equal(log.save.version, 2)
    assert.deepEqual(log.save.round.defen, Array(4).fill(SCORE_PAIRS[points][0]))
    const tile = log.state.actions.find(a => a.type === 'discard' && a.drawn)
    assert(match.act(tile.id))
    t.mock.timers.tick(0)
    match.dispose()
    const replay = open({resume:log.save})
    assert.deepEqual(replay.log.state, log.state)
    assert.equal(replay.log.save.rules.level, level)
    assert.deepEqual(replay.log.save.decisions, log.save.decisions)
    replay.match.dispose()
    const invalid = open({resume:{...log.save, rules:{...log.save.rules, level:'invalid'}}})
    assert.equal(invalid.log.save.rules.level, 'normal')
    assert.deepEqual(invalid.log.save.decisions, [])
    invalid.match.dispose()
    // Invalid even with the correct total, or with valid denominations
    // but an unfunded riichi deposit. Neither can resume the saved hand.
    for (const [transfer, sticks] of [[150, 0], [0, 1]]) {
      const round = structuredClone(log.save.round)
      round.defen[0] -= transfer
      round.defen[1] += transfer
      round.lizhibang = sticks
      const fresh = open({resume:{...log.save, round}})
      assert.deepEqual(fresh.log.save.decisions, [])
      assert.equal(fresh.log.save.round.lizhibang, 0)
      assert.deepEqual(fresh.log.save.round.defen, Array(4).fill(25000))
      fresh.match.dispose()
    }
  }
})
