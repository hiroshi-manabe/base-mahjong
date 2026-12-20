import { homeHelp, orientationButton } from '../../display.js';
import { icon } from '../../icons.js';
import { lengths, roundName } from '../../table.js';
import { tile } from '../../tiles.js';
import { avatar, character } from './art.js';
import { roster } from './roster.js';
import { positions } from './free-play.js';
import { themeButtons } from './themes.js';
import './foyer.css';

const rooms = [
  ['single','一局限り','p1'], ['east','基本四局','z1'], ['south','基本八局','z2'],
];
function checkpointLabel(checkpoint) {
  const r = checkpoint?.round;
  const wind = '東南西北'[r?.zhuangfeng];
  if (!wind || !Number.isInteger(r.jushu) || r.jushu < 0 || r.jushu > 3) return '';
  const hand = roundName({ roundWind: wind, handNumber: r.jushu + 1 });
  return `${lengths[checkpoint.rules?.length] || '対局'}　${hand}　${Number(r.changbang) || 0}本場`;
}
function toolbar(back = false) {
  return `<header class="base-bar">${back ? `<button data-cmd="title">${icon('door-open')}タイトルへ</button>` :
    '<div class="base-logo"><i></i>BASE MAHJONG</div>'}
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
        ${hasFinal ? `<button data-cmd="last-result">${icon('history')}前回の成績</button>` : ''}
    </nav><button data-cmd="credits">クレジット</button></footer>${homeHelp()}</div>`;
}
export function ruleSummary(rules) {
  const common = [
    rules.redFives ? '赤あり' : '赤なし',
    rules.openTanyao ? '喰いタンあり' : '喰いタンなし',
    rules.doubleRon ? 'ダブロンあり' : '頭ハネ',
  ].join(' ・ ');
  if (rules.length === 'single') return common;
  const repeat = rules.tenpaiRenchan ? 'テンパイ連荘' : 'アガリ連荘';
  const extra = !rules.extension ? '延長なし' : rules.length === 'east' ? '南入あり' : '西入あり';
  return `${repeat} ・ ${extra}\n${common}`;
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
      <div class="room-options"><span id="rule-summary">${ruleSummary(rules)}</span><button data-cmd="custom-rules">${icon('sliders-horizontal')}卓のルール</button></div>
      <div class="room-heading"><h2>対局者</h2><div><button data-randomize>相手をランダムに戻す</button><button data-shuffle title="対戦相手3人を抽選" aria-label="対戦相手3人をシャッフル">${icon('shuffle')}シャッフル</button></div></div>
      <div class="base-seats">${lineupHTML(seats)}</div>
      <p class="seat-tip">ランダムの席は対局開始時に決まります。起家は抽選です。</p>
      ${primary('sit','対局開始')}
    </section></div>`;
}

export function profileHTML(id) {
  const person = character(id);
  if (!person) return `<div class="base-profile random-profile">${icon('shuffle')}<p>着席時に、ほかの席と重複しない対局者を選びます。</p></div>`;
  return `<div class="base-profile">${avatar(id)}
    <div><strong>${id}　${person.style}</strong><p>${person.description}</p></div>
    <dl>${['鳴き','打点','守備','立直','速さ'].map((label, i) =>
      `<div><dt>${label}</dt><dd aria-label="${person.stats[i]} / 5"><i style="width:${person.stats[i] * 20}%"></i></dd></div>`).join('')}</dl></div>`;
}

export function pickerHTML(seat, seats, candidate) {
  const owner = seats.indexOf(candidate);
  const swap = candidate && owner >= 0 && seat !== owner;
  return `<div class="base-picker">
    <div class="picker-head"><strong>${positions[seat]}の対局者</strong>
    <button data-candidate="" aria-pressed="${!candidate}">${icon('shuffle')}ランダム</button></div>
    <div class="choices">${roster.map(({id, style}) => {
      const index = seats.indexOf(id);
      return `<button data-candidate="${id}" aria-label="${id} ${style}" aria-pressed="${id === candidate}">
        ${avatar(id)}<span>${style}</span>${index >= 0 ? `<small>${positions[index]}</small>` : ''}</button>`;
    }).join('')}</div>
    <div aria-live="polite">${profileHTML(candidate)}</div>
    <p>グラフはCPUの打ち方の目安です。自分の打牌は自由です。</p>
    <button data-confirm-pick class="btn gold-btn">${swap ? positions[owner] + 'と入れ替える' : candidate ? candidate + ' に決定' : 'ランダムに決定'}</button>
  </div>`;
}
