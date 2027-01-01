import { t } from '../../i18n/index.js';
import { homeHelp } from '../../display.js';
import { icon } from '../../icons.js';
import { matchControls } from '../room.js';
import { escape, lengths } from '../../table.js';
import { tile } from '../../tiles.js';
import { game } from '../catalog.js';
import { modeLinks } from '../mode-links.js';
import { avatar, character } from '../content.js';
import { opponentProfile, randomChoice } from '../profile.js';
import { sharedStrategy, supportsFormat } from '../formats.js';
import { seatPositions } from '../seating.js';
import { themeButtons } from '../themes.js';
import { title, setup, book as gallery, roomTitle, rooms, seatLabel, toolbar, footer, caption, image } from './common.js';

function primary(cmd, label) {
  return `<button class="salon-gold" data-cmd="${cmd}"><span>${label}</span><b aria-hidden="true">→</b></button>`;
}

export function titleHTML(resume, prefs) {
  const themes = themeButtons(prefs);
  const formats = [supportsFormat(game, false) && t('四人打ち'), supportsFormat(game, true) && t('三人打ち')].filter(Boolean);
  return `<div class="base-home">${toolbar('base-bar')}
    <section class="home-content">
      <div class="base-emblem" aria-hidden="true">${(title.emblem || ['s1','z7','p1']).map(code => tile(code)).join('')}</div>
      <div class="title-wordmark"><h1>${escape(game.title)}</h1><p>${escape(title.subtitle || formats.join('・') + t('リーチ麻雀'))}</p></div>
      <div class="home-actions">${resume !== null ? primary('resume',t('つづきから')) +
        `<p>${escape(resume)}</p><button class="fresh" data-cmd="choose">${icon('users')} ${t('新しくフリー対局')}</button>` : primary('choose',t('フリー対局'))}
        ${title.quick ? `<button class="fresh" data-cmd="quick" data-format="${title.quick}">${icon('circle-play')} ${t('すぐ打つ・')}${lengths[title.quick]}</button>` : ''}
        ${modeLinks('title')}
      </div>
      ${themes ? `<section class="home-themes"><h2>${t('卓のテーマ')}</h2>${themes}</section>` : ''}
    </section>
    ${footer({ bookLink: true })}${homeHelp()}</div>`;
}
const numberOnFace = person => game.art?.numbered && person && person.name === person.id;

export function lineupHTML(seats, playerName) {
  const sanma = seats.length === 3;
  return seatPositions(seats).map(label=>t(label)).map((position, i) => {
    const person = i === 0 ? character(seats[i]) : opponentProfile(seats[i], sanma);
    const numbered = (i === 0 || !person?.style) && numberOnFace(person);
    const label = person ? escape(i === 0 || !person.style ? person.name : person.name + ' ' + person.style) : t('ランダム');
    return `<button data-pick="${i}" aria-label="${position}${i === 0 && playerName ? '　' + escape(playerName) : ''}　${i === 0 ? t('アバター')+' ' : ''}${label}${t('を変更')}">
      ${seatLabel(position,i,playerName)}${person ? avatar(person.id) : `<i>${icon('shuffle')}</i>`}
      <strong>${numbered ? (i === 0 ? t('アバター') : 'CPU') : person ? caption(person, setup, i === 0) : t('ランダム')}</strong>
      <small>${i === 0 && !numbered ? t('アバター') : t('変更')} ${icon('chevron-right')}</small></button>`;
  }).join('');
}
export function selectionHTML(rules, seats, playerName) {
  return `<div class="base-home">${toolbar('base-bar', true)}
    <section class="free-room">${roomTitle(rules)}
      <fieldset><legend>${t('対局形式')}</legend><div class="base-rooms">${rooms(rules).map(([key, span, code]) =>
        `<label><input type="radio" name="length" value="${key}" aria-label="${lengths[key]}" ${rules.length === key ? 'checked' : ''}>
          <span class="room-art">${setup.images?.[key] ? `<img src="${image(setup.images[key])}" alt="">` : tile(code)}</span><strong>${lengths[key]}</strong><small>${span}</small></label>`
      ).join('')}</div></fieldset>
      <div class="room-options">${matchControls(rules)}</div>
      <div class="room-heading"><h2>${t('対局者')}</h2><div><button data-randomize>${t('相手をランダムに戻す')}</button><button data-shuffle title="${t('対戦相手{n}人を抽選',{n:seats.length-1})}" aria-label="${t('対戦相手{n}人をシャッフル',{n:seats.length-1})}">${icon('shuffle')}${t('シャッフル')}</button></div></div>
      <div class="base-seats" data-lineup>${lineupHTML(seats, playerName)}</div>
      <p class="seat-tip">${sharedStrategy(game, rules.sanma) ? t('起家とランダムの席は抽選です。CPUの打ち方は共通です。') : t('ランダムの席は対局開始時に決まります。起家は抽選です。')}</p>
      ${primary('sit',t('対局開始'))}
    </section></div>`;
}

export const book = {
  panelClass: 'base-gallery',
  artClass: 'gallery-print',
  confirmClass: 'btn gold-btn',
  caption: (person, isAvatar) => (isAvatar || !person.style) && numberOnFace(person) ? '' : `<span>${caption(person, gallery, isAvatar)}</span>`,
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
  compactProfile(card, stats, hint) {
    return `<div class="picker-profile" aria-live="polite">${card}</div>
      <p>${hint}${stats}</p>`;
  },
  layout({ gallery, formats, isAvatar, avatarHint, seatName, list, random, detail, confirm }) {
    return `<div class="base-picker"${isAvatar ? ' data-avatar' : ''}>
      ${gallery ? formats : `<div class="picker-head">${avatarHint || `<strong>${t('{seat}の対局者',{seat:seatName})}</strong>`}${random}</div>`}
      <div class="choices">${list}</div>
      ${detail}${confirm}
    </div>`;
  },
};
