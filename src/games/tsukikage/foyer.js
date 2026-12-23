import { homeHelp, orientationButton } from '../../display.js';
import { icon } from '../../icons.js';
import { escape, lengths } from '../../table.js';
import { gameLinks } from '../catalog.js';
import { checkpointLabel, matchControls } from '../room.js';
import { avatar, character, poses } from '../content.js';
import { tendencies } from '../profile.js';
import { positions } from '../players.js';
import { themeButtons } from '../themes.js';
import { auditions, lineClip } from '../dialogue.js';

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
      <button data-cmd="stats">${icon('history')}成績</button>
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
      <div class="moon-rules">${matchControls(rules)}</div>
      <div class="moon-opponents"><h2>対局者</h2><button data-randomize>相手をランダムに</button>
        <button data-shuffle aria-label="対戦相手3人をシャッフル">${icon('shuffle')}シャッフル</button></div>
      <div class="moon-seats" data-lineup>${lineupHTML(seats)}</div>
      <p>ランダムの席と起家は、対局開始時に抽選します。</p>
      ${primary('sit','対局開始')}
    </section>
  </div>`;
}

// Prefer phrase boundaries on a narrow phone. Keep the original text for speech and options.
function quoteHTML(line) {
  return escape(line).replace(/([、。！？を]　?)(?=.)/gu, '$1<wbr>');
}

export const book = {
  panelClass: 'moon-portrait',
  artClass: 'guest-print',
  confirmClass: 'moon-primary',
  confirmIcon: icon('check'),
  caption: person => `<b>${person.name}</b>`,
  randomProfile: () => `<div class="moon-random">${icon('shuffle')}<strong>ランダム</strong>
    <p>対局開始時に、ほかの席と重複しない雀士を選びます。</p></div>`,
  scenes: { standing: '立ち絵', ...poses },
  dialogue: (person, pose) => auditions(person, pose === 'standing' ? 'rest' : pose),
  voice: { lineClip, quoteHTML },
  panel({ person, profile, card, art, nav, firstLine, menu, stats }) {
    return `<div class="guest-picture">${card || art}</div>
      ${nav}
      <div class="moon-quote">
        <label><q>${quoteHTML(firstLine)}</q>${icon('chevron-right')}${menu}</label>
        <button data-voice-line aria-pressed="false">${icon('volume-2')}試聴</button>
      </div>
      <p class="guest-message" role="status"></p>
      <div class="guest-bio">${profile ? '' : `<h3>${person.name}<small>${person.reading}</small></h3>
        <span>${person.role}</span>`}<p>${person.story}</p></div>
      <div class="guest-stats base-profile"><p><strong>${person.style}</strong>${person.description} ${stats}</p>${tendencies(person)}</div>`;
  },
  layout({ gallery, person, seatName, list, random, detail, confirm }) {
    return `<div class="guest-book">
      <div class="guest-index">
        <div class="guest-head">
          <strong>${gallery ? '月影の十六人' : seatName + '<span>の雀士</span>'}</strong>
          ${person ? `<small>${person.style}</small>` : ''}${random}
        </div>
        <div class="guest-list">${list}</div>
        <p>グラフはCPUの打ち方の目安です。</p>
      </div>
      <div class="guest-detail" aria-live="polite">${detail}</div>
      ${confirm ? `<div class="guest-confirm">${confirm}</div>` : ''}
    </div>`;
  },
};
