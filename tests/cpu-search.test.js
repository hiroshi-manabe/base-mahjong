import test from 'node:test'
import assert from 'node:assert/strict'
import Majiang from '../src/engine/core.js'
import { TableGame } from '../src/engine/match.js'
import { coreRuleOptions } from '../src/engine/rules.js'
import { MatchPlayer } from '../src/engine/cpu/player.js'
import { Position, projectedBonus } from '../src/engine/cpu/position.js'
import { shape } from '../src/engine/cpu/shape.js'
import { advance, chooseDiscard } from '../src/engine/cpu/search.js'
import { liveCopies, evaluateWait } from '../src/engine/cpu/waits.js'
import { uraOutcomes } from '../src/engine/cpu/bonuses.js'
import { cpuPlayersFor } from '../src/games/players.js'

function deal(hand, {
  seat = 1, wind = 0, round = 1, dealer = 0, scores = [25000,25000,25000,25000],
  indicator = 'z2', rules = {}, level = 'strong', game = 'base', profile = 0, honba = 0, sticks = 0,
} = {}) {
  const cpu = new MatchPlayer(cpuPlayersFor(game)[profile], level)
  const rule = Majiang.rule(coreRuleOptions({ length: 'south', redFives: false, ...rules }))
  cpu.kaiju({ id: (dealer + round + seat) % 4, rule, qijia: dealer })
  const hands = ['','','','']
  hands[seat] = hand
  cpu.qipai({ zhuangfeng: wind, jushu: round, defen: scores, changbang: honba,
    lizhibang: sticks, baopai: indicator, shoupai: hands })
  return cpu
}

function draw(cpu, p) {
  cpu.zimo({ l: cpu._menfeng, p })
  const move = cpu.select_dapai()
  const discard = move.replace('*','')
  assert(cpu.get_dapai(cpu.shoupai).includes(discard))
  if (move.endsWith('*')) assert(cpu.allow_lizhi(cpu.shoupai, discard))
  return move
}

function eachLevel(name, check) {
  for (const level of ['easy','normal','strong']) test(`${level} – ${name}`, () => check(level))
}

test('cached shape search agrees with the referee on ordinary, special, open and fifth-copy hands', () => {
  const wall = new Majiang.Shan(Majiang.rule())._pai.sort()
  let seed = 345
  function check(hand) {
    const outs = Majiang.Util.tingpai(hand)
    let distance = Majiang.Util.xiangting(hand)
    if (!distance && !outs.length) distance++
    const before = hand.toString()
    assert.equal(shape(hand), distance, before)
    assert.deepEqual(shape(hand, true), { distance, outs }, before)
    assert.equal(hand.toString(), before)
  }
  for (const text of ['m19p19s19z1234567', 'm119p19s19z123456', 'm3344p33088s1188',
    'm11233p789z55,m222+', 'm13p789z55,m123-,m222+', 'm46p123789z55,m5550',
    'm1111p123456789', 'm13p123789z55,m222+2', 'm12223p789z55,m12-3', 'z7,m123-,p456-,s789-,z555+']) {
    check(Majiang.Shoupai.fromString(text))
  }
  for (let i = 0; i < 800; i++) {
    for (let j = 0; j < 13; j++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const k = j + seed % (136-j)
      ;[wall[k], wall[j]] = [wall[j], wall[k]]
    }
    check(new Majiang.Shoupai(wall.slice(0,13)))
  }
  // Ordinary random deals rarely reach tenpai. Exercise high densities
  // of repeated ranks, fixed sets and fifth-copy waits as well. Draw
  // only from the physical copies left after reserving the melds.
  const count = Number(process.env.CPU_SHAPES ?? 1500)
  assert(Number.isSafeInteger(count) && count > 0)
  seed = 0x1228a
  function rand(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor(n * seed / 2**32)
  }
  for (let i = 0; i < count; i++) {
    const suit = 'mps'[rand(3)]
    const copies = new Map()
    for (const s of ['mpsz', suit + 'z', suit][i%3]) {
      for (let n = 1; n <= (s === 'z' ? 7 : 9); n++) copies.set(s+n,4)
    }
    const keys = [...copies.keys()]
    const melds = []
    const fixed = Math.floor(i/3) % 5
    for (let attempt = 0; melds.length < fixed; attempt++) {
      assert(attempt < 2000)
      const face = keys[rand(keys.length)]
      const s = face[0], n = +face[1]
      const m = s !== 'z' && n <= 7 && rand(4) === 0 ? s+n+'-'+(n+1)+(n+2)
        : rand(3) === 0 ? s+face[1].repeat(3)+'=' : s+face[1].repeat(4)+(rand(2) ? '+' : '')
      const digits = m.match(/\d/g)
      if (digits.some(d => copies.get(s+d) < digits.filter(x => x === d).length)) continue
      for (const d of digits) copies.set(s+d, copies.get(s+d)-1)
      melds.push(m)
    }
    const bag = [...copies].flatMap(([face,n]) => Array(n).fill(face))
    const hand = new Majiang.Shoupai(Array.from({ length: 13 - fixed*3 }, () => bag.splice(rand(bag.length),1)[0]))
    hand._fulou = melds
    check(hand)
  }
})

