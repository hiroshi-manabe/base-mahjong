import assert from 'node:assert/strict';
import test from 'node:test';
import { callDelay, callTiming } from '../src/call-timing.js';
import { standardDwell } from '../src/discard-motion.js';

const discard = { type: 'discard', player: 0 };
const pon = { type: 'pon', player: 1 };
const slow = 380, fast = 55;

test('only the unspent part of a CPU call pause remains after contact', () => {
  for (const type of ['chi', 'pon', 'kan']) {
    const call = { type, player: 1 };
    assert.equal(callDelay(discard, call, standardDwell, false, 300, 300), 180);
    assert.equal(callDelay(discard, call, standardDwell, false, 300, 335.5), 145);
    assert.equal(callDelay(discard, call, standardDwell, false, 300, 530), 0);
    const riichi = { type: 'riichi', player: 2 };
    assert.equal(callDelay(riichi, call, slow, false, 300, 500), 80);
    assert.equal(callDelay(riichi, call, slow, false, 300, 1200), 0);
  }
});

test('no reaction pause on player input, other events, restored tiles or abbreviated play', () => {
  const other = { type: 'discard', player: 3 };
  assert.equal(callDelay(other, { type: 'chi', player: 0 }, standardDwell, false, 0, 0), 0);
  for (const type of ['draw', 'ron', 'nuki', 'dora', 'drawGame']) {
    assert.equal(callDelay(discard, { type, player: 1 }, slow, false, 0, 0), 0);
  }
  assert.equal(callDelay({ type: 'draw', player: 1 }, { type: 'kan', player: 1 }, slow, false, 0, 0), 0);
  assert.equal(callDelay(discard, pon, standardDwell, false, undefined, 0), 0);
  assert.equal(callDelay(discard, pon, fast, false, 0, 0), 0);
  assert.equal(callDelay(discard, pon, slow, true, 0, 0), 0);
});

test('meld gestures fit inside the declaration and keep the fast and short presets', () => {
  for (const type of ['chi', 'pon', 'kan']) {
    const duration = type === 'kan' ? 600 : 500;
    assert.deepEqual(callTiming(type, standardDwell, false), { duration, handMs: duration });
    assert.deepEqual(callTiming(type, slow, false), { duration: duration + 100, handMs: duration + 100 });
    assert.deepEqual(callTiming(type, fast, false), { duration: type === 'kan' ? 450 : 360, handMs: 350 });
    assert.deepEqual(callTiming(type, slow, true), { duration: type === 'kan' ? 270 : 220 });
    assert.equal(callTiming(type, standardDwell, false, 250).handMs, 250);
    assert.equal(callTiming(type, standardDwell, false, 1450).handMs, duration);
  }
  for (const speed of [fast, standardDwell, slow]) {
    assert.deepEqual(callTiming('riichi', speed, false), { duration: 600 });
    assert.deepEqual(callTiming('riichi', speed, true), { duration: 300 });
    assert.deepEqual(callTiming('nuki', speed, false), { duration: 360 });
    assert.deepEqual(callTiming('nuki', speed, true), { duration: 220 });
  }
});
