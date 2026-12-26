import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '../src/engine/core.js'
import { createLocalMatch } from '../src/engine/match.js'
import { legalActions } from '../src/engine/actions.js'
import { handTiles } from '../src/engine/presentation.js'
import { coreRuleOptions } from '../src/engine/rules.js'
import { createScenario } from '../src/engine/scenario.js'
import { validateScenario } from '../src/engine/scenario-options.js'
import { checkpoint } from './fixtures/pacing.mjs'

const tiles = code => handTiles(Majiang.Shoupai.fromString(code)).tiles
const fixed = ['m123456789p34s22','m123p4678s34679z2','m24568p2679s468z3','m13479p467s1358z4']
const fullSet = (rules = {}) => new Majiang.Shan(Majiang.rule(coreRuleOptions(rules)))._pai.sort()

// Stop the actual referee between steps. Nobody autonomously answers a
// request. This also lets us inspect what each player was permitted to see.
function setup(spec, {dealer = 0, rules = {}, restore, savedPlan, honba = 0} = {}) {
  const scenario = createScenario(spec, rules)
  const messages = Array.from({length:4}, () => [])
  const game = new Majiang.Game(messages.map(inbox => ({action(msg, done) { inbox.push(msg); done?.() }})), () => {},
    Majiang.rule(coreRuleOptions(rules)))
  game._sync = true
  game.kaiju(dealer)
  const draw = game.zimo.bind(game)
  game.zimo = () => { scenario.beforeDraw(game); draw() }
  const m = game.model
  m.changbang = honba
  const wall = new Majiang.Shan(game._rule)
  if (restore) {
    wall._pai = [...restore]
    wall._baopai = [wall._pai[4]]
    if (wall._fubaopai) wall._fubaopai = [wall._pai[9]]
  }
  const favorPlan = scenario.deal(game, wall, !!restore, savedPlan)
  const opening = [...wall._pai]
  game.qipai(wall)
  return {
    game, m, wall, opening, messages, scenario, favorPlan,
    draw() { game.zimo(); return m.shoupai[m.lunban]._zimo },
    actions: () => scenario.actions(game, messages[0].at(-1)),
    apply: action => scenario.apply(game, action),
    view: () => scenario.view(game),
  }
}

test('scenario inputs are strict, aggregate red/ordinary inventory across all reserved slots and respect rules', () => {
  const valid = {
    hands: {0: ['s0','s5'], 2: ['s5']}, draws: ['p1','m1'], indicator: 's5',
    favor: {player: 2, tiles: ['p0','p5'], uses: 1, chance: 0.5},
    reveal: {hands:[1,3], waits:[2], next:3}, ippatsu:[0,1,2,3], exchange:2, redeal:1,
  }
  assert.deepEqual(validateScenario(valid), valid)
  assert.throws(() => validateScenario(valid, {redFives:false}), /scenario/)
  assert.throws(() => validateScenario({ippatsu:[0]}, {ippatsu:false}), /scenario/)
  assert.throws(() => validateScenario({favor:{player:1,tiles:['m0'],uses:2}}, {redFives:false}), /scenario/)
  for (const invalid of [
    null, true, {}, [], {unknown:1}, {hands:[['s1']]}, {hands:{4:['s1']}}, {hands:{0:[]}},
    {hands:{0:Array(14).fill('s1')}}, {hands:{2:['p1+']}}, {hands:{3:['p0']},draws:['p0']},
    {hands:{0:['s5','s5'],1:['s5']},indicator:'s5'}, {draws:['z0']}, {draws:['z8']},
    {draws:[[1]]}, {draws:new Array(2)}, {draws:fullSet().slice(0,71)}, {indicator:'p01'},
    {wall:fullSet().slice(1)}, {wall:fullSet(),draws:['z7']}, {wall:fullSet().fill('p1')},
    {reveal:{}}, {reveal:{next:4}}, {reveal:{next:1.5}}, {reveal:{waits:[2,2]}},
    {reveal:{hands:[0]}}, {reveal:{hands:[1], wall:true}}, {ippatsu:[]}, {ippatsu:[1,1]}, {ippatsu:[4]}, {ippatsu:true},
    ...[0, -0.1, 1.1, Infinity, NaN, true, null, '0.5'].map(chance => ({favor:{...valid.favor,chance}})),
    {exchange:4}, {redeal:true}, {favor:{player:2,tiles:['z4']}}, {favor:{player:4,tiles:['z1'],uses:1}},
  ]) assert.throws(() => validateScenario(invalid), /scenario/)
})

