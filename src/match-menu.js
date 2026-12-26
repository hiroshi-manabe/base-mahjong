import { displaySettings, orientationButton } from './display.js';
import { game } from './games/catalog.js';
import { avatar, character } from './games/content.js';
import { profileHTML } from './games/current.js';
import { icon } from './icons.js';
import { escape, meldHTML, scoresHTML, switchRow } from './table.js';
import { tile, tileName } from './tiles.js';
import { bonusTiles } from './dora.js';

export const menuTitles = { scenario: '課題・対局条件', 'table-menu': '卓上メニュー', rivers: '捨て牌', dora: 'ドラと表示牌', journal: '対局記録' };
function riverProfile(player, state) {
  const person = character(player.characterId);
  if (!person) return '';
  if (player.id !== 0) return profileHTML(person.id, state.rules?.sanma, state.legacyCPU ? { engine: 'stock' } : state.cpu?.[player.id - 1]);
  return `<div class="river-avatar">${avatar(person.id)}アバター<bdi data-font="name">${escape(person.name)}</bdi></div>`;
}

function tool(cmd, glyph, label, cls = '') {
  return `<button class="rail-tool ${cls}" ${cls === 'symbol-tool' ? 'data-icon-button ' : ''}data-cmd="${cmd}" aria-label="${label}" title="${label}">${icon(glyph)}<span>${label}</span></button>`;
}
export function railHTML() {
  const labels = game.table?.layout?.labels === 'hub';
  return `<div class="rail-name"><img draggable="false" src="${import.meta.env.BASE_URL}${game.mark}.svg" alt=""><h1>${game.title}</h1></div>
    <div class="table-type"></div>
    ${labels ? `<div class="rail-inspect">
      <button type="button" data-cmd="labels" aria-pressed="false" title="各席の名札とドラ欄を表示">名札</button>
      ${game.table.wall === 'tiles' ? '<button type="button" data-cmd="dora" aria-haspopup="dialog" aria-label="ドラと表示牌">ドラ</button>' : ''}
    </div>` : ''}
    <div class="rail-prefs" role="group" aria-label="対局アシスト">
      <button role="switch" data-pref="noCalls" aria-checked="false"><i></i><span>鳴有</span></button>
      <button role="switch" data-pref="autoWin" aria-checked="false" aria-label="自動和了" title="ロン・ツモを自動で宣言"><span>自動和了</span><small aria-hidden="true">切</small></button></div>
    <div class="rail-tools">${tool('rivers', 'layers', '捨て牌')}${tool('rules', 'scroll-text', '卓のルール', 'wide-tool')}${tool('yaku', 'book-open', '役一覧', 'wide-tool')}${orientationButton()}${tool('expand', 'maximize', '卓を拡大', 'symbol-tool')}${tool('table-menu', 'sliders-horizontal', '卓上メニュー', 'symbol-tool')}</div>`;
}
export function updateRail(prefs, sanma = false) {
  const calls = document.querySelector('.rail-prefs [data-pref="noCalls"]');
  const label = prefs.noCalls ? '鳴無' : prefs.valueCallsOnly ? '役鳴' : '鳴有';
  const base = prefs.noCalls ? 'チー・ポン・大明槓を見送ります'
    : prefs.valueCallsOnly ? '役牌のポン・大明槓を確認します' : 'チー・ポン・大明槓を確認します';
  const description = sanma ? base.replace('チー・', '') + '。北抜きとロンは可能です' : base;
  calls.querySelector('span').textContent = label;
  calls.setAttribute('aria-label', '鳴きなし（鳴有・役鳴・鳴無）');
  calls.setAttribute('aria-checked', String(prefs.noCalls));
  calls.setAttribute('aria-description', `現在は${label}。${description}。`);
  calls.title = label + ' · ' + description;
  const win = document.querySelector('.rail-prefs [data-pref="autoWin"]');
  win.querySelector('small').textContent = prefs.autoWin ? '入' : '切';
  win.setAttribute('aria-checked', String(prefs.autoWin));
}
export function menuHTML(name, state, prefs, log, tab, seat, announced = 0) {
  if (name === 'journal') return scoresHTML(state, log, tab);
  if (name === 'dora') {
    const bonuses = bonusTiles(state);
    const rows = state.dora.map((indicator, index) => {
      const bonus = bonuses[index];
      return `<tr><th scope="row">${index ? '槓ドラ ' + index : '表ドラ'}</th><td>${tile(indicator)}<span>${tileName(indicator)}</span></td><td aria-hidden="true">→</td><td>${tile(bonus, { bonuses })}<strong>${tileName(bonus)}</strong></td></tr>`;
    }).join('');
    return `<table class="dora-guide"><thead><tr><td></td><th scope="col">表示牌</th><td></td><th scope="col">ドラ</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="dora-note">${state.rules?.sanma ? '三麻では一萬の次は九萬、九萬の次は一萬です。抜いた北は1枚1翻。西が表示牌なら、その分も加わります。' : ''}手牌・副露・河のドラは金色に光ります。赤ドラや槓ドラを含め、1枚で2翻以上になる牌は少し強く光ります。表示牌の次の牌は1枚につき1翻。同じ表示牌が2枚なら、そのドラは1枚で2翻になります。和了には別に役が必要です。</p>`;
  }
  if (name === 'rivers') {
    const bonuses = bonusTiles(state);
    const player = state.players[seat];
    const tabs = state.players
      .map(
        (p) =>
          `<button data-seat="${p.id}" aria-pressed="${p.id === seat}">${escape(p.wind)} · ${escape(p.name)}</button>`,
      )
      .join('');
    const discards = player.discards
      .map(
        (d, i) =>
          `<span class="record-tile${d.called ? ' was-called' : ''}" title="${i + 1} 打目${d.riichi ? ' · 立直' : ''}${d.called ? ' · 鳴かれた牌' : ''}">${tile(d.tile, { size: 'river', bonuses, sideways: d.riichi })}${d.called ? '<small>鳴</small>' : ''}</span>`,
      )
      .join('');
    const melds = player.melds.map(m => meldHTML(m, seat, 'hand', { bonuses })).join('');
    const declared = state.result?.title === '流局' && '東南西北'.indexOf(player.wind) < announced;
    const hand = declared && state.result.revealed.find(h => h.id === seat);
    return `<div class="river-view"><div class="river-tabs">${tabs}</div>
    ${riverProfile(player, state)}
      ${player.north ? `<h3>抜き北　${player.north} 枚</h3><div class="record-hand">${tile('z4', { bonuses: [...bonuses,'z4'] }).repeat(player.north)}</div>` : ''}
      ${declared ? `<h3>${hand ? 'テンパイ' : 'ノーテン'}</h3>${hand ? `<div class="record-hand">${hand.hand.map(code => tile(code, { bonuses })).join('')}</div>` : ''}` : ''}
      ${melds ? `<h3>鳴き・槓</h3><div class="record-melds">${melds}</div>` : ''}
      <div class="river-view-head"><h3>${escape(player.name)}の捨て牌</h3><span>${player.discards.length} 打</span></div>
      <div class="record-river">${discards || '<p>まだ捨て牌はありません。</p>'}</div></div>`;
  }
  return `<div class="salon-menu"><div class="menu-grid">${tool('rivers', 'layers', '捨て牌')}${tool('journal', 'history', '対局記録')}${tool('rules', 'scroll-text', '卓のルール')}${tool('yaku', 'book-open', '役一覧')}${tool('help', 'circle-help', '遊び方')}${tool('settings', 'settings', '環境設定')}</div>
  ${displaySettings()}
  <div class="speed-label"><span>${icon('fast-forward')}対局速度</span><div class="segments">${['ゆっくり', '標準', '速い'].map((v, i) => `<button data-speed="${i}" aria-pressed="${prefs.speed === i}">${v}</button>`).join('')}</div></div>
  ${switchRow('valueCallsOnly', '鳴有を役牌だけにする', prefs.valueCallsOnly, '役鳴では、白・發・中と場風・自風のポン、大明槓を確認します。鳴無の間は相手の捨て牌への鳴きを見送ります。ロンは可能です。')}
  ${switchRow('muted', '消音', prefs.muted)}
  <button class="table-exit" data-cmd="title">${icon('door-open')}保存してタイトルへ</button></div>`;
}
