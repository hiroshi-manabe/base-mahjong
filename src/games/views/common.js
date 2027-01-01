import { t } from '../../i18n/index.js';
import { orientationButton } from '../../display.js';
import { icon } from '../../icons.js';
import { escape } from '../../table.js';
import { supportsFormat } from '../formats.js';
import { game, gameLinks, languageMenu } from '../catalog.js';
import { cssURL } from '../css-url.js';

export const { title = {}, setup = {}, book = {} } = game.screens || {};
export const template = spec => spec.template || game.design || 'classic';
export const image = path => escape(import.meta.env.BASE_URL + path);
export const backdrop = path => path ? escape(cssURL(path)) : 'none';
export const caption = (person, spec, isAvatar = false) => escape(!isAvatar && spec.caption === 'style' ? person.style || person.name : person.name);
export function seatLabel(position, index, playerName) {
  if (index !== 0 || !playerName) return `<span>${position}</span>`;
  return `<span class="player-alias" dir="auto" data-font="name" title="${escape(playerName)}">${escape(playerName)}</span>`;
}

export const supportsSanma = supportsFormat(game, true);
export const supportsYonma = supportsFormat(game, false);

export function roomTitle({ sanma }) {
  const heading = `<h1>${t('フリー対局')}</h1>`;
  if (!supportsSanma || !supportsYonma) return heading;
  return `<div class="room-title">${heading}
    <div class="player-count" role="radiogroup" aria-label="${t('対局人数')}">
      <label><input type="radio" name="players" value="4" ${!sanma ? 'checked' : ''}>${t('四人打ち')}</label>
      <label><input type="radio" name="players" value="3" ${sanma ? 'checked' : ''}>${t('三人打ち')}</label>
    </div></div>`;
}

export const rooms = ({ sanma }) => [
  ['single',t('一局限り'),'p1'], ['east',sanma ? t('基本三局') : t('基本四局'),'z1'], ['south',sanma ? t('基本六局') : t('基本八局'),'z2'],
];

export function toolbarTools(language = false) {
  return `<div>${language ? languageMenu() : ''}${orientationButton()}<button data-icon-button data-cmd="mute"></button>
    <button data-icon-button data-cmd="settings" aria-label="${t('環境設定')}" title="${t('環境設定')}">${icon('settings')}</button></div>`;
}

export function toolbar(cls, back = false) {
  return `<header class="${cls}">${back
    ? `<button data-cmd="title">${icon('door-open')}${t('タイトルへ')}</button>` : gameLinks()}
    ${toolbarTools(!back)}</header>`;
}

export function footer({ bookLink }) {
  return `<footer><nav><button data-cmd="help">${icon('circle-help')}${t('遊び方')}</button>
      <button data-cmd="yaku">${icon('book-open')}${t('役一覧')}</button>
      ${bookLink ? `<button data-guest-book>${icon('users')}${escape(game.rosterTitle)}</button>` : ''}
      <button data-cmd="stats">${icon('history')}${t('成績')}</button>
      ${game.replay?.enabled ? `<button data-cmd="replay">${icon('circle-play')}${t('牌譜')}</button>` : ''}
    </nav><button data-cmd="credits">${t('クレジット')}</button></footer>`;
}
