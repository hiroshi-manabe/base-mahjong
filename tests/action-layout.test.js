import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import { actionPositions } from '../src/games/action-layout.js';

const game = {formatVersion:1,id:'unit',title:'卓',
  players:[...'abcd'].map(id => ({id,name:id,stats:[3,3,3,3,3]}))};
const validate = actionLayout => validateGame({...game,table:{actionLayout}});
const buttons = {
  win:{shape:'circle',places:[[400,310,120,120],[400,420,72,72]]},
  call:{places:[[596,300,140,60]]},
  pass:{shape:'rect',places:[[710,390,120,60]]},
};
const row = {left:100,right:700,y:410,width:120,height:60,gap:10};
const place = (options,types,obstacles=[]) => actionPositions(options,types,800,480,obstacles);

test('action layout accepts only named commands, bounded dimensions and valid variants',()=>{
  validate({buttons,row,gap:0,portrait:{buttons:{},gap:48}});
  for (const layout of [null,{gap:-1},{gap:49},{buttons:[]},{buttons:{discard:buttons.call}},
    {buttons:{ron:{...buttons.win,onclick:'fake'}}},{buttons:{ron:{places:[]}}},
    {buttons:{ron:{...buttons.call,shape:'circle'}}},{buttons:{chi:{...buttons.call,shape:'oval'}}},
    {buttons:{riichi:{places:[[19,61,31,44]]}}},{buttons:{pass:{places:Array(9).fill([50,61,42,44])}}},
    {portrait:{portrait:{}}},{portrait:{row:{...row,y:1.2}}},{row:{...row,left:689}}]) {
    assert.throws(()=>validate(layout), /actionLayout/);
  }
});

test('independent buttons respect action order and explicit choices override groups',()=>{
  const specific = {buttons:{...buttons,chi:{places:[[260,140,80,60]]}}};
  assert.deepEqual(place(specific,['pass','chi','pon']),[
    {left:650,top:360,right:770,bottom:420,shape:'rect'},
    {left:220,top:110,right:300,bottom:170,shape:'round'},
    {left:526,top:270,right:666,bottom:330,shape:'round'},
  ]);
  assert.deepEqual(place(specific,['nuki']),place(specific,['kan']));
  assert.deepEqual(place(specific,['ron']),place(specific,['tsumo']));
});

test('a later discard blocks the large circle, then the smaller circle, without stranding a pass',()=>{
  const late = {left:421,top:284,right:450,bottom:354};
  const later = {...late,bottom:400};
  assert.equal(place({buttons},['tsumo'])[0].left,340);
  assert.deepEqual(place({buttons},['tsumo'],[late])[0],
    {left:364,top:384,right:436,bottom:456,shape:'circle'});
  assert.equal(place({buttons},['pass','ron'],[later]),undefined);
  assert.equal(place({buttons},['chi','pon','pass']),undefined);
});

test('grouped choices keep an independent win when feasible and otherwise move together',()=>{
  const types = ['ron','pon','kan','chi','pass'];
  const result = place({buttons,row},types);
  assert.equal(result[0].shape,'circle');
  assert.deepEqual(result.slice(1).map(b=>b.left),[190,320,450,580]);
  const merged = place({buttons,row:{...row,y:330}},types);
  assert.ok(merged.every(b=>b.shape==='round' && b.top===300 && b.right-b.left===112));
  assert.equal(place({buttons,row:{...row,left:460}},types),undefined);
});

test('the row avoids obstacles, observes clearance and keeps combination buttons usable',()=>{
  const obstacle = {left:350,top:300,right:440,bottom:380};
  const spec = {row,gap:10};
  const types = ['variant','variant','back'];
  assert.equal(place(spec,types,[obstacle]),undefined);
  const narrow = place(spec,['pon','chi','pass'],[obstacle]);
  assert.deepEqual(narrow.map(b=>[b.left,b.right]),[[452,528],[538,614],[624,700]]);
  assert.deepEqual(place({...spec,gap:0},types,[obstacle]).map(b=>b.left),[320,450,580]);
  assert.equal(place({row:{...row,right:801}},types),undefined);
  assert.equal(place({row:{...row,y:451}},types),undefined);
});

test('portrait overrides replace named sections without mutating the shared settings',()=>{
  const portrait = {buttons:{win:{places:[[80,170,64,64]]}}};
  const options = {buttons,portrait};
  assert.equal(actionPositions(options,['tsumo'],480,800,[])[0].left,48);
  assert.equal(actionPositions(options,['pass'],480,800,[]),undefined);
  assert.equal(actionPositions({buttons,portrait:{gap:2}},['ron'],480,800,[])[0].left,340);
  assert.equal(place(options,['tsumo'])[0].left,340);
});
