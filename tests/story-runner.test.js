import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateGame } from '../scripts/game-files.mjs';
import { compileStory } from '../scripts/story-compiler.mjs';
import { storyMode } from '../src/games/story-runner.js';
import { copyData } from '../src/games/mode-session.js';

// Load the real compiled mix-ins without importing the browser's DOM renderer.
async function program(source, {module='rail.story',entries=['start'],matches}={}, players) {
  const code = compileStory(source,module,entries,players,matches && Object.keys(matches))
    .replace('"/src/games/story.js"', '"data:text/javascript,export function defineStory(p){return p}"');
  return (await import('data:text/javascript,' + encodeURIComponent(code))).default;
}

function reader(script, options = {}) {
  const state = {saved:{},writes:0,plays:[],frames:[]};
  function save(next) {
    state.saved = copyData(next);
    state.writes++;
    return true;
  }
  const run = storyMode(script,{
    render(ctx,frame) { state.frames.push({...frame,view:copyData(ctx.view),signal:ctx.signal}); },
    ...options,
  });
  state.mount = async ({params={},matches={},applyResult}={})=>{
    state.controller?.abort();
    state.controller = new AbortController();
    await run({entry:'start',params,signal:state.controller.signal,
      progress:{read:()=>copyData(state.saved),save,applyResult},
      matches:{play(spec,next) { state.plays.push(spec); return save(next); },...matches},
      navigation:{canOpen:id=>id==='notebook',open(...args) { state.child = args; return true; },
        close() { state.closed = true; }},
    });
    return state.frames.at(-1);
  };
  return state;
}

test('the first-game sample resumes one hand and returns the correct ending for every rank', async()=>{
  const sample = new URL('../examples/first-game/',import.meta.url);
  const read = path=>readFileSync(new URL(path,sample),'utf8');
  const game = JSON.parse(read('lantern/game.json'));
  validateGame(game,'lantern');
  assert.deepEqual(JSON.parse(read('lantern.json')),{games:[game.id]});
  const [mode] = game.modes;
  assert.deepEqual(mode.links,[{screen:'title',entry:'start'}]);
  const script = await program(read('lantern/'+mode.module),mode,game.players);
  for (const rank of [1,2,3,4]) {
    const book = reader(script);
    const matches = {definitions:mode.matches};
    const start = await book.mount({matches});
    const play = start.choices.find(c=>c.text==='一局打つ');
    assert(play);
    await play.choose();
    assert.equal(book.plays[0].format,'single');
    assert.equal(book.plays[0].firstDealer,0);
    let resumed = false;
    const held = await book.mount({matches:{...matches,suspended:true,resume:()=>{ resumed = true; }}});
    assert.equal(held.choices[0].text,'対局を再開');
    await held.choices[0].choose();
    assert(resumed);
    const player = {id:0,rank};
    const result = {matchId:'festival',player,standings:[player]};
    const ending = await book.mount({matches:{...matches,result},applyResult(id,next) {
      assert.equal(id,result.matchId);
      book.saved = copyData(next);
      return true;
    }});
    assert(ending.text.includes(rank+'位'));
    assert.match(ending.text,rank===1 ? /ばち/ : /提灯/);
    const restored = await book.mount({matches});
    assert.equal(restored.text,ending.text);
    await restored.choices[0].choose();
    assert.equal(book.closed,true);
    assert.equal(book.plays.length,1);
  }
});

test('a restored choice reuses the scene without replaying its mix-in, effect or transition',async()=>{
  const script = await program(`*start
bg station
bgm night
show mio left
face mio happy
se bell
fade 120
js { progress.visits = (progress.visits ?? 0) + 1; }
澪「出発します」@
select "乗る", *aboard, "待つ", *start
*aboard
hide mio
車内へ。@`);
  const audio = [];
  const book = reader(script,{effects:()=>({
    music:id=>audio.push(id),sound:id=>audio.push(id),fade:ms=>audio.push(ms),
  })});
  const first = await book.mount();
  const restored = await book.mount();
  assert.equal(restored.text,'澪「出発します」');
  assert.deepEqual(restored.choices.map(c=>c.text),['乗る','待つ']);
  assert.deepEqual(restored.view,{actors:{mio:{position:'left',face:'happy'}},bg:'station',bgm:'night'});
  assert.deepEqual(audio,['night','bell',120,'night']);
  assert.equal(book.saved.visits,1);
  assert.equal(book.writes,1);
  await first.choices[1].choose();
  await restored.choices[0].choose();
  assert.equal(book.frames.length,3);
  assert.deepEqual(book.frames.at(-1).view.actors,{});
  assert.equal(book.frames.at(-1).text,'車内へ。');
});

