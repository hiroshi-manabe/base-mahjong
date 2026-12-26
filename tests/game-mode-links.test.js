import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { normalizePath } from 'vite';
import { planMatch } from '../src/games/mode-session.js';
import { readGames, validateGame } from '../scripts/game-files.mjs';
import { gamePlugin } from '../scripts/game-plugin.mjs';

const story = {
  id:'story', label:'物語', module:'./story/main.js', apiVersion:1,
  entries:['intro','duel'],
  links:[
    {screen:'title',entry:'intro'},
    {screen:'book',entry:'duel',label:'この人に挑戦'},
    {screen:'final',entry:'intro'},
  ],
};
const game = {
  id:'inn', formatVersion:1, title:'宿',
  players:['a','b','c','d'].map(id=>({id,name:id})),
};

test('Base links its story on the title while the journey and its modes stay in the test catalogue', () => {
  const { games } = readGames();
  assert(!games.journey);
  assert(!games.tsukikage.modes?.length);
  assert.deepEqual(games.base.modes.map(mode=>mode.id),['story']);
  assert(games.base.modes[0].links.some(link=>link.screen==='title' && link.entry==='start'));
  const { journey } = readGames(true).games;
  assert.deepEqual(journey.modes.map(mode=>mode.id), ['story','notebook','stations']);
  assert.equal(journey.modes[0].module,'./journey.story');
  assert.deepEqual(journey.modes[0].links.map(link=>link.screen), ['title','book','final']);
});

test('the Base story builds without mix-ins and seats both guests in the last match', async()=>{
  const registry = readGames();
  const {base} = registry.games;
  const [mode] = base.modes;
  const path = normalizePath(join(dirname(registry.files.base),mode.module));
  const compile = ()=>gamePlugin(()=>registry).load(path);
  const code = (await compile()).replace('"/src/games/story.js"',
    '"data:text/javascript,export function defineStory(p){return p}"');
  const {default:{ops}} = await import('data:text/javascript,'+encodeURIComponent(code));
  assert(!ops.some(op=>op.op==='js'));
  const tables = ops.filter(op=>op.op==='match').map(op=>planMatch(base,mode.matches[op.id]));
  assert.deepEqual(tables.map(t=>t.rules.length),['single','single','east']);
  assert.deepEqual(tables.map(t=>t.lineup),[
    ['01','02','03','04'],['01','17','04','02'],['01','17','18','05'],
  ]);
  assert.deepEqual(ops.filter(op=>op.name==='unlock').map(op=>op.args[0]),['17','18']);
  delete mode.matches.finale;
  await assert.rejects(compile(),/\.story:\d+: Unknown match finale/);
});

test('scenarios are mode entries, not executable presentation extensions',()=>{
  const module='./chapters/first.story';
  validateGame({...game,modes:[{...story,module}]});
  const extension={id:'cutin',apiVersion:1,target:'table.tools',mode:'augment',module};
  assert.throws(()=>validateGame({...game,extensions:[extension]}),/extensions/);
  for (const path of ['../outside.story','./../outside.story','https://example.org/a.story','./scene.story?raw'])
    assert.throws(()=>validateGame({...game,modes:[{...story,module:path}]}),/modes/);
});

test('a game may link to multiple modes and have entry points accessible from scripts alone', () => {
  validateGame({...game,modes:[story,{id:'league',label:'大会',module:'./league.mjs',apiVersion:1,entries:['intro']}]});
  for (const modes of [
    null, 'story.js', [story,story], [null],
    ...[{id:'../test'}, {label:' '}, {apiVersion:2}, {load:'onload'},
      {module:'./story/../a.js'}, {module:'https://example.org/main.js'}, {module:'./story.html'},
      {entries:'intro'}, {entries:[]}, {entries:['intro','intro']}, {entries:['intro','duel','constructor']},
      {links:{}}, {links:[story.links[0],story.links[0]]}, {links:[{screen:'table',entry:'duel'}]},
      {links:[{screen:'book',entry:'other'}]}, {links:[{screen:'title',entry:'intro',label:' '}]},
      {links:[{screen:'title',entry:'intro',script:'run()'}]},
    ].map(change=>[{...story,...change}]),
  ]) assert.throws(()=>validateGame({...game,modes}), /invalid modes/);
});

