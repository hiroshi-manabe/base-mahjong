import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateGame } from '../scripts/game-files.mjs';
import { capabilities, cpuFor, formatDefinition, formatsFor, policyIds, profileFor,
  sharedStrategy, supportsFormat } from '../src/games/formats.js';
import { planMatch } from '../src/games/mode-session.js';
import { evaluateObjective, objectiveLabel } from '../src/games/challenges.js';

const triad = () => JSON.parse(readFileSync('tests/games/triad/game.json','utf8'));
const work = () => ({
  formatVersion:1, id:'studio', title:'卓',
  players:['a','b','c'].map(id=>({id,name:id,stats:[1,2,3,4,5],style:'鳴き',tactic:'pairs',description:'チー'})),
});

test('legacy works offer only yonma and new ones can use either or both without matching an ID',()=>{
  const game = work();
  validateGame(game);
  assert.deepEqual(formatsFor(game),['yonma']);
  assert.throws(()=>planMatch(game,{table:'sanma'}),/Unsupported/);
  for (const formats of [null,{},[],{sanma:null},{yonma:false},{duel:{}}])
    assert.throws(()=>validateGame({...game,formats}),/formats/);
  game.formats = {sanma:{},yonma:{}};
  validateGame(game);
  assert.equal(planMatch(game).lineup.length,4);
  assert.equal(planMatch(game,{table:'sanma'}).lineup.length,3);
  const player = game.players[0];
  assert.equal(profileFor(game,player).style,'鳴き');
  assert.equal(sharedStrategy(game),false);
  assert.deepEqual(profileFor(game,player,true),{id:'a',name:'a',characterStyles:false,cpu:undefined});
  assert(sharedStrategy(game,true));
  const solo = triad();
  validateGame(solo);
  assert.equal(planMatch(solo).lineup.length,3);
  assert.throws(()=>validateGame({...solo,formats:{...solo.formats,yonma:{}}}),/players/);
  solo.players[1].availability = {opponent:false};
  assert.throws(()=>validateGame(solo),/availability/);
});

test('strength and character style are independent of table size, display and identity',()=>{
  const game = work();
  game.formats = {yonma:{cpu:{characterStyles:false,strength:'strong'}},sanma:{}};
  validateGame(game);
  assert(sharedStrategy(game));
  assert.equal(cpuFor(game).strengthSelection,true);
  assert.equal(planMatch(game).rules.level,'strong');
  assert.equal(planMatch(game,{strength:'easy'}).rules.level,'easy');
  assert.equal(profileFor(game,game.players[0]).tactic,undefined);
  game.players[1].cpu = {engine:'stock'};
  assert(!sharedStrategy(game));
  game.formats.yonma.cpu = {strengthSelection:false,strength:'easy'};
  game.players[0].profiles = {yonma:{style:'門前'}};
  validateGame(game);
  assert.equal(profileFor(game,game.players[0]).style,'門前');
  assert.equal(profileFor(game,game.players[1]).style,undefined);
  assert.equal(planMatch(game).rules.level,'easy');
  assert.throws(()=>planMatch(game,{strength:'strong'}),/strength/);
  assert.equal(profileFor(game,game.players[0],false,{engine:'default',characterStyles:false}).stats,undefined);
  assert.equal(profileFor(game,game.players[0],false,{engine:'stock'}).description,undefined);
});

test('only declared CPU capabilities can be enabled, and worker definitions omit module paths',()=>{
  const game = triad();
  const worker = formatDefinition(game);
  assert.deepEqual(policyIds(worker),[]);
  assert.deepEqual(policyIds(worker,true),['north']);
  assert.equal(worker.cpuPolicies[0].module,undefined);
  assert.deepEqual(capabilities(worker,'north'),{characterStyles:true,strengthSelection:true});
  assert.deepEqual(profileFor(worker,game.players[0],true).stats,[5,1]);
  assert.equal(profileFor(worker,game.players[0],true,{engine:'sanma-default'}).style,undefined);
  for (const patch of [{engine:'default'},{engine:'stock'},{engine:'sanma-default'},{engine:'missing'},
    {axes:[]},{axes:['北','北']},{axes:['北']},{strength:'novice'},{strengthSelection:1},{unknown:1}]) {
    const g = triad();
    Object.assign(g.formats.sanma.cpu,patch);
    assert.throws(()=>validateGame(g),/invalid/);
  }
  for (const patch of [{formats:['yonma']},{characterStyles:false},{strengthSelection:false}]) {
    const g = triad();
    Object.assign(g.cpuPolicies[0],patch);
    assert.throws(()=>validateGame(g),/formats.sanma/);
  }
  for (const flag of ['characterStyles','strengthSelection']) {
    assert.throws(()=>validateGame({...work(),formats:{sanma:{cpu:{[flag]:true}}}}),/formats/);
  }
});

