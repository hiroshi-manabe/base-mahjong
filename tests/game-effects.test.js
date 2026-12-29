import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { openingData, publicAbilities, publicDiscard, publicScores, runExtension, snapshots } from '../src/games/extension-host.js'
import { policyStatus } from '../src/engine/cpu/policy-client.js'

const entry = load => ({ id: 'temporary', target: 'table.riichi', load })
const finishTasks = () => sleep(0)

test('only discards and published scores are observable, including a sideways declaration', () => {
  for (const type of ['deal','draw','pon','chi','kan','dora','ron','tsumo','drawGame','end']) {
    assert.equal(publicDiscard({type, player:1, tile:'p5'}), undefined)
  }
  const event = {seq:99, player:1, tile:'p0'}
  for (const type of ['riichi','discard']) {
    const data = publicDiscard({...event, type, actions:['pon'], hand:['p1'], draw:'s5'})
    assert.deepEqual(data, {...event, riichi:type==='riichi',cpuFallback:false})
    assert.ok(Object.isFrozen(data))
  }
  const publicSeat = {id:0,name:'A',wind:'西',score:26000}
  const data = publicScores([{...publicSeat,hand:['s0'], waits:['m2'], furiten:true}])
  assert.deepEqual(data, [{...publicSeat,cpuFallback:false}])
  assert.throws(() => {data[0].score = 0})
  assert.throws(() => {data.length = 0})
})

test('public commentary sees a persistent switch at the correct seat, never the diagnostic reason or private choices', () => {
  // Older checkpoints have no policy list, even if the game now registers one.
  assert.deepEqual(policyStatus(false,false,true).view(),{})
  for (const sanma of [true,false]) {
    const players = [...(sanma ? '東南西' : '東南西北')].map((wind,id)=>({id,name:wind,wind,score:25000}))
    const cpu = players.slice(1).map(()=>({engine:'practice',strength:'strong'}))
    const policies = policyStatus(cpu,sanma,true)
    const player = cpu.length
    const event = {seq:4,type:'discard',player,tile:'s4'}
    const observe = expected => {
      const {cpu:active} = policies.view()
      assert.deepEqual(publicScores(players,active),players.map(p=>({...p,cpuFallback:p.id === player && expected})))
      assert.deepEqual(publicDiscard(event,active),{seq:4,player,tile:'s4',riichi:false,cpuFallback:expected})
    }
    const initial = policies.view()
    observe(false)
    policies.record(player-1,{valid:false,failure:null},'default')
    observe(false)
    policies.record(player-1,{valid:true,failure:null},'default')
    observe(false)
    const before = policies.view()
    policies.record(player-1,{valid:false,failure:'exception'},'default')
    observe(true)
    assert.equal(initial.cpuDiagnostics.at(-1).calls,0)
    assert.deepEqual(before.cpuDiagnostics.at(-1),{player,engine:'practice',calls:2,invalid:1,failure:null})
    assert.deepEqual(policies.view().cpuDiagnostics.at(-1),{player,engine:'practice',calls:3,invalid:1,failure:'exception'})
    assert.equal(publicDiscard(event,before.cpu).cpuFallback,false)
    assert.equal(publicDiscard(event,policyStatus(cpu,sanma).view().cpu).cpuFallback,false)
  }
})

test('opening is per winning hand, including multiple and counted yakuman', () => {
  const hand = {winner:1, kind:'ron'}
  assert.equal(openingData({...hand,han:12}), undefined)
  const other = {...hand, previousWins:[{winner:2,yakuman:1}],yaku:[{},{}], hand:['m2']}
  assert.deepEqual(openingData({...other,yakuman:2}), {...hand,yakuman:2,counted:false})
  assert.deepEqual(openingData({...other,han:13}), {...hand,yakuman:1,counted:true})
  assert.equal(openingData(other), undefined)
})

