import { moon } from './catalog.js';
import * as base from './base/music.js';
import * as tsukikage from './tsukikage/music.js';
export { sceneNames } from './score-music.js';
export const {
  clips, loops, tracks, musicCache, legacyMusicCache, defaultTrack, suite, title,
  pickup, sceneChoice, trackForScene,
} = moon ? tsukikage : base;
