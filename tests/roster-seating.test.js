import assert from 'node:assert/strict';
import test from 'node:test';
import { seating } from '../src/games/players.js';
import { seatPositions, tableSeat, validLineup } from '../src/games/seating.js';

test('only a three-player roster remaps IDs to the left edge', () => {
  const edges = roster => [0, 1, 2, 3].map(id => tableSeat(roster, id));
  assert.deepEqual(edges(undefined), [0, 1, 2, 3]);
  assert.deepEqual(edges(Array(4)), [0, 1, 2, 3]);
  assert.deepEqual([0, 1, 2].map(id => tableSeat(Array(3), id)), [0, 1, 3]);
});

const both = { visibility: 'visible', playable: true, opponent: true };
const cpu = { ...both, playable: false };
const human = { ...both, opponent: false };
const randomSeats = Object.freeze([null, null, null, null]);
const roster = roles => Object.keys(roles).map(id => ({ id }));
const setup = roles => seating(roster(roles), id => roles[id]);

test('saved picks and random draws exclude hidden, silhouetted and role-ineligible players', () => {
  const roles = {
    secret: { ...both, visibility: 'hidden' },
    locked: { ...both, visibility: 'silhouette' },
    guest: { ...cpu, opponent: false },
    a: cpu, me: human, b: both, c: cpu, d: cpu,
  };
  const { validSeats, drawSeats, canPick } = setup(roles);
  assert.deepEqual(validSeats(null), ['me', null, null, null]);
  assert.deepEqual(validSeats(['a', 'a', 'b', 'b']), [null, 'a', 'b', null]);
  const saved = Object.freeze(['secret', 'a', 'locked', 'me']);
  assert.deepEqual(validSeats(saved), [null, 'a', null, null]);
  assert.deepEqual(drawSeats(saved, () => 0), ['me', 'a', 'b', 'c']);
  assert.deepEqual(drawSeats(saved, () => 0.99), ['b', 'a', 'd', 'c']);
  for (const id of ['secret', 'locked', 'guest', 'unknown', undefined]) {
    for (const seat of [0, 1, 2, 3]) assert.equal(canPick(id, seat, randomSeats), false);
  }
  roles.secret = both;
  assert.deepEqual(drawSeats(saved, () => 0), ['secret', 'a', 'secret', 'b']);
});

test('only CPU seats swap, including when the avatar has the same ID as an opponent', () => {
  const { canPick, pickSeat } = setup({ me: human, a: both, b: cpu, c: both, d: cpu });
  const fixed = Object.freeze(['me', 'a', 'b', 'c']);
  const shared = pickSeat('a', 0, fixed);
  assert.deepEqual(shared, ['a', 'a', 'b', 'c']);
  assert.deepEqual(pickSeat('a', 2, shared), ['a', 'b', 'a', 'c']);
  assert.deepEqual(pickSeat('c', 0, shared), ['c', 'a', 'b', 'c']);
  assert.deepEqual(pickSeat(null, 1, shared), ['a', null, 'b', 'c']);
  assert.deepEqual(pickSeat(null, 0, shared), [null, 'a', 'b', 'c']);
  assert.deepEqual(pickSeat('a', 2, ['a', 'c', 'b', null]), ['a', 'c', 'a', null]);
  assert.equal(canPick('me', 1, fixed), false);
  assert.equal(canPick('b', 0, fixed), false);
  assert.equal(canPick('b', 3, fixed), true);
  assert.equal(canPick(null, 0, fixed), true);
  assert.equal(canPick('a', 0, ['c', 'a', 'b', null]), true);
  assert.equal(canPick('a', 0, [null, 'a', 'b', null]), true);
  assert.equal(canPick(null, 0, ['me', 'b', 'b', null]), false);
  assert.equal(canPick(null, 0, []), false);
  assert.equal(canPick(null, 4, fixed), false);
});

