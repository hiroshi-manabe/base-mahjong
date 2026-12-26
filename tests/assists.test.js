import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import { scoreViews, safeWinds } from '../src/games/assists.js';

const game = {
  id: 'trial', formatVersion: 1, title: '対局',
  players: [...'abcd'].map(id => ({ id, name: id, stats: [3,3,3,3,3] })),
};

test('assists are independent opt-ins with a finite cycle of score views', () => {
  const check = assists => validateGame({ ...game, table: { assists } });
  check({});
  check({ scoreGaps: 'both', touchMatch: true, safeTiles: false });
  for (const option of ['self', 'leader', 'off']) check({ scoreGaps: option });
  for (const invalid of [null, [], {scoreGaps: true}, {scoreGaps: 'ranks'}, {safeTiles: 1},
    {touchMatch: 'always'}, {safeTile: true}]) assert.throws(() => check(invalid), /table\.assists/);
  assert.deepEqual(scoreViews(), ['score']);
  assert.deepEqual(scoreViews('off'), ['score']);
  assert.deepEqual(scoreViews('both'), ['score','self','leader']);
  assert.deepEqual(scoreViews('self'), ['score','self']);
  assert.deepEqual(scoreViews('leader'), ['score','leader']);
});

test('genbutsu identify each riichi opponent independently and include called discards', () => {
  const players = [
    {id:0, wind:'西', riichi:true, discards:[{tile:'m5'}]},
    {id:1, wind:'北', riichi:true, discards:[{tile:'m0', called:true}, {tile:'z2'}]},
    {id:2, wind:'東', riichi:false, discards:[{tile:'m5'}, {tile:'s1'}]},
    {id:3, wind:'南', riichi:true, discards:[{tile:'m5'}, {tile:'m5'}]},
  ];
  assert.deepEqual(safeWinds(players,'m5'), ['北','南']);
  assert.deepEqual(safeWinds(players,'m0'), ['北','南']);
  assert.deepEqual(safeWinds(players,'z2'), ['北']);
  assert.deepEqual(safeWinds(players,'s1'), []);
  assert.deepEqual(safeWinds(players,'p5'), []);
});