test('partial opening hands follow player IDs through each dealer, a scripted sequence follows turn order', () => {
  const us = tiles('m123456789p34s22')
  const spec = {hands:{0:us,1:['p0'],2:['z7','z7'],3:['m0']},indicator:'s0',draws:['p2','z3','z1','m9']}
  for (let dealer = 0; dealer < 4; dealer++) {
    const { opening, game, m, messages, wall, draw } = setup(spec, {dealer})
    assert.deepEqual(opening.slice().sort(), fullSet())
    assert.deepEqual(wall.baopai, ['s0'])
    assert.deepEqual(wall._fubaopai, [opening[9]])
    for (const id of [0,1,2,3]) {
      const seat = m.player_id.indexOf(id)
      const actual = handTiles(m.shoupai[seat]).tiles
      for (const t of spec.hands[id]) {
        assert(actual.includes(t))
        actual.splice(actual.indexOf(t), 1)
      }
      const hands = messages[id].at(-1).qipai.shoupai
      assert.deepEqual(hands.filter(Boolean), [m.shoupai[seat].toString()])
    }
    for (let seat = 0; seat < 4; seat++) {
      const tile = draw()
      assert.equal(tile, spec.draws[seat])
      assert.equal(m.player_id[m.lunban], (dealer + seat) % 4)
      game.dapai(tile+'_')
    }
    assert.deepEqual(setup(spec, {dealer,restore:opening}).opening, opening)
    const changed = [...opening]
    const j = changed.findIndex(p => p !== changed[83])
    ;[changed[j], changed[83]] = [changed[83], changed[j]]
    assert.throws(() => setup(spec, {dealer,restore:changed}), /scenario wall/)
  }
})

test('a repeat of East 1 uses a fresh deal but keeps per-hand assistance', () => {
  const restore = checkpoint(fixed, ['p1','s9','z7']).round.wall
  const spec = {draws:['z1'], favor:{player:0,tiles:['z7'],uses:1}, exchange:1, reveal:{next:1}}
  const {opening, draw, view} = setup(spec,{honba:1,restore})
  assert.deepEqual(opening,restore)
  assert.deepEqual(view().next,['z7'])
  assert.equal(draw(),'z7')
  assert.equal(view().exchange,1)
})

test('a full authored wall preserves all physical tiles, indicators and replacement order', () => {
  for (const redFives of [true,false]) {
    const rules = {redFives}
    const arranged = fullSet(rules)
    const {wall,draw,opening} = setup({wall:arranged}, {rules})
    assert.deepEqual(opening, arranged)
    assert.equal(draw(), arranged[83])
    assert.equal(wall.gangzimo(), arranged[0])
    wall.kaigang()
    assert.deepEqual(wall.baopai,[arranged[4],arranged[5]])
    assert.deepEqual(wall._fubaopai,[arranged[9],arranged[10]])
    assert.deepEqual(wall._pai, arranged.slice(1,83))
  }
})

test('the disclosure view includes only designated information and never leaks to CPU seats', () => {
  const plan = {0:tiles(fixed[1]),1:tiles(fixed[0]),2:tiles(fixed[2]),3:tiles(fixed[3])}
  const {view,draw,game,messages} = setup({
    hands:plan, draws:['p2','z5','z6','z7'], reveal:{hands:[2],waits:[1],next:3}
  },{dealer:1})
  assert.deepEqual(view().hands,{2:plan[2]})
  assert.deepEqual(view().waits,{1:['p2','p5']})
  assert.deepEqual(view().next,['p2','z5','z6'])
  draw()
  assert.deepEqual(view().waits,{1:['p2','p5']})
  assert.deepEqual(view().next,['z5','z6','z7'])
  assert.equal(messages[2].at(-1).zimo.p,'')
  game.dapai('p2_')
  draw()
  assert.deepEqual(view().hands,{2:[...plan[2],'z5']})
  view().hands[2].fill('z1')
  assert.deepEqual(view().hands[2],[...plan[2],'z5'])
  game._status = 'hule'
  assert.deepEqual(view(),{hands:{},waits:{},next:[],exchange:0,redeal:0})
})

