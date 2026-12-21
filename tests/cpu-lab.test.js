import assert from 'node:assert/strict'
import test from 'node:test'
import Majiang from '../src/engine/core.js'
import { coreRuleOptions } from '../src/engine/rules.js'
import { playOffer } from '../scripts/cpu-lab/offer.mjs'
import { playOpening } from '../scripts/cpu-lab/redeal.mjs'
import { S42Seat, meld, tile } from '../scripts/cpu-lab/s42.mjs'

test('paired South 4 openings reach the same fresh deal and hide the wall from North', () => {
  const seed = 400000
  const nine = playOpening(seed, 'nine', true)
  const dragons = playOpening(seed, 'dragons', true)
  assert(nine.repeat && dragons.repeat)
  assert.equal(nine.rank, dragons.rank)
  assert.equal(nine.point, dragons.point)
  assert.match(nine.choice, /^[mps][2-8]/)
  assert.equal(dragons.choice, 'm4')
  const play = playOpening(seed+1, 'dragons', false)
  assert(!play.repeat)
  assert.equal(play.choice, dragons.choice)
  assert.equal(playOpening(seed, 'blocked', false).choice, 'redeal')
})

test('the South 4 comparison changes only the chi response and respects competing calls', () => {
  const call = playOffer(0, 500, true)
  const pass = playOffer(0, 500, false)
  assert.equal(call.choice, 's345-')
  assert.equal(pass.choice, call.choice)
  assert.equal(call.actual, true)
  assert.equal(pass.actual, false)
  assert.deepEqual(playOffer(0, 500, true), call)
  assert.equal(playOffer(0, 9000, true).choice, 'pass')
  // Another seat's higher-priority call preempts the chi on this wall.
  const blocked = playOffer(4, 500, true)
  assert.equal(blocked.actual, false)
  assert.deepEqual(playOffer(4, 500, false), blocked)
})

test('external opponent sees red tiles and the correct source of a chi, pon and each kan', () => {
  assert.deepEqual(['', 'p0', 's5', 'z5', 'z6', 'z7'].map(tile), ['?', '5pr', '5s', 'P', 'F', 'C'])
  assert.deepEqual(meld('p40-6',0), { type:'chi', actor:0, target:3, pai:'5pr', consumed:['4p','6p'] })
  assert.deepEqual(meld('s505=',1), { type:'pon', actor:1, target:3, pai:'5s', consumed:['5s','5sr'] })
  assert.deepEqual(meld('m5550+',3), { type:'daiminkan', actor:3, target:0, pai:'5mr', consumed:['5m','5m','5m'] })
  assert.deepEqual(meld('m555+0',3), { type:'kakan', actor:3, pai:'5mr', consumed:['5m','5m','5m'] })
  assert.deepEqual(meld('z7777',2), { type:'ankan', actor:2, consumed:['C','C','C','C'] })
})

function setup(request, hand = 'm123456789p34s22') {
  const seat = new S42Seat(request)
  const rule = Majiang.rule(coreRuleOptions({length:'south'}))
  const send = message => {
    let reply
    seat.action(message, action => { reply = action })
    return reply
  }
  send({kaiju:{rule,id:3,qijia:0}})
  send({qipai:{zhuangfeng:1,jushu:2,defen:[32000,18000,23000,26000],changbang:2,
    lizhibang:1,baopai:'s1',shoupai:['',hand,'','']}})
  return send
}

test('the local driver uses player IDs, masks hidden tiles and announces a stick only after a pass', () => {
  const calls = []
  const send = setup(({seat,events}) => {
    assert.equal(seat,3)
    calls.push(events)
    if (calls.length === 1) return [
      {type:'reach',actor:3},{type:'dahai',actor:3,pai:'P',tsumogiri:true},
    ]
    return [{type:'hora',actor:3}]
  })
  send({zimo:{l:0,p:''}})
  send({dapai:{l:0,p:'z7*'}})
  assert.deepEqual(send({zimo:{l:1,p:'z5'}}),{dapai:'z5_*'})
  const [start,deal,draw,reach,cut,accept] = calls[0]
  assert.equal(start.type,'start_game')
  assert.equal(deal.oya,2)
  assert.deepEqual(deal.scores,[23000,26000,32000,18000])
  assert.deepEqual([deal.bakaze,deal.kyoku,deal.kyotaku,deal.honba],['S',3,1,2])
  for (const other of deal.tehais.slice(0,3)) assert.deepEqual(other,Array(13).fill('?'))
  assert(!deal.tehais[3].includes('?'))
  assert.deepEqual(draw,{type:'tsumo',actor:2,pai:'?'})
  assert.deepEqual(reach,{type:'reach',actor:2})
  assert.deepEqual(cut,{type:'dahai',actor:2,pai:'C',tsumogiri:false})
  assert.deepEqual(accept,{type:'reach_accepted',actor:2})
  send({dapai:{l:1,p:'z5_*'}})
  send({zimo:{l:2,p:''}})
  assert.deepEqual(send({dapai:{l:2,p:'p5_'}}),{hule:'-'})
  assert.deepEqual(calls[1].map(m=>m.type),['dahai','reach_accepted','tsumo','dahai'])
  assert.equal(calls[1][1].actor,3)
  assert.equal(calls.length,2)
})

test('an actorless MJAI draw request is valid only with nine different terminals and honors', () => {
  const abort = () => [{type:'ryukyoku'}]
  const send = setup(abort,'m19p19s19z1234567')
  assert.deepEqual(send({zimo:{l:1,p:'p5'}}),{daopai:'-'})
  assert.throws(() => setup(abort)({zimo:{l:1,p:'p5'}}),assert.AssertionError)
  assert.throws(() => setup(() => [{type:'dahai',pai:'5p',tsumogiri:true}])({zimo:{l:1,p:'p5'}}),
    assert.AssertionError)
})

test('a proposed call must match the offered tile, source and consumed copies', () => {
  const chi = { type:'chi', actor:3, target:2, pai:'5pr', consumed:['6p','4p'] }
  for (const move of [chi,{...chi,target:1},{...chi,pai:'5p'}]) {
    const send = setup(() => [move], 'm234578p46s456z22')
    send({zimo:{l:0,p:''}})
    const attempt = () => send({dapai:{l:0,p:'p0'}})
    if (move===chi) assert.deepEqual(attempt(), {fulou:'p40-6'})
    else assert.throws(attempt,assert.AssertionError)
  }
})
