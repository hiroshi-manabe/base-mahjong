// The seat menu can show the same player information during a match.
import { icon } from '../icons.js';
import { moon } from './catalog.js';
import { avatar, character, standing } from './content.js';

export function tendencies(person) {
  return `<dl>${['鳴き','打点','守備','立直','速さ'].map((label, i) =>
    `<div><dt>${label}</dt><dd aria-label="${person.stats[i]} / 5"><i style="width:${person.stats[i] * 20}%"></i></dd></div>`).join('')}</dl>`;
}

// Show the artwork only for the selected candidate. The sixteen roster
// buttons and the in-game river viewer keep their small neutral portraits.
export function characterCard(person, inlineStats) {
  const { id, name, style, role, description } = person;
  const faces = [['normal', '通常'], ['happy', 'うれしい'], ['sad', '悲しい']];
  return `<div class="character-card${inlineStats ? ' base-profile' : ''}">
    <button class="standing-open" aria-haspopup="dialog" aria-label="${name}の立ち絵を拡大">
      ${standing(id)}${icon('maximize')}
    </button>
    <div class="portrait-info">
      <h3>${name}${person.reading ? `<span>${person.reading}</span>` : ''}<small>${role || style}</small></h3>
      <div class="portrait-faces">${faces.map(([mood, label]) =>
        `<figure>${avatar(id, 'portrait', mood)}<figcaption>${label}</figcaption></figure>`).join('')}</div>
      ${inlineStats ? `<p>${description}</p>${tendencies(person)}` : ''}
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

export function profileHTML(id) {
  const person = character(id);
  if (!person) return moon ? '' : `<div class="base-profile random-profile">${icon('shuffle')}<p>着席時に、ほかの席と重複しない対局者を選びます。</p></div>`;
  return `<div class="base-profile${moon ? ' guest-stats' : ''}">${avatar(id)}
    <div><strong>${moon ? person.name : id}　${person.style}</strong><p>${person.description}</p></div>
    ${tendencies(person)}</div>`;
}
