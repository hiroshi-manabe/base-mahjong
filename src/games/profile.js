// The seat menu can show the same player information during a match.
import { icon } from '../icons.js';
import { moon } from './catalog.js';
import { avatar, character } from './content.js';

export function tendencies(person) {
  return `<dl>${['鳴き','打点','守備','立直','速さ'].map((label, i) =>
    `<div><dt>${label}</dt><dd aria-label="${person.stats[i]} / 5"><i style="width:${person.stats[i] * 20}%"></i></dd></div>`).join('')}</dl>`;
}

export function profileHTML(id) {
  const person = character(id);
  if (!person) return moon ? '' : `<div class="base-profile random-profile">${icon('shuffle')}<p>着席時に、ほかの席と重複しない対局者を選びます。</p></div>`;
  return `<div class="base-profile${moon ? ' guest-stats' : ''}">${avatar(id)}
    <div><strong>${moon ? person.name : id}　${person.style}</strong><p>${person.description}</p></div>
    ${tendencies(person)}</div>`;
}
