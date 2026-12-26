import test from 'node:test'
import assert from 'node:assert/strict'
import Majiang from '../src/engine/core.js'
import { coreRuleOptions } from '../src/engine/rules.js'
import { MatchPlayer } from '../src/engine/cpu/player.js'
import { Position } from '../src/engine/cpu/position.js'
import { splitKanValue } from '../src/engine/cpu/abort.js'
import { cpuPlayersFor } from '../src/games/players.js'

function eachLevel(name, check) {
  for (const level of ['easy','normal','strong']) test(`${level} – ${name}`, () => check(level))
}

function south(level, hand, { enabled = true, scores = [32000,37000,19000,12000], profile = 0 } = {}) {
  const p = new MatchPlayer(cpuPlayersFor('base')[profile], level)
  const rule = Majiang.rule(coreRuleOptions({ length:'south', redFives:false }))
  rule['途中流局あり'] = enabled
  p.kaiju({id:0,rule,qijia:0})
  p.qipai({zhuangfeng:1,jushu:3,defen:scores,changbang:0,lizhibang:0,
    baopai:'z2',shoupai:['',hand,'','']})
  return p
}

// West, North and East each declare a closed kan. East is about
// to discard after taking the third replacement.
function threeKans(p, first = 'p1111') {
  for (const [i,l] of [2,3,0].entries()) {
    p.zimo({l,p:''})
    p.gang({l,m:[first,'m9999','s9999'][i]})
    p.zimo({l,p:''},true)
    p.kaigang({baopai:['z1','z3','z4'][i]})
    if (i < 2) p.dapai({l,p:i ? 'p8' : 'm8'})
  }
}

eachLevel('against dealer riichi the leader can force a redeal with a fourth kan or keep a live two-sided wait', level => {
  function decide(hand, direct, settings) {
    const p = south(level, hand, settings)
    threeKans(p)
    const discard = {l:0,p:direct ? 'z5*' : 'z6*'}
    p.dapai(discard)
    if (!direct) p.zimo({l:1,p:'z5'})
    const legal = p.get_gang_mianzi(p.shoupai, direct ? 'z5-' : undefined)
    assert.equal(legal.length, 1)
    return direct ? p.select_fulou(discard) : p.select_gang()
  }
  for (const direct of [false,true]) {
    assert.equal(decide('m147p258s146z5557',direct), direct ? 'z5555-' : 'z5555')
    // Without the redeal the beginner still makes the ordinary pon.
    assert.equal(decide('m147p258s146z5557',direct,{ enabled:false }), level === 'easy' && direct ? 'z555-' : undefined)
    assert.equal(decide('m123p456s67z22555',direct),undefined)
  }
  // The closed-hand style can still force a redeal with a direct kan.
  assert.equal(decide('m147p258s146z5557',true,{ profile:2 }),'z5555-')
  assert.equal(decide('m147p258s146z5557',true,{ profile:2, enabled:false }),undefined)
  assert.equal(decide('m147p258s146z7,z555-',false),'z555-5')
  assert.equal(decide('m123p456s67z22,z555-',false),undefined)
})

eachLevel('the fourth kan after riichi depends on the remaining copies of the locked wait', level => {
  function decide(first, enabled = true) {
    const p = south(level, 'm123p24s678z22555',{ enabled })
    p.zimo({l:1,p:'p7'})
    p.dapai({l:1,p:'p7_*'})
    threeKans(p,first)
    p.dapai({l:0,p:'z6'})
    let reply
    p.action({zimo:{l:1,p:'z5'}}, r => {reply = r})
    assert.deepEqual(p.get_gang_mianzi(p.shoupai), ['z5555'])
    assert.deepEqual(Majiang.Util.tingpai(p.shoupai.clone().dapai('z5_')), ['p3'])
    return reply
  }
  assert.deepEqual(decide('p1111'),{dapai:'z5_'})
  assert.deepEqual(decide('p3333'),{gang:'z5555'})
  assert.deepEqual(decide('p1111',false),{gang:'z5555'})
})

eachLevel('a safe discard after the fourth kan leaves only a possible rinshan win before the redeal', level => {
  const p = south(level, 'm123p24s678z55566')
  threeKans(p)
  p.dapai({l:0,p:'z6*'})
  p.zimo({l:1,p:'z5'})
  const pos = new Position(p)
  assert.equal(pos.risk('z6'),0)
  const hand = p.shoupai.clone().gang('z5555')
  assert.deepEqual(Majiang.Util.tingpai(hand),['p3'])
  const win = Majiang.Util.hule(hand.clone().zimo('p3'),null,Majiang.Util.hule_param({
    rule:pos.rule, menfeng:1, zhuangfeng:1, lingshang:true, baopai:p.shan.baopai, lizhibang:1,
  }))
  const chance = 4 / pos.unseen
  const expected = chance * (pos.after(win.fenpei) - pos.miss) + (1 - chance) * pos.abortValue()
  assert(Math.abs(splitKanValue(p,pos,hand) - expected) < 1e-7)
})

eachLevel('four closed kans by one owner still play on for suukantsu', level => {
  const p = south(level, 'm1111p2222s3333z5')
  p.zimo({l:1,p:'z7'})
  for (const m of ['m1111','p2222','s3333']) {
    p.gang({l:1,m})
    p.zimo({l:1,p:'z7'},true)
    p.kaigang({baopai:m[0]+'4'})
  }
  assert.equal(p.select_gang(),'z7777')
  p.gang({l:1,m:'z7777'})
  p.zimo({l:1,p:'p7'},true)
  assert.equal(new Position(p).splitKans,false)
  const hand = p.shoupai.clone().dapai('p7_').zimo('z5')
  const win = Majiang.Util.hule(hand,null,Majiang.Util.hule_param({rule:p._rule,menfeng:1,zhuangfeng:1}))
  assert(win.hupai.some(y => y.name === '四槓子'))
})

eachLevel('on South 4 the same wait can justify paying for a redeal or staying silent', level => {
  function decide(scores, enabled = true) {
    const p = south(level, 'm123456p24s678z11',{ enabled, scores })
    for (const [l,tile] of [[0,'p9'],[1,'s1_'],[2,'z4*'],[3,'m9*'],[0,'z5*']]) {
      p.zimo({l,p:l === 1 ? 's1' : ''})
      p.dapai({l,p:tile})
    }
    p.zimo({l:1,p:'z5'})
    assert.equal(p.model.lizhibang,3)
    return p.select_dapai()
  }
  assert.equal(decide([31000,39000,16000,14000]),'z5_*')
  assert.equal(decide([35000,38000,18000,9000]),'z5_')
  assert.equal(decide([35000,38000,18000,9000],false),'z5_*')
})
