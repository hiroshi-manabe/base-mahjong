import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Keys become filenames and HTML selectors. Keep the generated files
// distinct on both case-sensitive and case-insensitive file systems.
export const presets = JSON.parse(readFileSync(new URL('presets.json', import.meta.url)));
const reserved = new Set(['all', 'codes', 'live', 'metrics', 'scene', 'sprites']);
assert(Array.isArray(presets) && presets.length, 'No camera presets');
for (const p of presets) {
  assert(typeof p.key === 'string' && /^[A-Za-z0-9]+$/.test(p.key), 'Invalid preset key');
  const key = p.key.toLowerCase();
  assert(!reserved.has(key), 'Reserved or duplicate preset key ' + p.key);
  reserved.add(key);
  assert(typeof p.label === 'string' && p.label.trim(), 'Missing label for ' + p.key);
  assert(Number.isInteger(p.scoreShift), 'Expected a whole-pixel score shift for ' + p.key);
  assert(Number.isFinite(p.pitch) && p.pitch >= 0 && p.pitch < 90, 'Invalid camera angle for ' + p.key);
  for (const field of ['focal', 'side', 'farGap', 'opponentWidth', 'riverWidth']) {
    if ((field === 'opponentWidth' || field === 'riverWidth') && !(field in p)) continue;
    assert(Number.isFinite(p[field]) && p[field] > 0, 'Invalid ' + field + ' for ' + p.key);
  }
}
