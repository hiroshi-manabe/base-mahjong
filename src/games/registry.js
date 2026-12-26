// Node entry for tests and offline tools. Vite replaces this module with a
// small catalogue and one lazy import per game, with no filesystem access.
import { readGames } from '../../scripts/game-files.mjs';
export const { games } = readGames(process.env.BM_TEST_GAMES === '1');
export const loadGame = id => games[id];
