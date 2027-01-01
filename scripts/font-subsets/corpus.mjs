import { builtins } from '../../src/i18n/catalog.js';
import common from '../../src/i18n/common.js';
import table from '../../src/i18n/table.js';
import results from '../../src/i18n/results.js';
import yaku from '../../src/i18n/yaku.js';
import { characterChoices } from '../../src/games/notation.js';

// Include composed labels and the previous score lettering outside the
// dictionaries. User-entered names, game scripts and saved hands are never inputs.
const latin = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+.,!-−·×‹›';
const text = Object.fromEntries(['ja', ...builtins].map(tag => [tag, latin]));
for (const dictionary of [common, table, results, yaku]) {
  for (const [key, translations] of Object.entries(dictionary)) {
    text.ja += key;
    builtins.forEach((tag, i) => { text[tag] += translations[i]; });
  }
}
text.ja += '月影〇一二三四五六七八九ガヂヅホボ勝吃告引挑栄知負梅';
text.ja += Object.values(characterChoices).flat().join('');
for (const tag of ['zh-Hans', 'zh-Hant']) text[tag] += '一二三四';
// Kaisei lacks the spelling used in 断么九. Japanese also uses the TC face.
text.ja = text.ja.replaceAll('么', '');
text['zh-Hant'] += '么';
for (const tag in text) text[tag] = text[tag].replace(/\{\w+\}|[0-9]/g, '');
text.digits = '0123456789';
console.log(JSON.stringify(text));
