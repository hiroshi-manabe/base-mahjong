// Both the read-only gallery and the seating dialog use this component.
// The active game supplies presentation and scene content. Seat assignments
// remain with the match setup and change only on explicit confirmation.
import lock from 'lucide/icons/lock-keyhole.svg?raw';
import { icon } from '../icons.js';
import { escape } from '../table.js';
import { availability, avatar, canPick, cast, character, illustration, personalAvatars, poses } from './content.js';
import { game } from './catalog.js';
import { modeLinks } from './mode-links.js';
import { auditions, lines, lineClip } from './voice.js';
import { seatPositions } from './seating.js';
import { characterCard, installPortraitView } from './profile.js';

function restriction({ playable, opponent }) {
  if (!playable) return opponent ? '対戦相手のみ' : '閲覧のみ';
  return opponent ? '' : '自分の席のみ';
}

const padlock = `<span class="book-lock" aria-hidden="true">${lock}</span>`;

function notice(attribute, label, hint) {
  return `<div class="book-notice" ${attribute}>${attribute === 'data-silhouette' ? '' : padlock}
    <div><strong>${escape(label)}</strong>${hint ? `<span>${escape(hint)}</span>` : ''}</div></div>`;
}

function choices(seat, seats, selected, caption, sanma) {
  const positions = seatPositions(seats);
  const gallery = seat === null;
  const isAvatar = seat === 0;
  const buttons = [], notes = [];
  for (const person of cast) {
    const access = availability(person.id);
    if (access.visibility !== 'visible') {
      if (gallery && access.visibility === 'silhouette')
        notes.push(notice('data-silhouette', 'まだ見ぬ雀士', access.hint));
      continue;
    }
    if (!gallery && !canPick(person.id, seat, seats)) {
      const blocked = seat === 0 ? !access.playable : !access.opponent;
      const reason = blocked ? restriction(access) : 'この組み合わせでは選べません';
      notes.push(notice('data-unavailable', person.name + '　' + reason, blocked && access.hint));
      continue;
    }
    // Only CPU seats can trade characters. The same portrait can also be
    // selected independently as the human player's avatar.
    const index = gallery || isAvatar ? -1 : seats.indexOf(person.id, 1);
    const status = gallery && restriction(access);
    const label = [person.name, !isAvatar && !sanma && person.style, status, positions[index]].filter(Boolean).join('　');
    buttons.push(`<button data-candidate="${person.id}" aria-label="${escape(label)}" aria-pressed="${person.id === selected}">
      ${avatar(person.id)}${caption(person, isAvatar || sanma)}${index < 0 ? '' : `<small>${positions[index]}</small>`}${status ? padlock : ''}
      ${isAvatar && person.id === selected ? `<i class="avatar-check">${icon('check')}</i>` : ''}</button>`);
  }
  return buttons.join('') + notes.join('');
}

// Keep the personal choice next to Random so it doesn't shift the usual
// four-by-four roster or look like another CPU waiting to be unlocked.
function avatarChoices(seats, selected) {
  const options = personalAvatars.filter(p => canPick(p.id, 0, seats));
  if (!options.length) return '<span class="avatar-hint">同じ雀士とも対戦できます。</span>';
  return `<div class="personal-avatars">${options.map(({id,name}) =>
    `<button data-candidate="${id}" aria-pressed="${selected === id}" aria-label="${escape(name)}　自分専用">
      ${avatar(id)}<b>${escape(name)}</b><span>自分専用</span></button>`).join('')}</div>`;
}

function dialogueMenu(groups) {
  const options = groups.map(([label, kind, variants]) =>
    `<optgroup label="${escape(label)}">` + variants.map(text =>
      `<option data-kind="${kind}">${escape(text)}</option>`).join('') + '</optgroup>').join('');
  return `<select data-quote aria-label="台詞を選ぶ">${options}</select>`;
}

// A scene may have only an illustration, only text or a list of spoken lines.
// Keep the profile available even when none of the optional scenes exist.
function dialogue(person, pose) {
  if (game.speech?.voices) return auditions(person, pose === 'standing' ? 'rest' : pose);
  if (pose === 'rest') return [];
  const events = pose === 'standing' ? { idle: '通常', stall: '手が進まないとき', dora: 'ドラ切り' }
    : { [pose]: poses[pose] };
  return Object.entries(events).map(([kind, label]) => [label, kind, lines[person.id]?.[kind]]);
}

function quoteHTML(text) {
  return escape(text).replace(/([、。！？を]　?)(?=.)/gu, '$1<wbr>');
}

