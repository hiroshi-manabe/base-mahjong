import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import { waitPosition, waitData, waitOptions, waitPolicy } from '../src/games/wait-panel.js';

const game = {formatVersion:1,id:'unit',title:'卓',
  players:[...'abcd'].map(id => ({id,name:id,stats:[3,3,3,3,3]}))};
const check = waitPanel => validateGame({...game,table:{waitPanel}});

test('wait panel exposes named anchors and clearance groups only', () => {
  check({anchors:['discard','left'], gap:0, avoid:[], portrait:{anchors:['right']},
    landscape:{compact:true, avoid:['portraits','rivers','hub','opponents','dora']}});
  for (const bad of [
    null, false, {gap:-1}, {gap:1.5}, {gap:49}, {portrait:null}, {landscape:{portrait:{}}},
    {anchors:[]}, {anchors:['bogus']}, {anchors:['left','left']}, {anchors:'center'},
    {avoid:['#rack']}, {avoid:['dora','dora']}, {avoid:2}, {compact:1}, {top:0},
  ]) assert.throws(() => check(bad), /table.waitPanel/);
});

const track = {width:1144, rackTop:457, w:270, h:98, target:1060, controls:[], avoid:[]};
const block = (left,right,top=350,bottom=457) => ({left,right,top,bottom});
const choose = (options, overrides={}) => waitPosition({...track,...overrides}, {gap:6,...options});

test('wait panel follows its tile, then uses declared alternatives or a clear edge', () => {
  assert.deepEqual(choose({}, {target:578}), {x:443,y:353,area:0});
  assert.equal(choose({}).x, 868);
  assert.equal(choose({anchors:['discard','right']}, {target:null}).x, 868);
  const controls = [block(1062,1136)];
  assert.equal(choose({anchors:['discard','left']}, {controls}).x, 6);
  const avoid = [block(316,434), block(722,784), block(484,660,178,336), block(1,180)];
  assert.deepEqual(choose({}, {controls,avoid}), {x:446,y:353,area:0});
  assert.equal(choose({anchors:['right']}, {controls,avoid:[block(722,770)]}).x, 786);
});

test('wait panel prioritizes action clearance even when every free area covers a river', () => {
  const controls = [block(1062,1136)];
  const point = choose({}, {controls,avoid:[block(0,900),block(900,1060,400)]});
  assert.equal(point.x,786);
  assert(point.area>0);
  assert.deepEqual(choose({}, {controls:[block(0,1144)]}), {x:868,y:246,area:0});
  assert.equal(choose({}, {controls:[block(0,1144,90)]}), null);
});

test('works set a ceiling on hint detail separately from player defaults', () => {
  check({when:'riichi',markers:false,preview:true,current:false,remaining:false,scores:true,defaultScores:false});
  for (const bad of [{when:'auto'},{preview:null},{scores:'off'},{markers:0},{remaining:1},
    {current:[]},{defaultScores:2},{portrait:{scores:true}},{landscape:{when:'off'}}])
    assert.throws(()=>check(bad), /table.waitPanel/);
  const on = {showHints:true};
  const none = {markers:false,preview:false,current:false,remaining:false,scores:false};
  assert.deepEqual(waitPolicy({when:'off'},on,true),none);
  assert.deepEqual(waitPolicy({when:'riichi'},on,false),none);
  assert.deepEqual(waitPolicy({}, {showHints:false,showWaitScores:true},true),none);
  assert.deepEqual(waitPolicy({when:'riichi',markers:false,current:false,remaining:false},on,true),
    {...none,preview:true,scores:true});
  assert.equal(waitPolicy({scores:false},{...on,showWaitScores:true},true).scores,false);
  assert.equal(waitPolicy({defaultScores:false},on,false).scores,false);
  assert.equal(waitPolicy({defaultScores:false},{...on,showWaitScores:true},false).scores,true);
  assert.equal(waitOptions({preview:false,current:false}).scores,false);
  assert.equal(waitOptions({when:'off'}).details,false);
  const entry = {id:'wait',target:'table.waitPreview',mode:'replace',apiVersion:1,module:'./wait.js'};
  validateGame({...game,extensions:[entry]});
  assert.throws(()=>validateGame({...game,extensions:[entry,{...entry,id:'other'}]}),/duplicate/);
  assert.throws(()=>validateGame({...game,extensions:[{...entry,mode:'augment'}]}),/target/);
});

test('preview data includes the chosen scoring branch and never unrequested rows or counts', () => {
  const row = {tile:'s5',remaining:0,ron:null,tsumo:1500,payments:[500],internal:'private'};
  const hint = {waits:[{...row,ronYaku:false}],scores:[row],riichiLevel:2,
    riichiScores:[{...row,ron:3900,tsumo:6000,payments:[2000]}]};
  const options = {code:'z3',self:{wind:'東'},showScores:true};
  const dama = waitData(hint, options);
  assert.equal(dama.riichi,0);
  assert.equal(dama.waits[0].remaining,0);
  assert.equal(dama.waits[0].ronYaku,false);
  assert.deepEqual(dama.scores,[{tile:'s5',remaining:0,ron:null,tsumo:1500,payments:[500]}]);
  const declared = waitData(hint,{...options,riichi:true,showRemaining:false});
  assert.deepEqual(declared,{declaring:true,dealer:true,discard:'z3',riichi:2,furiten:false,
    waits:[{tile:'s5',ronYaku:true}],scores:[{tile:'s5',ron:3900,tsumo:6000,payments:[2000]}]});
  assert.throws(()=>{ declared.scores[0].payments[0] = 0; }, TypeError);
  assert.throws(()=>{ declared.waits.pop(); }, TypeError);
  assert.equal(waitData({...hint,furiten:true},{...options,riichi:true}).scores[0].ron,null);
  const current = waitData(hint,{self:{wind:'西',riichi:true},showScores:false});
  assert.equal(current.discard,null);
  assert.equal(current.riichi,2);
  assert(!('scores' in current));
});
