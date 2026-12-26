import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import {
  validateChallenges, evaluateObjective, evaluateChallenge, challengeProgress, stageAvailable, objectiveLabel,
} from '../src/games/challenges.js';
import { modeSession } from '../src/games/mode-session.js';
import { freeRoster } from '../src/games/roster.js';

const lineup = ['me','a','b','c'];
const match = { format:'east',opponents:lineup.slice(1) };
const stages = [
  { id:'first',title:'三色を狙う',match,objectives:[
    { type:'win',yaku:['三色同順'] }, {type:'win',minDora:2}, {type:'rank',max:1},
  ],reward:{unlock:'guest'} },
  { id:'next',title:'守りの一局',requires:['first'],objectives:[{type:'noDealIn'}] },
];
const mode = {id:'challenge',label:'課題',entries:['start'],apiVersion:1,challenges:stages};
const game = {
  id:'train',title:'練習',formatVersion:1,
  players:[...lineup.map(id=>({id,name:id})),{id:'guest',name:'凛',availability:{visibility:'hidden'}}],
  modes:[mode],
};
const sanshoku = {name:'三色同順',han:2};
const win = {winner:0,loser:1,han:4,points:7700,turn:5,yaku:[sanshoku,{name:'ドラ',han:1},{name:'赤ドラ',han:1}]};
const hand = {wind:'西',riichi:0,open:false,wins:[win]};
const result = {player:{rank:2,score:26300},lineup,hands:[hand]};
const checkWin = (condition,record=result)=>evaluateObjective({type:'win',...condition},record);
const withWin = fields=>({...result,hands:[{...hand,wins:[{...win,...fields}]}]});

test('a game can register a data-only mode with optional special settings',()=>{
  validateGame(game);
  validateChallenges(stages,game);
  const enhanced = {...match,cpu:[{engine:'stock'},null,{strength:'strong'}],scenario:{reveal:{next:1}}};
  validateChallenges([{...stages[0],match:enhanced}],game);
  assert.throws(()=>validateGame({...game,modes:[{...mode,module:'./story.js'}]}));
  const more = {type:'all',conditions:[{type:'noDealIn'},{type:'any',conditions:[
    {type:'win',from:'b',maxTurn:3,open:false},{type:'win',yaku:['役牌','役牌 白'],riichi:true},
  ]}]};
  validateChallenges([{...stages[0],objectives:[more]}],game);
  assert.match(objectiveLabel(more,game.players),/bからロン和了/);
  assert.equal(objectiveLabel({type:'win',label:'門前でアガれ'}),'門前でアガれ');
});

test('build rejects impossible references, unknown fields and ambiguous objective data',()=>{
  const first = stages[0];
  const invalid = patch=>assert.throws(()=>validateChallenges([{...first,...patch}],game),/challenges/);
  for (const patch of [
    {id:'constructor'},{title:''},{description:4},{requires:['missing']},{requires:['first']},
    {objectives:[]},{clearCondition:'every'},{reward:{unlock:'foreign'}},{module:'./unused.js'},
    {match:{attemptId:'cant-replay'}},{match:{opponents:['a','a','b']}},{match:{cpu:[null,null,{engine:'invalid'}]}},
    {match:{scenario:{draws:['z8']}}},{match:{rules:{doubleRon:'on'}}},
  ]) invalid(patch);
  for (const o of [
    {type:'rank',max:5},{type:'any',conditions:[]},{type:'noDealIn',count:2},{type:['win']},
    {type:'all',conditions:[{type:'other'}]},{type:'win',minHan:0},{type:'win',maxTurn:-1},
    {type:'win',minPoints:1},{type:'win',open:true,riichi:true},{type:'win',method:'tsumo',from:'a'},
    {type:'win',from:'guest'},{type:'win',yaku:['無効']},{type:'win',yaku:['ドラ 1']},
    {type:'win',minDora:1,doraTypes:['カンドラ']},{type:'win',doraTypes:['ドラ']},
  ]) invalid({objectives:[o]});
  assert.throws(()=>validateChallenges([first,first],game),/id/);
  assert.throws(()=>validateChallenges([{...first,requires:['next']},stages[1]],game),/requires/);
});

