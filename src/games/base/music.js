import { musicSelection } from '../score-music.js';

// Base uses the recordings previously selected for Tsukikage. This manifest lists
// their paths, mix levels and excerpt boundaries. See third_party/music.md.
export const legacyMusicCache = 'tsukikage-music-v1';
export const defaultTrack = 'japanese';
export const musicCache = 'base-mahjong-base-music-v1';
export const tracks = {
  japanese: { file: 'music/table.mp3', bytes: 3389857, gain: 0.30, label: 'Oboro',
    preview: { file: 'base/table-preview.mp3', bytes: 97244 } },
  lounge: { file: 'music/lounge.mp3', bytes: 4308591, gain: 0.74, label: 'Airport Lounge',
    preview: { file: 'base/lounge-preview.mp3', bytes: 97244 } },
};
export const title = { file: 'scenes/title-v1.mp3', bytes: 469080 };
export const suite = { file: 'scenes/suite-v2.mp3', bytes: 1464912 };
// Offsets and durations in seconds, gain, and display name.
export const loops = {
  title:    [0, null, 0.42, 'Shizima3'],
  riichi:   [0, 30, 0.39, 'Amenoshita3 A'],
  chase:    [30, 30, 0.35, 'Amenoshita3 B'],
  lastHand: [60.20, 64 * 60 / 85, 0.33, 'Oboro2'],
};
export const clips = {
  win:   [105.60, 2.78, 0.76, 'Oboro2・琴'],
  lose:  [108.60, 2.70, 0.40, 'Shizima3・余韻'],
  limit: [113.61, 3.30, 0.44, 'Win2・短奏'],
  first: [111.60, 5.35, 0.45, 'Win2・全奏'],
  end:   [117.20, 4.05, 0.48, 'Shizima3・終奏'],
  draw:  [121.40, 0.50, 0.33, 'Shizima3・一音'],
};

export const pickup = key => key === 'lastHand' ? 20.58 : 0;
export const { sceneChoice, trackForScene } = musicSelection({ clips, loops, tracks });
