import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuPlayersFor } from '../src/games/players.js';
const roster = cpuPlayersFor('base');
import { lines } from '../src/games/voice.js';
import { createScript, dialogueTrigger } from '../src/games/dialogue.js';

const cases = ['idle', 'call', 'riichi', 'stall', 'dora', 'win', 'yakuman'];

test('every numbered player has four short original lines per occasion', () => {
  const all = new Set();
  for (const { id } of roster) {
    for (const key of cases) {
      const variants = lines[id][key];
      assert.equal(variants.length, 4);
      for (const variant of variants) {
        assert(variant.trim() && variant.length <= 11 && !all.has(variant), variant);
        all.add(variant);
      }
    }
  }
  assert.equal(all.size, roster.length * cases.length * 4);
});

const turn = (type = 'discard', tile = 'p3', river = [], riichi = false, characterId = '02') => ({
  event: { type, tile, player: 1 },
  players: [null, { characterId, riichi, discards: river.map(tsumogiri => ({ tsumogiri })) }],
  dora: ['z4', 'm3'],
});

test('reactions follow public actions, including announced riichi before the stick and dora priority', () => {
  for (const type of ['pon','kan','chi']) assert.equal(dialogueTrigger(turn(type)), 'call');
  for (const type of ['draw','dora','ron','tsumo']) assert.equal(dialogueTrigger(turn(type)), undefined);
  assert.equal(dialogueTrigger(turn('riichi','m4')), 'riichi');
  for (const tile of ['z1','p0','m4']) assert.equal(dialogueTrigger(turn('discard', tile, [1,1,1])), 'dora');
  assert.equal(dialogueTrigger(turn(), () => 0), 'idle');
  assert.equal(dialogueTrigger(turn(undefined, undefined, [], false, '99'), () => 0), undefined);
});

test('the same character reacts only in a CPU seat, regardless of the chosen appearance', () => {
  for (const { id } of roster) {
    for (const [type, tile, river, trigger] of [
      ['discard', 's2', [], 'idle'], ['discard', 's2', [1, 1, 1], 'stall'], ['discard', 'm4', [], 'dora'],
      ['riichi', 'm4', [], 'riichi'], ['chi', '', [], 'call'], ['pon', '', [], 'call'], ['kan', '', [], 'call'],
    ]) {
      const state = turn(type, tile, river, false, id);
      state.players = Array(4).fill(state.players[1]);
      for (const seat of [0, 1, 2, 3]) {
        state.event.player = seat;
        assert.equal(dialogueTrigger(state, () => 0), seat ? trigger : undefined);
      }
    }
  }
});

test('only the third consecutive public tsumogiri can prompt a stall line and riichi suppresses it', () => {
  for (const river of [[1,1], [1,0,1], [1,1,1,1]]) {
    assert.equal(dialogueTrigger(turn('discard','p2',river), () => .9), undefined);
  }
  assert.equal(dialogueTrigger(turn('discard','p2',[0,1,1,1])), 'stall');
  assert.equal(dialogueTrigger(turn('discard','p2',[1,1,1],true), () => 0), undefined);
});

test('skip intervening chatter, interrupt with key events and avoid repeating the last line', () => {
  const say = createScript(() => 0);
  const first = say('01', 'idle', 0);
  assert(first);
  for (const key of ['call','stall','idle']) assert.equal(say('03', key, 4600), undefined);
  for (const key of ['riichi','dora','win','yakuman']) assert(say('02', key, 4650));
  assert.equal(say('01', 'idle', 9200), undefined);
  assert.notEqual(say('01', 'idle', 9350), first);
});
