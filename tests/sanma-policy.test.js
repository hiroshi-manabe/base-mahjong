import test from 'node:test'
import assert from 'node:assert/strict'
import { fixedWall } from './sanma-fixture.js'
import { policyIdentity } from '../src/engine/cpu/policy-client.js'
import { publicActions } from '../src/engine/sanma/presentation.js'
import { tileSet } from '../src/engine/sanma/wall.js'
import { seatPolicies } from '../src/engine/cpu-options.js'

process.env.BM_TEST_GAMES = '1'
const { createLocalMatch } = await import('../src/engine/match.js')

const rules = { sanma: true, length: 'single', level: 'strong' }
const lineup = ['east', 'west', 'east']
function checkpoint(tiles, firstDealer = 0) {
  return {
    version: 3, gameId: 'triad', firstDealer, rules,
    names: ['private', '海', '山'], lineup, decisions: [],
    record: { id: 'triad-policy', partial: false, hands: [] },
    round: { zhuangfeng: 0, jushu: 0, changbang: 0, lizhibang: 0,
      defen: [35000, 35000, 35000], wall: fixedWall(tiles), sequence: 0 },
  }
}

function setup(t, resume, options) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const requests = []
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
  globalThis.Worker = class {
    postMessage({ serial, context, gameId, engine }) {
      const reply = id => this.onmessage({ data: { id, serial } })
      requests.push({ gameId, engine, c: structuredClone(context), reply, worker: this })
    }
    terminate() { this.stopped = true }
  }
  let state, saved
  const game = createLocalMatch({ gameId: 'triad', speedMs: 0, resume, ...options },
    s => { state = s }, v => { saved = structuredClone(v) })
  t.after(() => {
    game.dispose()
    if (original) Object.defineProperty(globalThis, 'Worker', original)
    else delete globalThis.Worker
  })
  const tick = (ms = 0) => t.mock.timers.tick(ms)
  game.start()
  tick()
  return { requests, game, tick, get state() { return state }, get saved() { return saved } }
}

test('the rotated CPU receives only its own hand, public North counter and legal actions', t => {
  const start = checkpoint({ hands: ['p123456s123567z1', 'p1199s4488z22555', 'p2277s3399z33666'],
    draws: 'z4', back: 'z1', indicators: 'z3' }, 2)
  start.cpu = [{ engine:'sanma-default', strength:'normal' }, { engine:'north', strength:'easy' }]
  const g = setup(t, start)
  const { gameId, engine, c, reply } = g.requests[0]
  assert.equal(gameId, 'triad')
  assert.equal(engine, 'north')
  assert.equal(c.id, 2)
  assert.equal(c.characterId, 'east')
  assert.deepEqual(c.style.stats, [5,1])
  assert.equal(c.strength, 'easy')
  assert.deepEqual(c.rules, rules)
  assert.equal(c.firstDealer, 2)
  assert.equal(c.players.length, 3)
  assert.deepEqual(c.players.map(p => p.wind), ['南','西','東'])
  assert.deepEqual(c.hand, 'p1 p2 p3 p4 p5 p6 s1 s2 s3 s5 s6 s7 z1'.split(' '))
  assert.equal(c.drawn, 'z4')
  assert.equal(c.players[2].north, 0)
  assert.deepEqual(c.dora, ['z3'])
  assert.deepEqual(c.event, { type:'draw', player:2, tile:'z4', replacement:false })
  assert(!JSON.stringify(c).includes('private'))
  assert(!('wall' in c) && !('ura' in c))
  assert(c.players.every(p => !('hand' in p) && !('drawn' in p) && !('name' in p)))
  assert(c.legalActions.every(a => !('reply' in a)))
  reply(c.legalActions.find(a => a.type === 'nuki').id)
  assert.equal(g.requests.length, 2)
  const next = g.requests[1]
  assert.equal(next.c.players[2].north, 1)
  assert.equal(next.c.drawn, 'z1')
  assert.equal(next.c.event.replacement, true)
  assert.equal(next.c.defaultAction.type, 'tsumo')
  reply(c.defaultAction.id)
  assert.equal(g.state, undefined)
  next.reply(next.c.defaultAction.id)
  assert.equal(g.state.result.winner, 2)
  assert.equal(g.state.result.north, 1)
  assert.deepEqual(g.saved.cpu, start.cpu)
  assert.deepEqual(g.state.cpu, start.cpu)
  assert(!('cpuDiagnostics' in g.state))
})

