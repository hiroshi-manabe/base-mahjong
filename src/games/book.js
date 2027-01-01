import { t } from '../i18n/index.js';
import { notation } from './current-notation.js';
// Both the read-only gallery and the seating dialog use this component.
// The active game supplies presentation and scene content. Seat assignments
// remain with the match setup and change only on explicit confirmation.
import lock from 'lucide/icons/lock-keyhole.svg?raw';
import { icon } from '../icons.js';
import { escape } from '../table.js';
import { availability, avatar, canPick, cast, character, illustration, personalAvatars, poses } from './content.js';
import { game } from './catalog.js';
import { modeLinks } from './mode-links.js';
import { auditions, lineClip } from './voice.js';
import { seatPositions } from './seating.js';
import { characterCard, installPortraitView, profileHint } from './profile.js';
import { profileFor, sharedStrategy, supportsFormat } from './formats.js';

function restriction({ playable, opponent }) {
  if (!playable) return opponent ? t('対戦相手のみ') : t('閲覧のみ');
  return opponent ? '' : t('自分の席のみ');
}

const padlock = `<span class="book-lock" aria-hidden="true">${lock}</span>`;

function notice(attribute, label, hint) {
  return `<div class="book-notice" ${attribute}>${attribute === 'data-silhouette' ? '' : padlock}
    <div><strong>${escape(label)}</strong>${hint ? `<span>${escape(hint)}</span>` : ''}</div></div>`;
}

function choices(seat, seats, selected, caption, sanma) {
  const positions = seatPositions(seats).map(label=>t(label));
  const gallery = seat === null;
  const isAvatar = seat === 0;
  const buttons = [], notes = [];
  for (const guest of cast) {
    const access = availability(guest.id);
    if (access.visibility !== 'visible') {
      if (gallery && access.visibility === 'silhouette')
        notes.push(notice('data-silhouette', t('まだ見ぬ雀士'), access.hint));
      continue;
    }
    const person = isAvatar ? guest : profileFor(game, guest, sanma);
    if (!gallery && !canPick(person.id, seat, seats)) {
      const blocked = seat === 0 ? !access.playable : !access.opponent;
      const reason = blocked ? restriction(access) : t('この組み合わせでは選べません');
      notes.push(notice('data-unavailable', person.name + '　' + reason, blocked && access.hint));
      continue;
    }
    // Only CPU seats can trade characters. The same portrait can also be
    // selected independently as the human player's avatar.
    const index = gallery || isAvatar ? -1 : seats.indexOf(person.id, 1);
    const status = gallery && restriction(access);
    const label = [person.name, !isAvatar && person.style, status, positions[index]].filter(Boolean).join('　');
    buttons.push(`<button data-candidate="${person.id}" aria-label="${escape(label)}" aria-pressed="${person.id === selected}">
      ${avatar(person.id)}${caption(person, isAvatar)}${index < 0 ? '' : `<small>${positions[index]}</small>`}${status ? padlock : ''}
      ${isAvatar && person.id === selected ? `<i class="avatar-check">${icon('check')}</i>` : ''}</button>`);
  }
  return { list: buttons.join('') + notes.join(''), count: buttons.length + notes.length };
}

// Keep the personal choice next to Random so it doesn't shift the usual
// four-by-four roster or look like another CPU waiting to be unlocked.
function avatarChoices(seats, selected) {
  const options = personalAvatars.filter(p => canPick(p.id, 0, seats));
  if (!options.length) return `<span class="avatar-hint">${t('同じ雀士とも対戦できます。')}</span>`;
  return `<div class="personal-avatars">${options.map(({id,name}) =>
    `<button data-candidate="${id}" aria-pressed="${selected === id}" aria-label="${escape(name)}　${t('自分専用')}">
      ${avatar(id)}<b>${escape(name)}</b><span>${t('自分専用')}</span></button>`).join('')}</div>`;
}

function captionFor(text,kind) {
  return kind === 'formal' ? t(text) : game.caption?.(text) ?? text;
}
function dialogueMenu(groups) {
  const options = groups.map(([label, kind, variants]) =>
    `<optgroup label="${escape(notation.text(label))}">` + variants.map(text =>
      `<option data-kind="${kind}" value="${escape(text)}">${escape(captionFor(text,kind))}</option>`).join('') + '</optgroup>').join('');
  return `<select data-quote aria-label="${t('台詞を選ぶ')}">${options}</select>`;
}