export function createBook(view) {
  function panel(person, context, pose = 'standing') {
    const gallery = context === 'gallery';
    const isAvatar = context === 'avatar';
    const sanma = context === 'sanma';
    const scenes = { standing: game.art?.standing ? view.profileLabel || '人物' : '人物', ...poses };
    const visible = [];
    let groups;
    for (const [key, label] of Object.entries(scenes)) {
      const picture = game.art?.portraits || game.art?.numbered?.[key];
      // The human speaks declarations only. Conversation belongs to the CPU.
      const options = dialogue(person, key).filter(([, kind, list]) =>
        (!isAvatar || kind === 'formal') && list?.some(Boolean));
      if (key === pose) groups = options;
      if (key === 'standing' || picture || options.length) {
        visible.push(`<button data-guest-pose="${key}" aria-pressed="${key === pose}">${label}</button>`);
      }
    }
    // Only materialize the selected scene. Numbered illustrations include
    // their full image data, even when only testing whether art exists.
    const art = pose === 'standing' ? '' : illustration(person.id, view.artClass, pose, 0);
    const nav = visible.length > 1 ? `<nav aria-label="場面">${visible.join('')}</nav>` : '';
    const first = groups[0]?.[2][0];
    const voice = first && game.speech?.voices;
    const content = view.panel({
      person, profile: !art, nav, quote: first ? quoteHTML(first) : '',
      menu: first ? dialogueMenu(groups) : '',
      audition: voice ? `<button data-voice-line aria-pressed="false"${lineClip(person.id, groups[0][1], first) ? '' : ' hidden'}>${icon('volume-2')}試聴</button>` : '',
      card: !art || view.reserveCard ? characterCard(person, view.inlineStats, isAvatar || sanma) : '',
      art, isAvatar, sanma, stats: isAvatar ? '' : statsLink(person),
    });
    const status = voice ? '<p class="guest-message" role="status"></p>' : '';
    const access = availability(person.id);
    const reason = gallery && restriction(access);
    const note = reason ? notice('data-restriction', reason, access.hint) : '';
    const links = gallery && access.opponent ? modeLinks('book', person.id) : '';
    return `<div class="${view.panelClass}" data-guest="${person.id}" data-guest-context="${context}"${gallery ? ' data-gallery' : ''}>${note}${content}${status}${links}</div>`;
  }

  function pickerHTML(seat, seats, candidate) {
    const gallery = seat === null;
    const isAvatar = seat === 0;
    const sanma = !gallery && seats.length === 3;
    const positions = seatPositions(seats);
    // A saved gallery selection can outlive the progress that revealed it.
    const visible = p => (isAvatar || !p.avatarOnly) && availability(p.id).visibility === 'visible';
    let person = character(candidate);
    if (!person || !visible(person)) person = gallery ? cast.find(visible) : undefined;
    const owner = isAvatar ? -1 : seats.indexOf(candidate, 1);
    const swap = person && owner >= 0 && seat !== owner;
    const label = swap ? positions[owner] + 'と入れ替える' : person ? escape(person.name) + ' に決定' : 'ランダムに決定';
    let detail;
    if (gallery && !person) detail = '<p>今は紹介できる雀士がいません。</p>';
    else if (!person) detail = view.randomProfile(isAvatar, seats.length - 1);
    else if (!gallery && !isAvatar && view.compactProfile)
      detail = view.compactProfile(characterCard(person, view.inlineStats, sanma), statsLink(person), sanma);
    else detail = panel(person, gallery ? 'gallery' : isAvatar ? 'avatar' : sanma ? 'sanma' : 'opponent');
    return view.layout({
      gallery, isAvatar, sanma, person, seatName: positions[seat], detail,
      avatarHint: isAvatar ? avatarChoices(seats, person?.id) : '',
      list: choices(seat, seats, person?.id, view.caption, sanma),
      random: gallery ? '' : `<button data-candidate="" aria-pressed="${!person}"${canPick(null, seat, seats) ? '' : ' disabled'}>${icon('shuffle')}ランダム</button>`,
      confirm: gallery ? '' : `<button data-confirm-pick class="${view.confirmClass}"${canPick(candidate, seat, seats) ? '' : ' disabled'}>${label}${view.confirmIcon || ''}</button>`,
    });
  }

  function installBook(dialog, sound) {
    installPortraitView(dialog);
    dialog.addEventListener('click', event => {
      const button = event.target.closest('button[data-guest-pose]');
      if (!button) return;
      const current = button.closest('[data-guest]');
      const person = character(current.dataset.guest);
      current.outerHTML = panel(person, current.dataset.guestContext, button.dataset.guestPose);
      dialog.querySelector('[data-guest-pose][aria-pressed=true]').focus({ preventScroll: true });
    });
    installAuditions(dialog, sound);
  }
  return { pickerHTML, installBook };
}

function statsLink(person) {
  return `<button data-cmd="stats" data-opponent="${person.id}">同卓成績</button>`;
}

// A preview belongs to one player, scene and selected line. Stop on
// navigation, even when a new panel has already replaced the old one.
function installAuditions(dialog, sound) {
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
    const panel = select.closest('[data-guest]');
    const quote = panel.querySelector('q');
    if (quote) quote.innerHTML = quoteHTML(select.value);
    const button = panel.querySelector('[data-voice-line]');
    if (!button) return;
    button.hidden = !lineClip(panel.dataset.guest, select.selectedOptions[0].dataset.kind, select.value);
    panel.querySelector('.guest-message').textContent = '';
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
    if (!clip) return;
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
