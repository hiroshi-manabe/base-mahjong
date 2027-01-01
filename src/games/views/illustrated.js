import { t, locale } from '../../i18n/index.js';
import { homeHelp } from '../../display.js';
import { icon } from '../../icons.js';
import { escape, lengths } from '../../table.js';
import { game } from '../catalog.js';
import { modeLinks } from '../mode-links.js';
import { matchControls } from '../room.js';
import { availability, avatar, cast, character } from '../content.js';
import { opponentProfile, randomChoice, tendencies } from '../profile.js';
import { sharedStrategy } from '../formats.js';
import { seatPositions } from '../seating.js';
import { themeButtons } from '../themes.js';
import { title, setup, book as gallerySpec, roomTitle, rooms, seatLabel, toolbar, footer, caption, image, backdrop } from './common.js';

function primary(cmd, text) {
  return `<button class="salon-gold moon-primary" data-cmd="${cmd}">${text}${icon('chevron-right')}</button>`;
}

export function titleHTML(resume, prefs) {
  const themes = themeButtons(prefs);
  const heading = escape(game.rosterTitle);
  const sub = escape(title.bookSubtitle || '');
  const visible = cast.filter(p => availability(p.id).visibility === 'visible').map(p => p.id);
  const label = locale !== 'ja' ? [heading,visible.length,sub].join(' ') : heading + '　' + visible.length + '人' + (sub ? 'の' + sub : '');
  const featured = title.featured?.filter(id => visible.includes(id)) || visible.slice(0, 4);
  const faces = featured.map(id => avatar(id)).join('');
  return `<div class="moon-home moon-title">
    <div class="moon-landscape" style="--cover:${backdrop(title.background)};--preview:${backdrop(title.preview)}" aria-hidden="true"></div>
    ${toolbar('moon-bar')}
    <section class="moon-welcome">
      <div class="moon-wordmark"><h1 ${title.seal ? `data-seal="${escape(title.seal)}"` : ''} aria-label="${escape(game.title)}">${escape(game.title)}</h1>
        ${title.subtitle ? `<p>${escape(title.subtitle)}</p>` : ''}</div>
      <div class="moon-invite">
        ${resume !== null ? primary('resume',t('つづきから')) +
          `<div class="moon-resume"><span>${escape(resume)}</span><button data-cmd="choose">${t('新規対局')} ${icon('chevron-right')}</button></div>`
        : primary('choose',t('フリー対局'))}
        ${title.quick ? `<button class="moon-resume" data-cmd="quick" data-format="${title.quick}">${t('すぐ打つ・')}${lengths[title.quick]} ${icon('chevron-right')}</button>` : ''}
        ${modeLinks('title')}
        <button class="moon-book-link" data-guest-book aria-label="${label}">
          <span>${faces}</span><b>${heading}</b><span>${sub}</span> ${icon('chevron-right')}</button>
        ${themes ? `<div class="moon-themes"><strong>${t('卓の装い')}</strong>${themes}</div>` : ''}
      </div>
    </section>
    ${footer({ bookLink: false })}${homeHelp()}
  </div>`;
}

export function lineupHTML(seats, playerName) {
  return seatPositions(seats).map(label=>t(label)).map((pos, i) => {
    const person = i === 0 ? character(seats[i]) : opponentProfile(seats[i], seats.length === 3);
    const label = person ? caption(person, setup, i === 0) : t('ランダム');
    return `<button data-pick="${i}" aria-label="${pos}${i === 0 && playerName ? '　' + escape(playerName) : ''}　${i === 0 ? t('アバター')+' ' : ''}${label}${t('を変更')}">
      ${person ? avatar(person.id) : `<i>${icon('shuffle')}</i>`}
      ${seatLabel(pos,i,playerName)}<strong>${label}</strong>
      <small>${i === 0 ? t('アバター') : t('変更')} ${icon('chevron-right')}</small>
    </button>`;
  }).join('');
}

