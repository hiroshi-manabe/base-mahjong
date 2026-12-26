import test from 'node:test'
import assert from 'node:assert/strict'
import { checkpoint } from './fixtures/pacing.mjs'
import { createLocalMatch } from '../src/engine/match.js'
import { validPolicyLog } from '../src/engine/cpu/policy.js'
import { validateScenario } from '../src/engine/scenario-options.js'
import { publicAbilities } from '../src/games/extension-host.js'
import { scenarioDescription } from '../src/games/scenario-info.js'

const hands = ['m123p4678s34679z2','m24568p2679s468z3','m13479p467s1358z4','m123456789p34s22']
const wall = checkpoint(hands,['z1','p0','z3','m9','s9','z2']).round.wall
const power = {capacity:5,initial:4,exchange:2,redeal:3,recharge:3}

function fixture(t, scenario, firstDealer = 0) {
  t.mock.timers.enable({apis:['setTimeout']})
  const options = {gameId:'base', modeId:'training', speedMs:0, rules:{length:'single'},firstDealer,scenario}
  const tick = () => t.mock.timers.tick(0)
  let match, state, saved
  const states = []
  t.after(() => match?.dispose())
  function start(resume) {
    match?.dispose()
    states.length = 0
    match = createLocalMatch({...options,resume}, s => {
      states.push(s)
      state = s
    }, data => { saved = structuredClone(data) })
    match.start()
    tick()
  }
  function act(type) {
    const choice = state.actions.find(a => a.type === type && (type !== 'discard' || a.drawn))
    assert(choice, 'expected legal ' + type)
    assert(match.act(choice.id))
    assert(!match.act(choice.id))
    tick()
  }
  function nextDraw() {
    act('discard')
    for (let i = 0; i < 10 && state.actions.some(a => a.type === 'pass'); i++) act('pass')
    assert.equal(state.event.type, 'draw')
    assert.equal(state.event.player, 0)
  }
  return { start, states, act, nextDraw, get state() { return state }, get saved() { return saved } }
}

test('charge plans declare costs, capped refill and players explicitly, with legacy human uses still supported', () => {
  const scenario = {exchange:2, abilities:{1:power}}
  assert.deepEqual(validateScenario(scenario), scenario)
  const text = scenarioDescription(scenario)
  for (const label of ['交換 各局2回','下家','4/5','+3','交換に2','配り直しに3']) assert(text.includes(label))
  for (const abilities of [null, {}, [], {4:power}, {1:{}}, {1:{capacity:5}}, {2:{redeal:1}},
    ...[{capacity:100},{capacity:0},{exchange:0},{exchange:6},{redeal:1.1},{redeal:true},
      {initial:-1},{initial:6},{recharge:null},{recharge:6},{recharge:1.5},{power:'custom'}]
      .map(bad => ({0:{...power,...bad}}))]) {
    assert.throws(() => validateScenario({abilities}), /scenario.abilities/)
  }
  for (const key of ['exchange','redeal']) {
    assert.throws(() => validateScenario({[key]:1,abilities:{0:power}}), /scenario.abilities.0/)
  }
  assert(!validPolicyLog(['@m1']))
  assert(validPolicyLog(['@m0','p2_','@redeal','@pass'], true))
  for (const key of ['@z8','@m1_','@redeal!','@x','@ron']) assert(!validPolicyLog([key],true))
})

test('same-draw lockout, shared charge balance and confirmed spend survive replay without repeating the effect', t => {
  const f = fixture(t, {wall, abilities:{0:power},reveal:{hands:[2],waits:[1],next:3}})
  f.start()
  const before = publicAbilities(f.state)
  assert.equal(before.charges[0].balance,4)
  assert.deepEqual(before.available,{exchange:true,redeal:true})
  f.act('exchange')
  const after = publicAbilities(f.state)
  assert.equal(after.used,'exchange')
  assert.equal(after.spent,2)
  assert.equal(after.charges[0].balance,2)
  assert.equal(after.exchange,1)
  assert.equal(after.redeal,0)
  assert.deepEqual(after.available,{exchange:false,redeal:false})
  assert(Object.isFrozen(after.available) && Object.isFrozen(after.charges[0]))
  assert.deepEqual(Object.keys(after).sort(), ['available','charges','exchange','redeal','refilled','spent','used'])
  const expected = f.state
  f.start(f.saved)
  assert.deepEqual(f.state,expected)
  assert.deepEqual(publicAbilities(f.state,true), {...after,used:null,spent:0})
  f.nextDraw()
  const restored = publicAbilities(f.state)
  assert.equal(restored.refilled,3)
  assert.equal(restored.charges[0].balance,5)
  assert.deepEqual(restored.available,{exchange:true,redeal:false})
  assert.equal(restored.used,null)
  f.start(f.saved)
  assert.deepEqual(publicAbilities(f.state,true),{...restored,refilled:0})
})

