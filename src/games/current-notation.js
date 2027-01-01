import { game } from './catalog.js';
import { notationFor } from './notation.js';

import { t, locale } from '../i18n/index.js';
const japanese = notationFor(game);
const yaku = label => label.split('・').map(part => {
  const match = /^(.*?)([0-9]+)$/.exec(part);
  return match ? t(match[1])+' '+match[2] : t(part);
}).join(' · ');
export const notation = locale === 'ja' ? japanese : { term:t, text:t, characters:t, yaku };
