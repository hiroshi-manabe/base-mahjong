import { musicSelection } from '../score-music.js';

// Tsukikage's own selections and mix. Identical historical recordings are
// served from the same file on disk, with independent settings and caches.
export const legacyMusicCache = null;
export const defaultTrack = 'oboro';
export const musicCache = 'base-mahjong-tsukikage-music-v1';
export const tracks = {
  oboro: { file: 'music/table.mp3', bytes: 3389857, gain: 0.30, label: 'Oboro',
    preview: { file: 'base/table-preview.mp3', bytes: 97244 } },
  shizima: { file: 'tsukikage/shizima.mp3', bytes: 2377350, gain: 0.38, label: 'Shizima',
    preview: { file: 'tsukikage/shizima-preview.mp3', bytes: 97244 } },
  sakuya: { file: 'tsukikage/sakuya3.mp3', bytes: 2373589, gain: 0.32, label: 'Sakuya3',
    preview: { file: 'tsukikage/sakuya3-preview.mp3', bytes: 97244 } },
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
