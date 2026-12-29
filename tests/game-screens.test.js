import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertScreens } from '../src/games/screens.js';

function artwork(edit = () => {}) {
  const screens = JSON.parse(readFileSync(new URL('./games/artwork/screens.json', import.meta.url)));
  edit(screens.title.landscape, screens);
  return { id:'artwork', screens };
}

test('screen templates can be selected independently', () => {
  assertScreens({ id: 'plain' });
  assertScreens({ screens:{title:{quick:'east'}} });
  assert.throws(() => assertScreens({screens:{title:{quick:'anything'}}}), /title.quick/);
  assert.throws(() => assertScreens(artwork((_,s) => { s.title.quick = 'east'; })), /title.quick/);
  assertScreens(artwork());
  assertScreens(artwork((_, screens) => {
    screens.setup = { template:'classic', caption:'name' };
    delete screens.title.portrait;
  }));
  assert.throws(() => assertScreens({screens:{setup:{template:'artwork'}}}), /setup.template/);
  assert.throws(() => assertScreens({screens:{book:{templat:'classic'}}}), /book.templat/);
  assert.throws(() => assertScreens({players:[{id:'a'}],screens:{title:{featured:['b']}}}), /title.featured/);
});

test('a missing setup command names the affected artwork orientation and the required action',()=>{
  for (const side of ['landscape','portrait']) {
    const game = artwork((_,s)=>{ s.title[side].controls = []; });
    assert.throws(()=>assertScreens(game),new RegExp('artwork.screens.title.'+side+'.controls.choose.*対局準備.*1か所'));
  }
  assert.throws(()=>assertScreens(pages(h=>h.pages[0].controls.shift())),/landscape.controls.choose.*フリー対局/);
});

test('title regions require known commands, accessible labels, and a starting action', () => {
  const invalid = edit => assert.throws(() => assertScreens(artwork(edit)), /artwork.screens.title.landscape/);
  invalid(spec => { spec.controls.shift(); });
  invalid(spec => { spec.controls[0].command = 'discard'; });
  invalid(spec => { spec.controls[1].command = 'quick'; });
  invalid(spec => { spec.controls[1].format = 'single'; });
  invalid(spec => { Object.assign(spec.controls[1], { command:'quick', format:'custom' }); });
  assertScreens(artwork(spec => { Object.assign(spec.controls[1], { command:'quick', format:'south' }); }));
  invalid(spec => { spec.controls[1].command = 'choose'; });
  invalid(spec => { spec.controls[1].label = ' '; });
  invalid(spec => { spec.controls[0].onClick = 'go()'; });
  invalid(spec => { spec.controls[0].images.clicked = './button.svg'; });
  invalid(spec => { spec.background = 'https://example.com/artwork.svg'; });
  invalid(spec => { spec.background = '../outside.webp'; });
  invalid(spec => { spec.canvas[0] = 0; });
  invalid(spec => { spec.controls[0].rect = [1,1,50,-1]; });
  invalid(spec => { spec.controls[0].rect[0] = 1080; });
  invalid(spec => { spec.controls[0].rect[1] = 180; });
  assertScreens(artwork(spec => { spec.controls[0].rect[1] = 171; })); // Adjacent edges can touch.
});

function pages(edit = ()=>{}) {
  return artwork((home,screens)=>{
    const original = home.controls;
    home.controls = [{command:'page',target:'lobby',rect:[32,98,260,75],label:'ロビー',
      images:{normal:'./go.svg'},paint:[50,100,200,60],enter:{ms:180,from:[10,-26],delay:100}}];
    home.tools = [970,4,60,60];
    home.pages = [{id:'lobby',background:home.background,
      layers:[{image:'./guide.svg',rect:[0,20,330,440],angle:-3}],
      controls:[...original,{command:'page',target:'home',label:'戻る',rect:[0,480,200,70]}]}];
    screens.menu = {canvas:[1080,560],rect:[540,0,540,560],columns:3,
      portrait:{canvas:[375,510],rect:[5,10,365,490]}};
    edit(home,screens.menu);
  });
}

test('an illustrated menu has a path to setup and back without scripts',()=>{
  assertScreens(pages());
  for (const edit of [
    h=>h.pages.push(h.pages[0]), h=>h.pages[0].controls.pop(), h=>h.pages[0].controls.shift(),
    h=>h.pages[0].id='home', h=>h.controls[0].target='missing',
    h=>h.pages.push({...h.pages[0],id:'unused'}), h=>h.pages[0].layers[0].angle=Infinity,
    h=>h.controls[0].enter.from=[-1090,0], h=>h.controls[0].enter.delay=-1,
    h=>h.controls[0].paint=[60,400,70,60], h=>h.tools=[720,165,45,55],
    (_,m)=>m.portrait.rect[0]=94, (_,m)=>m.columns=5, (_,m)=>m.tint='transparent',
  ]) assert.throws(()=>assertScreens(pages(edit)),/screens/);
});

test('page controls avoid the effective drawer button for that page',()=>{
  const inLobby = [720,165,45,55]; // Occupied in the lobby, free on the title.
  assertScreens(pages(h=>{
    h.pages[0].tools = h.tools;
    h.tools = inLobby;
  }));
  assertScreens(pages(h=>{
    h.pages[0].tools = h.tools;
    delete h.tools;
  }));
  for (const r of [inLobby, null, [1030,15,60,60], [30,30,0,55]]) {
    assert.throws(()=>assertScreens(pages(h=>h.pages[0].tools=r)),/pages.lobby/);
  }
});

test('only opted-in artwork can extend past an edge and must intersect the canvas',()=>{
  const edit = patch => pages(h=>Object.assign(h.pages[0].layers[0],patch));
  const rect = [-85,0,330,605];
  assertScreens(edit({rect,bleed:true}));
  for (const patch of [{rect},{rect,bleed:false},{bleed:'true'},
    {rect:[-330,0,330,440],bleed:true},{rect:[10,0,-1,440],bleed:true}]) {
    assert.throws(()=>assertScreens(edit(patch)),/layers/);
  }
  assert.throws(()=>assertScreens(pages(h=>h.controls[0].bleed=true)),/bleed/);
});