eachLevel('only known copies affect acceptance, with a separate red-five weight', level => {
  const cpu = deal('m3344p3388s1188p0', { level, rules:{redFives:true}, indicator:'p5' })
  const next = () => advance(cpu, new Position(cpu), cpu.shoupai)
  assert.deepEqual(next().outs, ['p5'])
  assert.deepEqual(liveCopies(new Position(cpu).pool, 'p5'), [['p5',2],['p0',0]])
  for (const l of [2,3]) cpu.dapai({l,p:'p5'})
  const row = next()
  assert.equal(row.distance, 0)
  assert.equal(row.live, 0)
  assert.equal(row.probability, 0)
  assert.equal(draw(cpu,'z7').replace('*',''),'p0') // switch to a live Red Dragon wait
  const fixed = deal('m123456789p24s22',{level,indicator:'p3'})
  for (const l of [0,2,3]) fixed.dapai({l,p:'p3'})
  assert(!draw(fixed,'z7').includes('*'))
})

test('a called red five counts once across river, pon, added kan and extra indicator', () => {
  const cpu = deal('m123456789p34s22',{rules:{redFives:true}})
  const fives = () => liveCopies(new Position(cpu).pool, 'p5')
  assert.deepEqual(fives(),[['p5',3],['p0',1]])
  cpu.dapai({l:0,p:'p0'})
  assert.deepEqual(fives(),[['p5',3],['p0',0]])
  cpu.fulou({l:2,m:'p550='})
  assert.deepEqual(fives(),[['p5',1],['p0',0]])
  cpu.dapai({l:2,p:'m2'})
  cpu.zimo({l:2,p:''})
  cpu.gang({l:2,m:'p550=5'})
  cpu.kaigang({baopai:'p2'})
  assert.deepEqual(fives(),[['p5',0],['p0',0]])
  const pos = new Position(cpu)
  assert.equal(pos.pool.p[2],3)
  assert.deepEqual(pos.dora,['z3','p3'])
  assert.equal(advance(cpu,pos,cpu.shoupai).live,3)
})

test('all seats pay their own ron/tsumo costs, including dealer repeats, ties, sticks and honba', () => {
  const scores = [31500,30000,21000,17500]
  for (let dealer = 0; dealer < 4; dealer++) {
    const cpu = deal('m23467p23477s34z1', {wind:1,round:3,dealer,scores})
    const p = new Position(cpu)
    assert.deepEqual(p.scores, scores)
    assert.equal(p.first,1)
    assert.equal(p.transfer(1,0,1000), 31000)
    assert.equal(p.transfer(1,2,1000), 1000)
    assert.equal(p.transfer(1,2,1500), 31500) // initial dealer wins the tie
    assert.equal(p.after([-500,1100,-300,-300]),31100)
    assert.notEqual(p.after([-500,1100,-300,-300],true),31100)
  }
  const cpu = deal('m23467p23477s34z1', {wind:1,round:3, scores:[31500,29000,21000,17500], sticks:1, honba:2})
  cpu.dapai({l:0,p:'s5'})
  const p = new Position(cpu,true)
  const row = chooseDiscard(cpu,p,cpu.shoupai.clone().fulou('s345-'),true)
  assert.equal(row.tile,'z1')
  assert.equal(row.live,8)
  assert(row.value > 8000)
  assert.equal(p.honba,2)
  assert.equal(p.sticks,1)
})

test('the rank forecast conserves the prize pool and gives each tied seat a quarter of each rank', () => {
  const seats = [0,1,2,3]
  const scores = [35000,23700,28600,12700]
  for (const left of [1,2,4,8]) for (const place of seats) {
    const unit = seats.map(x => +(x === place))
    const forecast = seats.map(i => projectedBonus(scores, i, unit, left))
    assert(forecast.every(x => x >= 0 && x <= 1))
    assert(Math.abs(forecast.reduce((a,b) => a+b,0) - 1) < 1e-10)
    for (const i of seats) assert.equal(projectedBonus(Array(4).fill(25000),i,unit,left),0.25)
  }
  const first = remaining => projectedBonus(scores,0,[1,0,0,0],remaining)
  assert(first(1) > first(4) && first(4) > first(8))
})