// A scene may have only an illustration, only text or a list of spoken lines.
// Keep the profile available even when none of the optional scenes exist.
function dialogue(person, pose) {
  // A roster without a separate resting portrait already lists these on the profile.
  if (pose === 'rest' && !game.art?.portraits && !game.art?.numbered?.rest) return [];
  return auditions(person, pose === 'standing' ? 'rest' : pose);
}

function quoteHTML(text) {
  return escape(text).replace(/([、。！？を]　?)(?=.)/gu, '$1<wbr>');
}

// The gallery can compare profiles without changing the free-play table.
function galleryFormats(sanma, hint) {
  if (!supportsFormat(game, false) || !supportsFormat(game, true))
    return sharedStrategy(game, sanma) ? `<div class="book-formats">${hint}</div>` : '';
  const four = sharedStrategy(game, false);
  const three = sharedStrategy(game, true);
  const note = four === three ? hint : three ? t('四人打ちの打ち方は雀士別、三人打ちは全員共通です。')
    : t('三人打ちの打ち方は雀士別、四人打ちは全員共通です。');
  return `<div class="book-formats">
    <div role="group" aria-label="${t('対局人数')}">
      <button data-book-format="yonma" aria-pressed="${!sanma}">${t('四人打ち')}</button>
      <button data-book-format="sanma" aria-pressed="${sanma}">${t('三人打ち')}</button>
    </div>
    <span>${note}</span>
  </div>`;
}