test('redeal consumes once, does not count as a draw and leaves a separately affordable exchange legal', t => {
  const f = fixture(t,{wall,abilities:{0:{...power,initial:5}}})
  f.start()
  f.act('redeal')
  const after = publicAbilities(f.state)
  assert.equal(after.used,'redeal')
  assert.equal(after.spent,3)
  assert.equal(after.refilled,0)
  assert.equal(after.charges[0].balance,2)
  assert.deepEqual(after.available,{exchange:true,redeal:false})
  f.act('exchange')
  assert.equal(f.state.scenario.charges[0].balance,0)
  assert.equal(f.state.drawn,'z1')
  assert.equal(f.state.remaining,69)
  const expected = f.state
  f.start(f.saved)
  assert.deepEqual(f.state,expected)
})

test('the first ordinary draw uses the initial amount and recharge stops at capacity', t => {
  const f = fixture(t,{wall,abilities:{0:{capacity:3,initial:0,recharge:2,exchange:2}}})
  f.start()
  assert(!publicAbilities(f.state).available.exchange)
  f.nextDraw()
  assert.deepEqual(publicAbilities(f.state).charges[0],{capacity:3,balance:2,exchange:2})
  assert(publicAbilities(f.state).available.exchange)
  f.nextDraw()
  assert.equal(publicAbilities(f.state).refilled,1)
  assert.equal(publicAbilities(f.state).charges[0].balance,3)
})

test('a CPU exchanges a real tile or redeals before ordinary decisions, retaining the draw and exact replay', t => {
  const f = fixture(t, {wall, abilities:{
    1:{capacity:4,exchange:2}, 2:{capacity:3,redeal:3}, 3:{capacity:1,exchange:1},
  },reveal:{hands:[1,2,3],next:3}},1)
  f.start()
  const exchange = f.states.find(s => s.event.player === 1 && s.event.type === 'draw')
  const redeal = f.states.find(s => s.event.player === 2 && s.event.type === 'draw')
  assert.equal(publicAbilities(exchange).used,'exchange')
  assert.equal(publicAbilities(exchange).spent,2)
  assert.equal(publicAbilities(exchange).charges[1].balance,2)
  assert.equal(exchange.scenario.hands[1].at(-1),'z1')
  assert(exchange.scenario.hands[1].includes('p0'))
  assert(!exchange.scenario.hands[1].includes('z2'))
  assert.equal(exchange.scenario.next[0],'z2')
  assert.equal(publicAbilities(redeal).used,'redeal')
  assert.equal(redeal.scenario.hands[2].at(-1),'z2')
  assert.equal(publicAbilities(redeal).charges[2].balance,0)
  assert(!('rack' in exchange.event || 'tile' in exchange.event))
  assert(!JSON.stringify(publicAbilities(exchange)).includes('p0'))
  assert.equal(f.saved.cpuLog[0][0],'@z2')
  assert.equal(f.saved.cpuLog[1][0],'@redeal')
  const expected = f.state, saved = f.saved
  f.start(saved)
  assert.deepEqual(f.state,expected)
  assert.deepEqual(f.saved.cpuLog,saved.cpuLog)
  assert(!f.states.some(s => publicAbilities(s,true).used))
  const corrupt = structuredClone(saved)
  corrupt.cpuLog[0][0] = '@z7'
  assert.throws(() => f.start(corrupt), /Invalid saved CPU ability/)
})

test('a CPU with a legal win passes on its ability, with no cost or replacement draw', t => {
  const arranged = checkpoint([hands[3],...hands.slice(0,3)], ['p2','z6']).round.wall
  const f = fixture(t,{wall:arranged,abilities:{2:power}},2)
  f.start()
  const draw = f.states.find(s => s.event.type === 'draw')
  assert.equal(publicAbilities(draw).used,null)
  assert.equal(publicAbilities(draw).charges[2].balance,power.initial)
  assert.deepEqual(f.saved.cpuLog[1],['@pass','tsumo'])
  assert.equal(f.state.result.winner,2)
  assert.equal(f.state.result.kind,'tsumo')
})
