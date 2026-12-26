import test from 'node:test'
import assert from 'node:assert/strict'
import { SanmaRound } from '../src/engine/sanma/index.js'
import { endsMatch } from '../src/engine/sanma/settlement.js'
import { fixedWall } from './sanma-fixture.js'

const [E, S, W] = [0, 1, 2]
const pairs = 'p112244s336688z4'
const far = 'm19p147s147z12345'

function round(options) {
  return new SanmaRound({ ...options, wall: fixedWall(options) })
}

function actions(g, seat = g.turn) { return g.view(seat).actions }
function has(g, type, seat) { return actions(g, seat).some(a => a.type === type) }
function play(g, type, tile, seat = g.turn) {
  const choices = actions(g, seat)
  const action = choices.find(a => a.type === type && (tile === undefined || tile === a.tile))
  assert(action, JSON.stringify({ seat, type, tile, hand: g.view(seat).hand, choices }))
  g.act(seat, action.id)
}

function reply(g, calls = {}) {
  assert.equal(g.phase, 'response')
  for (const seat of g.actors) play(g, calls[seat] ?? 'pass', undefined, seat)
}

function move(g, type, tile, calls) {
  play(g, type, tile)
  reply(g, calls)
}

function discardDraw(g) {
  const a = actions(g).find(a => a.type === 'discard' && a.drawn)
  g.act(g.turn, a.id)
  reply(g)
}

function reachRemaining(g, n) {
  while (g.remaining > n) discardDraw(g)
  assert.equal(g.remaining, n)
}

function yaku(g) { return g.result.wins[0].yaku.map(y => y.name) }

// Numbers below follow the verification table in docs/sanma-rules.md.
test('01 • three successive Norths each have a separate ron window and interrupt double riichi', () => {
  const g = round({ hands: [pairs], draws: 'z4', back: 'z4s12' })
  for (let n = 0; n < 3; n++) {
    play(g, 'nuki')
    assert.deepEqual(g.actors, [S, W])
    assert.equal(g.remaining, 54 - n)
    assert.equal(g.view(S).seats[E].north, n)
    reply(g)
    assert.equal(g.remaining, 53 - n)
    assert.equal(g.view(E).seats[E].north, n + 1)
    assert.equal(g.indicators.length, 1)
  }
  move(g, 'riichi', 's2')
  assert.equal(g.view(E).seats[E].riichi, 1)
})

test('02 • North left after a pon can only be extracted on a later draw', () => {
  const g = round({ hands: ['', 'p123456s2234z444'], draws: 'z4p789' })
  move(g, 'discard', 'z4', { [S]: 'pon' })
  assert.equal(g.turn, S)
  assert(!has(g, 'nuki'))
  assert(!actions(g).some(a => a.tile === 'z4'))
  assert.equal(g.view(S).unseen.z4, 0)
  move(g, 'discard', 's4')
  discardDraw(g)
  discardDraw(g)
  assert.equal(g.turn, S)
  move(g, 'nuki')
  assert.equal(g.view(S).seats[S].north, 1)
})

test('03 • seven pairs can ron an extraction, with ippatsu before interruption', () => {
  for (const riichi of [false, true]) {
    const g = round({ hands: ['', pairs], draws: 's91z4' })
    discardDraw(g)
    move(g, riichi ? 'riichi' : 'discard', 's1')
    const before = g.remaining
    play(g, 'nuki')
    assert.deepEqual(actions(g, S).map(a => a.type), ['ron', 'pass'])
    reply(g, { [S]: 'ron' })
    assert.equal(g.remaining, before)
    assert.equal(g.view(W).seats[W].north, 0)
    assert(yaku(g).includes('七対子'))
    assert.equal(yaku(g).includes('一発'), riichi)
    assert(!yaku(g).some(y => /槓|抜き|河底/.test(y)))
  }
})

function openSouth(hand, back) {
  const g = round({ hands: ['', hand], draws: 'p3z4s9z4', back, indicators: 'z3' })
  move(g, 'discard', 'p3', { [S]: 'pon' })
  move(g, 'discard', 'z2')
  play(g, 'nuki')
  assert(!has(g, 'ron', S))
  reply(g)
  assert(g.view(S).furiten)
  return g
}

test('04 • West dora alone cannot authorize ron, North replacement supplies rinshan', () => {
  const g = openSouth('p33456789s123z42', 's8z4')
  discardDraw(g)
  discardDraw(g)
  assert.equal(g.turn, S)
  move(g, 'nuki')
  play(g, 'tsumo')
  assert(yaku(g).includes('嶺上開花'))
  assert.equal(g.result.wins[0].han, 5) // three North dora + one extraction + rinshan
})

test('05 • a yaku-less North blocks ron on White in the same turn', () => {
  const g = openSouth('p33456s123z44552', 'z5')
  play(g, 'discard', 'z5')
  assert(!has(g, 'ron', S))
})

function southRiichi(draws, back) {
  const g = round({ hands: ['', pairs], draws: 's91' + draws, back })
  discardDraw(g)
  move(g, 'riichi', 's1')
  return g
}