export function createBook(view, pickerLayout) {
  let gallerySanma = !supportsFormat(game, false);

  function panel(person, context, sanma, pose = 'standing') {
    const gallery = context === 'gallery';
    const isAvatar = context === 'avatar';
    const scenes = { standing: game.art?.standing ? view.profileLabel || t('人物') : t('人物'), ...poses };
    const visible = [];
    let groups;
    for (const [key, label] of Object.entries(scenes)) {
      const picture = game.art?.portraits || game.art?.numbered?.[key];
      // The human speaks declarations only. Conversation belongs to the CPU.
      const options = dialogue(person, key).filter(([, kind, list]) =>
        (!isAvatar || kind === 'formal') && list?.some(Boolean));
      if (key === pose) groups = options;
      if (key === 'standing' || picture || options.length) {
        visible.push(`<button data-guest-pose="${key}" aria-pressed="${key === pose}">${escape(key === 'standing' ? label : notation.term(label))}</button>`);
      }
    }
    // Only materialize the selected scene. Numbered illustrations include
    // their full image data, even when only testing whether art exists.
    const art = pose === 'standing' ? '' : illustration(person.id, view.artClass, pose, 0);
    const nav = visible.length > 1 ? `<nav aria-label="${t('場面')}">${visible.join('')}</nav>` : '';
    const first = groups[0]?.[2][0];
    const voice = first && game.speech?.voices;
    const content = view.panel({
      person, profile: !art, nav, quote: first ? quoteHTML(captionFor(first,groups[0][1])) : '',
      menu: first ? dialogueMenu(groups) : '',
      audition: voice ? `<button data-voice-line aria-pressed="false"${lineClip(person.id, groups[0][1], first) ? '' : ' hidden'}>${icon('volume-2')}${t('試聴')}</button>` : '',
      card: !art || view.reserveCard ? characterCard(person, view.inlineStats, isAvatar, sanma) : '',
      art, isAvatar, sanma, stats: isAvatar ? '' : statsLink(person, sanma),
    });
    const status = voice ? '<p class="guest-message" role="status"></p>' : '';
    const access = availability(person.id);
    const reason = gallery && restriction(access);
    const note = reason ? notice('data-restriction', reason, access.hint) : '';
    const links = gallery && access.opponent ? modeLinks('book', person.id) : '';
    return `<div class="${view.panelClass}" data-guest="${person.id}" data-guest-context="${context}" data-profile-format="${sanma ? 'sanma' : 'yonma'}"${gallery ? ' data-gallery' : ''}>${note}${content}${status}${links}</div>`;
  }

  function pickerHTML(seat, seats, candidate, pose) {
    const gallery = seat === null;
    const isAvatar = seat === 0;
    const sanma = gallery ? gallerySanma : seats.length === 3;
    const positions = seatPositions(seats).map(label=>t(label));
    // A saved gallery selection can outlive the progress that revealed it.
    const visible = p => (isAvatar || !p.avatarOnly) && availability(p.id).visibility === 'visible';
    let person = character(candidate);
    if (!person || !visible(person)) person = gallery ? cast.find(visible) : undefined;
    if (person && !isAvatar) person = profileFor(game, person, sanma);
    const hint = isAvatar ? '' : profileHint(person, sanma);
    const owner = isAvatar ? -1 : seats.indexOf(candidate, 1);
    const swap = person && owner >= 0 && seat !== owner;
    const label = swap ? t('{seat}と入れ替える',{seat:positions[owner]}) : person ? t('{name} に決定',{name:escape(person.name)}) : t('ランダムに決定');
    let detail;
    if (gallery && !person) detail = `<p>${t('今は紹介できる雀士がいません。')}</p>`;
    else if (!person) detail = view.randomProfile(isAvatar, seats.length - 1);
    else if (!gallery && !isAvatar && view.compactProfile)
      detail = view.compactProfile(characterCard(person, view.inlineStats, isAvatar, sanma), statsLink(person, sanma), hint);
    else detail = panel(person, gallery ? 'gallery' : isAvatar ? 'avatar' : 'opponent', sanma, pose);
    const layout = !gallery && pickerLayout || view.layout;
    return layout({
      gallery, isAvatar, hint, formats: gallery ? galleryFormats(sanma, hint) : '', person, seatName: positions[seat], detail,
      avatarHint: isAvatar ? avatarChoices(seats, person?.id) : '',
      ...choices(seat, seats, person?.id, view.caption, sanma),
      random: gallery ? '' : `<button data-candidate="" aria-pressed="${!person}"${canPick(null, seat, seats) ? '' : ' disabled'}>${icon('shuffle')}${t('ランダム')}</button>`,
      confirm: gallery ? '' : `<button data-confirm-pick class="${view.confirmClass}"${canPick(candidate, seat, seats) ? '' : ' disabled'}>${label}${view.confirmIcon || ''}</button>`,
    });
  }

  function installBook(dialog, sound) {
    installPortraitView(dialog);
    dialog.addEventListener('close', () => { gallerySanma = !supportsFormat(game, false); });
    dialog.addEventListener('click', event => {
      const format = event.target.closest('button[data-book-format]');
      if (format) {
        if (format.getAttribute('aria-pressed') === 'true') return;
        gallerySanma = format.dataset.bookFormat === 'sanma';
        const candidate = dialog.querySelector('[data-gallery]')?.dataset.guest;
        const pose = dialog.querySelector('[data-guest-pose][aria-pressed=true]')?.dataset.guestPose;
        dialog.querySelector('.dialog-body').innerHTML = pickerHTML(null, [], candidate, pose);
        dialog.querySelector('[data-book-format][aria-pressed=true]').focus({ preventScroll: true });
        return;
      }
      const button = event.target.closest('button[data-guest-pose]');
      if (!button) return;
      const current = button.closest('[data-guest]');
      const person = character(current.dataset.guest);
      const sanma = current.dataset.profileFormat === 'sanma';
      const context = current.dataset.guestContext;
      current.outerHTML = panel(context === 'avatar' ? person : profileFor(game, person, sanma), context, sanma, button.dataset.guestPose);
      dialog.querySelector('[data-guest-pose][aria-pressed=true]').focus({ preventScroll: true });
    });
    installAuditions(dialog, sound);
  }
  return { pickerHTML, installBook };
}

function statsLink(person, sanma) {
  return `<button data-cmd="stats" data-opponent="${person.id}" data-profile-format="${sanma ? 'sanma' : 'yonma'}">${t('同卓成績')}</button>`;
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
      button.innerHTML = icon('volume-2') + t('試聴');
    }
  }
  dialog.addEventListener('close', stop);
  dialog.addEventListener('change', event => {
    const select = event.target.closest('[data-quote]');
    if (!select) return;
    stop();
    const panel = select.closest('[data-guest]');
    const quote = panel.querySelector('q');
    if (quote) quote.innerHTML = quoteHTML(captionFor(select.value,select.selectedOptions[0].dataset.kind));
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
    const clip = lineClip(id, choice.dataset.kind, choice.value);
    if (!clip) return;
    const current = audition = new AbortController();
    const message = panel.querySelector('.guest-message');
    message.textContent = '';
    button.setAttribute('aria-pressed', 'true');
    button.textContent = t('読込中');
    const error = await sound.previewVoice(clip, current.signal, () => { button.textContent = t('停止'); })
      .catch(() => t('音声を再生できませんでした。'));
    if (current !== audition) return;
    message.textContent = error || '';
    stop();
  });
}