test('only the player’s own award counts, including second in double ron',()=>{
  const other = {...win,winner:2};
  const diff = {...win,yaku:[{name:'一気通貫',han:2}]};
  const outcome = w=>({...result,hands:[{...hand,wins:[other,w]}]});
  const goal = {yaku:['三色同順'],from:'a',open:false,method:'ron',minHan:4,maxTurn:5};
  assert(checkWin(goal,outcome(win)));
  assert(!checkWin(goal,outcome(diff)));
  assert(!checkWin({...goal,from:'b'}));
  assert(!checkWin({...goal,maxTurn:4}));
  assert(!checkWin({method:'tsumo'}));
  assert(checkWin({method:'tsumo'},withWin({loser:null})));
  assert(checkWin({riichi:true},{...result,hands:[{...hand,riichi:3}]}));
  assert(!checkWin({riichi:true}));
  assert(checkWin({open:true},{...result,hands:[{...hand,open:true}]}));
  assert(!checkWin({open:true}));
});

test('dora uses awarded han, never the winning tile, with explicit inclusion by category',()=>{
  assert(checkWin({minDora:2}));
  assert(!checkWin({minDora:2,doraTypes:['ドラ']}));
  const redAndUra = withWin({yaku:[{name:'ドラ',han:2},{name:'裏ドラ',han:3},{name:'赤ドラ',han:1}]});
  assert(checkWin({minDora:2,doraTypes:['ドラ']},redAndUra));
  assert(checkWin({minDora:4,doraTypes:['裏ドラ','赤ドラ']},redAndUra));
  assert(!checkWin({minDora:5,doraTypes:['裏ドラ','赤ドラ']},redAndUra));
  assert(!checkWin({minDora:7},redAndUra));
});

test('score thresholds, yaku variants, wind doubles and nagashi have distinct meanings',()=>{
  assert(checkWin({minPoints:7700}));
  assert(!checkWin({minLimit:'満貫'}));
  assert(checkWin({minLimit:'満貫'},withWin({points:8000})));
  const dealer = points=>({...result,hands:[{...hand,wind:'東',wins:[{...win,points}]}]});
  assert(!checkWin({minLimit:'満貫'},dealer(11600)));
  assert(checkWin({minLimit:'満貫'},dealer(12000)));
  assert(checkWin({yaku:['役牌','ダブ東']},withWin({yaku:[{name:'場風 東'},{name:'自風 東'}]})));
  assert(!checkWin({yaku:['ダブ東']},withWin({yaku:[{name:'場風 東'},{name:'自風 南'}]})));
  for (const [family,variant] of [['立直','ダブル立直'],['国士無双','国士無双十三面'],['四暗刻','四暗刻単騎'],['九蓮宝燈','純正九蓮宝燈']]) {
    assert(checkWin({yaku:[family]},withWin({yaku:[{name:variant}]})));
    assert(!checkWin({yaku:[variant]},withWin({yaku:[{name:family}]})));
  }
  const drawn = {...result,hands:[{wins:[],nagashi:true}]};
  assert(!checkWin({},drawn));
  assert(evaluateObjective({type:'nagashi'},drawn));
});

test('compound conditions distinguish separate wins from properties of the same win',()=>{
  const mixed = {...result,hands:[
    {...hand,wins:[{...win,yaku:[sanshoku]}]},
    {...hand,wins:[{...win,yaku:[{name:'平和'},{name:'ドラ',han:2}]}]},
    {...hand,wins:[{...win,winner:1,loser:0}]},
  ]};
  assert(!checkWin({yaku:['三色同順'],minDora:2},mixed));
  assert(checkWin({count:2},mixed));
  assert(!checkWin({count:3},mixed));
  assert(evaluateObjective({type:'all',conditions:stages[0].objectives.slice(0,2)},mixed));
  assert(!evaluateObjective({type:'noDealIn'},mixed));
  assert(!evaluateObjective({type:'noDealIn'},{...result,partial:true}));
  assert(evaluateObjective({type:'any',conditions:[{type:'noDealIn'},{type:'rank',max:2}]},mixed));
  const starResult = evaluateChallenge(stages[0],mixed);
  assert.deepEqual(starResult,{clear:true,stars:[true,true,false]});
  assert(!evaluateChallenge({...stages[0],clearCondition:'all'},mixed).clear);
  assert(evaluateChallenge({...stages[0],clearCondition:'any'},mixed).clear);
});