test('06 • riichi locks a retained North on a non-North draw', () => {
  const g = southRiichi('s237')
  discardDraw(g)
  discardDraw(g)
  assert.equal(g.turn, S)
  assert.deepEqual(actions(g).map(a => [a.type, a.tile, a.drawn]), [['discard', 's7', true]])
})

test('07 • riichi on North allows win, extraction, or tsumogiri with different furiten outcomes', () => {
  for (const extract of [true, false]) {
    const g = southRiichi('s23z44', 's7')
    discardDraw(g)
    discardDraw(g)
    assert.deepEqual(actions(g).map(a => a.type).sort(), ['discard', 'nuki', 'tsumo'])
    if (extract) move(g, 'nuki')
    discardDraw(g)
    play(g, 'discard', 'z4')
    assert.equal(has(g, 'ron', S), extract)
    assert.equal(g.view(S).furiten, !extract)
  }
})

test('08 • passing on nuki gives temporary or permanent furiten according to riichi', () => {
  for (const locked of [false, true]) {
    const g = round({ hands: ['', pairs], draws: 's91z4p79z4', back: 'z4' })
    discardDraw(g)
    move(g, locked ? 'riichi' : 'discard', 's1')
    play(g, 'nuki')
    assert(has(g, 'ron', S))
    reply(g)
    play(g, 'discard', 'z4')
    assert(!has(g, 'ron', S))
    reply(g)
    discardDraw(g)
    discardDraw(g)
    play(g, 'discard', 'z4')
    assert.equal(has(g, 'ron', S), !locked)
  }
})

test('09 • the fifth 2p is not a wait when three are locked in a pon', () => {
  const g = round({ hands: ['', 'p2211233s45677z1'], draws: 'p2' })
  move(g, 'discard', 'p2', { [S]: 'pon' })
  move(g, 'discard', 'z1')
  assert.deepEqual(g.view(S).waits, [])
  reachRemaining(g, 0)
  discardDraw(g)
  assert.equal(g.result.tenpai[S], false)
})

test('10 • four Norths alternating with four concealed kans share eight slots', () => {
  const g = round({
    hands: ['z1111222233334'], draws: 's7', back: 'p1z4p1z4p1z4p1s8',
    indicators: 'm19p23s9',
  })
  for (const tile of ['z1', 'z2', 'z3', 'p1']) {
    move(g, 'nuki')
    move(g, 'kan', tile)
  }
  assert.equal(g.remaining, 46)
  assert.deepEqual(g.indicators, ['m1', 'm9', 'p2', 'p3', 's9'])
  assert.equal(g.view(E).seats[E].north, 4)
  assert.equal(g.view(E).seats[E].melds.length, 4)
  assert.equal(g.view(E).hand.split(',')[0], 's7s8')
  discardDraw(g)
  assert.equal(g.turn, S)
})

test('11 • mixed fourth kan permits North replacement and ron before abort', () => {
  for (const open of [false, true]) for (const ron of [false, true]) {
    const g = round({
      hands: ['p111122223333m9', 'p456789s1234z555', 's112233446688z7'],
      draws: open ? 'z5' : 'm1z5', back: 'p678z47',
    })
    for (const tile of ['p1', 'p2', 'p3']) move(g, 'kan', tile)
    if (open) move(g, 'discard', 'z5', { [S]: 'kan' })
    else {
      discardDraw(g)
      move(g, 'kan', 'z5')
    }
    assert.equal(g.indicators.length, open ? 4 : 5)
    move(g, 'nuki')
    assert.equal(g.indicators.length, 5)
    move(g, 'discard', 'z7', ron ? { [W]: 'ron' } : {})
    if (ron) assert.equal(g.result.type, 'ron')
    else assert.equal(g.result.reason, 'fourKans')
  }
})

test('12 • North ron precedes the pending added-kan indicator', () => {
  for (const ron of [true, false]) {
    const g = round({
      hands: ['', 'p33456789s123z12', 's112233446688z4'],
      draws: 'p3m19p3', back: 'z4s7', indicators: 'z13',
    })
    move(g, 'discard', 'p3', { [S]: 'pon' })
    move(g, 'discard', 'z2')
    discardDraw(g)
    discardDraw(g)
    move(g, 'kan', 'p3')
    play(g, 'nuki')
    assert.deepEqual(g.indicators, ['z1'])
    reply(g, ron ? { [W]: 'ron' } : {})
    assert.deepEqual(g.indicators, ron ? ['z1'] : ['z1', 'z3'])
    if (ron) assert(!yaku(g).includes('ドラ'))
    else assert.equal(g.view(S).seats[S].north, 1)
  }
})

test('13 • extracting North ends nine-terminal eligibility even with enough types left', () => {
  for (const abort of [true, false]) {
    const g = round({ hands: ['m19p19s19z1234567'], draws: 'z1', back: 'p2' })
    assert(has(g, 'nine'))
    if (abort) {
      play(g, 'nine')
      assert.equal(g.result.reason, 'nine')
      assert(g.result.repeat)
    } else {
      move(g, 'nuki')
      assert(!has(g, 'nine'))
    }
  }
})

