// The seat menu can show the same player information during a match.
import { icon } from '../icons.js';
import { game } from './catalog.js';
import { escape } from '../table.js';
import { avatar, character, standing } from './content.js';

export function tendencies(person) {
  return `<dl>${['鳴き','打点','守備','立直','速さ'].map((label, i) =>
    `<div><dt>${label}</dt><dd aria-label="${person.stats[i]} / 5"><i style="width:${person.stats[i] * 20}%"></i></dd></div>`).join('')}</dl>`;
}

// Show the artwork only for the selected candidate. The sixteen roster
// buttons and the in-game river viewer keep their small neutral portraits.
export function characterCard(person, inlineStats, portraitOnly = false) {
  const { id, name, style, role, description } = person;
  const subtitle = role || (portraitOnly ? '' : style);
  const image = standing(id);
  const faces = [['normal', '通常'], ['happy', 'うれしい'], ['sad', '悲しい']];
  const portraits = faces.map(([mood, label]) => {
    const face = avatar(id, 'portrait', mood);
    return face ? `<figure>${face}<figcaption>${label}</figcaption></figure>` : '';
  }).join('');
  return `<div class="character-card${inlineStats && !portraitOnly ? ' base-profile' : ''}">
    ${image ? `<button class="standing-open" aria-haspopup="dialog" aria-label="${escape(name)}の立ち絵を拡大">
      ${image}${icon('maximize')}
    </button>` : ''}
    <div class="portrait-info">
      <h3>${escape(name)}${person.reading ? `<span>${escape(person.reading)}</span>` : ''}${subtitle ? `<small>${escape(subtitle)}</small>` : ''}</h3>
      ${portraits ? `<div class="portrait-faces">${portraits}</div>` : ''}
      ${inlineStats && !portraitOnly ? `<p>${escape(description)}</p>${tendencies(person)}` : ''}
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
    view.setAttribute('aria-label', '立ち絵');
    view.innerHTML = `<button aria-label="立ち絵を閉じる">${icon('x')}</button>`;
    view.querySelector('button').append(opener.querySelector('img').cloneNode());
    view.addEventListener('click', () => view.close());
    view.addEventListener('close', () => view.remove());
    dialog.append(view);
    opener.focus({ preventScroll: true });
    view.showModal();
  });
}

export function randomChoice(isAvatar, opponents) {
  return isAvatar ? '対局開始時にアバターを抽選します。' : `対局開始時に、対戦相手${opponents}人が重ならないように抽選します。`;
}

export function profileHTML(id, sanma = false) {
  const person = character(id);
  if (!person || person.avatarOnly) return '';
  if (sanma) return `<div class="base-profile">${avatar(id)}<strong>${escape(person.name)}</strong></div>`;
  return `<div class="base-profile${game.design === 'illustrated' ? ' guest-stats' : ''}">${avatar(id)}
    <div><strong>${escape(person.name)}　${escape(person.style)}</strong><p>${escape(person.description)}</p></div>
    ${tendencies(person)}</div>`;
}
