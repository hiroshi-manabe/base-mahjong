import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { seating } from '../src/games/players.js';
import { roster } from '../src/games/base/roster.js';

const { validSeats, drawSeats } = seating(roster);

test('each numbered player has a separate standing illustration', () => {
  const images = new Set();
  for (const { id } of roster) {
    const image = readFileSync(`public/art/base/${id}-standing.webp`);
    assert.equal(image.toString('ascii', 8, 12), 'WEBP', id);
    assert.equal(image.readUInt32LE(4) + 8, image.length, id);
    images.add(createHash('sha256').update(image).digest('hex'));
  }
  assert.equal(images.size, 16);
});

test('free play reserves all fixed seats before sampling without replacement', () => {
  assert.deepEqual(validSeats(null), ['01', null, null, null]);
  assert.deepEqual(validSeats(['01', '01', 14, '17']), ['01', null, null, null]);
  assert.deepEqual(drawSeats([null, '01', null, '02'], () => 0), ['03', '01', '04', '02']);
  for (const { id } of roster) {
    for (const r of [0, 0.5, 0.999999]) {
      const picks = [null, null, id, null];
      const seats = drawSeats(picks, () => r);
      assert.equal(new Set(seats).size, 4);
      assert.equal(seats[2], id);
      assert.equal(picks[0], null);
      assert.ok(seats.every(id => roster.some(player => player.id === id)));
    }
  }
});
