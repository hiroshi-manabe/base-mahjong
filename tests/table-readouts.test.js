import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import { creditValue } from '../src/games/table-readouts.js';

const game = {formatVersion:1,id:'unit',title:'卓',
  players:[...'abcd'].map(id => ({id,name:id,stats:[3,3,3,3,3]}))};
const validate = readouts => validateGame({...game,table:{readouts}});

test('readouts are explicit options, without author selectors or executable payloads',()=>{
  validate({round:true,credit:'score',seats:false});
  validate({credit:'points'});
  for (const bad of [null,[],{round:1},{seats:'toggle'},{credit:true},{credit:'player'},
    {credit:'data.points'},{selector:'.hud'}]) assert.throws(()=>validate(bad),/readouts/);
});

test('mode points include a zero balance and free play always has a score fallback',()=>{
  const match = {data:{points:0}};
  assert.deepEqual(creditValue('points',match,30000),{value:0,unit:'pt'});
  assert.deepEqual(creditValue('score',match,30000),{value:30000,unit:'点'});
  for (const bad of [undefined,{}, {data:{points:'120'}},{data:{points:0.5}},{data:{points:Infinity}}])
    assert.deepEqual(creditValue('points',bad,-1200),{value:-1200,unit:'点'});
});
