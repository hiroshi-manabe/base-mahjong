import assert from 'node:assert/strict';
import test from 'node:test';
import Majiang from '@kobalab/majiang-core';
import { coreRuleOptions } from '../src/engine/rules.js';
import { createLocalMatch } from '../src/engine/match.js';
import { modeSession, planMatch, tableIdentity } from '../src/games/mode-session.js';
import { freeRoster } from '../src/games/roster.js';

const game = {
  id:'rail', prefix:'base-mahjong.rail.v1.',
  players:['me','a','b','c','d','e'].map(id=>({id,name:id})),
  themes:[['night','夜'],['dawn','朝']], rules:{openTanyao:false},
};
const mode = {id:'story',entries:['start','challenge']};
const route = {id:'story',entry:'challenge',params:{characterId:'b'}};
const challenge = {player:'me',opponents:['a','b','c'],firstDealer:0,format:'single',attemptId:'challenge-1'};

test('a damaged mode checkpoint cannot silently deal another hand',()=>{
  const saves = [];
  assert.throws(()=>createLocalMatch({requireResume:true,resume:{version:2,round:{wall:[]}}},
    ()=>{},save=>saves.push(save)), /Invalid suspended match/);
  assert.deepEqual(saves,[]);
});

function setup() {
  const data = new Map();
  const storage = {
    blocked:false, writes:0,
    getItem(key) { return data.get(key) ?? null; },
    setItem(key,value) {
      if (this.blocked) throw Error('Storage full');
      this.writes++;
      data.set(key,value);
    },
  };
  const open = (work=game, variant=mode)=>modeSession(work,variant,storage);
  return {storage,open,data};
}

// Use the worker's checkpoint and standings shapes. Rank order differs
// from seat order. The wall is available only to the host.
function snapshots(active, id='match-1') {
  const {rules,lineup,firstDealer} = active;
  const names = ['あなた',...lineup.slice(1)];
  const checkpoint = {
    version:2,gameId:game.id,rules,lineup,names,firstDealer,decisions:[0],
    record:{id,hands:[],partial:false},
    round:{wall:new Majiang.Shan(Majiang.rule(coreRuleOptions(rules)))._pai,
      zhuangfeng:0,jushu:0,changbang:0,lizhibang:0,defen:[25000,25000,25000,25000],maxHand:0},
  };
  const standings = [
    {id:1,rank:1,score:33000,points:43}, {id:0,rank:2,score:25000,points:5},
    {id:2,rank:3,score:25000,points:-15}, {id:3,rank:4,score:17000,points:-33},
  ];
  const hands = [{round:'東一局',honba:0,wind:'東',riichi:0,open:false,tenpai:false,nagashi:false,draw:'',delta:0,
    wins:[{winner:1,loser:3,points:8000,han:5,yakuman:0,loss:0,yaku:[{name:'清一色',han:5,yakuman:0}]}]}];
  const record = {id,gameId:game.id,lineup,rules,names,standings,hands,date:1760000000000,legacy:false,partial:false};
  return {checkpoint,final:{phase:'finished',record,standings,players:lineup.map((characterId,id)=>({id,characterId}))}};
}

test('fixed seats are reserved before drawing random seats, with per-match overrides',()=>{
  const defaults = planMatch(game,{},()=>0);
  assert.deepEqual(defaults.lineup,['me','me','a','b']);
  assert.equal(defaults.rules.openTanyao,false);
  assert.equal(defaults.theme,'night');
  assert.equal(defaults.statistics,'separate');
  const plan = planMatch(game,{
    player:'d',opponents:[null,'me',null],theme:'dawn',strength:'strong',format:'south',
    rules:{openTanyao:true,points:'30/30',target:35000}, statistics:'none',
  },()=>0);
  assert.deepEqual(plan.lineup,['d','a','me','b']);
  assert.equal(plan.rules.length,'south');
  assert.equal(plan.rules.level,'strong');
  assert.equal(plan.rules.openTanyao,true);
  assert.equal(plan.rules.target,35000);
  assert.equal(plan.rules.points,'30/30');
  assert.equal(plan.theme,'dawn');
  assert.equal(plan.statistics,'none');
  assert.deepEqual(game.rules,{openTanyao:false});
  assert.equal(planMatch(game,{},()=>.999).firstDealer,3);
});