test('a scripted prefix takes precedence, then a seat-specific favor uses a live tile exactly once', () => {
  const spec = {draws:['z7'],reveal:{next:3},favor:{player:2,tiles:['z6'],uses:1}}
  const restore = checkpoint(fixed, ['z7','p1','p2','p3','p4','p5','p6','p7','p8','z6','z6']).round.wall
  const {game,m,wall,draw,view} = setup(spec,{dealer:2,restore})
  const dead = wall._pai.slice(0,14)
  assert.deepEqual(view().next,['z7','p1','p2'])
  for (const code of ['z7','p1','p2','p3','z6','p5','p6','p7','p8']) {
    assert.equal(view().next[0],code)
    assert.equal(draw(),code)
    game.dapai(code+'_')
  }
  assert.equal(m.player_id[m.lunban],2)
  assert.deepEqual(wall._pai.slice(0,14),dead)
})

test('favor trials are indexed by normal draw including a reserved prefix, and persist across previews and reload', () => {
  const spec = {draws:['z7'], reveal:{next:3}, favor:{player:2,tiles:['z6'],uses:1,chance:0.45}}
  const {favorPlan} = setup(spec)
  assert.equal(favorPlan.length,70)
  assert(favorPlan.every(value=>typeof value==='boolean'))
  const restore = checkpoint(fixed, ['z7','p1','p2','p3','p4','p5','p6','p7','p8','z6','z6']).round.wall
  const savedPlan = Array(70).fill(false)
  savedPlan[0] = savedPlan[8] = true
  for (let trial=0; trial<2; trial++) {
    const {view,game,draw,favorPlan:copy} = setup(spec,{dealer:2,restore,savedPlan})
    assert.deepEqual(copy,savedPlan)
    copy.fill(false)
    const sequence = ['z7','p1','p2','p3','p4','p5','p6','p7','z6']
    for (let i=0; i<sequence.length; i++) {
      assert.deepEqual(view().next.slice(0,sequence.length-i),sequence.slice(i,i+3))
      assert.equal(view().next[0],sequence[i])
      assert.equal(draw(),sequence[i])
      game.dapai(sequence[i]+'_')
    }
  }
  for (const invalid of [null, undefined, new Array(70), savedPlan.slice(1), Array(70).fill(1)]) {
    assert.throws(()=>setup(spec,{restore,savedPlan:invalid}),/favor plan/)
  }
  const certain = {favor:{...spec.favor,chance:1}}
  assert.equal(setup(certain).favorPlan,undefined)
  assert.throws(()=>setup(certain,{restore,savedPlan}),/favor plan/)
})

test('ippatsu assist targets only selected players, uses the real riichi window and accepts a red winning five', () => {
  for (const [dealer,ippatsu,active] of [[0,[0],true],[0,[0],false],[2,[1,2],true],[2,[0,1,3],true]]) {
    const restore = checkpoint(fixed,['z1','z2','z3','z4','s9','p0']).round.wall
    const {game,m,draw,view,messages} = setup({ippatsu,reveal:{next:2}},{dealer,restore})
    const assisted = active && ippatsu.includes(dealer)
    draw()
    for (let i=0; i<4; i++) {
      game.dapai(m.shoupai[i]._zimo+'_'+(i===0?'*':''))
      if (i===3) {
        assert.equal(game._yifa[0],true)
        if (!active) game._yifa.fill(0)
        assert.equal(view().next[0],assisted ? 'p0' : 's9')
      }
      game.reply_dapai()
    }
    assert.equal(m.shoupai[0]._zimo,assisted ? 'p0' : 's9')
    assert.deepEqual(messages[(dealer + 1) % 4].at(-1), {zimo:{l:0,p:''}})
    if (assisted) {
      assert(game.allow_hule())
      game.hule()
      assert(game._paipu.log[0].at(-1).hule.hupai.some(y=>y.name==='一発'))
    }
  }
})

test('a last live draw never reaches into the dead wall to satisfy a request', () => {
  const restore = checkpoint(fixed,['s4']).round.wall
  const {wall,draw,view,actions} = setup({reveal:{next:3},favor:{player:0,tiles:['p0'],uses:1},exchange:1},{restore})
  wall._pai = [...wall._pai.slice(0,13),'p0','s4']
  assert.deepEqual(view().next,['s4'])
  assert.equal(draw(),'s4')
  assert.deepEqual(view().next,[])
  assert.deepEqual(actions(),[])
  assert.equal(wall._pai[13],'p0')
})