test('custom commands and overrides await completion and discard repeated or aborted input',async()=>{
  const script = await program(`*start
待合室@
weather "light rain" 3
bg platform
ホーム@`);
  const wait = Promise.withResolvers();
  const calls = [];
  const book = reader(script,{commands:{
    async weather({progress},kind,n) { calls.push(kind); await wait.promise; progress.level = Number(n); },
    bg({view,progress},name) { view.bg = name + progress.level; },
  }});
  const first = await book.mount();
  const proceed = first.choices[0].choose();
  first.choices[0].choose();
  assert.equal(first.signal.aborted,true);
  assert.deepEqual(calls,['light rain']);
  assert.equal(book.frames.length,1);
  book.controller.abort();
  wait.resolve();
  await proceed;
  assert.equal(book.writes,1);
  assert.equal(book.saved.level,undefined);
  const again = await book.mount();
  await again.choices[0].choose();
  assert.equal(book.frames.at(-1).view.bg,'platform3');
  assert.equal(book.saved.level,3);
});

test('chapter details and literal flags persist through a named table and its confirmed result',async()=>{
  const script = await program(`*start
chapter "第二章" "挑戦者" "一局戦　2位以内"
set stage 2
いざ対局。@
match qualifier
if rank > 2 goto *leave
set clear true
chapter "終章" "合格"
第{{progress.stage}}試合、通過。@
*leave
end`);
  const book = reader(script);
  const qualifier = {player:'a',opponents:['guest','c','b'],format:'single',strength:'easy'};
  const matches = {definitions:{qualifier}};
  const chapter = {number:'第二章',title:'挑戦者',goal:'一局戦　2位以内'};
  const first = await book.mount({matches});
  assert.deepEqual(first.view.chapter,chapter);
  assert.equal(book.saved.stage,2);
  await first.choices[0].choose();
  assert.deepEqual(book.plays,[qualifier]);
  const held = await book.mount({matches:{...matches,suspended:true}});
  assert.equal(held.resume,true);
  assert.deepEqual(held.view.chapter,chapter);
  const result = {matchId:'qualifier-1',player:{rank:2},standings:[{id:0,rank:2}]};
  const won = await book.mount({matches:{...matches,result},applyResult(id,next) {
    assert.equal(id,result.matchId);
    book.saved = copyData(next);
    return true;
  }});
  assert.equal(book.saved.clear,true);
  assert.deepEqual(won.view.chapter,{number:'終章',title:'合格',goal:''});
  assert.equal(won.text,'第2試合、通過。');
  const resumed = await book.mount({matches});
  assert.deepEqual(resumed.view.chapter,won.view.chapter);
  assert.equal(book.plays.length,1);
});

test('JavaScript and declarative match names can coexist but cannot shadow one another',async()=>{
  const source = await program('*start\n対局前。@\nmatch qualifier');
  const matches = {definitions:{qualifier:{format:'single'}}};
  const custom = async ()=>({format:'south'});
  const mixed = reader(source,{matches:{custom}});
  await (await mixed.mount({matches})).choices[0].choose();
  assert.deepEqual(mixed.plays,[{format:'single'}]);
  const dynamic = reader(await program('*start\nmatch custom'),{matches:{custom}});
  await dynamic.mount({matches});
  assert.deepEqual(dynamic.plays,[{format:'south'}]);
  const conflict = reader(source,{matches:{qualifier:custom}});
  await assert.rejects(conflict.mount({matches}),/Duplicate match qualifier/);
  assert.equal(conflict.writes,0);
});

test('match continuation retries a failed atomic commit and awards the result once',async()=>{
  const script = await program(`*start
js { progress.tickets = 0; }
match single
if rank == 1 goto *win
再戦@
end
*win
js { progress.tickets += await Promise.resolve(result.player.rank); }
切符を受け取った@
if result.player.score >= 30000 goto *bonus
end
*bonus
窓際の席へ。@`);
  const book = reader(script);
  await book.mount();
  assert.deepEqual(book.plays,[{format:'single'}]);
  let resumes = 0;
  const suspended = await book.mount({matches:{suspended:true,resume:()=>++resumes}});
  assert.equal(suspended.resume,true);
  await suspended.choices[0].choose();
  assert.equal(resumes,1);
  const player = {id:0,rank:1,score:30000};
  const matches = {result:{matchId:'one',player,standings:[player]}};
  const pending = book.saved;
  await book.mount({matches,applyResult:()=>false});
  assert.equal(book.frames.length,1);
  assert.deepEqual(book.saved,pending);
  let commits = 0;
  const won = await book.mount({matches,applyResult(id,next) {
    assert.equal(id,'one');
    book.saved = copyData(next);
    commits++;
    return true;
  }});
  assert.equal(won.text,'切符を受け取った');
  const restored = await book.mount();
  assert.equal(restored.text,won.text);
  await restored.choices[0].choose();
  assert.equal(book.frames.at(-1).text,'窓際の席へ。');
  assert.equal(book.saved.tickets,1);
  assert.equal(commits,1);
  assert.equal(book.plays.length,1);
});

