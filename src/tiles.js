import { t, locale } from './i18n/index.js';
import { notation } from './games/current-notation.js';
import { escape } from './html.js';
import './tile-surfaces.js';
import './tiles.css';
import { bonusCount } from './dora.js';

const doraName = escape(notation.yaku('ドラ'));
const numbers = '〇一二三四五六七八九';
const suits = { m: '萬', p: '筒', s: '索' };
const honors = ['東', '南', '西', '北', '白', '發', '中'];
const sizes = new Set(['hand', 'river', 'indicator', 'mini', 'back']);
const validCode = /^(?:[mps][0-9]|z[1-7])$/;

/** Get a localized label for a Majiang tile, including a red five or a concealed tile. */
export function tileName(code) {
  const value = String(code ?? '').slice(0, 2);
  if (!validCode.test(value)) return t('伏せ牌');
  const [suit, rank] = value;
  if (suit === 'z') return t(honors[Number(rank) - 1]);
  return `${rank === '0' ? t('赤五') : locale === 'ja' ? numbers[Number(rank)] : rank}${t(suits[suit])}`;
}

// The original games need no extra DOM per tile. A theme can also be
// enabled midway through a hand, after the rack has been drawn.
let coating = '';
export function enableTileCoating() {
  if (coating) return;
  coating = '<i class="mj-tile__material" aria-hidden="true"></i>';
  for (const plane of document.querySelectorAll('.mj-tile__face, .mj-tile--back > .tile-solid'))
    plane.insertAdjacentHTML('afterbegin', coating);
}

const engraving = value => `<svg class="mj-tile__ink" viewBox="0 0 120 160" aria-hidden="true" focusable="false"><use href="#${value}"></use></svg>`;
let whiteMarked = false;

// A Japanese white dragon has no ink layer. Only create one when the
// current set explicitly supplies it, including on already dealt tiles.
export function setWhiteMark(enabled) {
  if (whiteMarked === enabled) return;
  whiteMarked = enabled;
  for (const face of document.querySelectorAll('.mj-tile[data-face="z5"] > .mj-tile__face')) {
    if (enabled) face.insertAdjacentHTML('beforeend', engraving('z5'));
    else face.querySelector('.mj-tile__ink')?.remove();
  }
}

/** Return an inert tile. Place the tile inside a button when it is actionable. */
export function tile(code, { size = 'hand', sideways = false, onTable = false, called = false, bonuses, classes = '' } = {}) {
  if (size === 'back') {
    // A standing tile has a narrow ivory crown and a bamboo back facing the
    // centre of the table. Its player's face is never sent to this renderer.
    return `<span class="mj-tile mj-tile--back" role="img" aria-label="${t('伏せ牌')}"><i class="tile-crown"></i><i class="tile-solid">` + coating + '</i></span>';
  }
  const value = String(code ?? '').slice(0, 2);
  const back = !validCode.test(value);
  const classNames = ['mj-tile', `mj-tile--${sizes.has(size) ? size : 'hand'}`];
  // Only visible bonus faces opt in. A hidden kan end reveals nothing.
  const count = bonuses && !back ? bonusCount(value, bonuses) : 0;
  if (count) classNames.push('hand-dora');
  if (count > 1) classNames.push('multi-dora');
  if (sideways) classNames.push('mj-tile--sideways');
  if (called) classNames.push('called-discard');
  if (back) classNames.push('mj-tile--hidden');
  for (const name of String(classes).split(/\s+/)) {
    if (/^[a-zA-Z0-9_-]+$/.test(name)) classNames.push(name);
  }
  const face = back || (value === 'z5' && !whiteMarked) ? '' : engraving(value);
  const cap = onTable ? '<i class="river-cap" aria-hidden="true"></i>' : '';
  const label = tileName(value) + (count ? '、' + doraName + count : '') + (called ? t('、鳴かれた牌') : '');
  return `<span class="${classNames.join(' ')}" role="img" aria-label="${label}"${back ? '' : ` data-face="${value}"`}>${cap}<span class="mj-tile__face">${coating}${face}</span></span>`;
}