test('a CPU with the same character as the human can win without taking the human result',()=>{
  const {open} = setup();
  const run = open();
  run.begin(route,{...challenge,opponents:['me','b','c']});
  const {checkpoint,final} = snapshots(run.active);
  assert.equal(run.checkpoint(checkpoint,[]),true);
  const restored = open();
  assert.deepEqual(restored.active.lineup,['me','me','b','c']);
  assert.equal(restored.finish(final),true);
  restored.confirm();
  const {player,standings} = open().result();
  assert.equal(standings[0].characterId,player.characterId);
  assert.equal(standings[0].id,1);
  assert.equal(player.id,0);
  assert.equal(player.rank,2);
});

test('invalid match requests cannot start a table or replace progress',()=>{
  const {open,storage} = setup();
  const session = open();
  for (const invalid of [
    null, [], {wall:[]}, {player:'unknown'}, {opponents:[]}, {opponents:'abc'},
    {opponents:['a',null,'a']}, {opponents:['me','b','me']}, {opponents:[null,'unknown',null]},
    {format:'west'}, {strength:'top'}, {theme:'foreign'}, {statistics:'free'},
    {firstDealer:-1}, {firstDealer:4}, {firstDealer:1.5}, {attemptId:' '}, {attemptId:'a'.repeat(129)},
    {rules:null}, {rules:{length:'east'}}, {rules:{level:'easy'}}, {rules:{openTanyao:1}},
    {rules:{unknown:true}}, {rules:{points:'1/2'}}, {rules:{target:0}}, {rules:{uma:'custom'}},
  ]) assert.throws(()=>session.begin(route,invalid));
  assert.throws(()=>session.begin({...route,entry:'missing'},challenge));
  assert.equal(session.active,null);
  assert.equal(storage.writes,0);
});

test('progress is copied, scoped to a game and mode, and rejects non-JSON updates',()=>{
  const {open} = setup();
  const session = open();
  const chapter = {scene:2,items:['ticket']};
  session.save(chapter);
  chapter.items.push('map');
  session.read().items.pop();
  for (const invalid of [null,[],{x:undefined},{x:Infinity},{x:()=>1},{x:new Map()},{x:new Date()}])
    assert.throws(()=>session.save(invalid));
  assert.deepEqual(open().read(),{scene:2,items:['ticket']});
  assert.deepEqual(open({...game,id:'port',prefix:'base-mahjong.port.v1.'}).read(),{});
  assert.deepEqual(open(game,{...mode,id:'league'}).read(),{});
});

test('a story checkpoint and the corresponding match start succeed or fail in a single write',()=>{
  const {open,storage} = setup();
  const session = open();
  session.save({scene:'platform'});
  const next = {scene:'duel',seats:['me','a','b','c']};
  storage.blocked = true;
  assert.throws(()=>session.begin(route,challenge,next),/Storage full/);
  assert.equal(session.active,null);
  assert.equal(open().active,null);
  assert.deepEqual(session.read(),{scene:'platform'});
  storage.blocked = false;
  session.begin(route,challenge,next);
  assert.equal(storage.writes,2);
  next.seats.pop();
  const restored = open();
  assert.deepEqual(restored.read(),{scene:'duel',seats:restored.active.lineup});
});

test('restore uses the saved lineup, rules, route and log even after changing defaults',()=>{
  const {open} = setup();
  const session = open();
  session.begin(route,{...challenge,opponents:[null,'b',null],strength:'strong',theme:'dawn'});
  const {checkpoint} = snapshots(session.active);
  const log = [{type:'discard',player:0,tile:'m9'}];
  session.checkpoint(checkpoint,log);
  log.push({type:'discard',player:1,tile:'s1'});
  const restored = open({...game,rules:{openTanyao:true}});
  assert.deepEqual(restored.active.checkpoint,checkpoint);
  assert.deepEqual(restored.active.lineup,checkpoint.lineup);
  assert.equal(restored.active.log.length,1);
  assert.equal(restored.active.rules.openTanyao,false);
  assert.equal(restored.active.rules.level,'strong');
  assert.equal(restored.active.theme,'dawn');
  assert.equal(restored.active.entry,'challenge');
  assert.deepEqual(restored.active.params,route.params);
  assert.throws(()=>restored.begin(route,challenge));
  restored.cancel();
  assert.equal(open().active,null);
  assert.equal(open().result(),null);
  assert.equal(open().recent,undefined);
});

test('foreign checkpoints, changed seats and mismatched final IDs cannot replace a suspended match',()=>{
  const {open,storage} = setup();
  const session = open();
  session.begin(route,challenge);
  const {checkpoint,final} = snapshots(session.active);
  assert.equal(session.checkpoint(checkpoint,[]),true);
  const writes = storage.writes;
  for (const change of [{gameId:'other'},{lineup:[]},{lineup:['me','c','a','b']}]) {
    assert.equal(session.checkpoint({...checkpoint,...change},[]),false);
    assert.equal(session.finish({...final,record:{...final.record,...change}}),false);
  }
  const other = snapshots(session.active,'match-2');
  assert.equal(session.checkpoint(other.checkpoint,[]),false);
  assert.equal(session.finish(other.final),false);
  assert.equal(storage.writes,writes);
  assert.deepEqual(open().active.checkpoint,checkpoint);
});

