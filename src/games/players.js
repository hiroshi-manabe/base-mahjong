import { lineups } from './lineups.js';

// Shared with the worker. Resolve names and CPU settings from the selected
// game's roster, never from arbitrary profile data in a checkpoint.
export function playersFor(id) {
  if (!Object.hasOwn(lineups, id)) throw Error('Invalid game or lineup');
  return lineups[id];
}

// Include locked opponents in CPU studies, but never a human-only avatar.
export function cpuPlayersFor(id) {
  return playersFor(id).filter(person => !person.avatarOnly);
}

export { positions, seating } from './seating.js';
