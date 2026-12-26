// This module is imported only by the compiled scenario, never by the
// match worker or the shared title. A game can supply its own page renderer.
import { storyMode } from './story-runner.js';
import { renderStory, storyEffects } from './story-view.js';

export function defineStory(program, options = {}) {
  return storyMode(program, { render:renderStory, ...options, effects:storyEffects });
}