test('14 • the final replacement is rinshan, its discard can give houtei', () => {
  for (const end of ['tsumo', 'ron', 'nuki']) {
    const g = round({
      hands: ['p234567s123678z5', 'z5', 's112233446688z5'],
      draws: 'z4', offset: 53, back: end === 'nuki' ? 'z4' : 'z5',
    })
    reachRemaining(g, 1)
    assert.equal(g.turn, W)
    move(g, 'nuki')
    assert.equal(g.remaining, 0)
    assert(!has(g, 'nuki') && !has(g, 'kan'))
    if (end === 'tsumo') {
      play(g, 'tsumo')
      assert(yaku(g).includes('嶺上開花') && !yaku(g).includes('海底摸月'))
    } else if (end === 'ron') {
      move(g, 'discard', 'z5', { [E]: 'ron' })
      assert(yaku(g).includes('河底撈魚'))
    }
  }
})

function southTenpai(scores) {
  const g = round({ hands: [far, pairs, far], draws: 'p356', scores, sticks: 1 })
  reachRemaining(g, 0)
  discardDraw(g)
  return g
}

test('15 • only South tenpai, with a carried riichi stick', () => {
  const g = southTenpai([35000, 34000, 35000])
  assert.deepEqual(g.result.tenpai, [false, true, false])
  assert.deepEqual(g.result.delta, [-1000, 2000, -1000])
  assert.deepEqual(g.result.hands, [null, pairs, null])
  assert.equal(g.sticks, 1)
  assert.equal(g.result.repeat, false)
})

test('16 • 1,000 points and three draws suffice, and the declaration is free on ron', () => {
  for (const ron of [true, false]) {
    const g = round({
      hands: [pairs, 'p336677s112244z5', 'z55'], scores: [1000, 1000, 103000],
      draws: 'z5p9', offset: 51,
    })
    reachRemaining(g, 3)
    play(g, 'riichi', 'z5')
    assert.equal(g.sticks, 0)
    reply(g, ron ? { [S]: 'ron' } : {})
    if (ron) {
      assert.equal(g.scores[E], 1000 - g.result.wins[0].points)
      assert.equal(g.sticks, 0)
    } else {
      assert.equal(g.scores[E], 0)
      assert.equal(g.sticks, 1)
      assert.equal(g.remaining, 2)
      assert(!has(g, 'riichi'))
    }
  }
})

test('17 • double mangan ron on North, deposits and honba go to the nearer winner', () => {
  const g = round({
    hands: ['', 'p112244s330588z4', 'p330588s224499z4'], draws: 'z4', indicators: 'z3',
    scores: [34000, 35000, 35000], sticks: 1, honba: 2,
  })
  play(g, 'nuki')
  play(g, 'ron', undefined, W)
  assert.equal(g.result, null)
  play(g, 'ron', undefined, S)
  assert.deepEqual(g.result.wins.map(win => win.points), [8000, 8000])
  assert.deepEqual(g.result.delta, [-16400, 9400, 8000])
  assert(!g.result.repeat)
  assert.equal(g.sticks, 0)
})

function dragons(hands, draws) {
  const g = round({ hands, draws: 'z567' + draws, honba: 1, indicators: 's1' })
  for (const [dragon, discard] of [['z5', 'm1'], ['z6', 'm9'], ['z7', 'p7']]) {
    move(g, 'discard', dragon, { [S]: 'pon' })
    move(g, 'discard', discard)
  }
  return g
}

test('18 • West wins mangan but pays pao on South’s daisangen in the same ron', () => {
  const g = dragons(['', 'z556677p234s2m19p7', 'p116688s330599s2'], 'p9s2')
  discardDraw(g)
  move(g, 'discard', 's2', { [S]: 'ron', [W]: 'ron' })
  assert.deepEqual(g.result.wins.map(win => win.points), [32000, 8000])
  assert.deepEqual(g.result.delta, [-24200, 32200, -8000])
})

test('19 • tsumo loss applies before pao, and all honors is paid separately', () => {
  const g = dragons(['', 'z5566771112m19p7'], 'p89z2')
  discardDraw(g)
  discardDraw(g)
  play(g, 'tsumo')
  assert.equal(g.result.wins[0].yakuman, 2)
  assert.deepEqual(g.result.delta, [-16100, 48200, -32100])
})

test('20 • East 3 checks the 40,000 target before assigning the last deposit', () => {
  for (const top of [39900, 40000]) {
    const g = southTenpai([34000, top - 2000, 72000 - top])
    assert.equal(g.scores[S], top)
    assert.equal(g.sticks, 1)
    assert.equal(endsMatch({ length: 'east', hand: 2, scores: [g.scores[S], g.scores[W], g.scores[E]],
      first: 0, repeat: g.result.repeat }), top === 40000)
  }
})
