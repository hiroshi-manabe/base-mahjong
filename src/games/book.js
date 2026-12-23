// Both the read-only gallery and the seating dialog use this component.
// The active game supplies presentation and scene content. Seat assignments
// remain with the match setup and change only on explicit confirmation.
import { icon } from '../icons.js';
import { escape } from '../table.js';
import { avatar, character, illustration, roster } from './content.js';
import { positions } from './players.js';
import { characterCard, installPortraitView } from './profile.js';

function choices(seats, selected, caption) {
  return roster.map(person => {
    const index = seats.indexOf(person.id);
    return `<button data-candidate="${person.id}" aria-label="${person.name}　${person.style}" aria-pressed="${person.id === selected}">
      ${avatar(person.id)}${caption(person)}${index < 0 ? '' : `<small>${positions[index]}</small>`}</button>`;
  }).join('');
}

function dialogueMenu(groups) {
  const options = groups.map(([label, kind, variants]) =>
    `<optgroup label="${label}">` + variants.map(text =>
      `<option data-kind="${kind}">${escape(text)}</option>`).join('') + '</optgroup>').join('');
  return `<select data-quote aria-label="台詞を選ぶ">${options}</select>`;
}

export function createBook(view) {
  function panel(person, pose = 'standing') {
    const profile = pose === 'standing';
    const nav = `<nav aria-label="場面">${Object.entries(view.scenes).map(([key, label]) =>
      `<button data-guest-pose="${key}" aria-pressed="${key === pose}">${label}</button>`).join('')}</nav>`;
    const groups = view.dialogue(person, pose);
    const content = view.panel({
      person, profile, nav, menu: dialogueMenu(groups), firstLine: groups[0][2][0],
      card: profile || view.reserveCard ? characterCard(person, view.inlineStats) : '',
      art: profile ? '' : illustration(person.id, view.artClass, pose, 0),
      stats: statsLink(person),
    });
    return `<div class="${view.panelClass}" data-guest="${person.id}">${content}</div>`;
  }

  function pickerHTML(seat, seats, candidate) {
    const gallery = seat === null;
    const person = character(candidate);
    const owner = seats.indexOf(candidate);
    const swap = person && owner >= 0 && seat !== owner;
    const label = swap ? positions[owner] + 'と入れ替える' : person ? person.name + ' に決定' : 'ランダムに決定';
    let detail;
    if (!person) detail = view.randomProfile();
    else if (!gallery && view.compactProfile)
      detail = view.compactProfile(characterCard(person, view.inlineStats), statsLink(person));
    else detail = panel(person);
    return view.layout({
      gallery, person, seatName: positions[seat], detail,
      list: choices(gallery ? [] : seats, candidate, view.caption),
      random: gallery ? '' : `<button data-candidate="" aria-pressed="${!person}">${icon('shuffle')}ランダム</button>`,
      confirm: gallery ? '' : `<button data-confirm-pick class="${view.confirmClass}">${label}${view.confirmIcon || ''}</button>`,
    });
  }

  function installBook(dialog, sound) {
    installPortraitView(dialog);
    dialog.addEventListener('click', event => {
      const button = event.target.closest('button[data-guest-pose]');
      if (!button) return;
      const current = button.closest('[data-guest]');
      const person = character(current.dataset.guest);
      current.outerHTML = panel(person, button.dataset.guestPose);
      dialog.querySelector('[data-guest-pose][aria-pressed=true]').focus({ preventScroll: true });
    });
    if (view.voice) installAuditions(dialog, sound, view.voice);
  }
  return { pickerHTML, installBook };
}

function statsLink(person) {
  return `<button data-cmd="stats" data-opponent="${person.id}">同卓成績</button>`;
}

// A preview belongs to one player, scene and selected line. Stop on
// navigation, even when a new panel has already replaced the old one.
function installAuditions(dialog, sound, { lineClip, quoteHTML }) {
  let audition;
  function stop() {
    audition?.abort();
    audition = undefined;
    const button = dialog.querySelector('[data-voice-line][aria-pressed="true"]');
    if (button) {
      button.setAttribute('aria-pressed', 'false');
      button.innerHTML = icon('volume-2') + '試聴';
    }
  }
  dialog.addEventListener('close', stop);
  dialog.addEventListener('change', event => {
    const select = event.target.closest('[data-quote]');
    if (!select) return;
    stop();
    select.closest('label').querySelector('q').innerHTML = quoteHTML(select.value);
    dialog.querySelector('.guest-message').textContent = '';
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  dialog.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const playing = !!audition;
    stop();
    const panel = dialog.querySelector('[data-guest]');
    if (!panel) return;
    const id = panel.dataset.guest;
    if (!button.hasAttribute('data-voice-line') || playing) return;
    const choice = panel.querySelector('[data-quote]').selectedOptions[0];
    const clip = lineClip(id, choice.dataset.kind, choice.textContent);
    const current = audition = new AbortController();
    const message = panel.querySelector('.guest-message');
    message.textContent = '';
    button.setAttribute('aria-pressed', 'true');
    button.textContent = '読込中';
    const error = await sound.previewVoice(clip, current.signal, () => { button.textContent = '停止'; })
      .catch(() => '音声を再生できませんでした。');
    if (current !== audition) return;
    message.textContent = error || '';
    stop();
  });
}
