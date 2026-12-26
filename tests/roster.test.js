import assert from 'node:assert/strict';
import test from 'node:test';
import { validateGame } from '../scripts/game-files.mjs';
import { compileStory } from '../scripts/story-compiler.mjs';
import { freeRoster } from '../src/games/roster.js';
import { modeSession, planMatch } from '../src/games/mode-session.js';

const players = ['a','b','c','d'].map(id=>({id,name:id}));
const story = {id:'story',label:'物語',module:'./story.story',apiVersion:1,entries:['start']};
const league = {...story,id:'league',module:'./league.js'};
const game = {
  id:'rail', prefix:'rail.', modes:[story,league],
  players:[{id:'guest',name:'凛',availability:{visibility:'silhouette',hint:'第二章'}},
    ...players,{id:'secret',name:'岳',availability:{visibility:'hidden'}}],
};
function setup() {
  const data = new Map();
  const storage = {getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,value)};
  return {storage,open:(mode=story)=>modeSession(game,mode,storage),read:id=>freeRoster(game,storage)(id)};
}

test('the initial cast needs an avatar and three distinct opponents, with independent permissions',()=>{
  const check = players=>validateGame({formatVersion:1,id:'rail',title:'星待',players});
  check(game.players);
  check(players.slice(0,3));
  for (const visibility of ['hidden','silhouette'])
    check([{...players[0],availability:{visibility}},...players.slice(1)]);
  for (const availability of [null,[],{playable:1},{opponent:'no'},{visibility:'private'},
    {hint:' '},{wrong:true},{visibility:'hidden'},{visibility:'silhouette'}])
    assert.throws(()=>check([{...players[0],availability},...players.slice(1,3)]),/availability/);
  assert.throws(()=>check(players.map((p,i)=>({...p,availability:{opponent:i<2}}))),/availability/);
  assert.throws(()=>check(players.map(p=>({...p,availability:{playable:false}}))),/availability/);
  check(players.map((p,i)=>({...p,availability:{playable:i===0,opponent:i!==0}})));
});

test('scripted grants validate their character, arguments and roles at the source line',()=>{
  const compile = line=>compileStory('*start\n'+line+'\nend','trial.story',['start'],game.players);
  for (const line of ['reveal guest','unlock guest','unlock guest opponent','unlock guest playable',
    'recruit secret','dismiss secret']) assert.doesNotThrow(()=>compile(line));
  for (const line of ['reveal missing','unlock secret wrong','unlock','unlock guest both extra',
    'dismiss','recruit guest guest']) assert.throws(()=>compile(line),/trial\.story:2:/);
});

test('only stories can declare reusable named tables with legal seats and no fixed attempt ID',()=>{
  const check = (matches,module=story.module)=>validateGame({id:'rail',title:'星待',formatVersion:1,
    players:game.players,modes:[{...story,module,matches}]});
  const table = {player:'a',opponents:['guest','c','b'],format:'single',strength:'normal'};
  check({qualifier:table,final:{...table,format:'east',strength:'strong'}});
  check({mirror:{...table,player:'guest'}});
  assert.throws(()=>check({qualifier:table},'./league.js'),/modes\[0\]\.matches/);
  for (const bad of [null,[],{constructor:table},{single:table},{east:table},{south:table},{'bad id':table}])
    assert.throws(()=>check(bad),/modes\[0\]\.matches/);
  for (const bad of [null,[],{attemptId:'same'},{wall:[]},{format:'west'},{strength:'expert'},
    {player:'missing'},{opponents:['guest','guest','b']},{opponents:['c','b']}])
    assert.throws(()=>check({qualifier:bad}),/modes\[0\]\.matches\.qualifier/);
});

test('a named story opponent stays a silhouette after interruption and a new attempt gets a fresh ID',()=>{
  const {open,read} = setup();
  const qualifier = {player:'a',opponents:['guest','c','b'],format:'single',strength:'easy'};
  const mode = {...story,matches:{qualifier}};
  const run = open(mode);
  const route = {entry:'start',params:{}};
  run.begin(route,mode.matches.qualifier);
  assert.deepEqual(run.active.lineup,['a','guest','c','b']);
  assert.equal(run.active.rules.level,'easy');
  assert.equal(run.active.rules.length,'single');
  const revised = {...mode,matches:{qualifier:{...qualifier,strength:'strong',opponents:['b','d','c']}}};
  const next = open(revised);
  assert.deepEqual(next.active,run.active);
  assert.deepEqual(read('guest'),{visibility:'silhouette',playable:false,opponent:false,hint:'第二章'});
  next.cancel();
  next.begin(route,mode.matches.qualifier);
  assert.notEqual(next.active.attemptId,run.active.attemptId);
  assert.equal(read('guest').opponent,false);
});

test('party members are local, permanent grants are additive across modes and isolated by game',()=>{
  const {open,read,storage} = setup();
  const run = open();
  assert.equal(read('guest').visibility,'silhouette');
  assert.equal(read('secret').visibility,'hidden');
  run.roster.recruit('guest');
  run.roster.recruit('guest');
  run.roster.reveal('secret');
  run.roster.unlock('guest','opponent');
  assert.equal(read('guest').visibility,'silhouette');
  run.save({chapter:2});
  assert.deepEqual(read('guest'),{visibility:'visible',playable:false,opponent:true,hint:'第二章'});
  assert.deepEqual(read('secret'),{visibility:'visible',playable:false,opponent:false,hint:''});
  assert.deepEqual(open().roster.party,['guest']);
  const tournament = open(league);
  assert.equal(tournament.roster.has('guest'),false);
  assert.equal(tournament.roster.get('guest').opponent,true);
  tournament.roster.unlock('guest','playable');
  tournament.save({});
  const restarted = open();
  restarted.roster.clearParty();
  restarted.save({});
  assert.equal(open().roster.has('guest'),false);
  assert.deepEqual(read('guest'),{visibility:'visible',playable:true,opponent:true,hint:'第二章'});
  assert.equal(freeRoster({...game,prefix:'other.'},storage)('guest').visibility,'silhouette');
  assert.throws(()=>restarted.roster.unlock('absent'),/character/);
  assert.throws(()=>restarted.roster.unlock('guest','invalid'),/role/);
});

test('random story seats obey locks, an explicit guest and opponent survive suspension without granting access',()=>{
  const {open,read} = setup();
  assert.deepEqual(planMatch(game,{},()=>0).lineup,['a','a','b','c']);
  assert.deepEqual(planMatch(game,{player:null},()=>.999).lineup,['d','d','c','b']);
  const run = open();
  run.begin({entry:'start',params:{}},{player:'guest',opponents:[null,'secret',null]});
  const next = open();
  assert.deepEqual(next.active.lineup,run.active.lineup);
  assert.equal(next.active.lineup[0],'guest');
  assert.equal(next.active.lineup[2],'secret');
  assert.equal(read('guest').playable,false);
  assert.equal(read('secret').opponent,false);
  next.cancel();
  next.roster.unlock('secret','opponent');
  next.begin({entry:'start',params:{}},{player:'guest',opponents:[null,null,null]});
  assert.equal(read('secret').opponent,true);
  assert.equal(read('guest').playable,false);
});
