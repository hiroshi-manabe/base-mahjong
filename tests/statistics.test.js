import assert from 'node:assert/strict'
import test from 'node:test'
import { handRecord } from '../src/engine/records.js'
import { summarize, select } from '../src/statistics/summary.js'
import { validHand, parseBackup } from '../src/statistics/storage.js'

const start = {qipai:{zhuangfeng:1,jushu:2,changbang:1}}
const model = {defen:[25000,25000,25000,25000],player_id:[2,3,0,1]}
const discard = {dapai:{l:2,p:'m2*'}}
const ron = {l:0,baojia:2,defen:8000,fenpei:[8300,0,-8300,0],fanshu:5,
  shoupai:'m123456789p34s22p2',hupai:[{name:'立直',fanshu:1},{name:'ドラ',fanshu:4}]}
const draw = {pingju:{name:'荒牌平局',fenpei:[-1000,-1000,3000,-1000],shoupai:['','','m123456789p34s22','']}}
const record = (...events) => handRecord(model,[start,...events])
const stats = hands => summarize([{hands,standings:[{id:0,rank:1,points:35}]}])

test('double ron cancels declaration, counts a single deal-in and adds both payments',()=>{
  const h = record(discard,{hule:ron},{hule:{...ron,l:1,fenpei:[0,8000,-8000,0]}})
  assert(validHand(h))
  assert.equal(h.round,'南三局')
  assert.equal(h.wind,'西')
  assert.equal(h.riichi,0)
  assert.equal(h.delta,-16300)
  assert.equal(stats([h]).avgLoss,16300)
  assert.equal(stats([h]).lossRate,1)
  assert(!('code' in h.wins[0]))
})

test('liability is independent of discarding and a concealed kan is not a call',()=>{
  const h = record({gang:{l:2,m:'s1111'}},{hule:{...ron,baojia:null,defen:48000,damanguan:1,
    hupai:[{name:'大三元',fanshu:'*',baojia:'='}],fenpei:[48300,0,-48300,0]}})
  assert.equal(h.wins[0].yaku[0].liable,0)
  assert.equal(h.delta,-48300)
  assert.equal(stats([h]).lossRate,0)
  assert.equal(h.open,false)
  assert.equal(stats([h]).avgWin,null)
})

test('draw and call denominators, riichi deposit, yaku and dora counts',()=>{
  const a = record(discard,draw)
  assert.equal(a.delta,2000)
  assert.equal(a.tenpai,true)
  const b = record({fulou:{l:2}}, {hule:{...ron,l:2,baojia:0,fenpei:[-8300,0,8300,0],
    hupai:[{name:'場風 南',fanshu:1},{name:'翻牌 白',fanshu:1},{name:'赤ドラ',fanshu:1},{name:'ドラ',fanshu:2}]}})
  const s = stats([a,b])
  assert.equal(s.ready.length,1)
  assert.equal(s.calls.length,1)
  assert.equal(s.draws.length,1)
  assert.equal(s.avgDora,3)
  assert.equal(s.winRate,.5)
  assert.equal(s.counts.get('役牌'),1)
  assert.throws(()=>parseBackup('{"version":1,"game":"base","matches":[{}]}','base',[]))
})

test('recent is applied after format, CPU and opponent filters, excluding the player avatar',()=>{
  const games = [2,4,1,3].map(date=>({date,rules:{length:date===4?'single':'east',level:'easy'},
    lineup:['a','b','c',date===3?'e':'d'],hands:[],standings:[{id:0,rank:date,points:0.1}]}))
  const s = summarize(select(games))
  assert.equal(s.firstRun,1)
  assert.equal(s.pairRun,2)
  assert.deepEqual(s.cumulative,[.1,.2,.3])
  assert.equal(select(games,{opponent:'a'}).length,0)
  const shared = {...games[0],lineup:['a','b','a','d']}
  assert.deepEqual(select([...games,shared],{opponent:'a'}),[shared])
  assert.deepEqual(select(games,{opponent:'d',recent:1,strength:'easy'}),[games[0]])
})
