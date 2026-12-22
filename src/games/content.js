import { gameId, moon } from './catalog.js';
import { playersFor, seating } from './players.js';

// Load only the current game's illustrations and lines. In particular,
// the inline numbered artwork isn't part of the moonlit table.
const art = moon ? await import('./tsukikage/art.js') : await import('./base/art.js');
export const { avatar, character, illustration, poses, prepareArt, standing } = art;
export const roster = playersFor(gameId);
export const { validSeats, drawSeats } = seating(roster);
