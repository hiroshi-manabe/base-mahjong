// Write a UTF-8 template to stdout so a game can keep its own copy.
import { builtins, messages, translations } from '../src/i18n/catalog.js';

const tag = process.argv[2] ?? 'en';
if (tag !== 'ja' && !builtins.includes(tag)) {
  console.error('Choose one of ' + ['ja',...builtins].join(', '));
  process.exitCode = 1;
} else {
  const pack = tag === 'ja'
    ? Object.fromEntries(Object.keys(translations).map(key => [key,key])) : messages(tag);
  console.log(JSON.stringify(pack,null,2));
}
