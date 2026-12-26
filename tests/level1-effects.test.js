import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readGames, validateGame } from '../scripts/game-files.mjs';
import { playingMusicScene } from '../src/music.js';
import { strikeFor } from '../src/games/strike-options.js';
import { transferPlan } from '../src/games/transfer.js';

const work = JSON.parse(readFileSync(new URL('./games/atelier/game.json', import.meta.url)));

test('Level 1 sample registers its own artwork and strike, without executable extensions', () => {
  validateGame(work);
  assert.equal(readGames().games.atelier, undefined);
  const sample = readGames(true).games.atelier;
  assert.equal(sample.extensions, undefined);
  assert.equal(sample.sounds.stick, 'games/atelier/stick.wav');
  assert.equal(sample.table.effects.stick.image, 'games/atelier/stick.svg');
  for (const [name, bad] of [['drawWaits','hidden'],['transfer',true],['detail','opponent']])
    assert.throws(() => validateGame({...work,table:{effects:{[name]:bad}}}), new RegExp(name));
  for (const key of ['discard','dora','deal','draw','indicator','available','meld','chi','pon','kan',
    'riichi','stick','ron','tsumo','chankan','largeWin','yakuman','transfer','even'])
    validateGame({...work,sounds:{[key]:'./stick.wav'}});
  assert.throws(() => validateGame({...work,sounds:{pon:'../external.mp3'}}),/pon/);
  assert.throws(() => validateGame({...work,sounds:{bogus:'./stick.wav'}}),/bogus/);
});

test('riichi music follows the declaring seat and preserves chase and fallback', () => {
  const state = { players: [{},{},{},{}] };
  const loops = {selfRiichi:[0,30,.2,'自家'], otherRiichi:[30,30,.3,'他家']};
  assert.equal(playingMusicScene(state,true,loops),'lastHand');
  state.players[3].riichi = 2;
  assert.equal(playingMusicScene(state,true,loops),'otherRiichi');
  assert.equal(playingMusicScene(state,true,{selfRiichi:loops.selfRiichi}),'riichi');
  state.players[0].riichi = 1;
  assert.equal(playingMusicScene(state,false,loops),'chase');
  state.players[3].riichi = 0;
  assert.equal(playingMusicScene(state,false,loops),'selfRiichi');
  assert.equal(playingMusicScene(state,false,{}),'riichi');
});

function plan(deltas, wins = [], deposits = 0, moreWinners = false) {
  const seats = deltas.map((delta,id) => ({id,wind:'東南西北'[id],delta,before:25000,after:25000+delta}));
  return transferPlan({seats,wins,deposits,moreWinners});
}
const winner = [{winner:0}];
test('draw and pao arrows use actual payers only and never infer a two-way split', () => {
  assert.equal(plan([3000,-1000,-1000,-1000]).route,'南・西・北 → 東');
  assert.equal(plan([1500,-1500,-1500,1500]).route,'');
  assert.equal(plan([48000,-24000,0,-24000],winner).route,'南・北 → 東');
  assert.equal(plan([48000,0,-48000,0],winner).route,'西 → 東');
  assert.equal(plan([8000,1000,-9000,0],[...winner,{winner:1}]).route,'');
  assert.equal(plan([0,0,0,0]),undefined);
  assert.equal(plan([8000,-8000,0,0],winner,0,true),undefined);
  assert.equal(plan([5000,-4000,0,0],winner),undefined);
  assert.equal(plan([2050,-2050,0,0],winner),undefined);
});

test('every intermediate count stays monotone in 100-point units, awarding deposits once at the end', () => {
  for (const deltas of [[3000,-1000,-1000,-1000],[-1500,1500,-1500,1500],
    [4200,-1600,-800,-800],[24000,0,-12000,-12000],[3700,-1200,-1500,0],[-8000,0,8000,0]]) {
    const deposits = deltas.reduce((a,b)=>a+b,0);
    const {balances} = plan(deltas,winner,deposits);
    let previous = balances(0);
    assert.deepEqual(previous,[25000,25000,25000,25000]);
    for (let t=1; t<=200; t++) {
      const values = balances(t/200);
      assert.equal(values.reduce((a,b)=>a+b,0),100000 + (t===200 ? deposits : 0));
      for (const [i,value] of values.entries()) {
        assert.equal(value % 100,0);
        assert((value-previous[i])*Math.sign(deltas[i]) >= 0);
      }
      previous = values;
    }
    assert.deepEqual(previous,deltas.map(n=>25000+n));
  }
});

test('a sound override is selected once, falling through missing recordings in order', () => {
  const audio = new Map([['ron',1],['meld',2],['chi',3],['largeWin',4],['kan',null]]);
  const choose = (kind,grade) => strikeFor(audio,kind,grade).buffer;
  assert.equal(choose('chi'),3);
  assert.equal(choose('kan'),2);
  assert.equal(choose('chankan'),1);
  assert.equal(choose('tsumo'),undefined);
  assert.equal(choose('chankan','largeWin'),4);
  assert.equal(choose('tsumo','yakuman'),4);
  audio.set('yakuman',5);
  assert.equal(choose('ron','yakuman'),5);
  assert.equal(strikeFor(audio,'available').standard,'offer');
  assert.equal(strikeFor(audio,'indicator').standard,'draw');
});