test('South 4 chooses quick open tanyao or preserves a closed sanshoku chance with the same tiles', () => {
  function offer(lead, settings = {}, wind = 1, level = 'strong') {
    const scores = [30000+lead,30000,22500-lead,17500]
    const cpu = deal('m23467p23477s34z1', {scores, wind, round:3, rules:settings, level})
    // Record a first lap so that the next declaration is ordinary riichi.
    for (const [l,p] of ['z4','z3','z5','z6'].entries()) {
      cpu.zimo({l,p:l === 1 ? p : ''})
      cpu.dapai({l,p:p+'_'})
    }
    cpu.zimo({l:0,p:''})
    let call
    cpu.action({dapai:{l:0,p:'s5'}}, reply => {call = reply?.fulou})
    return {cpu, call}
  }
  const quick = offer(500)
  const closed = offer(9000)
  assert.equal(quick.call, 's345-')
  assert.equal(closed.call, undefined)
  assert.equal(offer(500, {}, 0).call, undefined)
  assert.equal(offer(500, {openTanyao:false}).call, undefined)
  assert.equal(offer(500, {points:'25/25',uma:'none'}).call, undefined)
  for (const level of ['easy','normal']) assert.equal(offer(9000, {}, 1, level).call, 's345-')

  // The next tile was unknown at the call decision. If the hand stays
  // closed, give it the two of bamboo and follow through to a real score.
  for (const {cpu, call} of [quick,closed]) {
    let cut
    cpu.action(call ? {fulou:{l:1,m:call}} : {zimo:{l:1,p:'s2'}}, reply => {cut = reply.dapai})
    assert.equal(cut, call ? 'z1' : 'z1*')
    const hand = cpu.shoupai.clone().dapai(cut)
    assert.deepEqual(Majiang.Util.tingpai(hand), ['m5','m8'])
    assert.equal(cpu._diyizimo, false)
    const result = Majiang.Util.hule(hand, 'm5-', Majiang.Util.hule_param({
      rule:cpu._rule, menfeng:1, zhuangfeng:1, baopai:['z2'], lizhi:call ? 0 : 1,
    }))
    assert.equal(result.defen, call ? 1000 : 8000)
    assert.equal(result.hupai.some(y => y.name === '三色同順'), !call)
    assert.equal(result.fenpei[1]-result.fenpei[0], call ? 2000 : 16000)
  }
})

test('dama can be enough by 100 points, or riichi can be needed on the very same wait', () => {
  function move(gap, rules = {}, sou = '345') {
    const p = deal('m23467p23477s'+sou,{round:3,wind:1,rules,
      scores:[30000+gap,30000,22500-gap,17500]})
    p.zimo({l:1,p:'z7'})
    p.dapai({l:1,p:'z7_'})
    p.model.shan.paishu = 42
    return draw(p,'z1')
  }
  // Tanyao + pinfu pays 2,000 on ron. The initial dealer wins a tie.
  assert.equal(move(1900),'z1_')
  assert.equal(move(2000),'z1_')
  assert.equal(move(2100),'z1_*')
  assert.equal(move(4300,{},'234'),'z1_') // sanshoku now pays enough
  assert.equal(move(1900,{target:40000}),'z1_*') // likely continuation
  assert.equal(move(1900,{target:40000,extension:false}),'z1_')
  assert.equal(move(1900,{points:'25/25',uma:'none'}),'z1_*')
  // With 234 in all suits this is 30 fu, 4 han. At a 7,900 point
  // deficit the identical wait wins outright only with kiriage mangan.
  assert.equal(move(7700,{},'234'),'z1_')
  assert.equal(move(7900,{},'234'),'z1_*')
  assert.equal(move(7900,{kiriage:true},'234'),'z1_')
  assert.equal(move(8100,{kiriage:true},'234'),'z1_*')
})

test('furiten applies to the whole wait, and a missed win cannot be taken immediately', () => {
  const p = deal('m123456789p34s22')
  p.zimo({l:1,p:'p2'})
  p.dapai({l:1,p:'p2_'})
  const wait = advance(p,new Position(p),p.shoupai)
  assert.equal(wait.live,7)
  assert.equal(wait.ron,0)
  assert.equal(wait.furiten,true)
  const d = {l:2,p:'p5'}
  p.dapai(d)
  assert.equal(p.select_hule(d),false)
  assert.equal(p.select_fulou(d),undefined)
})

test('a direct hit can gain a place in South 4 when the same ron from second place cannot', () => {
  function offered(from, {remaining=40, gap=3300, wind=1, level='strong', rules={}, declaration=false} = {}) {
    const scores = [37500-gap,18500,18500+gap,25500]
    const p = deal('m23467p23477s345',{wind,round:3,scores,level,rules})
    p.model.shan.paishu = remaining
    let reply
    p.action({dapai:{ l:from,p:declaration ? 'm5*' : 'm5' }}, r => { reply = r })
    assert.deepEqual(p.model.player_id.map(id => p.model.defen[id]),scores)
    assert.equal(p.model.lizhibang,0)
    if (!reply) {
      assert(p.passedWin)
      // The other side of the wait is temporarily blocked too.
      assert.equal(p.select_hule({l:2,p:'m8'}), false)
    }
    return reply?.hule
  }
  assert.equal(offered(3),undefined)
  assert.equal(offered(2),'-')
  // The declaration stick is still unpaid on this ron. It changes
  // the climbing threshold only on branches where the CPU passes.
  assert.equal(offered(3,{gap:4500}),'-')
  assert.equal(offered(3,{gap:4500,declaration:true}),undefined)
  assert.equal(offered(3,{remaining:5}),'-')
  assert.equal(offered(3,{gap:6200}),'-')
  assert.equal(offered(3,{wind:0}),'-')
  assert.equal(offered(3,{level:'normal'}),'-')
  assert.equal(offered(3,{rules:{points:'25/25',uma:'none'}}),'-')
  assert.equal(offered(3,{rules:{target:40000}}),'-') // still below the extension target
})