test('modes constrain authored and runtime tables, seating, rules and seat policies',()=>{
  const game = triad(), mode = game.modes[0];
  game.formats.yonma = {};
  game.players.push({id:'third',name:'三'});
  validateGame(game);
  const launch = spec=>planMatch(game,spec,()=>0,undefined,mode);
  assert(!supportsFormat(formatDefinition(game),false,mode.id));
  const active = launch({opponents:['east','west'],firstDealer:2,strength:'strong',format:'single',
    cpu:[null,{engine:'sanma-default'}]});
  assert.deepEqual(active.rules,{length:'single',sanma:true,level:'strong'});
  assert.deepEqual(active.cpu.map(c=>c.engine),['north','sanma-default']);
  for (const spec of [{table:'yonma'},{opponents:['east','west','third']},{firstDealer:3},
    {cpu:[null,{engine:'stock'}]},{rules:{bustEnd:false}},{scenario:{}},{table:null}])
    assert.throws(()=>launch(spec));
  mode.challenges[0].match.table = 'yonma';
  assert.throws(()=>validateGame(game),/Unsupported/);
  mode.formats = ['sanma','sanma'];
  assert.throws(()=>validateGame(game),/formats/);
});

test('sanma modes reserve opening hands from one 108-tile stock and reject other interventions',()=>{
  const game = triad(), mode = game.modes[0];
  const match = mode.challenges[0].match;
  const launch = (scenario,statistics)=>planMatch(game,{...match,scenario,statistics},()=>0,undefined,mode);
  const scenario = {hands:{0:['z4','p0','m1'],1:['p5','m9'],2:['p5','p5','s0']}};
  assert.deepEqual(launch(scenario).scenario,scenario);
  assert.equal(launch(scenario).statistics,'separate');
  assert.equal(launch(scenario,'none').statistics,'none');
  assert.throws(()=>launch(scenario,'free'),/statistics/);
  for (const invalid of [
    {hands:{}},{hands:{3:['z4']}},{hands:{0:[]}},{hands:{1:Array(14).fill('z4')}},
    ...['m0','m2','m5','m8','z8','s10',null].map(tile=>({hands:{0:[tile]}})),
    {hands:{0:['p0'],1:['p0']}},{hands:{0:['s5','s5'],2:['s5','s5']}},
    {hands:{0:['z4','z4','z4'],1:['z4'],2:['z4']}},
    ...[{draws:['p1']},{wall:[]},{indicator:'p3'},{favor:{player:0,tiles:['s4'],uses:1}},
      {ippatsu:[0]},{exchange:1},{redeal:1},{abilities:{0:{capacity:1,exchange:1}}},{reveal:{next:1}}]
      .map(extra=>({...scenario,...extra})),
  ]) {
    assert.throws(()=>launch(invalid),/scenario/);
    match.scenario = invalid;
    assert.throws(()=>validateGame(game),/scenario/);
  }
});

test('sanma goals count extracted North and use actual self-draw payments for limit hands',()=>{
  const game = triad(), stage = game.modes[0].challenges[0];
  const goal = {type:'all',conditions:[{type:'win',minLimit:'満貫',minDora:1}]};
  stage.objectives = [goal];
  validateGame(game);
  assert.match(objectiveLabel(goal,[],true),/抜きドラ/);
  assert.doesNotMatch(objectiveLabel(goal),/抜きドラ/);
  const outcome = (wind,points,loser=null) => ({rules:{sanma:true},hands:[{wind,wins:[
    {winner:0,points,loser,yaku:[{name:'抜きドラ',han:1}]}]}]});
  assert(evaluateObjective(goal,outcome('南',6000)));
  assert(evaluateObjective(goal,outcome('東',8000)));
  assert(!evaluateObjective(goal,outcome('南',6000,2)));
  assert(!evaluateObjective(goal,outcome('東',7800)));
  for (const bad of [{type:'rank',max:4},{type:'win',yaku:['三色同順']}]) {
    stage.objectives = [bad];
    assert.throws(()=>validateGame(game),/objectives/);
  }
});