test('a red five called by South keeps its source and relative orientation in sanma policy input', t => {
  const g = setup(t, checkpoint({hands:['p12346789s1289z3','p55s12346789z112','p2277s3399z33666'],draws:'p0'},1))
  const first = g.requests[0]
  assert.equal(first.c.id,1)
  first.reply(first.c.legalActions.find(a=>a.type==='discard' && a.drawn).id)
  const second = g.requests[1]
  assert.equal(second.c.id,2)
  second.reply(second.c.legalActions.find(a=>a.type==='pon').id)
  const { players } = g.requests[2].c
  assert.equal(players[2].north,0)
  assert.deepEqual(players[1].discards,[{tile:'p0',called:true,tsumogiri:true,riichi:false}])
  assert.deepEqual(players[2].melds,[{kind:'pon',tiles:['p5','p5','p0'],calledIndex:2,from:1,concealed:false,added:false,relative:3}])
})

test('concurrent answers to a North extraction commit in referee order, then replay without workers', t => {
  const start = checkpoint({ hands: ['', 'p112244s330588z4', 'p330588s224499z4'], draws: 'z4' })
  start.modeId = 'trial'
  const g = setup(t, start, { modeId: 'trial' })
  g.game.act(g.state.actions.find(a => a.type === 'nuki').id)
  g.tick()
  assert.equal(g.requests.length, 2)
  const [first,second] = g.requests
  for (const {c} of g.requests) {
    assert.deepEqual(c.legalActions.map(a=>a.type), ['ron','pass'])
    assert.deepEqual(c.event, { type:'nuki', player:0, tile:'z4' })
    assert.equal(c.players[0].north, 0)
    assert.equal(c.drawn, null)
    assert.equal(c.strength, 'strong')
  }
  assert.deepEqual(first.c.style.stats, [1,5])
  second.reply(second.c.defaultAction.id)
  assert.equal(g.state.event.type, 'nuki')
  first.reply(first.c.legalActions.find(a=>a.type==='pass').id)
  assert.equal(g.state.result.winner, 2)
  assert.equal(g.state.result.moreWinners, false)
  assert.deepEqual(g.saved.decisions.slice(-2), [1,0])
  assert.equal(g.saved.modeId, 'trial')
  let state
  const replay = createLocalMatch({ resume:g.saved, modeId:'trial' }, s=>{state=s})
  t.after(()=>replay.dispose())
  replay.start()
  assert.equal(g.requests.length, 2)
  assert.deepEqual(state, g.state)
  replay.act(state.actions[0].id)
  assert.equal(state.record.modeId, 'trial')
  assert.equal(state.record.rules.level, 'strong')
})

test('a stalled sanma policy uses the registered fallback once and cancels stale replies', t => {
  const g = setup(t, checkpoint({hands:['p123456s123567z1', 'p112244s336688z4'],draws:'z4'},2),{inspectCPU:true})
  const {c, worker, reply} = g.requests[0]
  g.tick(999)
  assert.equal(g.state, undefined)
  g.tick(1)
  assert.equal(worker.stopped, true)
  assert.equal(c.defaultAction.type, 'nuki')
  assert.deepEqual(g.state.pending, { type:'discard', tile:'z4', player:2 })
  assert.deepEqual(g.state.cpu[1], { engine:'sanma-default', strength:'strong', fallback:'tsumogiri', characterStyles:false })
  assert.deepEqual(g.saved.cpu[1], { engine:'north', strength:'strong' })
  const fresh = [1,2].map(player=>({player,engine:'north',calls:0,invalid:0,failure:null}))
  assert.deepEqual(g.state.cpuDiagnostics, [fresh[0], {...fresh[1],calls:1,failure:'timeout'}])
  assert(!('cpuDiagnostics' in g.saved))
  const before = g.state
  reply(c.defaultAction.id)
  assert.equal(g.state, before)
  let restored
  const replay = createLocalMatch({resume:g.saved,inspectCPU:true}, state=>{restored=state})
  t.after(()=>replay.dispose())
  replay.start()
  assert.deepEqual(restored.cpuDiagnostics,fresh)
  assert.deepEqual(restored.cpu,g.saved.cpu)
})

test('a suspended worker cannot change the last checkpoint',t=>{
  const g = setup(t, checkpoint({hands:['p123456s123567z1', 'p112244s336688z4'],draws:'z4'},2))
  const {c,worker,reply} = g.requests[0]
  g.game.dispose()
  reply(c.defaultAction.id)
  g.tick(1000)
  assert.equal(worker.stopped, true)
  assert.equal(g.state, undefined)
  assert.equal(g.saved, undefined)
})