eachLevel('nine terminals can end a single-hand match in last place on the seat-order tiebreak', level => {
  function abort(seat, options, hand = 'm1479p149s149z123') {
    const cpu = deal(hand,{level,seat,round:0,rules:options})
    cpu.zimo({l:seat,p:'p6'})
    assert(cpu.allow_pingju(cpu.shoupai))
    return cpu.select_pingju()
  }
  assert(abort(3,{length:'south'}))
  assert(abort(0,{length:'single'}))
  assert(!abort(3,{length:'single'}))
  assert(abort(3,{length:'single',points:'25/25',uma:'none'}))
  assert(!abort(0,{length:'single'},'m19p19s19z1234567'))
})

eachLevel('with equivalent West and White cuts, the dealer preempts four winds on the first discard', level => {
  function first(hand, tile, indicator = 'p1', enabled = true) {
    const p = deal(hand, {level,seat:0, indicator})
    p._rule['途中流局あり'] = enabled
    return draw(p,tile)
  }
  const hand = 'm223344p23477s4z3'
  assert.equal(first(hand,'z5'), 'z5_')
  assert.equal(first('m223344p23477s4z5','z3'), 'z5') // identical 14 tiles
  assert.equal(first(hand,'z5','p1',false), 'z3')
  assert.equal(first(hand,'z5','z3'), 'z3') // indicator makes four Wests impossible
  assert.equal(first(hand,'z5','z7'), 'z3') // preserve dora
  assert.equal(first('m112233p123s456z3','z5'), 'z5_*') // double riichi on West
  assert.equal(first('m111p222s333z1113','z5'), 'z5_') // concealed triplets
})

eachLevel('the opening precaution ends on a broken sequence, an interruption or a worse wait', level => {
  const south = indicator => {
    const p = deal('m112233p123s456z3', {level,indicator})
    p.zimo({l:0,p:''})
    p.dapai({l:0,p:'z3_'})
    return draw(p,'z5')
  }
  assert.equal(south('z5'),'z5_*') // two each
  assert.equal(south('p1'),'z3*') // two Wests but three Whites
  const p = deal('m223344p23477s4z3',{level,seat:2,indicator:'p1'})
  p.zimo({l:0,p:''})
  p.dapai({l:0,p:'z3'})
  p.zimo({l:1,p:''})
  p.gang({l:1,m:'s9999'})
  p.zimo({l:1,p:''},true)
  p.dapai({l:1,p:'z3'})
  p.zimo({l:2,p:'z5'})
  assert(!new Position(p).openingWinds)
})

eachLevel('the fourth matching wind can end a poor wait without paying an unnecessary riichi stick', level => {
  function decide(third, enabled = true) {
    const p = deal('m123456p12s678z11', {level,seat:3})
    p._rule['途中流局あり'] = enabled
    for (const l of [0,1,2]) {
      p.zimo({l,p:''})
      p.dapai({l,p:l === 2 ? third : 'z4'})
    }
    return draw(p,'z4')
  }
  assert.equal(decide('z4'),'z4_')
  assert.equal(decide('z3'),'z4_*')
  assert.equal(decide('z4',false),'z4_*')
})

eachLevel('North can sacrifice immediate tenpai to keep a valuable hand and release the wind a turn later', level => {
  function opening(hand, tile, options = {}) {
    const p = deal(hand,{level,seat:3,...options})
    for (const l of [0,1,2]) {
      p.zimo({l,p:''})
      p.dapai({l,p:'z4_'})
    }
    const cut = draw(p,tile)
    assert(!cut.includes('*') && !cut.startsWith('z4'))
    p.dapai({l:3,p:cut})
    for (const [l,t] of ['m7','p8','z3'].entries()) {
      p.zimo({l,p:''})
      p.dapai({l,p:t})
    }
    return p
  }
  const ordinary = opening('m123456p45s678z11','z4')
  assert.equal(shape(ordinary.shoupai),1)
  const high = opening('m223344p23477s4z4','s3')
  assert.equal(shape(high.shoupai),1)
  const dragons = opening('m34p55z555666777','z4',
    {wind:1,round:3,indicator:'p3',scores:[51000,26000,19000,4000]})
  assert.deepEqual(dragons.shoupai._bingpai.z.slice(5),[3,3,3])
  assert.equal(draw(dragons,'m6'),'z4')
  const sets = opening('m111999p111s111z5','z4')
  assert.deepEqual(sets.hulepai,['z4']) // dead tanki only until the next draw
  assert.equal(draw(sets,'p7'),'z4')
  sets.dapai({l:3,p:'z4'})
  assert.deepEqual(sets.hulepai,['p7'])
})

eachLevel('a big or small three dragons wait can still benefit from riichi', level => {
  const cpu = deal('m123p55z55666777',{level})
  assert.deepEqual(cpu.hulepai,['p5','z5'])
  const wait = evaluateWait(cpu,new Position(cpu),cpu.shoupai,cpu.hulepai,null)
  assert.equal(wait.allYakuman,false)
  assert.equal(draw(cpu,'s6'),level === 'easy' ? 's6_*' : 's6_')
})

