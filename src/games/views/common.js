import { orientationButton } from '../../display.js';
import { icon } from '../../icons.js';
import { escape } from '../../table.js';
import { game, gameLinks } from '../catalog.js';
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

export const rooms = [
  ['single','一局限り','p1'], ['east','基本四局','z1'], ['south','基本八局','z2'],
];

export function toolbar(cls, back = false) {
  return `<header class="${cls}">${back
    ? `<button data-cmd="title">${icon('door-open')}タイトルへ</button>` : gameLinks()}
    <div>${orientationButton()}<button data-icon-button data-cmd="mute"></button>
      <button data-icon-button data-cmd="settings" aria-label="環境設定" title="環境設定">${icon('settings')}</button>
    </div></header>`;
}

export function footer({ bookLink }) {
  return `<footer><nav><button data-cmd="help">${icon('circle-help')}遊び方</button>
      <button data-cmd="yaku">${icon('book-open')}役一覧</button>
      ${bookLink ? `<button data-guest-book>${icon('users')}${escape(game.rosterTitle)}</button>` : ''}
      <button data-cmd="stats">${icon('history')}成績</button>
    </nav><button data-cmd="credits">クレジット</button></footer>`;
}
