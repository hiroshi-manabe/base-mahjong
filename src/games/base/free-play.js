import { roster } from './roster.js';

const ids = roster.map(player => player.id);
export const positions = ['あなた', '下家', '対面', '上家'];
export function validSeats(saved) {
  if (!Array.isArray(saved) || saved.length !== positions.length) return ['01', null, null, null];
  return positions.map((_, i) => ids.includes(saved[i]) && saved.indexOf(saved[i]) === i ? saved[i] : null);
}

// Reserve fixed picks before drawing, including any seats after a random slot.
export function drawSeats(saved, random = Math.random) {
  const fixed = validSeats(saved);
  const pool = ids.filter(id => !fixed.includes(id));
  return fixed.map(id => id || pool.splice(Math.floor(random() * pool.length), 1)[0]);
}
