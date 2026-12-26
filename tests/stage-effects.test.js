import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import { cutinFor } from '../src/games/stage-options.js';

const check = effects => validateGame({
  id:'practice', title:'試験卓', formatVersion:1,
  players:['a','b','c','d'].map(id=>({id,name:id})),
  table:{ effects },
});

test('portrait settings, indicator and stick accept only defined layouts, local images and timing presets', () => {
  check({
    cutins:{call:{layout:'seat',image:'./art/call.webp'},riichi:'banner',win:'none',large:'full',threshold:8000},
    stick:{motion:'none',image:'./stick.png',glow:'#f0c040'},
    dora:{reveal:'still',gold:true},
  });
  for (const effects of [
    {cutins:null}, {cutins:{ron:'seat'}}, {cutins:{riichi:'off'}},
    {cutins:{large:{layout:'full',image:'../win.svg'}}}, {cutins:{win:{image:'./x.png'}}},
    {cutins:{call:{layout:'seat',audience:'player'}}}, {cutins:{audience:1}}, {cutins:{threshold:1201}},
    {stick:{motion:'shine'}}, {stick:{glow:'red'}}, {stick:{image:'https://example.com/bet.png'}},
    {dora:{reveal:'spin'}}, {dora:{gold:'on'}}, {dora:{durationMs:3}},
  ]) assert.throws(()=>check(effects), /table\.effects/);
});

test('explicit none and excluded seats suppress the portrait, omission retains stock art', () => {
  const group = {audience:'self',call:{layout:'seat',image:'./art.webp',audience:'opponents'},riichi:'none'};
  assert.equal(cutinFor({},'call',2),undefined);
  assert.equal(cutinFor(group,'riichi',0).layout,'none');
  assert.equal(cutinFor(group,'call',0).layout,'none');
  assert.deepEqual(cutinFor(group,'call',1),{layout:'seat',image:'./art.webp',pose:'call'});
});

test('winner portraits escalate independently of tile lights, with separate yakuman overrides', () => {
  const group = {win:'none',large:'banner',yakuman:'full',audience:'opponents'};
  const select = (result,limit='',seat=2)=>cutinFor(group,'win',seat,result,limit);
  assert.equal(select({han:2}).layout,'none');
  assert.equal(select({han:5},'満貫').layout,'banner');
  assert.equal(select({han:13},'数え役満').layout,'full');
  assert.equal(select({yakuman:2},'二倍役満',0).layout,'none');
  delete group.yakuman;
  assert.equal(select({yakuman:1},'役満').pose,'yakuman');
  assert.equal(select({yakuman:1},'役満').layout,'banner');
  group.threshold = 12000;
  assert.equal(select({points:8000},'満貫').layout,'none');
  assert.equal(select({points:12000},'跳満').layout,'banner');
});
