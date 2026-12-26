import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import { winLightOptions, meetsThreshold } from '../src/games/win-effect-options.js';

const check = effects => validateGame({
  id: 'sample', title: '和了演出', formatVersion: 1,
  players: ['a','b','c','d'].map(id => ({id, name: id})),
  table: { effects },
});
const result = { winner: 0, points: 8000, han: 4, yakuman: 0 };

test('authors can override a single source or the offer without replacing the others', () => {
  for (const ron of ['auto', 'none', 'outline', 'halo', 'beam', 'lightning']) check({ win: { ron } });
  check({ win: { chankan: 'beam', tsumo: 'lightning', audience: 'self', threshold: 8000, intensity: 'value' },
    available: { glow: true, spotlight: true, color: '#55cCff' } });
  for (const win of [null, [], {riichi: 'halo'}, {ron: 'foo'}, {tsumo: []}, {chankan: null},
    {intensity: 'high'}, {color: '#ffa'}, {audience: 'winner'}, ...[0, -1, 3, '8000', Infinity, true, {}].map(threshold => ({threshold}))]) {
    assert.throws(() => check({win}), /invalid table\.effects\.win/);
  }
  for (const available of [null, false, {style: 'gold'}, {glow: 1}, {spotlight: 'true'}, {color: '#fff;opacity:0'}])
    assert.throws(() => check({available}), /invalid table\.effects\.available/);
});

test('points and limit thresholds match the displayed award, independently of deposits', () => {
  const paid = { ...result, deltas: [11000,-8000,0,0] };
  assert.ok(meetsThreshold(8000, paid));
  assert.ok(!meetsThreshold(8100, paid));
  assert.ok(!meetsThreshold('mangan', { ...result, points: 11600 }, '')); // dealer, 30 fu 4 han
  assert.ok(meetsThreshold('mangan', result, '満貫'));
  assert.ok(meetsThreshold('yakuman', { han: 13 }));
  assert.ok(meetsThreshold('yakuman', { yakuman: 2 }));
  assert.ok(!meetsThreshold('yakuman', { han: 12 }));
});

test('win modes inherit ron for robbed kans and default to situational, with opt-in fixed or award-only strength', () => {
  const resolve = (opts, kind = 'ron', tier = 1, limit = '') => winLightOptions(opts, result, kind, limit, tier);
  assert.equal(resolve(undefined).effect, 'lightning');
  assert.equal(resolve(undefined, 'tsumo').effect, 'halo');
  assert.equal(resolve(undefined, 'ron', 0).effect, 'halo');
  assert.equal(resolve({ron: 'beam'}, 'chankan').effect, 'beam');
  assert.equal(resolve({ron: 'none', chankan: 'halo'}, 'chankan').effect, 'halo');
  assert.equal(resolve({audience: 'opponents'}).effect, 'outline');
  assert.equal(resolve({audience: 'self'}).effect, 'lightning');
  assert.equal(resolve({threshold: 'mangan'}).effect, 'outline');
  assert.equal(resolve({ron: 'none', threshold: 'mangan'}).effect, 'none');
  assert.equal(resolve({intensity: 'value'}, 'chankan').tier, 0);
  assert.equal(resolve({intensity: 'value'}, 'ron', 0, '満貫').tier, 1);
  for (const [tier, intensity] of ['soft', 'medium', 'strong'].entries())
    assert.equal(resolve({intensity}).tier, tier);
});

test('high-value and yakuman variants inherit only unspecified style properties', () => {
  const win = { ron:'halo', tsumo:'none', large:{ron:'lightning', color:'#c0ffee'},
    yakuman:{tsumo:'beam', intensity:'strong'} };
  check({win});
  assert.equal(winLightOptions(win,result,'ron','',0).effect,'halo');
  assert.equal(winLightOptions(win,result,'chankan','満貫',1).effect,'lightning');
  assert.deepEqual(winLightOptions(win,{...result,han:13},'tsumo','数え役満',1),
    {effect:'beam',color:'#c0ffee',tier:2});
  for (const bad of [{color:'red'},{ron:'test'},{threshold:'always'},{large:{}}, null])
    assert.throws(()=>check({win:{...win,yakuman:bad}}),/win.yakuman/);
});
