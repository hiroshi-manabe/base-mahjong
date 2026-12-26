import assert from 'node:assert/strict';
import test from 'node:test';
import Majiang from '../src/engine/core.js';
import { meldInfo } from '../src/engine/presentation.js';
import { callFocusTiles } from '../src/games/call-focus.js';

// Use the same meld notation and called index as the match worker.
function replies(hand, discard) {
  const h = Majiang.Shoupai.fromString(hand);
  const options = [...h.get_chi_mianzi(discard), ...h.get_peng_mianzi(discard), ...h.get_gang_mianzi(discard)];
  return [...options.map(m => {
    const { kind, tiles, calledIndex } = meldInfo(m, 0);
    return { type: kind, tiles, calledIndex };
  }), { type: 'pass' }];
}

test('the same discard offers chi and pon, keeping all four contributing tiles bright', () => {
  const hand = 'm22345p34678s34z3';
  const eligible = callFocusTiles(replies(hand, 'm2-'));
  assert.deepEqual(eligible, new Set(['m2','m3','m4']));
  assert.deepEqual(['m2','m2','m3','m4','m5'].filter(code => eligible.has(code)), ['m2','m2','m3','m4']);
});

test('a chi picker follows all available shapes and red-five choices while excluding the discarded rank', () => {
  const actions = replies('m34056s111p112z11', 'm4-');
  assert.deepEqual(callFocusTiles(actions, 'chi'), new Set(['m3','m0','m5','m6']));
  const red = replies('m345567s111p112z1', 'm0-');
  assert.deepEqual(callFocusTiles(red), new Set(['m3','m4','m5','m6','m7']));
  assert.deepEqual(callFocusTiles(red, 'chi'), new Set(['m3','m4','m6','m7']));
});

test('a direct kan uses the three held tiles and a self-kan never dims the discard choices', () => {
  const actions = replies('m055s111p112z1234', 'm5-');
  assert.deepEqual(callFocusTiles(actions, 'kan'), new Set(['m0','m5']));
  assert.equal(callFocusTiles([{type:'kan',tiles:['m5','m5','m0','m5'],calledIndex:-1},{type:'discard'}]), null);
});

test('ron, an automatic pass, and incomplete call data all leave the hand at normal brightness', () => {
  const calls = replies('m22345p34678s34z3', 'm2-');
  assert.equal(callFocusTiles([{type:'ron'}, ...calls]), null);
  assert.equal(callFocusTiles([]), null);
  assert.equal(callFocusTiles([{type:'chi'}, {type:'pass'}]), null);
});