test('abandoning one challenge atomically clears its continuation without touching other saves',()=>{
  const {open,storage} = setup();
  const stations = {...mode,id:'stations'};
  const stages = ()=>open(game,stations);
  const story = open();
  story.begin(route,challenge,{chapter:1});
  const free = game.prefix+'checkpoint';
  storage.setItem(free,JSON.stringify(snapshots(story.active).checkpoint));
  const storySave = storage.getItem(game.prefix+'mode.story');
  const freeSave = storage.getItem(free);
  const records = {first:{stars:[true,true,false],attempts:1,clear:true}};
  const exercise = stages();
  exercise.begin({...route,id:stations.id},challenge,{records,pending:'second'});
  const stale = stages();
  const {checkpoint} = snapshots(exercise.active);
  exercise.checkpoint(checkpoint,[]);
  assert.throws(()=>stale.cancel({records}),/Stale/);
  storage.blocked = true;
  assert.throws(()=>exercise.cancel({records}),/Storage full/);
  assert.deepEqual(stages().active.checkpoint,checkpoint);
  assert.deepEqual(exercise.read(),{records,pending:'second'});
  storage.blocked = false;
  const before = storage.writes;
  assert(exercise.cancel({records}));
  assert(!exercise.cancel({}));
  assert.equal(storage.writes,before+1);
  assert.equal(stages().active,null);
  assert.deepEqual(stages().read(),{records});
  assert.equal(storage.getItem(game.prefix+'mode.story'),storySave);
  assert.equal(storage.getItem(free),freeSave);
});

test('do not replace a corrupt or unsupported mode save with a fresh deal',()=>{
  const {open,data} = setup();
  const session = open();
  session.begin(route,challenge);
  session.checkpoint(snapshots(session.active).checkpoint,[]);
  const [[key,text]] = data;
  const saved = JSON.parse(text);
  const {active} = saved;
  for (const invalid of [
    {...saved,version:99}, {...saved,progress:null},
    ...[{entry:'unknown'},{firstDealer:4},{statistics:'free'},{confirmed:true},
      {checkpoint:{...active.checkpoint,lineup:[]}}].map(change=>({...saved,active:{...active,...change}})),
  ]) {
    const raw = JSON.stringify(invalid);
    data.set(key,raw);
    assert.throws(()=>open());
    assert.equal(data.get(key),raw);
  }
});

test('only a confirmed final result belongs to the mode and it contains no private fields',()=>{
  const {open} = setup();
  const session = open();
  session.begin(route,challenge);
  const {checkpoint,final} = snapshots(session.active);
  session.checkpoint(checkpoint,[]);
  assert.equal(session.finish({...final,phase:'result'}),false);
  final.record.wall = checkpoint.round.wall;
  final.record.hands[0].wins[0].code = 'm123';
  assert.equal(session.finish(final),true);
  assert.equal(session.finish(final),false);
  session.checkpoint(null,[]);
  session.cancel();
  assert.equal(session.result(),null);
  assert.equal(session.applyResult('match-1',{chapter:2}),false);
  const pending = open();
  assert.equal(pending.active.checkpoint,null);
  assert.equal(pending.recent.modeId,mode.id);
  assert.equal(pending.recent.id,'match-1');
  pending.confirm();
  const result = open().result();
  assert.equal(result.status,'finished');
  assert.equal(result.attemptId,challenge.attemptId);
  assert.equal(result.matchId,'match-1');
  assert.deepEqual(result.player,{id:0,characterId:'me',rank:2,score:25000,points:5});
  assert.equal(result.standings[0].characterId,'a');
  assert(!('wall' in result || 'players' in result || 'checkpoint' in result || 'wall' in pending.recent));
  assert(!('code' in result.hands[0].wins[0]));
  assert.throws(()=>{result.player.rank=1;},TypeError);
  assert.throws(()=>result.hands[0].wins[0].yaku.pop(),TypeError);
});