test('painted entrances must name distinct registered modes and entries', () => {
  const choose = {command:'choose',label:'対局',rect:[0,0,120,44]};
  const control = {command:'mode',modeId:'story',entry:'intro',label:'物語',rect:[0,44,120,44]};
  const second = {...control,entry:'duel',rect:[0,88,120,44]};
  const check = (controls, modes=[story]) => validateGame({...game,modes,screens:{title:{
    template:'artwork',landscape:{canvas:[120,132],background:'./title.png',controls},
  }}});
  check([choose,control,second]);
  assert.throws(()=>check([choose,control],[]), /modeId/);
  for (const change of [{modeId:'other'}, {entry:'other'}, {entry:'intro'}, {command:'stats'}, {format:'single'}])
    assert.throws(()=>check([choose,control,{...second,...change}]), /screens.title/);
});

test('CPU modules belong to one work and seat settings override individual fields', () => {
  const module = {id:'trainer',module:'./cpu/trainer.mjs'};
  const players = game.players.map((p,i)=>({...p,cpu:i===1 ? {engine:'trainer',strength:'strong'} : {strength:'easy'}}));
  const custom = {...game,players,cpuPolicies:[module]};
  validateGame(custom);
  for (const fallback of ['default','tsumogiri']) validateGame({...custom,cpuPolicies:[{...module,fallback}]});
  const plan = planMatch(custom,{player:'a',opponents:['b','c','d'],firstDealer:3,
    cpu:[{strength:'normal'},null,{engine:'stock'}]});
  assert.deepEqual(plan.cpu,[
    {engine:'trainer',strength:'normal'}, {engine:'default',strength:'easy'}, {engine:'stock',strength:'easy'},
  ]);
  const mirror = planMatch(custom,{player:'b',opponents:['b','c','d']});
  assert.equal(mirror.cpu.length,3);
  assert.deepEqual(mirror.cpu[0],{engine:'trainer',strength:'strong'});
  for (const value of [null, {}, [module,module], [{...module,id:'stock'}], [{...module,id:'default'}],
    ...[null,'stock','./evil.js',true].map(fallback=>[{...module,fallback}]),
    ...['../bad.js','https://example.org/trainer.js','./cpu/../bad.js','./foo.story','./foo.js?raw']
      .map(path=>[{...module,module:path}])]) {
    assert.throws(()=>validateGame({...game,cpuPolicies:value}),/cpuPolicies/);
  }
  assert.throws(()=>validateGame({...game,players}),/cpu/);
  for (const cpu of [[{engine:'trainer'},null,null],[null,null],['stock',null,null],
    [{strength:'invalid'},null,null],[{readWall:true},null,null]])
    assert.throws(()=>planMatch(game,{cpu}),/policies/);
  assert.throws(()=>validateGame({...game,scenario:{exchange:1}}),/scenario/);
});

test('custom modes explicitly opt in to abandonment and bounded title statuses',()=>{
  const states = [{value:0,label:'未参加'},{value:true,label:'通過',entry:'duel',image:'./ticket.svg'}];
  const status = {entry:'intro',key:'qualified',states};
  const check = changes=>validateGame({...game,modes:[{...story,titleStatus:status,allowAbandon:true,...changes}]});
  check({});
  for (const titleStatus of [null,{}, {...status,key:'constructor'}, {...status,entry:'missing'},
    ...[{}, [], [states[0],states[0]], [{value:{},label:'x'}], [{...states[1],entry:'missing'}],
        [{...states[1],image:'../badge.svg'}], [{...states[1],label:'<a>'}]].map(states=>({...status,states}))])
    assert.throws(()=>check({titleStatus}),/titleStatus/);
  assert.throws(()=>check({allowAbandon:1}),/allowAbandon/);
  assert.throws(()=>check({module:'./prologue.story'}),/allowAbandon/);
});
