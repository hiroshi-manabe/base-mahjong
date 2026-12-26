import { homeHelp } from '../../display.js';
import { icon } from '../../icons.js';
import { matchControls } from '../room.js';
import { escape, lengths } from '../../table.js';
import { tile } from '../../tiles.js';
import { game } from '../catalog.js';
import { modeLinks } from '../mode-links.js';
import { avatar, character } from '../content.js';
import { randomChoice } from '../profile.js';
import { seatPositions } from '../seating.js';
import { themeButtons } from '../themes.js';
import { title, setup, book as gallery, roomTitle, rooms, seatLabel, toolbar, footer, caption, image } from './common.js';

function primary(cmd, label) {
  return `<button class="salon-gold" data-cmd="${cmd}"><span>${label}</span><b aria-hidden="true">→</b></button>`;
}

export function titleHTML(resume, prefs) {
  const themes = themeButtons(prefs);
  return `<div class="base-home">${toolbar('base-bar')}
    <section class="home-content">
      <div class="base-emblem" aria-hidden="true">${(title.emblem || ['s1','z7','p1']).map(code => tile(code)).join('')}</div>
      <div class="title-wordmark"><h1>${escape(game.title)}</h1><p>${escape(title.subtitle || '四人打ちリーチ麻雀')}</p></div>
      <div class="home-actions">${resume !== null ? primary('resume','つづきから') +
        `<p>${escape(resume)}</p><button class="fresh" data-cmd="choose">${icon('users')} 新しくフリー対局</button>` : primary('choose','フリー対局')}
        ${title.quick ? `<button class="fresh" data-cmd="quick" data-format="${title.quick}">${icon('circle-play')} すぐ打つ・${lengths[title.quick]}</button>` : ''}
        ${modeLinks('title')}
      </div>
      ${themes ? `<section class="home-themes"><h2>卓のテーマ</h2>${themes}</section>` : ''}
    </section>
    ${footer({ bookLink: true })}${homeHelp()}</div>`;
}
const numberOnFace = person => game.art?.numbered && person && person.name === person.id;

export function lineupHTML(seats, playerName) {
  const sanma = seats.length === 3;
  return seatPositions(seats).map((position, i) => {
    const person = character(seats[i]);
    const numbered = (i === 0 || sanma) && numberOnFace(person);
    const label = person ? escape(i === 0 || sanma ? person.name : person.name + ' ' + person.style) : 'ランダム';
    return `<button data-pick="${i}" aria-label="${position}${i === 0 && playerName ? '　' + escape(playerName) : ''}　${i === 0 ? 'アバター ' : ''}${label}を変更">
      ${seatLabel(position,i,playerName)}${person ? avatar(person.id) : `<i>${icon('shuffle')}</i>`}
      <strong>${numbered ? (i === 0 ? 'アバター' : 'CPU') : person ? caption(person, setup, i === 0) : 'ランダム'}</strong>
      <small>${i === 0 && !numbered ? 'アバター' : '変更'} ${icon('chevron-right')}</small></button>`;
  }).join('');
}
export function selectionHTML(rules, seats, playerName) {
  return `<div class="base-home">${toolbar('base-bar', true)}
    <section class="free-room">${roomTitle(rules)}
      <fieldset><legend>対局形式</legend><div class="base-rooms">${rooms(rules).map(([key, span, code]) =>
        `<label><input type="radio" name="length" value="${key}" aria-label="${lengths[key]}" ${rules.length === key ? 'checked' : ''}>
          <span class="room-art">${setup.images?.[key] ? `<img src="${image(setup.images[key])}" alt="">` : tile(code)}</span><strong>${lengths[key]}</strong><small>${span}</small></label>`
      ).join('')}</div></fieldset>
      <div class="room-options">${matchControls(rules)}</div>
      <div class="room-heading"><h2>対局者</h2><div><button data-randomize>相手をランダムに戻す</button><button data-shuffle title="対戦相手${seats.length-1}人を抽選" aria-label="対戦相手${seats.length-1}人をシャッフル">${icon('shuffle')}シャッフル</button></div></div>
      <div class="base-seats" data-lineup>${lineupHTML(seats, playerName)}</div>
      <p class="seat-tip">${rules.sanma ? '起家とランダムの席は抽選です。CPUの打ち方は共通です。' : 'ランダムの席は対局開始時に決まります。起家は抽選です。'}</p>
      ${primary('sit','対局開始')}
    </section></div>`;
}

export const book = {
  panelClass: 'base-gallery',
  artClass: 'gallery-print',
  confirmClass: 'btn gold-btn',
  caption: (person, isAvatar) => isAvatar && numberOnFace(person) ? '' : `<span>${caption(person, gallery, isAvatar)}</span>`,
  randomProfile: (isAvatar, opponents) => `<div class="picker-profile" aria-live="polite">
      <div class="base-profile random-profile">${icon('shuffle')}<p>${randomChoice(isAvatar, opponents)}</p></div></div>`,
  inlineStats: true,
  // Reserve the profile height when showing a wide illustration.
  reserveCard: true,
  panel({ nav, card, art, menu, audition, stats }) {
    return `${nav}
      <div class="picker-profile" aria-live="polite">${card}${art}</div>
      ${menu || stats ? `<div class="gallery-links">${menu}${audition}${stats}</div>` : ''}`;
  },
  compactProfile(card, stats, sanma) {
    return `<div class="picker-profile" aria-live="polite">${card}</div>
      <p>${sanma ? '三人打ちのCPUは共通です。' : 'グラフはCPUの傾向です。'}${stats}</p>`;
  },
  layout({ gallery, isAvatar, avatarHint, seatName, list, random, detail, confirm }) {
    return `<div class="base-picker"${isAvatar ? ' data-avatar' : ''}>
      ${gallery ? '' : `<div class="picker-head">${avatarHint || `<strong>${seatName}の対局者</strong>`}${random}</div>`}
      <div class="choices">${list}</div>
      ${detail}${confirm}
    </div>`;
  },
};
