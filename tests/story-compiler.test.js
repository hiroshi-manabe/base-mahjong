import assert from 'node:assert/strict';
import test from 'node:test';
import { compileStory } from '../scripts/story-compiler.mjs';

// Import the generated ES module with a pass-through host and fixture options.
// This exercises actual emitted functions without bringing in a browser.
async function program(source) {
  const code = compileStory(source,'station.story',['start'])
    .replace('"/src/games/story.js"', '"data:text/javascript,export function defineStory(p,o){return {...p,options:o}}"')
    .replace('"./scene/options.js"', '"data:text/javascript,export default 17"');
  return (await import('data:text/javascript,' + encodeURIComponent(code))).default;
}

test('Japanese text, escaped choices, labels and result branches preserve source lines',async()=>{
  const {ops,labels,options,file} = await program([
    '\ufeff; 夜の駅', 'use "./scene/options.js"', '', '*start', '  澪「行こう」@',
    'select "対局, \\"入門\\"", *対局-1,"帰る",*home', '*対局-1', 'match last_train',
    'if result.player.rank == 1 goto *home', 'goto *start', '*home', 'say "朝凪\\n到着"', 'end',
  ].join('\r\n'));
  assert.equal(file,'station.story');
  assert.equal(options,17);
  assert.deepEqual(labels,{start:0,'対局-1':2,home:5});
  assert.deepEqual(ops,[
    {op:'say',line:5,text:'澪「行こう」'},
    {op:'select',line:6,choices:[{text:'対局, "入門"',target:'対局-1'},{text:'帰る',target:'home'}]},
    {op:'match',line:8,id:'last_train'},
    {op:'if',line:9,path:'result.player.rank',operator:'==',value:1,target:'home'},
    {op:'goto',line:10,target:'start'},
    {op:'say',line:12,text:'朝凪\n到着'},
    {op:'end',line:13},
  ]);
});

test('arguments are strings, conditional values are typed and custom commands are open-ended',async()=>{
  const {ops,options} = await program([
    '*start', 'weather "night sky" 15', 'mode notebook start', 'fade 300', 'show mio left',
    'if rank != null goto *start', 'if progress.flag == false goto *start',
    'if params.scene == "夜 駅" goto *start', 'if progress.net >= -10.5 goto *start', 'end',
  ].join('\n'));
  assert.equal(options,undefined);
  assert.deepEqual(ops.slice(0,4).map(o=>[o.name,...o.args]),
    [['weather','night sky','15'],['mode','notebook','start'],['fade','300'],['show','mio','left']]);
  assert.deepEqual(ops.slice(4,8).map(o=>o.value),[null,false,'夜 駅',-10.5]);
});

test('declarative match references, chapter labels and literal assignments are checked at their source',()=>{
  const compile = line=>compileStory('*start\n'+line+'\nend','trial.story',['start'],[],['qualifier']);
  for (const line of ['match single','match east','match south','match qualifier','set clear true',
    'set stage 2','set name "第二章"','set flag null','chapter "第二章" "挑戦者" "一局戦"'])
    assert.doesNotThrow(()=>compile(line));
  for (const line of ['match typo','set bad','set a b','set a true extra','set _story null',
    'set __proto__ null','set a.b null','set obj {}','chapter','chapter "第一章"',
    'chapter 1 "予選"','chapter "第一章" "予選" wrong','chapter "1" "2" "3" "4"'])
    assert.throws(()=>compile(line),/trial\.story:2:/,line);
  assert.doesNotThrow(()=>compileStory('use "./actions.js"\n*start\nmatch custom','trial.story',['start'],[],[]));
});

test('inline and multiline JS preserve braces, comments and strings and run only on demand',async()=>{
  const {ops} = await program([
    '*start', 'js { progress.n = await Promise.resolve(rank); }', 'js {',
    '  /* }', '  select "ignore", *unknown', '  */', '  // }', '  const last = /}/;',
    '  const verse = \x60夜の駅', '}', '*unknown', '澪「台詞」@\x60;',
    '  const { name }', '    = players[0];',
    '  try { if (last.test(verse)) progress.seat = { rank, name }; }',
    '  catch (e) { throw e; }', '} // finished', 'end',
  ].join('\n'));
  assert.deepEqual(ops.map(o=>[o.op,o.line]),[['js',2],['js',3],['end',18]]);
  const ctx = {rank:2,players:[{name:'澪'}],progress:{}};
  await ops[0].run(ctx);
  await ops[1].run(ctx);
  assert.deepEqual(ctx.progress,{n:2,seat:{rank:2,name:'澪'}});
});

test('inline JS and the story context share the same roster',async()=>{
  const {ops} = await program([
    '*start', 'js { roster.recruit("rin"); ctx.roster.unlock("gaku", "opponent"); }', 'end',
  ].join('\n'));
  const calls = [];
  await ops[0].run({roster:{
    recruit:id=>calls.push(['recruit',id]),
    unlock:(id,role)=>calls.push(['unlock',id,role]),
  }});
  assert.deepEqual(calls,[['recruit','rin'],['unlock','gaku','opponent']]);
});

test('invalid entries, jumps, arguments and JavaScript fail at their original filename and line',()=>{
  for (const [source,line] of [
    ['*start\nend\n*start\nend',3], ['*start\nsay "unclosed',2],
    ['*start\ngoto *lost',2], ['*start\nif rank == 1 goto *lost',2],
    ['*start\nselect "A", *start, "B", *lost',2],
    ['*start\nuse "./late.js"\nend',2], ['use "../other.js"\n*start\nend',1],
    ['use "./a.js"\nuse "./b.js"\n*start\nend',2], ['end',1], ['*start\nend\n*empty',3],
    ['*start\njs {\n  const x = 1;\n  const y = ;\n}',4],
    ['*start\njs {\n  const x = "never closed;\n}',3],
    ['*start\njs { if (rank) {\n  progress.seen = true;\n}',2],
    ...['if rank = 1 goto *start', 'if rank < foo() goto *start', 'if rank == 1', 'goto start',
      'say unquoted', 'select "A" *start', 'select "A", *start,', 'weather "bad\\q"',
      'match', 'match a b', 'mode notebook', 'end extra', 'show', 'show a b c', 'hide a b',
      'face mio', 'bg station 1', 'bgm', 'se', 'fade -1', 'fade long'].map(s=>['*start\n'+s,2]),
  ]) assert.throws(()=>compileStory(source,'demo.story'),new RegExp('demo\\.story:'+line+':'),source);
  assert.throws(()=>compileStory('*start\nend','demo.story',['start','rival']),/demo\.story:1: .*rival/);
});