test('exchange corrects the pre-draw hand and leaves first-turn scoring and furiten with the referee', () => {
  for (const dealer of [0,3]) {
    const {game,draw,m,apply,actions,view,wall} = setup({
      hands:{0:tiles('m12345678p34s22z1')},
      draws:dealer ? ['z7','p2','m9'] : ['p2','m9'], exchange:2, reveal:{next:1},
    },{dealer})
    if (dealer) {
      game.dapai(draw()+'_')
      assert.deepEqual(actions(),[])
    }
    draw()
    const dead = wall._pai.slice(0,14)
    const position = m.lunban
    assert(!game.allow_hule())
    const move = actions().find(a => a.tile==='z1')
    assert(move)
    apply(move)
    assert.throws(() => apply(move), /unavailable/)
    assert.equal(view().exchange,1)
    assert.deepEqual(view().next,['z1'])
    assert.deepEqual(wall._pai.slice(0,14),dead)
    assert.equal(m.shoupai[position]._zimo,'p2')
    assert(game.allow_hule())
    game.hule()
    const result = game._paipu.log[0].at(-1).hule
    assert(result.hupai.some(y=>y.name===(dealer?'地和':'天和')))
  }
  const c = setup({hands:{0:tiles('m12345678p34s22z1')},draws:['p2','m9'],exchange:1})
  c.draw()
  c.apply(c.actions().find(a=>a.tile==='z1'))
  c.game.dapai('p2_')
  assert.equal(c.game._neng_rong[0],false)
  const abort = setup({hands:{0:tiles('m1222349p19s19z12')},draws:['p2','z3'],exchange:1})
  abort.draw()
  const choices = () => legalActions(abort.game,abort.messages[0].at(-1)).map(a=>a.type)
  assert(!choices().includes('abort'))
  abort.apply(abort.actions().find(a=>a.tile==='m2'))
  assert(choices().includes('abort'))
})

test('exchange after pon or concealed kan leaves the meld, river and drawn tile in place', () => {
  for (const kan of [false,true]) {
    const {game,m,wall,apply,draw,actions} = setup({
      hands:{0:tiles(kan?'m1111p03456s123z1':'m11p03456s12345z1')},
      draws:[kan?'z2':'m1','z3','z4','z5','z6','z7'], exchange:1, redeal:1,
    },{dealer:kan?0:3})
    draw()
    if (kan) {
      game.gang('m1111')
      game.gangzimo()
    }
    else {
      game.dapai('m1_')
      game.fulou(game.get_peng_mianzi(1)[0])
    }
    assert.deepEqual(actions(),[])
    const seat = m.lunban
    const meld = m.shoupai[seat]._fulou[0]
    assert(meld)
    game.dapai(kan?m.shoupai[seat]._zimo+'_':'z1')
    for (let i=0; i<3; i++) game.dapai(draw()+'_')
    draw()
    assert(!actions().some(a=>a.type==='redeal'))
    const river = [...m.he[seat]._pai]
    const dead = wall._pai.slice(0,14)
    apply(actions().find(a=>a.tile==='p0'))
    assert.deepEqual(m.shoupai[seat]._fulou,[meld])
    assert.deepEqual(m.he[seat]._pai,river)
    assert.deepEqual(wall._pai.slice(0,14),dead)
    assert.equal(wall._pai.at(-1),'p0')
    assert.equal(m.shoupai[seat]._zimo,'z6')
    assert(handTiles(m.shoupai[seat]).tiles.includes('z7'))
  }
})