export function selectionHTML(rules, seats, playerName) {
  return `<div class="moon-home moon-room" style="--cover:${backdrop(setup.background)};--seat-cover:${backdrop(setup.seatBackground)}">
    ${toolbar('moon-bar', true)}
    <section class="moon-seating">
      ${roomTitle(rules)}
      <fieldset><legend class="sr-only">${t('対局形式')}</legend>
        ${rooms(rules).map(([key, description]) =>
          `<label><input type="radio" name="length" value="${key}" aria-label="${lengths[key]}" ${rules.length === key ? 'checked' : ''}>
          ${setup.images?.[key] ? `<img alt="" draggable="false" src="${image(setup.images[key])}">` : ''}
          <strong>${lengths[key]}</strong><small>${description}</small>${icon('check')}</label>`
        ).join('')}
      </fieldset>
      <div class="moon-rules">${matchControls(rules)}</div>
      <div class="moon-opponents"><h2>${t('対局者')}</h2><button data-randomize>${t('相手をランダムに')}</button>
        <button data-shuffle aria-label="${t('対戦相手{n}人をシャッフル',{n:seats.length-1})}">${icon('shuffle')}${t('シャッフル')}</button></div>
      <div class="moon-seats" data-lineup>${lineupHTML(seats, playerName)}</div>
      <p>${sharedStrategy(game, rules.sanma) ? t('起家とランダムの席は抽選です。CPUの打ち方は共通です。') : t('ランダムの席と起家は、対局開始時に抽選します。')}</p>
      ${primary('sit',t('対局開始'))}
    </section>
  </div>`;
}

export const book = {
  panelClass: 'moon-portrait',
  profileLabel: t('立ち絵'),
  artClass: 'guest-print',
  confirmClass: 'moon-primary',
  confirmIcon: icon('check'),
  caption: (person, isAvatar) => `<b>${caption(person, gallerySpec, isAvatar)}</b>`,
  randomProfile: (isAvatar, opponents) => `<div class="moon-random">${icon('shuffle')}<strong>${t('ランダム')}</strong>
    <p>${randomChoice(isAvatar, opponents)}</p></div>`,
  panel({ person, profile, card, art, nav, quote, menu, audition, stats, isAvatar, sanma }) {
    const style = person.style ? `<strong>${escape(person.style)}</strong>` : '';
    const bio = isAvatar ? '' : `<div class="guest-bio">${profile ? '' : `<h3>${escape(person.name)}<small>${escape(person.reading || '')}</small></h3>
        <span>${escape(person.role || '')}</span>`}<p>${escape(person.story || '')}</p></div>
      ${style || person.description || person.stats ? `<div class="guest-stats base-profile"><p>${style}${escape(person.description || '')} ${stats}</p>${tendencies(person, sanma)}</div>` : stats}`;
    return `<div class="guest-picture">${card || art}</div>
      ${nav}
      ${menu ? `<div class="moon-quote">
        <label><q>${quote}</q>${icon('chevron-right')}${menu}</label>${audition}
      </div>` : ''}
      ${bio}`;
  },
  layout({ gallery, formats, isAvatar, hint, avatarHint, person, seatName, list, random, detail, confirm }) {
    return `<div class="guest-book"${isAvatar ? ' data-avatar' : ''}>
      ${formats}
      <div class="guest-index">
        <div class="guest-head">
          ${avatarHint || `<strong>${gallery ? escape(gallerySpec.heading || t('{title}の雀士',{title:game.title})) : locale === 'ja' ? seatName + '<span>の雀士</span>' : t('{seat}の対局者',{seat:seatName})}</strong>`}
          ${person?.style && !isAvatar ? `<small>${escape(person.style)}</small>` : ''}${random}
        </div>
        <div class="guest-list">${list}</div>
        ${hint && !formats ? `<p>${hint}</p>` : ''}
      </div>
      <div class="guest-detail" aria-live="polite">${detail}</div>
      ${confirm ? `<div class="guest-confirm">${confirm}</div>` : ''}
    </div>`;
  },
};