test('failed writes leave the previous stage recoverable and progress consumes a result exactly once',()=>{
  const {open,storage} = setup();
  const session = open();
  session.save({chapter:1,rewards:0});
  session.begin(route,challenge);
  const {checkpoint,final} = snapshots(session.active);
  session.checkpoint(checkpoint,[]);
  storage.blocked = true;
  assert.throws(()=>session.finish(final),/Storage full/);
  assert.deepEqual(open().active.checkpoint,checkpoint);
  assert.equal(session.active.final,null);
  storage.blocked = false;
  assert.equal(session.finish(final),true);
  session.confirm();
  const next = {chapter:2,rewards:1};
  assert.equal(session.applyResult('wrong',next),false);
  storage.blocked = true;
  assert.throws(()=>session.applyResult('match-1',next),/Storage full/);
  assert.equal(session.result().matchId,'match-1');
  const retry = open();
  assert.deepEqual(retry.read(),{chapter:1,rewards:0});
  storage.blocked = false;
  const writes = storage.writes;
  assert.equal(retry.applyResult(retry.result().matchId,next),true);
  assert.equal(storage.writes,writes+1);
  const current = open();
  assert.deepEqual(current.read(),next);
  assert.equal(current.result(),null);
  assert.equal(current.applyResult('match-1',{rewards:2}),false);
  assert.throws(()=>session.applyResult('match-1',{rewards:2}),/Stale/);
  assert.throws(()=>current.begin(route,challenge));
  current.begin(route,{...challenge,attemptId:'challenge-2'});
  assert.equal(current.active.attemptId,'challenge-2');
  assert.deepEqual(open().read(),next);
});

test('an unlock is visible to free play only after the corresponding result has been acknowledged',()=>{
  const {open,storage} = setup();
  const work = {...game,modes:[mode],players:[...game.players,
    {id:'guest',name:'凛',availability:{visibility:'hidden'}}]};
  const available = ()=>freeRoster(work,storage)('guest');
  const session = open(work);
  session.begin(route,challenge);
  const {final} = snapshots(session.active);
  session.finish(final);
  session.confirm();
  session.roster.unlock('guest');
  assert.equal(session.applyResult('different',{}),false);
  storage.blocked = true;
  assert.throws(()=>session.applyResult('match-1',{chapter:2}),/Storage full/);
  assert.equal(available().visibility,'hidden');
  storage.blocked = false;
  const retry = open(work);
  retry.roster.unlock('guest');
  const writes = storage.writes;
  assert.equal(retry.applyResult('match-1',{chapter:2}),true);
  assert.equal(storage.writes,writes+1);
  assert.equal(available().playable,true);
  assert.equal(available().opponent,true);
  assert.deepEqual(open(work).read(),{chapter:2});
  assert.equal(open(work).result(),null);
});

test('unranked matches still deliver results and leave the last ranked record intact',()=>{
  const {open} = setup();
  const session = open();
  for (const [attemptId,statistics] of [['warmup','none'],['official','separate'],['practice','none']]) {
    session.begin(route,{...challenge,statistics,attemptId});
    const {checkpoint,final} = snapshots(session.active,attemptId+'-match');
    session.checkpoint(checkpoint,[]);
    assert.equal(session.finish(final),true);
    session.confirm();
    assert.equal(open().result().matchId,final.record.id);
    assert.equal(session.applyResult(final.record.id,{last:attemptId}),true);
    assert.equal(open().recent?.id,attemptId==='warmup'?undefined:'official-match');
  }
});

test('authors see the same frozen match identity and bounded display fields after reload',()=>{
  const {open,storage} = setup();
  const session = open();
  const display = {label:'一局戦',details:'役を作る',data:{goal:['平和']}};
  for (const value of [null,[],{label:''},{details:'not labelled'},{data:[]},{data:{x:NaN}},
      {data:{x:'龍'.repeat(1366)}},{label:'a'.repeat(81)},{html:'<b>'}])
    assert.throws(()=>session.begin(route,{...challenge,display:value}));
  assert.equal(storage.writes,0);
  session.begin(route,{...challenge,display},{secret:'hand'});
  const {checkpoint,final} = snapshots(session.active);
  session.checkpoint(checkpoint,[]);
  display.data.goal[0] = '役牌';
  const view = tableIdentity(game.id,session.active.lineup,false,open());
  assert.deepEqual(view,{gameId:game.id,modeId:'story',entry:'challenge',table:'yonma',
    lineup:['me','a','b','c'],data:{goal:['平和']}});
  assert.throws(()=>{view.data.goal.push('役牌');});
  assert.throws(()=>{view.lineup[0]='d';});
  assert.equal(tableIdentity(game.id,['me','a','b'],true).modeId,null);
  assert(session.finish(final));
  assert(!session.cancel());
  session.confirm();
  assert(!session.cancel());
  assert(session.result());
});