test('redeal swaps only the player’s opening rack, replays exactly, and locks after riichi', () => {
  const spec = {redeal:1, exchange:1, draws:['p2'], hands:{0:tiles(fixed[0])}}
  const trial = setup(spec)
  for (const x of [trial, setup(spec,{restore:trial.opening})]) {
    const {m,game,draw,wall,actions,apply,view} = x
    draw()
    const others = m.shoupai.slice(1).map(h=>h.toString())
    const dead = wall._pai.slice(0,14)
    apply(actions().find(a=>a.type==='redeal'))
    assert.deepEqual(wall._pai.slice(0,14),dead)
    assert.equal(m.shoupai[0]._zimo,'p2')
    assert.deepEqual(m.shoupai.slice(1).map(h=>h.toString()),others)
    assert.deepEqual(wall._pai.concat(m.shoupai.flatMap(h=>{
      const {tiles,drawn} = handTiles(h)
      return drawn ? [...tiles,drawn] : tiles
    })).sort(),fullSet())
    assert.equal(view().redeal,0)
    assert.throws(()=>apply({type:'redeal'}),/unavailable/)
    assert.deepEqual(wall._pai,trial.wall._pai)
    assert.equal(m.shoupai[0].toString(),trial.m.shoupai[0].toString())
    assert.equal(game._paipu.log[0].length,2)
  }
  const lock = setup({hands:{0:tiles(fixed[0])},draws:['z1','z2','z3','z4','s9'],exchange:1,redeal:1})
  lock.game.dapai(lock.draw()+'_*')
  for (let i=0; i<3; i++) lock.game.dapai(lock.draw()+'_')
  lock.draw()
  assert.deepEqual(lock.actions(),[])
})

test('saving at a pending discard preserves the next CPU draw forecast and private probability plan', t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const options = {
    gameId:'base', firstDealer:0, speedMs:0, modeId:'training', rules:{length:'single'},
    scenario:{hands:{0:tiles(fixed[0])},draws:['z1'],reveal:{next:3},favor:{player:1,tiles:['p0','z7'],uses:2,chance:0.5}}
  }
  function play(resume) {
    let state, saved
    const match = createLocalMatch({...options,resume}, s=>{state=s}, v=>{saved=structuredClone(v)})
    t.after(()=>match.dispose())
    match.start()
    t.mock.timers.tick(0)
    match.dispose()
    return {state,saved}
  }
  const {state,saved} = play()
  assert(state.actions.some(a=>a.type==='discard'))
  assert.equal(saved.round.favorPlan.length,70)
  assert(!JSON.stringify(state).includes('favorPlan'))
  const resumed = play(saved)
  assert.deepEqual(resumed.saved.round.favorPlan,saved.round.favorPlan)
  assert.deepEqual(resumed.state.scenario.next,state.scenario.next)
  delete saved.round.favorPlan
  assert.throws(()=>play(saved),/favor plan/)
})

test('the match replays both interventions, the following discard and CPU replies only in the originating mode', t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const scenario = {
    wall:checkpoint(fixed,['z1','z2','z3','z4','s9','p0']).round.wall,
    exchange:2, redeal:1, reveal:{hands:[2],waits:[3],next:3},
  }
  const options = {gameId:'base',firstDealer:0,speedMs:0,modeId:'training',rules:{length:'single'},scenario}
  let state, saved, match
  function play(resume) {
    match = createLocalMatch({...options,resume}, s=>{state=s}, v=>{saved=structuredClone(v)})
    match.start()
    t.mock.timers.tick(0)
  }
  t.after(()=>match?.dispose())
  assert.throws(()=>createLocalMatch({...options,modeId:undefined}), /scenario/)
  play()
  for (const type of ['redeal','exchange','discard']) {
    const action = state.actions.find(a=>a.type===type && (type!=='discard'||a.drawn))
    assert(action)
    assert(match.act(action.id))
    t.mock.timers.tick(0)
    assert(!match.act(action.id))
    if (type!=='discard') {
      assert.equal(state.event.intervention,type)
      assert.equal(state.drawn,'z1')
    }
    const expected = structuredClone(state)
    const previous = structuredClone(saved)
    assert.equal(saved.version,3)
    assert.deepEqual(saved.round.wall,scenario.wall)
    assert(!JSON.stringify(state).includes('"wall"'))
    assert(!state.players.some(p=>'hand' in p))
    match.dispose()
    play(previous)
    assert.deepEqual(state,expected)
    assert.deepEqual(saved.decisions,previous.decisions)
  }
  assert.equal(saved.decisions.length,3)
  assert(saved.cpuLog.some(seat=>seat.length))
  assert.equal(state.scenario.exchange,1)
  assert.equal(state.scenario.redeal,0)
  for (const change of [{gameId:'tsukikage'},{modeId:'other'},{scenario:{exchange:1}},{modeId:undefined,scenario:undefined}]) {
    assert.throws(()=>createLocalMatch({...options,...change,resume:saved}),/Invalid/)
  }
})
