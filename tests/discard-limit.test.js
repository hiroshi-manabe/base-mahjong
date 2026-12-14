import assert from 'node:assert/strict';
import test from 'node:test';

test('four-player turn order allows at most 27 discards including claimed tiles', () => {
  // Relax tile availability and allow every other seat to pon. A chi can
  // never do better, and a kan consumes at least as much of the live wall.
  // Each base-five digit counts the calls remaining for one seat.
  const memo = new Map();
  function most(draws, last, calls) {
    if (!draws) return 0; // no calls on the final discard
    const key = (draws * 4 + last) * 625 + calls;
    if (memo.has(key)) return memo.get(key);
    const next = (last + 1) % 4;
    let best = Number(next === 0) + most(draws - 1, next, calls);
    for (let seat = 0; seat < 4; seat++) {
      const unit = 5 ** seat;
      if (seat === last || Math.floor(calls / unit) % 5 === 0) continue;
      best = Math.max(best, Number(seat === 0) + most(draws, seat, calls - unit));
    }
    memo.set(key, best);
    return best;
  }
  const full = 5 ** 4 - 1;
  const totals = [0, 1, 2, 3].map(dealer => Number(dealer === 0) + most(69, dealer, full));
  assert.equal(totals[0], 27);
  assert.equal(Math.max(...totals), 27);
});
