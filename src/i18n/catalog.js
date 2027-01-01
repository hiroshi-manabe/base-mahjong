// This table is read by Vite and the language pack exporter, never by the engine.
import common from './common.js';
import table from './table.js';
import results from './results.js';
import guide from './guide.js';
import yaku from './yaku.js';
import records from './records.js';

export const translations = { ...records, ...guide, ...results, ...table, ...common, ...yaku };
export const builtins = ['en', 'zh-Hans', 'zh-Hant', 'ko'];
export function messages(tag) {
  const index = builtins.indexOf(tag);
  if (index < 0) return {};
  return Object.fromEntries(Object.entries(translations).map(([key, row]) => [key, row[index]]));
}
