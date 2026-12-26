import assert from 'node:assert/strict'
import test from 'node:test'
import { handRecord } from '../src/engine/records.js'
import { summarize, select, mangan } from '../src/statistics/summary.js'
import { validHand, parseBackup, serializeBackup } from '../src/statistics/storage.js'
import { rulesForMatch } from '../src/engine/rules.js'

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

const roster = ['00','01','02','03'].map(id=>({id}))
const four = {
  gameId:'base',id:'four',date:2,rules:rulesForMatch({length:'east'}),
  names:roster.map(p=>p.id),lineup:roster.map(p=>p.id),hands:[record(draw)],
  standings:[0,1,2,3].map(id=>({id,rank:id+1,score:25000,points:[35,5,-15,-25][id]})),
}
const three = {
  gameId:'base',id:'three',date:1,rules:{sanma:true,length:'east'},
  names:four.names.slice(0,3),lineup:four.lineup.slice(0,3),
  standings:[41000,33000,31000].map((score,id)=>({id,rank:id+1,score,points:[36,-7,-29][id]})),
  hands:[{round:'東一局',wind:'南',honba:0,open:false,riichi:0,tenpai:false,draw:'',nagashi:false,
    delta:6000,wins:[{winner:0,loser:null,points:6000,han:5,yakuman:0,loss:0,turn:3,
      code:'p112244s336688z5z5',yaku:[{name:'七対子',han:2,yakuman:0},
        {name:'門前清自摸和',han:1,yakuman:0},{name:'抜きドラ',han:2,yakuman:0}]}]}],
}

test('free-play statistics keep three- and four-player fields separate through filtering and backups',()=>{
  const raw = serializeBackup([four,three],'base')
  const history = parseBackup(raw,'base',roster)
  assert.deepEqual(history,[three,four])
  assert.deepEqual(select(history),[four])
  const selected = select(history,{players:'3',recent:1,strength:'easy'})
  assert.deepEqual(selected,[three])
  const summary = summarize(selected)
  assert.deepEqual(summary.ranks,[1,0,0])
  assert.equal(summary.avgDora,2)
  assert.equal(summary.calls.length,0)
  assert.equal(mangan(three.hands[0],3),true)
  assert.equal(mangan(three.hands[0],4),false)
  assert.equal(mangan({...three.hands[0],wind:'東'},3),false)
})

test('a change in selectable sanma levels preserves old records without guessing a strength',()=>{
  const easy = {...three,id:'other',date:2,rules:{...three.rules,level:'easy'}}
  const rows = parseBackup(serializeBackup([three,easy],'base'),'base',roster)
  assert.deepEqual(select(rows,{players:'3',strength:'easy'}),[easy])
  assert.deepEqual(select([three],{players:'3',strength:'strong',strengthSelection:true}),[])
  assert.deepEqual(select(rows,{players:'3'}),[three,easy])
})

test('three-player imports reject fourth seats, wrong totals, mode data and relabelled four-player rules',()=>{
  const hand = three.hands[0]
  const win = hand.wins[0]
  const withWin = data => ({hands:[{...hand,wins:[{...win,...data}]}]})
  for (const change of [
    {rules:four.rules},{rules:{...four.rules,sanma:true}},{rules:{...three.rules,level:'bad'}},{names:four.names},{lineup:four.lineup},
    {standings:four.standings},{standings:four.standings.slice(0,3)},
    {standings:three.standings.map(s=>s.id===2 ? {...s,id:3} : s)},
    {hands:[{...hand,wind:'北'}]},withWin({winner:3}),withWin({loser:3}),
    withWin({yaku:[{name:'大三元',han:0,yakuman:1,liable:3}]}),
  ]) {
    const raw = serializeBackup([four,{...three,...change}],'base')
    assert.throws(()=>parseBackup(raw,'base',roster),/Invalid statistics/)
  }
  const mode = {...three,modeId:'story'}
  assert.throws(()=>serializeBackup([mode],'base','story'),/Invalid statistics/)
  const raw = JSON.stringify({version:2,game:'base',modeId:'story',matches:[mode]})
  assert.throws(()=>parseBackup(raw,'base',roster,'story'),/Invalid statistics/)
})
