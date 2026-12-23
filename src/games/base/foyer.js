import { homeHelp, orientationButton } from '../../display.js';
import { icon } from '../../icons.js';
import { checkpointLabel, matchControls } from '../room.js';
import { escape, lengths } from '../../table.js';
import { tile } from '../../tiles.js';
import { gameLinks } from '../catalog.js';
import { avatar, character, illustration } from '../content.js';
import { roster } from './roster.js';
import { characterCard, installPortraitView, profileHTML } from '../profile.js';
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

export function pickerHTML(seat, seats, candidate) {
  const person = character(candidate);
  const gallery = seat === null;
  const owner = seats.indexOf(candidate);
  const swap = candidate && owner >= 0 && seat !== owner;
  return `<div class="base-picker">
    ${gallery ? '' : `<div class="picker-head"><strong>${positions[seat]}の対局者</strong>
    <button data-candidate="" aria-pressed="${!candidate}">${icon('shuffle')}ランダム</button></div>`}
    <div class="choices">${roster.map(({id, style}) => {
      const index = seats.indexOf(id);
      return `<button data-candidate="${id}" aria-label="${id} ${style}" aria-pressed="${id === candidate}">
        ${avatar(id)}<span>${style}</span>${!gallery && index >= 0 ? `<small>${positions[index]}</small>` : ''}</button>`;
    }).join('')}</div>
    ${gallery ? galleryPanel(person) : `<div class="picker-profile" aria-live="polite">${person ? characterCard(person) : profileHTML(candidate)}</div>
    <p>グラフはCPUの傾向です。${person ? `<button data-cmd="stats" data-opponent="${person.id}">同卓成績</button>` : ''}</p>
    <button data-confirm-pick class="btn gold-btn">${swap ? positions[owner] + 'と入れ替える' : candidate ? candidate + ' に決定' : 'ランダムに決定'}</button>`}
  </div>`;
}

const scenes = { idle: '人物', riichi: '立直', call: '鳴き', win: '和了', yakuman: '役満' };

function galleryPanel(person) {
  return `<div class="base-gallery" data-guest="${person.id}">
    <nav aria-label="場面">${Object.entries(scenes).map(([key, label]) =>
      `<button data-scene="${key}" aria-pressed="${key === 'idle'}">${label}</button>`).join('')}</nav>
    <div class="picker-profile" aria-live="polite">${characterCard(person)}</div>
    <div class="gallery-links">
      <select aria-label="セリフ">${quotes(person.id, 'idle')}</select>
      <button data-cmd="stats" data-opponent="${person.id}">同卓成績</button>
    </div>
  </div>`;
}

function quotes(id, scene) {
  const groups = scene === 'idle' ? { idle: '通常', stall: '手が進まないとき', dora: 'ドラ切り' }
    : { [scene]: scenes[scene] };
  return Object.entries(groups).map(([kind, label]) => `<optgroup label="${label}">${lines[id][kind]
    .map(text => `<option>${escape(text)}</option>`).join('')}</optgroup>`).join('');
}

export function installBook(dialog) {
  installPortraitView(dialog);
  dialog.addEventListener('click', event => {
    const button = event.target.closest('.base-gallery [data-scene]');
    if (!button) return;
    const panel = button.closest('.base-gallery');
    const id = panel.dataset.guest;
    const scene = button.dataset.scene;
    panel.querySelectorAll('[data-scene]').forEach(b => b.setAttribute('aria-pressed', b === button));
    // Keep the profile in layout so switching art cannot move the scene buttons.
    const profile = panel.querySelector('.picker-profile');
    profile.querySelector('.gallery-print')?.remove();
    profile.querySelector('.character-card').inert = scene !== 'idle';
    if (scene !== 'idle') profile.insertAdjacentHTML('beforeend', illustration(id, 'gallery-print', scene, 0));
    panel.querySelector('select').innerHTML = quotes(id, scene);
  });
}
