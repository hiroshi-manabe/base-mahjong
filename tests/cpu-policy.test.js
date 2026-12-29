import test from 'node:test'
import assert from 'node:assert/strict'
import Majiang from '../src/engine/core.js'
import { TableGame } from '../src/engine/match.js'
import { coreRuleOptions, rulesForMatch } from '../src/engine/rules.js'
import { createPolicySeat, standardProfile, validPolicyLog } from '../src/engine/cpu/policy.js'
import { checkpoint } from './fixtures/pacing.mjs'

// Seat 2 receives a known hand. As East it wins by drawing p2. As South
// it can chi East's p2 and cannot immediately discard p5 (kuikae).
function table(t, { engine = 'sample', fallback, south = false, replay = [], unavailable = false, red = false } = {}) {
  const rules = rulesForMatch({length:'single'})
  const hands = ['m123456789p34s22','m678p3789s1289z37','m234p678s35668z11','m234p22s3466z4555']
  if (south) hands.splice(0, 2, hands[1], red ? 'm12345699p55s223' : 'm12345699p345s22')
  const draw = red ? 'p0' : 'p2'
  const {round} = checkpoint(hands, [draw])
  const run = {requests:[], results:[], log:[], saves:0, terminated:false}
  const worker = {
    postMessage(msg) { run.requests.push(structuredClone(msg)) },
    terminate() { run.terminated = true },
  }
  run.respond = (index, id) => {
    const {serial} = run.requests[index]
    worker.onmessage({ data:{serial,id} })
  }
  let game
  const bot = createPolicySeat({
    id:2, gameId:'base', profile:{id:'08',stats:[2,5,1,4,3]}, engine, fallback, strength:'strong',
    rules: {...rules, hiddenSetting: 'private'}, getGame:()=>game,
    getLog:()=>run.log, getReplay:()=>replay,
    onResult(result) { run.results.push(result) },
    onChoice() { run.saves++ },
    workerFactory() {
      if (unavailable) throw Error('No nested worker')
      return worker
    },
  })
  const seats = Array.from({length:4},(_,i)=>i===2 ? bot : {
    action(msg,done) {
      done?.(msg.zimo?.p===draw ? {dapai:draw+'_'} : {})
    },
  })
  game = new TableGame(seats,()=>{},Majiang.rule(coreRuleOptions(rules)),'private')
  game.model.player = ['private','B','C','D']
  game.onDeal = wall => {
    wall._pai = [...round.wall]
    wall._baopai = [wall._pai[4]]
    wall._fubaopai = [wall._pai[9]]
  }
  run.stop = () => { game.stop(); bot.dispose() }
  run.game = game
  t.after(run.stop)
  t.mock.timers.enable({apis:['setTimeout']})
  game.dwell = 0
  game.kaiju(south ? 1 : 2)
  t.mock.timers.tick(0)
  return run
}

test('a custom policy gets its own tiles, public board and legal actions for the rotated dealer',t=>{
  const run = table(t)
  const {engine,gameId,context:c} = run.requests[0]
  assert.equal(gameId,'base')
  assert.equal(engine,'sample')
  assert.equal(c.characterId,'08')
  assert.equal(c.strength,'strong')
  assert.equal(c.id,2)
  assert.equal(c.players[2].wind,'東')
  assert.deepEqual(c.hand,'m1 m2 m3 m4 m5 m6 m7 m8 m9 p3 p4 s2 s2'.split(' '))
  assert.equal(c.drawn,'p2')
  assert.equal(c.defaultAction.type,'tsumo')
  assert(!JSON.stringify(c).includes('private'))
  assert(!('wall' in c))
  assert(c.players.every(p=>!('hand' in p) && !('drawn' in p)))
  assert(c.legalActions.every(a=>!('reply' in a)))
  const discard = c.legalActions.find(a=>a.type==='discard' && a.drawn)
  run.respond(0,discard.id)
  run.respond(0,c.defaultAction.id)
  assert.deepEqual(run.log,['p2_'])
  assert.equal(run.saves,1)
})

test('chi is attributed to the correct source, kuikae and stale decisions are excluded',t=>{
  const run = table(t,{south:true})
  const c = run.requests[0].context
  assert.equal(c.players[2].wind,'南')
  assert.equal(c.event.player,1)
  const chi = c.legalActions.find(a=>a.type==='chi')
  assert.equal(chi.from,1)
  assert.equal(chi.calledIndex,0)
  run.respond(0,chi.id)
  t.mock.timers.tick(0)
  const next = run.requests[1].context
  assert.equal(next.event.type,'chi')
  assert(next.hand.includes('p5'))
  assert(next.legalActions.every(a=>a.type==='discard' && a.tile!=='p5'))
  run.respond(0,chi.id)
  assert.deepEqual(run.log,['p2-34'])
  run.respond(1,next.defaultAction.id)
  assert.equal(run.saves,2)
  assert(validPolicyLog(run.log))
})

