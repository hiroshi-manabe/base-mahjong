import assert from 'node:assert/strict';
import test from 'node:test';
import Majiang from '../src/engine/core.js';
import { meldInfo } from '../src/engine/presentation.js';
import { callFocusTiles, handCallOptions } from '../src/games/call-focus.js';
import { publicActions } from '../src/engine/sanma/presentation.js';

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

test('a decisive slot commits one legal chi, a shared slot narrows in either order', () => {
  const actions = replies('m2356p123s456z123', 'm4-');
  const [low, middle, high] = actions;
  const hand = ['m5','m2','m6','m3','p3']; // manual order
  const choices = first => handCallOptions(hand, actions, 'chi', 'both', first);
  const { slots } = choices();
  assert.deepEqual(slots.get(1), { action:low, partner:3 });
  assert.deepEqual(slots.get(2), { action:high, partner:0 });
  assert.deepEqual(slots.get(0), {});
  assert.deepEqual(slots.get(3), {});
  assert(!slots.has(4));
  const next = choices(3);
  assert.deepEqual(next.matching, new Set([low, middle]));
  assert(!next.slots.has(2));
  assert.deepEqual(next.slots.get(3), {});
  assert.deepEqual(next.slots.get(0), { action:middle, partner:3 });
  assert.deepEqual(choices(0).slots.get(3), { action:middle, partner:0 });
});

test('a chi counts distinct melds including red fives, never duplicate copies or the incoming tile', () => {
  const actions = replies('m233045p123s123z1', 'm4-');
  const hand = ['m2','m3','m3','m0','m4','m5'];
  const { slots } = handCallOptions(hand, actions, 'chi', 'hand');
  assert.equal(slots.get(0).action, actions[0]);
  assert.deepEqual(slots.get(1), {});
  assert.deepEqual(slots.get(2), {});
  assert(!slots.has(4));
  assert.deepEqual(slots.get(3).action.tiles, ['m3','m4','m0']);
  assert.deepEqual(slots.get(5).action.tiles, ['m3','m4','m5']);
  const second = handCallOptions(hand, actions, 'chi', 'hand', 2).slots;
  assert(!second.has(1));
  assert.equal(second.get(3).partner, 2);
  assert.equal(second.get(5).partner, 2);
});

test('red pon can use either ordinary copy, and keeping red requires two different ordinary slots', () => {
  const hand = ['p5','p0','p5'];
  const sanma = publicActions([{type:'pon',meld:'p505+'}, {type:'pon',meld:'p555+'}, {type:'pass'}], 8);
  for (const actions of [replies('p055s111222333z1', 'p5='), sanma]) {
    const [red, plain] = actions.filter(a => a.type === 'pon');
    const pick = first => handCallOptions(hand, actions, 'pon', 'both', first).slots;
    assert.equal(pick().get(1).action, red);
    for (const index of [0, 2]) {
      assert.deepEqual(pick().get(index), {});
      assert.deepEqual(pick(index).get(index), {});
      assert.deepEqual(pick(index).get(1), { action:red, partner:index });
      assert.deepEqual(pick(index).get(2 - index), { action:plain, partner:index });
    }
  }
});

test('all five chi variants with a red five remain reachable from the hand alone', () => {
  const actions = replies('m23056p123s456z12', 'm4-');
  const hand = ['m2','m3','m0','m5','m6'];
  const pick = first => handCallOptions(hand, actions, 'chi', 'hand', first).slots;
  const reached = new Set();
  for (const [index, slot] of pick()) {
    if (slot.action) reached.add(slot.action);
    else for (const [other, choice] of pick(index)) {
      if (other === index) continue;
      const pair = choice.action.tiles.filter((_, i) => i !== choice.action.calledIndex);
      assert.deepEqual(pair.sort(), [hand[index], hand[other]].sort());
      reached.add(choice.action);
    }
  }
  assert.equal(reached.size, 5);
  assert.deepEqual(reached, new Set(actions.filter(a => a.type === 'chi')));
});

test('hand input requires an explicit chi or pon picker with multiple representable choices', () => {
  const hand = ['p0','p5','p5'];
  const actions = replies('p055s111222333z1', 'p5-');
  for (const mode of [undefined, 'buttons']) assert.equal(handCallOptions(hand, actions, 'pon', mode), null);
  for (const picker of [null, 'chi', 'kan']) assert.equal(handCallOptions(hand, actions, picker, 'both'), null);
  assert.equal(handCallOptions(hand, actions.slice(1), 'pon', 'both'), null);
  assert.equal(handCallOptions(hand, actions.slice(0,-1), 'pon', 'both'), null);
  assert.equal(handCallOptions(['p0','p5'], actions, 'pon', 'hand'), null);
  assert.equal(handCallOptions(hand, [{type:'pon'}, ...actions], 'pon', 'hand'), null);
});