test('sanma opening hands belong to fixed players at every starting dealer, only in a registered mode', () => {
  const scenario = { hands:{0:['z4','s0'],1:['m9','p0'],2:['z1','p5']} }
  const options = { gameId:'triad', modeId:'trial', rules, lineup, scenario }
  for (const change of [{modeId:undefined},{modeId:'unknown'},{scenario:{hands:{3:['z4']}}},
    {scenario:{hands:{1:['m4']}}},{scenario:{...scenario,draws:['s1']}}])
    assert.throws(()=>createLocalMatch({...options,...change}),/Invalid/)
  for (const firstDealer of [0,1,2]) {
    let state, saved
    const match = createLocalMatch({...options,firstDealer}, s=>{state=s}, v=>{saved=structuredClone(v)})
    match.start()
    match.dispose()
    assert.deepEqual(saved.scenario,scenario)
    assert.deepEqual(saved.round.wall.toSorted(),tileSet().sort())
    for (const [id, hand] of Object.entries(scenario.hands)) {
      const start = (Number(id) + 3 - firstDealer) % 3 * 13
      assert.deepEqual(saved.round.wall.slice(start,start+hand.length),hand)
    }
    assert(state.hand.includes('z4') && state.hand.includes('s0'))
    assert(!('scenario' in state) && !('wall' in state))
    assert(state.players.every(p=>!('hand' in p)))
  }
})

test('a practice North draws from the original wall, replays without a shuffle and checks saved reservations', t => {
  const scenario = { hands:{0:['z4'],1:['m1','p2','p6','s2','s6','z1','z5'],2:['m9','p4','p8','s4','s8','z2','z6']} }
  const options = { gameId:'triad', modeId:'trial', firstDealer:0, rules, lineup, scenario }
  const g = setup(t,undefined,options)
  assert.equal(g.state.remaining,54)
  g.game.act(g.state.actions.find(a=>a.type==='nuki').id)
  g.tick()
  assert.equal(g.state.remaining,53)
  assert.equal(g.state.players[0].north,1)
  const resume = g.saved
  assert.equal(g.state.drawn,resume.round.wall.at(-1))
  t.mock.method(Math,'random',()=>{ throw Error('unexpected shuffle on replay') })
  let state
  const replay = createLocalMatch({...options,resume}, s=>{state=s})
  replay.start()
  replay.dispose()
  assert.deepEqual(state,g.state)
  for (const change of [{firstDealer:1},{scenario:undefined},{scenario:{hands:{0:['s1']}}},{modeId:undefined,scenario:undefined}])
    assert.throws(()=>createLocalMatch({...options,resume,...change}),/Invalid/)
  const wall = resume.round.wall
  const i = wall.findIndex(tile=>tile!=='z4')
  ;[wall[0],wall[i]] = [wall[i],wall[0]]
  assert.throws(()=>createLocalMatch({...options,resume}),/Mismatched scenario wall/)
  // The dealer's repeat is a new, ordinary deal even in the same mode.
  resume.round.changbang = 1
  resume.rules = { ...rules, length:'east' }
  resume.decisions = []
  const repeat = createLocalMatch({...options,resume}, s=>{state=s})
  repeat.start()
  repeat.dispose()
  assert.equal(state.honba,1)
  assert.deepEqual(state.hand.toSorted(),wall.slice(0,13).sort())
})

test('format, mode and seat engine validation applies before the first deal and on resume', () => {
  const options = { gameId:'triad', rules, lineup }
  for (const change of [
    { rules:{length:'east'} }, { modeId:'other' }, { scenario:{} }, { cpu:[] },
    ...['stock','default','practice','./north.js'].map(engine => ({cpu:[null,{engine}]})),
  ]) assert.throws(()=>createLocalMatch({...options,...change}),/Invalid/)
  assert.throws(()=>createLocalMatch({rules,gameId:'journey'}),/Invalid/)
  const start = checkpoint({})
  for (const change of [{modeId:'trial'},{cpu:[null,{engine:'stock'}]}, {scenario:{}}, {rules:{...rules,level:'unknown'}}]) {
    assert.throws(()=>createLocalMatch({ ...options, resume:{ ...start, ...change } }),/Invalid/)
  }
  assert.throws(()=>seatPolicies([{}, {}, {}],'normal',[],[{engine:'sanma-default'},null,null]),/Invalid/)
})

test('style suppression removes the character identifier from custom policy inputs', () => {
  const profile = { characterStyles:false, id:'east', stats:[5,1], tactic:'pairs' }
  assert.deepEqual(policyIdentity(profile, 'strong'), {characterId:null, strength:'strong', style:null})
})

test('sanma legal calls use the acting seat as owner, even after dealer rotation', () => {
  const actions = publicActions([{type:'pon', meld:'p222+',tile:'p2'},{type:'kan', meld:'p2222-',tile:'p2'}], 4, 2)
  assert.deepEqual(actions.map(a=>[a.type,a.from]), [['pon',0],['kan',1]])
})