eachLevel('fourth riichi compares an abort with staying silent, including the new deposit', level => {
  function decide(wait) {
    const p = deal('m123456p' + wait + 's678z11',{level})
    for (const [l,tile] of [[0,'p9'],[1,'s1_'],[2,'z4*'],[3,'m9*'],[0,'z5*']]) {
      p.zimo({l,p:l === 1 ? 's1' : ''})
      p.dapai({l,p:tile})
    }
    const move = draw(p,'z5')
    const pos = new Position(p)
    assert(pos.fourthRiichi)
    assert.equal(pos.sticks,3)
    assert.equal(pos.abortValue(true),pos.value([24000,24000,24000,24000],true,4,true) - pos.reference - pos.miss)
    return move
  }
  assert.equal(decide('45'),'z5_') // two-sided wait, still possible to tsumo
  assert.equal(decide('24'),'z5_*') // close the hand against three threats
})

test('the fourth kan ends the hand only when more than one player declared kans', () => {
  const p = deal('m123p45s678z11,m9999', {indicator:'z7'})
  p.model.shoupai[2]._fulou = ['s1111','s2222','p9999']
  p._n_gang = 3
  p.zimo({l:1,p:'z5'},true)
  assert(new Position(p).splitKans)
  assert(!p.select_dapai().endsWith('*'))
  const q = deal('s1,m1111,m2222,m3333,p4444')
  q._n_gang = 3
  q.zimo({l:1,p:'z5'},true)
  assert.equal(new Position(q).splitKans,false)
})

test('on the final draw nagashi mangan can be worth breaking tenpai, unless a discard was called', () => {
  function decide({called = false, enabled = true, dealer = false} = {}) {
    const p = deal('m123456p234s34z55', {rules:{points:'25/25',uma:'none'}})
    p._rule['流し満貫あり'] = enabled
    for (const tile of ['m9','p9','s9','z7','z6','s1','p1','z2','z3','z4','z1','m9','s9','z3','z4','p9','m1']) {
      p.zimo({l:1,p:tile})
      p.dapai({l:1,p:tile+'_'})
    }
    if (called) {
      p.fulou({l:2,m:'m111-'})
      p.dapai({l:2,p:'p2'})
    }
    if (dealer) p.model.he[0].dapai('z3')
    p.model.shan.paishu = 1
    const move = draw(p,'s7')
    return {move, pos:new Position(p)}
  }
  assert.equal(decide().move,'m1')
  assert.equal(decide({called:true}).move,'s7_')
  assert.equal(decide({enabled:false}).move,'s7_')
  const {pos} = decide({dealer:true})
  assert.deepEqual(pos.riverPayment,[12000,-4000,-4000,-4000])
  assert.equal(pos.drawGain,0)
  for (const gain of pos.nagashiGain) assert(Math.abs(gain - 8000) < 1e-7)
})

test('with a valuable hand a wider wait can still be worth losing a yaku to a speed specialist', () => {
  function choose(profile) {
    const cpu = deal('m123s789p4567z555',{seat:0,round:0,indicator:'p4',profile,rules:{redFives:true}})
    cpu.model.shan.paishu = 40
    cpu._diyizimo = false
    return draw(cpu,'p8')
  }
  assert.equal(choose(4),'p4*') // 05 keeps the white dragon triplet
  assert.equal(choose(9),'z5*') // 10 accepts 3, 6 and 9 pin
})

test('passing on ron removes only opportunities before the next self draw', () => {
  const cpu = deal('m23467p23477s345')
  const forecast = (from, remaining, missed) => {
    cpu.model.lunban = from
    cpu.model.shan.paishu = remaining
    return evaluateWait(cpu,new Position(cpu),cpu.shoupai,['m5','m8'],null,0,0,missed).probability
  }
  // South passes on West. North and East can still draw before South.
  assert(forecast(2,2,false) > 0)
  assert.equal(forecast(2,2,true),0)
  assert(forecast(2,3,true) > 0)
  assert(forecast(2,15,true) < forecast(2,15,false))
  // If East discards, South draws next and no candidate ron is lost.
  assert.equal(forecast(0,15,true),forecast(0,15,false))
})

test('second place can target the leader, but protects a narrow cushion over third', () => {
  const decide = (from, scores, rules = {}, blocked = 0) => {
    const cpu = deal('m23467p23477s345',{wind:1,round:3,scores,rules})
    for (let i = 0; i < blocked; i++) cpu.dapai({l:3,p:i < 3 ? 'm5' : 'm8'})
    // A new turn ends temporary furiten from earlier discards.
    cpu.zimo({l:1,p:'z7'})
    cpu.dapai({l:1,p:'z7_'})
    cpu.model.shan.paishu = 40
    let move
    cpu.action({dapai:{l:from,p:'m5'}},r => {move = r})
    if (!move) assert(cpu.passedWin)
    return move?.hule
  }
  const safeSecond = [36500,33000,16000,14500]
  assert.equal(decide(0,safeSecond),'-') // direct 2,000 changes the lead by 4,000
  assert.equal(decide(2,safeSecond),undefined)
  assert.equal(decide(2,safeSecond,{},5),'-') // two unseen copies left
  assert.equal(decide(2,safeSecond,{points:'25/25',uma:'none'}),'-')
  assert.equal(decide(2,[33500,30000,23500,13000]),'-') // same lead, closer third
  assert.equal(decide(2,[38000,33000,16000,13000]),'-') // no live route to first
})

