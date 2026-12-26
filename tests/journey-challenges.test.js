import test from 'node:test'
import assert from 'node:assert/strict'

// Load the same roster and policy registrations as the demo build. Node's
// match has no nested browser worker, exercising the local fallback directly.
process.env.BM_TEST_GAMES = '1'
const { games: {journey} } = await import('../src/games/registry.js')
const { planMatch } = await import('../src/games/mode-session.js')
const { createLocalMatch } = await import('../src/engine/match.js')
const stations = journey.modes.find(m=>m.id==='stations')

function lesson(t, id, setup) {
  const spec = structuredClone(stations.challenges.find(c=>c.id===id).match)
  setup(spec.scenario)
  const options = planMatch(journey,spec)
  t.mock.timers.enable({apis:['setTimeout']})
  let state, saved
  const match = createLocalMatch({...options,gameId:journey.id,modeId:stations.id,speedMs:0},
    current=>{state=current}, checkpoint=>{saved=checkpoint})
  t.after(()=>match.dispose())
  match.start()
  t.mock.timers.tick(0)
  return {
    get state() { return state },
    get log() { return saved.cpuLog },
    discard() {
      assert(match.act(state.actions.find(a=>a.type==='discard' && a.drawn).id))
      t.mock.timers.tick(0)
    },
  }
}

test('三つの路線 preserves the second draw even if a practice opponent could win and its worker is unavailable', t=>{
  const stage = lesson(t,'crossing',scenario=>{
    // South has a closed straight and can ron West, the dealer's first discard.
    scenario.hands[1] = 'm1 m2 m3 m4 m5 m6 m7 m8 m9 p1 p1 z3 z3'.split(' ')
  })
  assert.equal(stage.state.drawn,'z3')
  stage.discard()
  assert.equal(stage.log[0][0],'pass')
  assert.deepEqual(stage.log.map(row=>row.filter(move=>move!=='pass')), [['z2_'],['z1_'],['z4_']])
  assert.equal(stage.state.drawn,'s3')
  assert(stage.state.actions.some(a=>a.type==='tsumo'))
})

const waits = ['m2','m5','m8']
for (const tile of waits) test('信号を読む allows the opposite seat to ron an opening '+tile, t=>{
  const stage = lesson(t,'signal',scenario=>{
    assert.deepEqual(scenario.draws,['m8'])
    scenario.draws[0] = tile
    // Keep the other two opponents out of the ron decision.
    for (const seat of [1,3]) scenario.hands[seat] = 'm1 m9 p1 p6 p8 p9 s1 s2 s6 s7 s8 s9 z4'.split(' ')
  })
  assert.deepEqual(stage.state.scenario.waits[2],waits)
  assert.equal(stage.state.drawn,tile)
  stage.discard()
  const win = stage.state.result
  assert.equal(win?.kind,'ron')
  assert.equal(win.winner,2)
  assert.equal(win.loser,0)
  assert(win.yaku.some(y=>y.name==='平和'))
})
