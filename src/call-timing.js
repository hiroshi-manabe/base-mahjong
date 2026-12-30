import { standardDwell } from './discard-motion.js';

function isMeld(type) {
  return type === 'chi' || type === 'pon' || type === 'kan';
}

// CPU thinking overlaps the throw. Count time already spent on the table
// (a pass decision, a withdrawing hand or a riichi stick) toward this pause.
export function callDelay(previous, event, dwell, brief, landedAt, now) {
  if (brief || dwell < standardDwell || landedAt == null || !event.player || !isMeld(event.type)) return 0;
  if (!['discard', 'riichi'].includes(previous?.type) || previous.player === event.player) return 0;
  const minimum = dwell > standardDwell ? 280 : 180;
  return Math.max(0, Math.ceil(landedAt + minimum - now));
}

// Use the same beat for the seal and the optional hand. A custom seal may
// shorten the gesture, but holding the seal longer needn't slow the hand.
export function callTiming(type, dwell, brief, customMs) {
  if (type === 'riichi') return { duration: brief ? 300 : 600 };
  if (brief) return { duration: type === 'kan' ? 270 : 220 };
  if (!isMeld(type)) return { duration: 360 }; // North extraction
  if (dwell < standardDwell) {
    return { duration: type === 'kan' ? 450 : 360, handMs: Math.min(350, customMs ?? 350) };
  }
  const duration = (dwell > standardDwell ? 600 : 500) + (type === 'kan' ? 100 : 0);
  return { duration, handMs: Math.min(duration, customMs ?? duration) };
}
