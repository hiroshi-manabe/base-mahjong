import { roster as base } from './base/roster.js';
import { roster as tsukikage } from './tsukikage/roster.js';

// Shared with the worker. Resolve names and CPU settings from the selected
// game's roster, never from arbitrary profile data in a checkpoint.
export function playersFor(id) {
  return id === 'tsukikage' ? tsukikage : base;
}

export const positions = ['あなた', '下家', '対面', '上家'];

export function seating(roster) {
  const ids = roster.map(player => player.id);
  function validSeats(saved) {
    if (!Array.isArray(saved) || saved.length !== positions.length) return [ids[0], null, null, null];
    return positions.map((_, i) => ids.includes(saved[i]) && saved.indexOf(saved[i]) === i ? saved[i] : null);
  }

  // Reserve every fixed pick, including those after a random slot.
  function drawSeats(saved, random = Math.random) {
    const fixed = validSeats(saved);
    const pool = ids.filter(id => !fixed.includes(id));
    return fixed.map(id => id || pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  return { validSeats, drawSeats };
}