test('an illegal decision uses the legal default even if the policy changes its detached copy',t=>{
  const run = table(t)
  run.requests[0].context.defaultAction.type = 'discard'
  run.respond(0,'made-up-action')
  assert.deepEqual(run.log,['tsumo'])
  assert.deepEqual(run.results,[{valid:false,failure:null}])
  assert.equal(run.saves,1)
})

test('timeout stops a hung policy and ignores its late answer', t=>{
  const run = table(t)
  t.mock.timers.tick(999)
  assert.equal(run.saves,0)
  t.mock.timers.tick(1)
  assert.equal(run.terminated,true)
  run.respond(0,'0-0')
  assert.deepEqual(run.results,[{valid:false,failure:'timeout'}])
  assert.deepEqual(run.log,['tsumo'])
  assert.equal(run.saves,1)
})

test('suspending a seat cancels pending replies without spending the turn', t=>{
  const run = table(t)
  run.stop()
  run.respond(0,'0-0')
  t.mock.timers.tick(1000)
  assert.equal(run.terminated,true)
  assert.equal(run.saves,0)
})

test('no nested worker falls back without blocking the table',t=>{
  const run = table(t,{unavailable:true})
  assert.deepEqual(run.results,[{valid:false,failure:'worker'}])
  assert.deepEqual(run.log,['tsumo'])
  assert.equal(run.saves,1)
})

test('a red five called by the rotated South appears in the policy river and pon',t=>{
  const run = table(t,{south:true,red:true})
  const {context:c} = run.requests[0]
  assert.equal(c.id,2)
  run.respond(0,c.legalActions.find(a=>a.type==='pon').id)
  t.mock.timers.tick(0)
  const { players } = run.requests[1].context
  assert.deepEqual(players[1].discards,[{tile:'p0',called:true,tsumogiri:true,riichi:false}])
  assert.deepEqual(players[2].melds,[{kind:'pon',tiles:['p5','p5','p0'],calledIndex:2,from:1,concealed:false,added:false}])
})

test('a practice policy can still use the standard CPU decision while its worker is responsive',t=>{
  const run = table(t,{fallback:'tsumogiri'})
  const {defaultAction} = run.requests[0].context
  assert.equal(defaultAction.type,'tsumo')
  run.respond(0,defaultAction.id)
  assert.deepEqual(run.log,['tsumo'])
})

test('practice fallback uses only drawn discards and passes after a timeout, ignoring late replies',t=>{
  const run = table(t,{fallback:'tsumogiri'})
  t.mock.timers.tick(1000)
  assert.equal(run.terminated,true)
  assert.equal(run.requests.length,1)
  assert.equal(run.log[0],'p2_')
  assert(run.log.includes('pass'))
  assert(run.log.every(move=>move.endsWith('_') || move==='pass'))
  const choices = run.log.length
  run.respond(0,run.requests[0].context.defaultAction.id)
  assert.equal(run.log.length,choices)
})

test('a practice policy returning an unknown move uses its declared fallback',t=>{
  const run = table(t,{fallback:'tsumogiri'})
  run.respond(0,'invalid')
  assert.deepEqual(run.log,['p2_'])
})

test('replay preserves a previous policy choice and rebuilds the filtered board before asking a new policy',t=>{
  const run = table(t,{south:true,replay:['p2-34']})
  assert.deepEqual(run.log,['p2-34'])
  assert.equal(run.saves,0)
  assert.equal(run.requests.length,1)
  const c = run.requests[0].context
  assert.equal(c.event.type,'chi')
  assert.equal(c.players[2].melds[0].from,1)
  assert.equal(c.hand.length,11)
  run.respond(0,c.defaultAction.id)
  assert.equal(run.saves,1)
  assert.equal(run.log.length,2)
})

for (const engine of ['default','stock']) test(engine+' uses no policy worker',t=>{
  const run = table(t,{engine})
  assert.equal(run.requests.length,0)
  assert.deepEqual(run.log,['tsumo'])
})

test('policy logs accept only bounded move keys and reject an illegal saved command on replay',t=>{
  assert(validPolicyLog(['abort','tsumo','pass','ron','m0_*','p5','z7','m123-','s9999','z111=1']))
  for (const log of [[undefined],Array(1),['z8'],['m4+'],['bogus'],Array(201).fill('pass'),{}])
    assert.equal(validPolicyLog(log),false)
  assert.throws(()=>table(t,{replay:['pass']}),/Invalid saved CPU decision/)
})

test('built-in profiles keep a tactic without requiring a chart and remove it for a shared strategy', () => {
  const profile = {tactic:'flush',characterStyles:true}
  assert.deepEqual(standardProfile(profile),{stats:[3,3,3,3,3],tactic:'flush'})
  const neutral = standardProfile({...profile,stats:[5,1,5,1,5],characterStyles:false})
  assert.deepEqual(neutral.stats,[3,3,3,3,3])
  assert.equal(neutral.tactic,undefined)
})
