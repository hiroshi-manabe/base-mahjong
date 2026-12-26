import assert from 'node:assert/strict';
import test from 'node:test';
import { settlementData, standingsData } from '../src/games/results.js';
import { validateGame } from '../scripts/game-files.mjs';

const hidden = 'concealed';
const players = [...'東南西北'].map((wind, id) =>
  ({ id, wind, name: 'P' + id, score: 25000, discards: [hidden], characterId: hidden }));
const table = { players, roundWind: '南', handNumber: 2, honba: 1,
  dora: ['z2'], hand: [hidden], wall: [hidden], record: {id: hidden} };

test('second ron uses cumulative balances, individual liability and one deposit', () => {
  const first = { kind:'ron', winner:1, loser:3, points:32000, deltas:[-16000,33300,0,-16300],
    yaku:[{name:'大三元',yakuman:1,liable:0,extra:hidden}], hand:['m1','m1'],
    melds:[{kind:'pon',tiles:['z5','z5','z5'],extra:hidden}], uraDora:[], secret:hidden };
  const start = [25000,25000,24000,25000];
  const afterFirst = start.map((initial, id) => ({...players[id],score:initial + first.deltas[id]}));
  const second = { kind:'ron', winner:2, loser:3, points:8000, deltas:[0,0,8000,-8000],
    yaku:[{name:'立直',han:1}], uraDora:['z3'], previousWins:[first] };
  const data = settlementData({...table,players:afterFirst,result:second});
  assert.deepEqual(data.seats.map(s => s.before),start);
  assert.deepEqual(data.seats.map(s => s.after),[9000,58300,32000,700]);
  assert.equal(data.deposits,1000);
  assert.equal(data.honbaPoints,300);
  assert.deepEqual(data.seats.map(s => s.winner),[false,true,true,false]);
  assert.deepEqual(data.seats.map(s => s.liable),[true,false,false,false]);
  assert.deepEqual(data.seats.map(s => s.discarder),[false,false,false,true]);
  assert.equal(data.wins[0].yaku[0].liable,0);
  assert.deepEqual(data.wins.map(w => w.uraDora),[[],['z3']]);
  assert(!JSON.stringify(data).includes(hidden));
  assert.throws(() => {data.wins[0].melds[0].tiles[0] = 'm0';},TypeError);
  assert.throws(() => {data.seats[0].after = 1;},TypeError);
  assert(!Object.isFrozen(first.melds[0].tiles));
});

test('only an exhaustive draw announces tenpai, no hidden waits or hand details', () => {
  const result = {kind:'draw',title:'流局',revealed:[{id:3,waits:[hidden]}],deltas:[-1000,-1000,-1000,3000]};
  const data = settlementData({...table,result,riichiSticks:1});
  assert.equal(data.unclaimedSticks,1);
  assert.equal(data.deposits,0);
  assert(!JSON.stringify(data).includes(hidden));
  assert.deepEqual(data.seats.map(s => s.tenpai),[false,false,false,true]);
  const nagashi = settlementData({...table,result:{...result,title:'流し満貫'}});
  assert(nagashi.seats.every(s => s.tenpai === null));
});

test('rank points and order come directly from the final standings', () => {
  const standings = [2,1,3,0].map((id, i) => ({id,score:25000,rank:i+1,points:[35,5,-15,-25][i],record:hidden}));
  const data = standingsData({...table,standings});
  assert.deepEqual(data.standings.map(s => s.id),[2,1,3,0]);
  assert.equal(data.standings[1].points,5);
  assert(Object.isFrozen(data.standings[3]));
  assert(!JSON.stringify(data).includes(hidden));
});

test('result layout presets and replacement modes are validated', () => {
  const testGame = {formatVersion:1,id:'unit',title:'卓',players:players.map(p => ({id:'p'+p.id,name:p.name}))};
  for (const field of ['payments','standings']) {
    for (const preset of ['seats','list']) validateGame({...testGame,table:{[field]:preset}});
    assert.throws(() => validateGame({...testGame,table:{[field]:'custom'}}),/invalid table/);
  }
  for (const target of ['result.win','result.settlement','result.final']) {
    const entry = {id:'custom',apiVersion:1,target,mode:'replace',module:'./sheet.js'};
    validateGame({...testGame,extensions:[entry]});
    assert.throws(() => validateGame({...testGame,extensions:[{...entry,mode:'augment'}]}),/mode/);
  }
});