test('layers keep registration order, even if loaded in reverse', async () => {
  const owner = new AbortController()
  const layers = []
  let finish
  const setup = signal => {
    const layer = {text:''}
    layers.push(layer)
    signal.addEventListener('abort', () => layers.splice(layers.indexOf(layer), 1))
    return {context:{layer}}
  }
  runExtension(entry(() => new Promise(resolve => {finish=resolve})), owner.signal, setup)
  runExtension(entry(() => ({default:({layer}) => {layer.text='second'}})), owner.signal, setup)
  await finishTasks()
  assert.deepEqual(layers, [{text:''},{text:'second'}])
  finish({default:({layer}) => {layer.text='first'}})
  await finishTasks()
  assert.deepEqual(layers, [{text:'first'},{text:'second'}])
  owner.abort()
  assert.deepEqual(layers, [])
})

test('failed or interrupted replacements do not commit, even after late resolve', async () => {
  for (const path of ['import', 'throw', 'reject', 'interrupted', 'late', 'timeout']) {
    const owner = new AbortController()
    const trace = []
    let finish
    runExtension(entry(async () => {
      if (path==='import') throw Error()
      return {default: () => {
        if (path==='throw') throw Error()
        if (path==='reject') return Promise.reject(Error())
        return new Promise(resolve => {finish=resolve})
      }}
    }), owner.signal, signal => {
      signal.addEventListener('abort', () => trace.push('clean'))
      return {context:{},commit:()=>trace.push('commit')}
    }, {durationMs:path==='timeout'?20:1000, onFailure:()=>trace.push('failed')})
    if (path==='interrupted') owner.abort()
    await finishTasks()
    if (path==='timeout') await sleep(40)
    if (path==='late') owner.abort()
    finish?.()
    await finishTasks()
    assert.deepEqual(trace, ['import','throw','reject'].includes(path) ? ['clean','failed'] : ['clean'], path)
  }
})

test('subscriptions receive the latest update and terminate cleanly', async () => {
  const feed = snapshots()
  const owner = new AbortController()
  const seen = []
  feed.update(1)
  feed.update(2)
  const setup = (signal,fail) => ({context:{subscribe:feed.connect(signal,fail)}})
  runExtension(entry(() => ({default:({subscribe}) => subscribe(value=>seen.push(value))})),owner.signal,setup)
  runExtension(entry(() => ({default:({subscribe}) => subscribe(() => {throw Error()})})),
    owner.signal,setup,{onFailure:()=>seen.push('error')})
  await finishTasks()
  feed.update(3)
  owner.abort()
  feed.update(4)
  assert.deepEqual(seen,[2,'error',3])
})

test('a stalled import cannot replace an already visible stats screen later', async () => {
  const owner = new AbortController()
  const events = []
  let release
  const loading = new Promise(resolve => { release = resolve })
  const setup = signal => {
    signal.addEventListener('abort', () => events.push('abort'))
    return {context:{},commit:()=>events.push('commit')}
  }
  runExtension(entry(()=>loading),owner.signal,setup,{startupMs:10,onFailure:(_,stage)=>events.push(stage)})
  await sleep(30)
  release({default:()=>events.push('render')})
  await finishTasks()
  assert.deepEqual(events,['abort','startup timeout'])
})

test('ability gauges receive action and charges without receiving any scenario disclosure',()=>{
  const event = {type:'scenario',player:0,intervention:'exchange',tile:'m1'}
  const scenario = {exchange:1,redeal:0,hands:{2:['m2']},next:['z1'],waits:{1:['p4']}}
  assert.equal(publicAbilities({event}),undefined)
  const data = publicAbilities({scenario,event})
  assert.deepEqual(data,{exchange:1,redeal:0,available:{exchange:false,redeal:false},used:'exchange'})
  assert(Object.isFrozen(data))
  assert.equal(publicAbilities({event:{...event,type:'draw'},scenario}).used,null)
})
