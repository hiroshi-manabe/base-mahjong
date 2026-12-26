// Count-matched fixtures for the browser and the offline camera.
export const scenes = [
  { name:'early', counts:[5,5,6,5], remaining:48, stacks:[7,17,7,0] },
  { name:'call', counts:[13,13,14,14], remaining:16, stacks:[7,8,0,0] },
  { name:'late', counts:[17,17,18,18], remaining:0, stacks:[7,0,0,0] },
]

export function makeScene({ name, counts, remaining }) {
  const early = name === 'early', call = name === 'call'
  const hand = 'm1 m1 m2 m3 m5 p4 p6 p7 s3 s5 z1 z4 z4'.split(' ')
  const calls = name==='meld' ? [
    {type:'chi',tiles:hand.splice(1,3),calledIndex:0},
    {type:'pon',tiles:['z7','z7','z7'],calledIndex:1},
    {type:'chi',tiles:['s6','s7','s8'],calledIndex:0},
    {type:'daiminkan',tiles:['p2','p2','p2','p2'],calledIndex:3},
  ] : []
  const kinds = Array.from('mps', s => Array.from('123456789', n => s+n)).flat().concat(Array.from('1234567', n => 'z'+n))
  const deck = Array.from({length:4}, (_,i) => kinds.map((_,j) => kinds[(i*7+j*11)%34])).flat()
  for (const tile of [...hand,...calls.flatMap(g=>g.tiles),'s2']) deck.splice(deck.indexOf(tile),1)
  // The last discard from the left offers both chi and pon.
  if (call) {
    deck.splice(deck.indexOf('m1'),1)
    deck.splice(counts.reduce((a,b) => a+b) - 1,0,'m1')
  }
  const players = ['あなた','凪','渚','澪'].map((name,id) => ({
    id, name, wind:'西北東南'[id], characterId:'abcd'[id], score:25000,
    concealedCount:early && id === 3 ? 14 : 13, riichi:false, melds:[],
    discards:Array.from({length:counts[id]}, () => ({tile:deck.shift(), called:false, riichi:false})),
  }))
  for (const [seat,call] of calls.entries()) {
    players[seat].concealedCount -= 3
    players[seat].melds.push(call)
  }
  const actions = call ? [
    {type:'chi', id:'chi', label:'チー', from:3, calledIndex:0, tiles:['m1','m2','m3']},
    {type:'pon', id:'pon', label:'ポン', from:3, calledIndex:0, tiles:['m1','m1','m1']},
    {type:'pass', id:'pass', label:'パス'},
  ] : []
  const state = { hand, players, turn:early ? 3 : null, roundWind:'東', handNumber:1, remaining,
    rules:{ length:'east', openTanyao:true, redFives:true },
    dora:['s2'], honba:0, riichiSticks:0, phase:'playing', actions, drawn:null }
  return { state, last:call ? {player:3} : {} }
}

// Separate geometry stress case. Keep the table at 136 tiles. One extra
// tile in a direct kan replaces a discard. This is not a saved deal.
export const meldScene = {name:'meld',counts:[5,5,6,5],remaining:48,stacks:[7,17,7,0]}
