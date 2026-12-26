import assert from 'node:assert/strict'
import test from 'node:test'
import { rulesForMatch } from '../src/engine/rules.js'
import { archive, parseBackup, publicModeRecord, serializeBackup } from '../src/statistics/storage.js'

const ids = ['a','b','c','d']
const roster = ids.map(id=>({id, avatarOnly:id === 'a'}))
const match = {
  id:'same', gameId:'sample', date:1234, names:['あなた','二','三','四'], lineup:ids,
  rules:rulesForMatch({length:'single'}), legacy:false, partial:false,
  standings:[30200,25000,25000,19800].map((score,id)=>({
    id, rank:id+1, score, points:[40.2,5,-15,-30.2][id],
  })),
  hands:[{round:'東一局',honba:0,wind:'南',riichi:0,open:false,tenpai:false,nagashi:false,
    draw:'',delta:5200,wins:[{winner:0,loser:3,han:3,yakuman:0,points:5200,loss:0,
      yaku:[{name:'混一色',han:3,yakuman:0}],turn:8,code:'m123789444z11122'}]}],
}
const story = {...match,modeId:'story'}
const league = {...match,modeId:'league'}

test('free-play backups stay v1 and mode backups identify both the game and mode',()=>{
  const free = serializeBackup([match],'sample')
  assert.deepEqual(JSON.parse(free), {version:1,game:'sample',matches:[match]})
  assert.deepEqual(parseBackup(free,'sample',roster),[match])
  const raw = serializeBackup([story],'sample','story')
  assert.deepEqual(JSON.parse(raw), {version:2,game:'sample',modeId:'story',matches:[story]})
  assert.deepEqual(parseBackup(raw,'sample',roster,'story'),[story])
  assert.throws(()=>parseBackup(raw,'sample',roster))
  assert.throws(()=>parseBackup(free,'sample',roster,'story'))
  assert.throws(()=>parseBackup(raw,'other',roster,'story'))
  assert.throws(()=>parseBackup(raw,'sample',roster,'league'))
  assert.throws(()=>parseBackup(raw,'sample',[],'story'))
})

test('a backup can share an avatar with a CPU but cannot repeat an opponent',()=>{
  for (const entry of [match,story]) {
    const row = {...entry,lineup:['b','b','c','d']}
    const load = value => parseBackup(serializeBackup([value],'sample',entry.modeId),'sample',roster,entry.modeId)
    assert.deepEqual(load(row),[row])
    assert.throws(()=>load({...row,lineup:['b','a','c','d']}), /Invalid statistics backup/)
    assert.throws(()=>load({...row,lineup:['b','b','c','b']}), /Invalid statistics backup/)
  }
})

test('reject mixed backups as a whole even if the header or first match is valid',()=>{
  for (const foreign of [match,league,{...story,gameId:'other'}]) {
    const matches = [story,foreign]
    const raw = JSON.stringify({version:2,game:'sample',modeId:'story',matches})
    assert.throws(()=>parseBackup(raw,'sample',roster,'story'))
    assert.throws(()=>serializeBackup(matches,'sample','story'))
  }
  assert.throws(()=>parseBackup(JSON.stringify({version:1,game:'sample',matches:[match,story]}),'sample',roster))
  assert.throws(()=>serializeBackup([story],'sample'))
})

test('a mode receives a copy of public match fields only, including after import',()=>{
  const extra = structuredClone(match)
  extra.round = {wall:['z1']}
  extra.rules.secret = 'wall'
  extra.standings[0].profile = 'opponent'
  const hand = extra.hands[0]
  hand.hidden = ['p1']
  hand.wins[0].yaku[0].secret = 'internal'
  const result = publicModeRecord(extra,'story')
  assert.deepEqual(result,story)
  result.hands[0].wins[0].yaku[0].name = '別の役'
  assert.equal(hand.wins[0].yaku[0].name,'混一色')
  hand.wins[0].winner = 2
  const raw = JSON.stringify({version:2,game:'sample',modeId:'story',matches:[{...extra,modeId:'story'}]})
  const [clean] = parseBackup(raw,'sample',roster,'story')
  assert.deepEqual(clean,publicModeRecord(extra,'story'))
  assert(!('code' in clean.hands[0].wins[0]))
  assert(!('turn' in clean.hands[0].wins[0]))
})

test('temporary archives retain independent records and deduplicate repeated completion',async()=>{
  const free = archive('sample')
  const mode = archive('sample','story')
  assert.equal(free.save(story),false)
  assert.equal(mode.save(match),false)
  assert.equal(mode.save(league),false)
  assert.equal(mode.save({...story,gameId:'other'}),false)
  await assert.rejects(mode.merge([story,league]), /Invalid statistics backup/)
  const session = new AbortController()
  const queued = mode.merge([story],session.signal)
  session.abort()
  assert.equal(await queued,false)
  assert.equal(free.save(match),true)
  assert.equal(mode.save(story),true)
  mode.save(story)
  assert.deepEqual((await free.read()).matches,[match])
  assert.deepEqual((await mode.read()).matches,[story])
})
