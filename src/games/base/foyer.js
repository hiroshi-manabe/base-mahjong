import { homeHelp, orientationButton } from '../../display.js';
import { icon } from '../../icons.js';
import { checkpointLabel, matchControls } from '../room.js';
import { lengths } from '../../table.js';
import { tile } from '../../tiles.js';
import { gameLinks } from '../catalog.js';
import { avatar, character } from '../content.js';
import { profileHTML } from '../profile.js';
import { positions } from '../players.js';
import { themeButtons } from '../themes.js';
import { lines } from '../dialogue.js';

const rooms = [
  ['single','一局限り','p1'], ['east','基本四局','z1'], ['south','基本八局','z2'],
];
function toolbar(back = false) {
  return `<header class="base-bar">${back ? `<button data-cmd="title">${icon('door-open')}タイトルへ</button>` :
    gameLinks()}
    <div>${orientationButton()}<button data-cmd="mute"></button><button data-cmd="settings" aria-label="環境設定" title="環境設定">${icon('settings')}</button></div></header>`;
}
function primary(cmd, label) {
  return `<button class="salon-gold" data-cmd="${cmd}"><span>${label}</span><b aria-hidden="true">→</b></button>`;
}

export function titleHTML(checkpoint, hasFinal, prefs) {
  return `<div class="base-home">${toolbar()}
    <section class="home-content">
      <div class="base-emblem" aria-hidden="true">${['s1','z7','p1'].map(code => tile(code)).join('')}</div>
      <div class="title-wordmark"><h1>ベース麻雀</h1><p>四人打ちリーチ麻雀</p></div>
      <div class="home-actions">${checkpoint ? primary('resume','つづきから') +
        `<p>${checkpointLabel(checkpoint)}</p><button class="fresh" data-cmd="choose">${icon('users')} 新しくフリー対局</button>` : primary('choose','フリー対局')}
      </div>
      <section class="home-themes"><h2>卓のテーマ</h2>${themeButtons(prefs)}</section>
    </section>
    <footer><nav><button data-cmd="help">${icon('circle-help')}遊び方</button>
        <button data-cmd="yaku">${icon('book-open')}役一覧</button>
        <button data-guest-book>${icon('users')}雀士一覧</button>
        <button data-cmd="stats">${icon('history')}成績</button>
    </nav><button data-cmd="credits">クレジット</button></footer>${homeHelp()}</div>`;
}
export function lineupHTML(seats) {
  return positions.map((position, i) => {
    const person = character(seats[i]);
    return `<button data-pick="${i}" aria-label="${position}　${person ? person.id + ' ' + person.style : 'ランダム'}を変更">
      <span>${position}</span>${person ? avatar(person.id) : `<i>${icon('shuffle')}</i>`}
      <strong>${person ? person.style : 'ランダム'}</strong>
      <small>変更 ${icon('chevron-right')}</small></button>`;
  }).join('');
}
export function selectionHTML(rules, seats) {
  return `<div class="base-home">${toolbar(true)}
    <section class="free-room"><h1>フリー対局</h1>
      <fieldset><legend>対局形式</legend><div class="base-rooms">${rooms.map(([key, span, code]) =>
        `<label><input type="radio" name="length" value="${key}" aria-label="${lengths[key]}" ${rules.length === key ? 'checked' : ''}>
          <span class="room-art">${tile(code)}</span><strong>${lengths[key]}</strong><small>${span}</small></label>`
      ).join('')}</div></fieldset>
      <div class="room-options">${matchControls(rules)}</div>
      <div class="room-heading"><h2>対局者</h2><div><button data-randomize>相手をランダムに戻す</button><button data-shuffle title="対戦相手3人を抽選" aria-label="対戦相手3人をシャッフル">${icon('shuffle')}シャッフル</button></div></div>
      <div class="base-seats" data-lineup>${lineupHTML(seats)}</div>
      <p class="seat-tip">ランダムの席は対局開始時に決まります。起家は抽選です。</p>
      ${primary('sit','対局開始')}
    </section></div>`;
}

export const book = {
  panelClass: 'base-gallery',
  artClass: 'gallery-print',
  confirmClass: 'btn gold-btn',
  caption: person => `<span>${person.style}</span>`,
  randomProfile: () => `<div class="picker-profile" aria-live="polite">${profileHTML(null)}</div>
    <p>グラフはCPUの傾向です。</p>`,
  inlineStats: true,
  scenes: { standing: '人物', riichi: '立直', call: '鳴き', win: '和了', yakuman: '役満' },
  dialogue({ id }, pose) {
    const labels = pose === 'standing' ? { idle: '通常', stall: '手が進まないとき', dora: 'ドラ切り' }
      : { [pose]: this.scenes[pose] };
    return Object.entries(labels).map(([kind, label]) => [label, kind, lines[id][kind]]);
  },
  // Reserve the profile height when showing a wide illustration.
  reserveCard: true,
  panel({ nav, card, art, menu, stats }) {
    return `${nav}
      <div class="picker-profile" aria-live="polite">${card}${art}</div>
      <div class="gallery-links">${menu}${stats}</div>`;
  },
  compactProfile(card, stats) {
    return `<div class="picker-profile" aria-live="polite">${card}</div>
      <p>グラフはCPUの傾向です。${stats}</p>`;
  },
  layout({ gallery, seatName, list, random, detail, confirm }) {
    return `<div class="base-picker">
      ${gallery ? '' : `<div class="picker-head"><strong>${seatName}の対局者</strong>${random}</div>`}
      <div class="choices">${list}</div>
      ${detail}${confirm}
    </div>`;
  },
};
