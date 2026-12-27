import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import { scoreViews, safeWinds } from '../src/games/assists.js';
import { discardMode } from '../src/games/assist-options.js';
import { handAction } from '../src/call-controls.js';

const game = {
  id: 'trial', formatVersion: 1, title: '対局',
  players: [...'abcd'].map(id => ({ id, name: id, stats: [3,3,3,3,3] })),
};

test('assists are independent opt-ins with a finite cycle of score views', () => {
  const check = assists => validateGame({ ...game, table: { assists } });
  check({});
  check({ scoreGaps: 'both', touchMatch: true, safeTiles: false });
  check({ autoTsumogiri: true, manualSort: false, autoplay: true, tenpaiAuto: true, showCalledDiscards: false });
  for (const option of ['self', 'leader', 'off']) check({ scoreGaps: option });
  for (const invalid of [null, [], {scoreGaps: true}, {scoreGaps: 'ranks'}, {safeTiles: 1},
    {touchMatch: 'always'}, {safeTile: true}, {autoTsumogiri: 1}, {manualSort: 'yes'}, {autoplay:{}},
    {tenpaiAuto:'on'}, {showCalledDiscards: 1}])
    assert.throws(() => check(invalid), /table\.assists/);
  assert.deepEqual(scoreViews(), ['score']);
  assert.deepEqual(scoreViews('off'), ['score']);
  assert.deepEqual(scoreViews('both'), ['score','self','leader']);
  assert.deepEqual(scoreViews('self'), ['score','self']);
  assert.deepEqual(scoreViews('leader'), ['score','leader']);
});

test('saved discard choices override game defaults, including the old two-way switch', () => {
  const check = discard => validateGame({ ...game, table: { assists: { discard } } });
  for (const discard of ['immediate', 'repeat', 'button']) {
    check(discard);
    assert.equal(discardMode({}, { discard }, false), discard);
    assert.equal(discardMode({ discard }, { discard:'button' }, true), discard);
  }
  for (const invalid of [true, false, null, 'tap', 'constructor', ['button']])
    assert.throws(() => check(invalid), /table\.assists\.discard/);
  assert.equal(discardMode({confirm:true}, {discard:'button'}, false), 'repeat');
  assert.equal(discardMode({confirm:false}, {discard:'button'}, true), 'immediate');
  assert.equal(discardMode({}, undefined, true), 'repeat');
  assert.equal(discardMode({}, {}, false), 'immediate');
});

test('a discard confirmation must match the selected slot and current declaration', () => {
  const state = { hand: ['p5', 'p5', 'p0'], drawn: 'p5' };
  const ordinary = { type:'discard', tile:'p5' };
  const draw = { ...ordinary, drawn:true };
  const declaration = { ...draw, type:'riichi' };
  const choices = [ordinary, draw, declaration];
  for (const index of [0, 1]) assert.equal(handAction(state, choices, false, index), ordinary);
  assert.equal(handAction(state, choices, false, 3), draw);
  assert.equal(handAction(state, choices, true, 3), declaration);
  for (const index of [0, 1, 2, 4, null, -1]) assert.equal(handAction(state, choices, true, index), undefined);
  assert.equal(handAction(state, choices, false, 2), undefined);
  assert.equal(handAction(state, [], false, 3), undefined);
});

test('the optional table name is validated independently from the full name', () => {
  const check = tableName => validateGame({ ...game, players: game.players.map(p => ({ ...p, tableName })) });
  check('翡翠');
  for (const invalid of ['', '  ', '<b>燕</b>', false, 1, null])
    assert.throws(() => check(invalid), /players\[0\]\.tableName/);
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