test('fresh safety expires on a hand change, genbutsu persists, and calling cancels ippatsu', () => {
  const p = deal('m1348p147s267z557')
  p.dapai({l:2,p:'s8'})
  p.dapai({l:3,p:'p3'})
  p.dapai({l:0,p:'s6*'})
  const before = new Position(p,true)
  assert.equal(before.sticks,1)
  assert.deepEqual(before.scores,[24000,25000,25000,25000])
  const risk = (pos,seat,face) => pos.opponents.find(o => o.seat === seat).risk[face]
  assert.equal(before.risk('s6'),0)
  assert.equal(risk(before,2,'p3'),0)
  assert.equal(p.ippatsu[0],true)
  p.fulou({l:2,m:'s666='})
  p.dapai({l:2,p:'p4'})
  assert.equal(p.ippatsu[0],false)
  const after = new Position(p)
  assert.equal(after.sticks,1)
  assert.equal(risk(after,2,'s8'),0)
  assert.equal(risk(after,0,'p4'),0)
  assert(risk(after,2,'p3') > 0)
  assert(after.risk('m0') >= after.risk('m5'))
})

test('an open hand with no confirmed yaku makes live value honors more dangerous than terminals', () => {
  function afterChi(openTanyao) {
    const p = deal('m1348p147s267z457',{rules:{openTanyao}})
    p.zimo({l:1,p:'m2'})
    p.dapai({l:1,p:'m2'})
    p.fulou({l:2,m:'m2-34'})
    p.dapai({l:2,p:'p2'})
    return new Position(p).opponents.find(o => o.seat === 2)
  }
  const opponent = afterChi(true)
  assert(opponent.risk.z5 > opponent.risk.z4)
  assert(opponent.risk.p1 < opponent.risk.p4)
  assert(opponent.risk.p1 > 0)
  const closedOnly = afterChi(false)
  assert(closedOnly.risk.z5 / closedOnly.sum > opponent.risk.z5 / opponent.sum)
})

test('opponent estimates follow bonus rules without discounting honba or giving ura to dama', () => {
  function read(rules, riichi, honba = 0) {
    const p = deal('m1348p147s267z457', { rules, honba })
    p.dapai({ l:0, p:riichi ? 'm6*' : 'm6' })
    const pos = new Position(p, true)
    return pos.opponents.find(o => o.seat === 0).price
  }
  const standard = {redFives:true, uraDora:true}
  const redOff = {...standard, redFives:false}
  const uraOff = {...standard, uraDora:false}
  const bothOff = {redFives:false, uraDora:false}
  for (const rules of [redOff, uraOff]) {
    assert(read(bothOff, true) < read(rules, true))
    assert(read(rules, true) < read(standard, true))
    assert.equal(read(rules, true, 3) - read(rules, true), 900)
  }
  assert.equal(read(standard, false), read(uraOff, false))
  assert(read(redOff, false) < read(standard, false))
  assert(read({...standard, ippatsu:false}, true) < read(standard, true))
})

test('public dragons can create pao exposure even on a tile that cannot deal in', () => {
  const p = deal('m1348p147s267z447')
  for (const n of [5,6]) {
    p.dapai({l:0,p:'z'+n})
    p.fulou({l:2,m:'z'+String(n).repeat(3)+'='})
    p.dapai({l:2,p:n === 5 ? 'z7' : 'p2'})
  }
  const pos = new Position(p)
  const opponent = pos.opponents.find(o => o.seat === 2)
  assert.equal(opponent.risk.z7,0)
  assert.equal(opponent.liability,'z7')
  assert(pos.risk('z7') > 1500)
  assert.notEqual(draw(p,'s4').slice(0,2),'z7')
  p.model.shan.paishu = 0
  assert(new Position(p).risk('z7') < 100)
})

test('a distant leader hand folds against dealer riichi and a close hand can push for placement', () => {
  const standings = {scores:[30000,43000,15000,12000], wind:1, round:3}
  const p = deal('m1348p147s267z557', standings)
  p.model.shan.paishu = 34
  p.dapai({l:0,p:'m3*'})
  assert.equal(draw(p,'p4'),'m3')
  function push(scores, previous, redFives = true, count = 1) {
    const q = deal('m123456p1379s558',{ scores, wind:1, round:3, indicator:'z3', profile:6, rules:{redFives} })
    for (let i = 0; previous && i < count; i++) {
      q.zimo({l:1,p:previous})
      q.dapai({l:1,p:previous+'_'})
    }
    q.model.shan.paishu = 34
    q.dapai({l:0,p:'m2*'})
    return draw(q,'p3')
  }
  assert.equal(push(standings.scores),'m2')
  const chasing = [24000,13100,15900,47000]
  // Two 3p in hand make 1p a relatively safe push. Visible 6s or 7s
  // reduce the chance of a 67s wait and make the wider 8s cut viable.
  assert.equal(push(chasing),'p1')
  assert.equal(push(chasing,'p4'),'p1')
  assert.equal(push(chasing,'s6'),'s8')
  assert.equal(push(chasing,'s7'),'s8')
  assert.equal(push(standings.scores,'s6'),'m2')
  // With no red fives the same switch takes two visible neighbors.
  for (const neighbor of ['s6', 's7']) {
    assert.equal(push(chasing,neighbor,false),'p1')
    assert.equal(push(chasing,neighbor,false,2),'s8')
  }
  assert.equal(push(standings.scores,'s6',false,2),'m2')
})

