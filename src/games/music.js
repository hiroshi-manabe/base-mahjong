import { game } from './catalog.js';
import { musicFor } from './score-music.js';
export { sceneNames } from './score-music.js';
export const {
  clips, loops, tracks, musicCache, legacyMusicCache, defaultTrack, suite, title,
  pickup, sceneChoice, trackForScene,
} = musicFor(game);
