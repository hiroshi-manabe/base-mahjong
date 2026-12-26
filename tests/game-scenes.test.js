import { scenario, scenes } from './fixtures/game-scenes.mjs'
import { createLocalMatch } from '../src/engine/match.js'
import test from 'node:test'
import assert from 'node:assert/strict'
const initial = new Map()

for(const id of ['base','tsukikage']) for(const name of [...scenes,'ron','smallTsumo','yakumanRon','chankan','declaration']) test(id+' '+name, t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const resume=scenario(id,name)
  const states=[]
  let saved
  const match=createLocalMatch({resume,speedMs:0},s=>states.push(s),save=>{saved=save})
  t.after(()=>match.dispose())
  match.start()
  t.mock.timers.tick(0)
  const state=states.at(-1)
  assert.equal(state.legacyCPU,false)
  assert.deepEqual(state.players.map(p=>p.characterId),resume.lineup)
  const snapshot={players:state.players.map(p=>[p.discards,p.melds,p.score,p.concealedCount]),hand:state.hand, drawn:state.drawn, actions:state.actions, sticks:state.riichiSticks, deltas:state.result?.deltas}
  if(id==='base')initial.set(name,snapshot)
  else assert.deepEqual(snapshot,initial.get(name))
  if(name!=='final') assert.deepEqual(saved.decisions,resume.decisions)
  const act = type=>{
    const a=state.actions.find(a=>a.type===type&&(!['riichi','discard'].includes(type)||a.drawn))
    assert(a,'missing action '+type)
    assert(match.act(a.id))
    t.mock.timers.tick(0)
    assert(states.some(s=>s.event.type===type&&s.event.player===0))
    return states.at(-1)
  }
  switch(name){
    case 'table': assert(state.actions.some(a=>a.type==='discard')); break
    case 'riichi': act('riichi'); break
    case 'ron': assert.equal(act('ron').result.winner,0); break
    case 'smallTsumo': assert.equal(act('tsumo').result.points,3900); break
    case 'yakumanRon': assert.equal(act('ron').result.points,48000); break
    case 'declaration':
      assert.equal(state.event.type,'riichi')
      assert.equal(state.event.tile,'p2')
      assert.equal(state.riichiSticks,0)
      assert.deepEqual(act('ron').result.deltas,[12000,-12000,0,0])
      break
    case 'chankan': {
      assert.equal(state.event.type,'kan')
      assert.equal(state.event.tile,'p2')
      assert.equal(state.players[3].melds[0].added,true)
      const {result}=act('ron')
      assert.equal(result.points,12000)
      assert(result.yaku.some(y=>y.name==='槍槓'))
      break
    }
    case 'pon': assert.equal(act('pon').event.type,'pon'); break
    case 'win': assert.equal(act('tsumo').result.points,12000); break
    case 'yakuman': assert.equal(act('tsumo').result.yaku[0].name,'国士無双'); break
    case 'last': assert.equal(act('discard').result.title,'流局'); break
    case 'draw': assert.deepEqual(state.result.deltas,[-1000,-1000,-1000,3000]); break
    case 'final': assert.equal(state.phase,'finished'); assert.equal(state.standings[0].id,3)
  }
})
