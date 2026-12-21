import { homeHelp, orientationButton } from '../../display.js';
import { icon } from '../../icons.js';
import { escape, lengths } from '../../table.js';
import { gameLinks } from '../catalog.js';
import { checkpointLabel, ruleSummary } from '../room.js';
import { avatar, character, roster, illustration, poses } from '../content.js';
import { positions } from '../players.js';
import { themeButtons } from '../themes.js';
import { auditions, lineClip } from '../dialogue.js';
import './foyer.css';

const root = import.meta.env.BASE_URL + 'art/';
function header(back = false) {
  return `<header class="moon-bar">${back
    ? `<button data-cmd="title">${icon('door-open')}タイトルへ</button>`
    : gameLinks()}
    <div>${orientationButton()}<button data-cmd="mute"></button>
      <button data-cmd="settings" aria-label="環境設定" title="環境設定">${icon('settings')}</button>
    </div></header>`;
}

function primary(cmd, text) {
  return `<button class="salon-gold moon-primary" data-cmd="${cmd}">${text}${icon('chevron-right')}</button>`;
}

export function titleHTML(checkpoint, hasFinal, prefs) {
  const faces = ['fox', 'traveler', 'crane', 'owl'].map(id => avatar(id)).join('');
  return `<div class="moon-home moon-title">
    <div class="moon-landscape" aria-hidden="true"></div>
    ${header()}
    <section class="moon-welcome">
      <div class="moon-wordmark"><h1 aria-label="月影麻雀">月影麻雀</h1>
        <p lang="en">TSUKIKAGE</p></div>
      <div class="moon-invite">
        ${checkpoint ? primary('resume','つづきから') +
          `<div class="moon-resume"><span>${checkpointLabel(checkpoint)}</span><button data-cmd="choose">新規対局 ${icon('chevron-right')}</button></div>`
        : primary('choose','フリー対局')}
        <button class="moon-book-link" data-guest-book aria-label="雀士帖　16人の絵と声">
          <span>${faces}</span><b>雀士帖</b><span>絵と声</span> ${icon('chevron-right')}</button>
        <div class="moon-themes"><strong>卓の装い</strong>${themeButtons(prefs)}</div>
      </div>
    </section>
    <footer><nav>
      <button data-cmd="help">${icon('circle-help')}遊び方</button>
      <button data-cmd="yaku">${icon('book-open')}役一覧</button>
      ${hasFinal ? `<button data-cmd="last-result">${icon('history')}前回の成績</button>` : ''}
    </nav><button data-cmd="credits">クレジット</button></footer>${homeHelp()}
  </div>`;
}

export function lineupHTML(seats) {
  return positions.map((pos, i) => {
    const person = character(seats[i]);
    return `<button data-pick="${i}" aria-label="${pos}　${person?.name || 'ランダム'}を変更">
      ${person ? avatar(person.id) : `<i>${icon('shuffle')}</i>`}
      <span>${pos}</span><strong>${person?.name || 'ランダム'}</strong>
      <small>変更 ${icon('chevron-right')}</small>
    </button>`;
  }).join('');
}

const rooms = [['single','一局限り'], ['east','基本四局'], ['south','基本八局']];
export function selectionHTML(rules, seats) {
  return `<div class="moon-home moon-room">
    ${header(true)}
    <section class="moon-seating">
      <h1>フリー対局</h1>
      <fieldset><legend class="sr-only">対局形式</legend>
        ${rooms.map(([key, description]) =>
          `<label><input type="radio" name="length" value="${key}" aria-label="${lengths[key]}" ${rules.length === key ? 'checked' : ''}>
          <img alt="" draggable="false" src="${root}room-${key}.webp">
          <strong>${lengths[key]}</strong><small>${description}</small>${icon('check')}</label>`
        ).join('')}
      </fieldset>
      <div class="moon-rules"><span id="rule-summary">${ruleSummary(rules)}</span>
        <button data-cmd="custom-rules">${icon('sliders-horizontal')}卓のルール</button></div>
      <div class="moon-opponents"><h2>対局者</h2><button data-randomize>相手をランダムに</button>
        <button data-shuffle aria-label="対戦相手3人をシャッフル">${icon('shuffle')}シャッフル</button></div>
      <div class="moon-seats" data-lineup>${lineupHTML(seats)}</div>
      <p>ランダムの席と起家は、対局開始時に抽選します。</p>
      ${primary('sit','対局開始')}
    </section>
  </div>`;
}

