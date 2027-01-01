import { t } from '../i18n/index.js';
import { notation } from './current-notation.js';
// The seat menu can show the same player information during a match.
import { icon } from '../icons.js';
import { game } from './catalog.js';
import { escape } from '../table.js';
import { avatar, character, standing } from './content.js';
import { cpuFor, defaultAxes, profileFor, sharedStrategy } from './formats.js';

export function opponentProfile(id, sanma, policy) {
  const person = character(id);
  return person && profileFor(game, person, sanma, policy);
}

export function profileHint(person, sanma) {
  if (sharedStrategy(game, sanma)) return t('CPUの打ち方は共通です。');
  return person?.stats?.length ? t('グラフはCPUの打ち方の目安です。') : '';
}

export function tendencies(person, sanma) {
  if (!person.stats?.length) return '';
  const { axes } = cpuFor(game, sanma);
  // A second row allows up to eight axes without reducing the type size.
  const columns = axes.length > 5 ? Math.ceil(axes.length / 2) : axes.length;
  return `<dl data-profile-chart="${escape(person.id)}" data-profile-format="${sanma ? 'sanma' : 'yonma'}" style="--columns:${columns}">${axes.map((label, i) =>
    `<div><dt>${escape(axes === defaultAxes ? notation.term(label) : label)}</dt><dd aria-label="${person.stats[i]} / 5"><i style="width:${person.stats[i] * 20}%"></i></dd></div>`).join('')}</dl>`;
}

// Show the artwork only for the selected candidate. The sixteen roster
// buttons and the in-game river viewer keep their small neutral portraits.
export function characterCard(person, inlineStats, isAvatar, sanma) {
  const { id, name, style, role, description } = person;
  const subtitle = role || (isAvatar ? '' : style);
  const showStats = inlineStats && !isAvatar && (description || person.stats);
  const image = standing(id);
  const faces = [['normal', t('通常')], ['happy', t('うれしい')], ['sad', t('悲しい')]];
  const portraits = faces.map(([mood, label]) => {
    const face = avatar(id, 'portrait', mood);
    return face ? `<figure>${face}<figcaption>${label}</figcaption></figure>` : '';
  }).join('');
  return `<div class="character-card${showStats ? ' base-profile' : ''}">
    ${image ? `<button class="standing-open" aria-haspopup="dialog" aria-label="${t('{name}の立ち絵を拡大',{name:escape(name)})}">
      ${image}${icon('maximize')}
    </button>` : ''}
    <div class="portrait-info">
      <h3>${escape(name)}${person.reading && person.reading !== name ? `<span>${escape(person.reading)}</span>` : ''}${subtitle ? `<small>${escape(subtitle)}</small>` : ''}</h3>
      ${portraits ? `<div class="portrait-faces">${portraits}</div>` : ''}
      ${showStats && description ? `<p>${escape(description)}</p>` : ''}
      ${showStats ? tendencies(person, sanma) : ''}
    </div>
  </div>`;
}

// A separate native modal keeps the roster, voice selection and scroll
// position intact. Focus the opener explicitly for touch Safari.
export function installPortraitView(dialog) {
  dialog.addEventListener('click', event => {
    const opener = event.target.closest('.standing-open');
    if (!opener) return;
    const view = document.createElement('dialog');
    view.className = 'standing-view';
    view.setAttribute('aria-label', t('立ち絵'));
    view.innerHTML = `<button aria-label="${t('立ち絵を閉じる')}">${icon('x')}</button>`;
    view.querySelector('button').append(opener.querySelector('img').cloneNode());
    view.addEventListener('click', () => view.close());
    view.addEventListener('close', () => view.remove());
    dialog.append(view);
    opener.focus({ preventScroll: true });
    view.showModal();
  });
}

export function randomChoice(isAvatar, opponents) {
  return isAvatar ? t('対局開始時にアバターを抽選します。') : t('対局開始時に、対戦相手{n}人が重ならないように抽選します。',{n:opponents});
}

export function profileHTML(id, sanma = false, policy) {
  const person = opponentProfile(id, sanma, policy);
  if (!person || person.avatarOnly) return '';
  return `<div class="base-profile${game.design === 'illustrated' ? ' guest-stats' : ''}">${avatar(id)}
    <div><strong>${escape(person.name)}${person.style ? '　' + escape(person.style) : ''}</strong>
      ${person.description ? `<p>${escape(person.description)}</p>` : ''}</div>
    ${tendencies(person, sanma)}</div>`;
}