test('three eligible CPU characters suffice even when one is also the only avatar', () => {
  const { validSeats, drawSeats, canPick } = setup({ a: both, b: cpu, c: cpu });
  assert.deepEqual(validSeats(null), ['a', null, null, null]);
  assert.deepEqual(validSeats(['a', null, 'b', 'c']), ['a', null, 'b', 'c']);
  assert.equal(canPick('a', 0, randomSeats), true);
  assert.equal(canPick(null, 0, randomSeats), true);
  for (const r of [0, 0.5, 0.999]) {
    const [self, ...others] = drawSeats(randomSeats, () => r);
    assert.equal(self, 'a');
    assert.deepEqual(others.sort(), ['a', 'b', 'c']);
  }
});

test('fixed opponents do not change the pool of random avatars', () => {
  const { validSeats, drawSeats, canPick } = setup({ a: both, b: both, c: cpu, d: cpu });
  const saved = [null, 'b', 'a', 'd'];
  assert.deepEqual(validSeats(saved), saved);
  assert.equal(canPick('a', 2, [null, 'b', null, 'd']), true);
  assert.deepEqual(drawSeats(saved, () => 0), ['a', 'b', 'a', 'd']);
  assert.deepEqual(drawSeats(saved, () => .99), ['b', 'b', 'a', 'd']);
});

test('an incomplete roster cannot start a match or accept a random pick', () => {
  for (const roles of [
    { a: cpu, b: cpu, c: cpu, d: cpu },
    { a: both, b: human, c: cpu, d: { ...both, visibility: 'hidden' } },
    { a: human, b: human, c: cpu, d: cpu },
  ]) {
    const { drawSeats, canPick } = setup(roles);
    assert.equal(canPick(null, 0, randomSeats), false);
    assert.equal(canPick('a', 0, randomSeats), false);
    assert.throws(() => drawSeats(randomSeats), /No eligible lineup/);
  }
});

test('completed lineups have four IDs but only the CPU IDs must differ', () => {
  assert(validLineup(['a', 'b', 'a', 'c']));
  assert(validLineup(['d', 'a', 'b', 'c']));
  for (const ids of [[], null, ['a','b','c'], ['a','b','b','c'], ['a','b','c','b'],
    [null,'a','b','c'], ['a',,'b','c'], ['a','b','c','']]) assert.equal(validLineup(ids),false);
});

test('sanma has two distinct opponents and keeps the left seat independent of the avatar', () => {
  const { validSeats, drawSeats, canPick, pickSeat } = setup({ me: human, a: both, b: cpu, c: { ...cpu, visibility: 'hidden' } });
  const initial = validSeats(null, 3);
  assert.deepEqual(initial, ['me', null, null]);
  assert.deepEqual(seatPositions(initial), ['あなた', '下家', '上家']);
  assert.deepEqual(validSeats(['a','a','b']), ['me',null,null,null]);
  assert.deepEqual(validSeats(['a','a','b','c'], 3), initial);
  assert.deepEqual(validSeats(['a','a','a'], 3), ['a','a',null]);
  assert.deepEqual(validSeats(['me','me','c'], 3), initial);
  const fixed = drawSeats(['a',null,'a'], () => 0);
  assert.deepEqual(fixed, ['a','b','a']);
  assert.deepEqual(pickSeat('a', 1, fixed), ['a','a','b']);
  assert.equal(canPick('b', 3, fixed), false);
  assert.equal(canPick('me', 1, fixed), false);
  assert.equal(canPick('a', 0, randomSeats), false);
  assert.equal(validLineup(fixed), false);
  const lookup = id => ['me','a','b'].includes(id) && { avatarOnly:id === 'me' };
  assert(validLineup(fixed, lookup, 3));
  for (const lineup of [['me','b','b'], ['a','me','b'], ['me','a','missing'], ['me',,'a'], ['a','a','b','c']])
    assert.equal(validLineup(lineup, lookup, 3), false);
});

test('unrestricted mode lineups preserve roster order and consume one draw per random seat', () => {
  const roles = { a: both, b: both, c: both, d: both, e: both, f: both };
  for (const { drawSeats } of [seating(roster(roles)), setup(roles)]) {
    const rolls = [0.5, 0.99, 0];
    assert.deepEqual(drawSeats([null, null, 'b', null], () => rolls.shift()), ['d', 'f', 'b', 'a']);
    assert.equal(rolls.length, 0);
  }
});