test('one mode shares progress but keeps different rivals on their own page',async()=>{
  const book = reader(await program(`*start
js { progress.seen = (progress.seen ?? 0) + 1; view.bg = params.characterId; }
出会い@
挑戦@`));
  const mio = {params:{characterId:'mio'}};
  const first = await book.mount(mio);
  await first.choices[0].choose();
  const rival = await book.mount({params:{characterId:'gaku'}});
  assert.equal(rival.text,'出会い');
  assert.equal(rival.view.bg,'gaku');
  const restored = await book.mount(mio);
  assert.equal(restored.text,'挑戦');
  assert.equal(restored.view.bg,'mio');
  assert.equal(book.saved.seen,2);
});

test('text and choice substitutions display scalar values once, including after reload',async()=>{
  const book = reader(await program(`*start
js { progress.trips = 3; }
{{params.name}}の旅・{{progress.trips}}回目{{rank}}{{view.actors}}{{progress.unknown}}@
select "{{params.name}}と打つ", *finish
*finish
end`));
  const params = {name:'<b>{{progress.trips}}</b>'};
  const first = await book.mount({params});
  const restored = await book.mount({params});
  for (const frame of [first,restored]) {
    assert.equal(frame.text,params.name+'の旅・3回目');
    assert.equal(frame.choices[0].text,params.name+'と打つ');
  }
  await restored.choices[0].choose();
  assert.equal(book.closed,true);
  assert.deepEqual(book.saved,{trips:3,_story:{}});
});

test('rejected mode calls cannot skip a prerequisite on retry',async()=>{
  const book = reader(await program(`*start
Welcome@
mode missing start
js { progress.unlocked = true; }
Reward@`));
  for (let tries=0;tries<2;tries++) {
    const frame = await book.mount();
    assert.equal(frame.text,'Welcome');
    await assert.rejects(frame.choices[0].choose(),/rail\.story:3 .*unavailable/);
  }
  assert.equal(book.writes,1);
  assert.equal(book.saved.unlocked,undefined);
});

test('reloading a dialogue keeps results immutable and the player linked to the same standing',async()=>{
  const book = reader(await program(`*start
match single
Result@
js {
  progress.place = result.standings.indexOf(result.player)+1;
  progress.frozen = Object.isFrozen(result) && Object.isFrozen(result.player);
}
Next@`));
  await book.mount();
  const player = {id:0,rank:2};
  const result = {matchId:'one',player,standings:[{id:1,rank:1},player]};
  await book.mount({matches:{result},applyResult(id,next) { book.saved = copyData(next); return true; }});
  const restored = await book.mount();
  await restored.choices[0].choose();
  assert.equal(book.saved.place,2);
  assert.equal(book.saved.frozen,true);
});

test('return from another mode advances and two consecutive matches each have their own receipt',async()=>{
  const book = reader(await program(`*start
mode notebook start
match east
js { progress.first = rank; }
match south
{{progress.first}}位、{{rank}}位@`));
  await book.mount();
  assert.deepEqual(book.child,['notebook','start']);
  await book.mount();
  assert.deepEqual(book.plays,[{format:'east'}]);
  const receipts = [];
  const finish = rank => book.mount({
    matches:{result:{matchId:'round-'+rank,player:{rank},standings:[{id:0,rank}]}},
    applyResult(id,next) { receipts.push(id); book.saved = copyData(next); return true; },
  });
  const start = await finish(2);
  assert.equal(start.choices[0].text,'対局開始');
  assert.equal(book.plays.length,1);
  const restored = await book.mount();
  await restored.choices[0].choose();
  assert.deepEqual(book.plays,[{format:'east'},{format:'south'}]);
  assert.equal((await finish(1)).text,'2位、1位');
  assert.deepEqual(receipts,['round-2','round-1']);
});

test('version mismatches and runaway jumps report the source location without overwriting progress',async()=>{
  const script = await program('*start\n第一章@\nend');
  const old = reader(script);
  await old.mount();
  const changed = reader(script,{version:2});
  changed.saved = old.saved;
  await assert.rejects(changed.mount(),/rail\.story:2 .*checkpoint/);
  assert.equal(changed.writes,0);
  const loop = reader(await program('*start\n; no pause\ngoto *start'));
  await assert.rejects(loop.mount(),/rail\.story:3 .*1000/);
  assert.equal(loop.writes,0);
});