function tendencies(person) {
  return `<dl>${['鳴き','打点','守備','立直','速さ'].map((label, i) =>
    `<div><dt>${label}</dt><dd aria-label="${person.stats[i]} / 5"><i style="width:${person.stats[i] * 20}%"></i></dd></div>`).join('')}</dl>`;
}

export function profileHTML(id) {
  const person = character(id);
  if (!person) return '';
  return `<div class="base-profile guest-stats">${avatar(id)}
    <div><strong>${person.name}　${person.style}</strong><p>${person.description}</p></div>${tendencies(person)}</div>`;
}

// Prefer phrase boundaries on a narrow phone. Keep the original text for speech and options.
function quoteHTML(line) {
  return escape(line).replace(/([、。！？を]　?)(?=.)/gu, '$1<wbr>');
}

function portraitPanel(id, pose = 'rest') {
  const person = character(id);
  if (!person) return `<div class="moon-random">${icon('shuffle')}<strong>ランダム</strong>
    <p>対局開始時に、ほかの席と重複しない雀士を選びます。</p></div>`;
  const groups = auditions(person, pose);
  const options = groups.map(([label, kind, variants]) =>
    `<optgroup label="${label}">` + variants.map(text =>
      `<option data-kind="${kind}">${escape(text)}</option>`).join('') + '</optgroup>').join('');
  return `<div class="moon-portrait" data-guest="${id}">
    <div class="guest-picture">${illustration(id, 'guest-print', pose)}</div>
    <nav aria-label="場面">${Object.entries(poses).map(([key, label]) =>
      `<button data-guest-pose="${key}" aria-pressed="${key === pose}">${label}</button>`).join('')}</nav>
    <div class="moon-quote">
      <label><q>${quoteHTML(groups[0][2][0])}</q>${icon('chevron-right')}
        <select data-quote aria-label="台詞を選ぶ">${options}</select></label>
      <button data-voice-line aria-pressed="false">${icon('volume-2')}試聴</button>
    </div>
    <p class="guest-message" role="status"></p>
    <div class="guest-bio"><h3>${person.name}<small>${person.reading}</small></h3>
      <span>${person.role}</span><p>${person.story}</p></div>
    <div class="guest-stats base-profile"><p><strong>${person.style}</strong>${person.description}</p>${tendencies(person)}</div>
  </div>`;
}

export function pickerHTML(seat, seats, candidate) {
  const gallery = seat === null;
  const owner = seats.indexOf(candidate);
  const swap = candidate && owner >= 0 && seat !== owner;
  const person = character(candidate);
  const selection = person?.name || 'ランダム';
  return `<div class="guest-book">
    <div class="guest-index">
      <div class="guest-head">
        <strong>${gallery ? '月影の十六人' : positions[seat] + '<span>の雀士</span>'}</strong>
        ${person ? `<small>${person.style}</small>` : ''}
        ${gallery ? '' : `<button data-candidate="" aria-pressed="${!candidate}">${icon('shuffle')}ランダム</button>`}
      </div>
      <div class="guest-list">${roster.map(({id, name, style}) => {
        const i = seats.indexOf(id);
        return `<button data-candidate="${id}" aria-label="${name}　${style}" aria-pressed="${id === candidate}">
          ${avatar(id)}<b>${name}</b>${!gallery && i >= 0 ? `<small>${positions[i]}</small>` : ''}</button>`;
      }).join('')}</div>
      <p>グラフはCPUの打ち方の目安です。</p>
    </div>
    <div class="guest-detail" aria-live="polite">${portraitPanel(candidate)}</div>
    ${gallery ? '' : `<div class="guest-confirm"><button data-confirm-pick class="moon-primary">${swap ? positions[owner] + 'と入れ替える' : selection + ' に決定'}${icon('check')}</button></div>`}
  </div>`;
}

// The guest book and seat picker share the same previews. Each audition
// belongs to a single portrait, pose and dialog lifetime.
export function installBook(dialog, sound) {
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
    const panel = dialog.querySelector('.moon-portrait');
    if (!panel) return;
    const id = panel.dataset.guest;
    if (button.dataset.guestPose) {
      const target = button.dataset.guestPose;
      panel.parentNode.innerHTML = portraitPanel(id, target);
      dialog.querySelector('[data-guest-pose][aria-pressed=true]').focus({ preventScroll: true });
      return;
    }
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