test('challenge receipts persist stars, unlocks and the current report in the same recoverable write',()=>{
  const data = new Map();
  const storage = {
    getItem:k=>data.get(k) ?? null,
    setItem(k,v) {
      if (storage.blocked) throw Error('storage blocked');
      data.set(k,v);
    },
  };
  const open = ()=>modeSession(game,mode,storage);
  const settle = () => {
    const active = open();
    return challengeProgress(stages,{matches:{result:active.result()},progress:active,roster:active.roster});
  };
  function finish(id,rank,hands) {
    const session = open();
    session.begin({entry:'start',params:{}},match,{records:session.read().records ?? {},pending:'first'});
    const record = {id,standings:[{id:0,rank,score:25000}],hands,names:lineup,lineup,gameId:game.id,rules:session.active.rules};
    assert(session.finish({phase:'finished',record}));
    session.confirm();
  }
  assert(!stageAvailable(stages[1],{}));
  finish('one',1,[{...hand,wins:[]}]);
  const missed = settle();
  assert(!missed.recent.clear);
  assert(!stageAvailable(stages[1],missed.records));
  assert.deepEqual(missed.records.first.stars,[false,false,true]);
  assert(!freeRoster(game,storage)('guest').playable);
  finish('two',2,[hand]);
  storage.blocked = true;
  assert.throws(settle,/storage blocked/);
  assert(!freeRoster(game,storage)('guest').playable);
  assert.equal(open().result().matchId,'two');
  storage.blocked = false;
  const cleared = settle();
  assert(cleared.recent.first);
  assert(stageAvailable(stages[1],cleared.records));
  assert.deepEqual(cleared.records.first.stars,[true,true,true]);
  assert.deepEqual(cleared.recent.stars,[true,true,false]);
  assert.equal(open().result(),null);
  assert(freeRoster(game,storage)('guest').playable);
  assert(freeRoster(game,storage)('guest').opponent);
  assert.deepEqual(settle(),cleared);
  finish('three',3,[{...hand,wins:[]}]);
  const retry = settle();
  assert(!retry.recent.first);
  assert(!retry.recent.clear);
  assert.deepEqual(retry.records.first,{attempts:3,clear:true,stars:[true,true,true]});
});

test('several unlocks and first/repeat points are committed with one result receipt',()=>{
  const roster = ['extra','guest'];
  const extra = {id:roster[0],name:'星',availability:{visibility:'hidden'}};
  const campaign = [{...stages[0],reward:{unlock:roster,points:100},repeatReward:{points:10}}];
  const challengeMode = {...mode,challenges:campaign};
  const app = {...game,players:[...game.players,extra],modes:[challengeMode]};
  validateGame(app);
  for (const patch of [{reward:{unlock:[]}}, {reward:{unlock:['guest','guest']}},{reward:{points:0}},
     {reward:{unlock:['guest','x']}},{repeatReward:{unlock:'guest'}},{repeatReward:{points:1.1}}])
    assert.throws(()=>validateChallenges([{...campaign[0],...patch}],app),/challenges/);
  let text = null,blocked = false;
  const store = {getItem:()=>text,setItem(k,v){if(blocked)throw Error('full'); text=v;}};
  const open = ()=>modeSession(app,challengeMode,store);
  const claim = ()=>{
    const run = open();
    return challengeProgress(campaign,{progress:run,roster:run.roster,matches:{result:run.result()}});
  };
  function play(id,hands) {
    const run = open();
    run.begin({entry:'start',params:{}},match,{...run.read(),pending:'first'});
    run.finish({phase:'finished',record:{id,standings:[{id:0,rank:1,score:25000}],hands,
      names:lineup,lineup,gameId:app.id,rules:run.active.rules}});
    run.confirm();
  }
  play('a',[hand]);
  blocked = true;
  assert.throws(claim,/full/);
  for(const id of roster) assert(!freeRoster(app,store)(id).playable);
  blocked = false;
  assert.equal(claim().points,100);
  for(const id of roster) assert(freeRoster(app,store)(id).playable);
  assert.equal(claim().points,100);
  play('b',[{...hand,wins:[]}]);
  assert.equal(claim().points,100);
  play('c',[hand]);
  assert.equal(claim().recent.earned,10);
  assert.equal(claim().points,110);
  const run = open();
  run.save({...run.read(),points:Number.MAX_SAFE_INTEGER-1});
  play('d',[hand]);
  assert.equal(claim().recent.earned,1);
  play('e',[hand]);
  const full = claim();
  assert.equal(full.recent.earned,undefined);
  assert.equal(full.points,Number.MAX_SAFE_INTEGER);
  assert.equal(full.records.first.attempts,5);
  assert.equal(open().result(),null);
});