test('a turn without further draws still accounts for houtei and for tenpai payments', () => {
  const cpu = deal('m123456789p34s22')
  cpu.model.shan.paishu = 1
  cpu.model.lunban = 1
  const p = new Position(cpu)
  const wait = evaluateWait(cpu,p,cpu.shoupai,['p2','p5'],null)
  assert(wait.probability > 0)
  cpu.model.shan.paishu = 0
  const last = new Position(cpu)
  const payment = advance(cpu,last,cpu.shoupai)
  assert.equal(payment.probability,0)
  assert.equal(payment.value,last.drawGain)
  assert(payment.value >= 1000)
})

test('an isolated one-shanten hand gets no imaginary improvement after the last personal draw', () => {
  const cpu = deal('m123p456s67z2255z7')
  cpu.zimo({l:1,p:'z3'})
  const hand = cpu.shoupai.clone().dapai('z3_')
  for (const remaining of [3,4]) {
    cpu.model.shan.paishu = remaining
    const row = advance(cpu,new Position(cpu),hand,'z3_')
    assert.equal(row.distance,1)
    assert(row.live > 0)
    assert.equal(row.value > 0, remaining === 4)
  }
})

test('kan policy compares the replacement with the unchanged hand and other players’ riichi', () => {
  for (const threat of [false, true]) {
    for (const [hand, tile, kan] of [['m123p456s67z22555','z5','z5555'], ['m123p45s789z22,z555+','z5','z555+5']]) {
      const p = deal(hand,{indicator:'s5',rules:{redFives:true}})
      if (threat) p.dapai({l:0,p:'p2*'})
      p._diyizimo = false
      p.zimo({l:1,p:tile})
      assert(p.get_gang_mianzi(p.shoupai).includes(kan))
      assert.equal(p.select_gang(),threat ? undefined : kan)
      // Without kan-ura the extra indicator costs less to expose.
      const q = deal(hand,{indicator:'s5',rules:{redFives:true,uraDora:false}})
      if (threat) q.dapai({l:0,p:'p2*'})
      q._diyizimo = false
      q.zimo({l:1,p:tile})
      assert.equal(q.select_gang(),kan)
    }
    const p = deal('m123p77s67z555,z666+',{indicator:'s5',rules:{redFives:true}})
    if (threat) p.dapai({l:0,p:'p2*'})
    const discard = {l:3,p:'z5'}
    p.dapai(discard)
    assert.equal(p.select_fulou(discard),threat ? undefined : 'z5555=')
  }
})

test('both rosters retain calling and declaration preferences independently of difficulty', () => {
  for (const [game, ids] of [
    ['base', ['03','06','02','16']],
    ['base', ['18','17','17','18']],
    ['tsukikage', ['traveler','crane','rabbit','kotone']],
  ]) {
    const roster = cpuPlayersFor(game)
    const index = id => roster.findIndex(p => p.id === id)
    const [reach, quiet, fast, closed] = ids.map(index)
    for (const level of ['easy','normal','strong']) {
      const policy = profile => ({game,profile,level,indicator:'s5'})
      for (const profile of [reach,quiet]) {
        const p = deal('m123456789p34s22',policy(profile))
        p._diyizimo = false
        assert.equal(draw(p,'p6'),profile === reach ? 'p6_*' : 'p6_')
      }
      for (const profile of [fast,closed]) {
        const p = deal('m23467p123s45z255',policy(profile))
        const discard = {l:0,p:'z5'}
        p.dapai(discard)
        assert.equal(p.select_fulou(discard),profile === fast && level !== 'easy' ? 'z555-' : undefined)
      }
    }
  }
})

test('ura is a distribution over unseen tiles, sampled without replacement even after a kan', () => {
  const cpu = deal('m123456789p34s22')
  for (const n of [1,2,3,4,5]) {
    if (n > 1) cpu.kaigang({baopai:'s'+n})
    const p = new Position(cpu)
    const weights = uraOutcomes(p,cpu.shoupai,'p2')
    assert(Math.abs(weights.reduce((s,o) => s+o.weight,0)-1) < 1e-10)
    assert(weights.every(o => o.indicators.length <= n))
    assert(weights.some(o => o.indicators.length === 0))
    assert(weights.some(o => o.indicators.length > 0))
  }
  const off = deal('m123456789p34s22',{rules:{uraDora:false}})
  assert.deepEqual(uraOutcomes(new Position(off),off.shoupai,'p2'), [{weight:1,indicators:[]}])
})

test('search is deterministic, keeps the public inventory intact, and respects riichi limits and kuikae', () => {
  for (const game of ['base','tsukikage']) for (const level of ['easy','normal','strong']) {
    const p = deal('m23456p234s345z11',{level,seat:0})
    p.dapai({l:3,p:'m1'})
    p.fulou({l:0,m:'m1-23'})
    assert.notEqual(p.select_dapai().slice(0,2),'m4')
    for (const profile of cpuPlayersFor(game)) {
      const ai = new MatchPlayer(profile,level)
      ai.kaiju({id:0,rule:Majiang.rule(coreRuleOptions({})),qijia:0})
      ai.qipai({zhuangfeng:0,jushu:0,defen:[900,49100,25000,25000],
        changbang:0,lizhibang:0,baopai:'s5',shoupai:['m123456789p34s22','','','']})
      assert(!draw(ai,'z1').endsWith('*'))
    }
  }
  const ai = deal('m23467p23477s34z1')
  ai.zimo({l:1,p:'s7'})
  const before = JSON.stringify(ai._suanpai)
  const move = ai.select_dapai()
  assert.equal(ai.select_dapai(),move)
  assert.equal(JSON.stringify(ai._suanpai),before)
})

function fixedWall(rule, seed) {
  const wall = new Majiang.Shan(rule)._pai.sort()
  for (let n = wall.length-1; n > 0; n--) {
    seed = Math.imul(1664525,seed)+1013904223
    const k = (seed >>> 0) % (n+1)
    ;[wall[k],wall[n]] = [wall[n],wall[k]]
  }
  return wall
}

test('opponent hands and later wall order do not enter the first decision', () => {
  const wall = fixedWall(Majiang.rule(), 8)
  function decide(tiles) {
    const cpu = new MatchPlayer(cpuPlayersFor('base')[0],'strong')
    let outcome
    const player = { action(msg) { cpu.action(msg, move => { if (msg.zimo) outcome = move }) } }
    const unknown = {action(){}}
    const game = new TableGame([player,unknown,unknown,unknown],()=>{},Majiang.rule(coreRuleOptions({})))
    game._sync = true
    game.onDeal = shan => { shan._pai = [...tiles]; shan._baopai = [tiles[4]]; shan._fubaopai = [tiles[9]] }
    game.kaiju(0)
    game.qipai()
    game.zimo()
    assert(outcome?.dapai)
    assert.equal(cpu.model.shan._pai,undefined)
    assert(cpu.model.shoupai.slice(1).every(h => h.toString() === '_'.repeat(13)))
    return { own:cpu.shoupai.toString(), other:game.model.shoupai[1].toString(), outcome }
  }
  const a = decide(wall)
  // The dealer gets the final thirteen tiles. Keep those, the indicator
  // and draw 53; change the other hands, ura indicator and future wall.
  const b = decide([...wall.slice(0,5), ...wall.slice(5,83).reverse(), wall[83], ...wall.slice(84,123).reverse(), ...wall.slice(123)])
  assert.equal(a.own,b.own)
  assert.notEqual(a.other,b.other)
  assert.deepEqual(a.outcome,b.outcome)
})

test('each seat can reconstruct its inventory from its own hand and public tiles at every step', () => {
  // Count physical tiles where they are now, independently of the event
  // bookkeeping used by the CPU. A called discard is already in a meld.
  function checkInventory(player) {
    const view = player.model
    assert.equal(view.shan._pai, undefined)
    const unseen = {}
    for (const s of 'mpsz') {
      const counts = player.shoupai._bingpai[s]
      unseen[s] = counts.map((n,i) => (i ? 4 : player._rule['赤牌'][s] ?? 0) - n)
    }
    function remove(s,n) {
      unseen[s][+n || 5]--
      if (n === '0') unseen[s][0]--
    }
    for (const [s,n] of view.shan.baopai) remove(s,n)
    for (const river of view.he) {
      for (const tile of river._pai) if (!/[+=-]/.test(tile)) remove(tile[0],tile[1])
    }
    for (const hand of view.shoupai) {
      if (hand !== player.shoupai)
        assert(!/[mpsz]/.test(hand.toString().split(',')[0]))
      for (const meld of hand._fulou) for (const n of meld.match(/\d/g)) remove(meld[0],n)
    }
    assert.deepEqual(player._suanpai._paishu, unseen)
  }
  for (const redFives of [true,false]) {
    const rule = Majiang.rule(coreRuleOptions({ redFives, length:'east', openTanyao:false,
      points:'20/25', uma:'10-30', doubleRon:false, uraDora:false, ippatsu:false, kiriage:true }))
    let draws = 0, calls = 0, seed = 8912
    const players = cpuPlayersFor('tsukikage').slice(0,4).map(profile => {
      const cpu = new MatchPlayer(profile, 'strong')
      return { action(msg, reply) {
        const draw = msg.zimo ?? msg.gangzimo
        if (msg.qipai) assert.equal(msg.qipai.shoupai.filter(Boolean).length,1)
        if (draw) {
          assert.equal(Boolean(draw.p), draw.l === cpu._menfeng)
          draws++
        }
        if (msg.fulou) calls++
        cpu.action(msg, reply)
        if (draw || msg.qipai || msg.dapai || msg.gang || msg.kaigang || msg.fulou) checkInventory(cpu)
      } }
    })
    const game = new TableGame(players, () => {}, rule)
    game.kaiju = () => TableGame.prototype.kaiju.call(game, 2)
    game.onDeal = wall => {
      wall._pai = fixedWall(rule, seed++)
      wall._baopai = [wall._pai[4]]
      assert.equal(game.model.defen.reduce((a,b)=>a+b) + 1000 * game.model.lizhibang, 80000)
    }
    game.do_sync()
    assert(draws > 0 && calls > 0)
    assert.equal(game._paipu.defen.reduce((a,b)=>a+b),80000)
  }
})
