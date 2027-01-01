import { t, locale, playerName } from './i18n/index.js';
import { displaySettings, orientationButton } from './display.js';
import { game } from './games/catalog.js';
import { notation } from './games/current-notation.js';
import { avatar, character } from './games/content.js';
import { profileHTML } from './games/current.js';
import { icon } from './icons.js';
import { escape, meldHTML, scoresHTML, switchRow } from './table.js';
import { tile, tileName } from './tiles.js';
import { bonusTiles } from './dora.js';
import { controlsFor, markerControls } from './games/control-layout.js';

const menuText = text => escape(notation.text(text));
export const menuTitles = {
  scenario: t('課題・対局条件'), 'table-menu': t('卓上メニュー'), rivers: t('捨て牌'),
  dora: notation.text('ドラと表示牌'), journal: t('対局記録'),
};
function riverProfile(player, state) {
  const person = character(player.characterId);
  if (!person) return '';
  if (player.id !== 0) return profileHTML(person.id, state.rules?.sanma, state.legacyCPU ? { engine: 'stock' } : state.cpu?.[player.id - 1]);
  return `<div class="river-avatar">${avatar(person.id)}${menuText('アバター')}<bdi data-font="name">${escape(person.name)}</bdi></div>`;
}

function tool(cmd, glyph, text, cls = '') {
  const label = menuText(text);
  return `<button class="rail-tool ${cls}" ${cls === 'symbol-tool' ? 'data-icon-button ' : ''}data-cmd="${cmd}" aria-label="${label}" title="${label}">${icon(glyph)}<span>${label}</span></button>`;
}

const extraTools = [
  ['settings','settings','環境設定'], ['journal','history','対局記録'], ['help','circle-help','遊び方'],
  ['mute','volume-2','消音'], ['suspend','door-open','中断'],
];
const handTools = [['autoTsumogiri','自動ツモ切り'], ['manualSort','手動理牌'], ['autoplay','代走'], ['tenpaiAuto','オート']];
function hasSlots() {
  const layout = game.table?.controlLayout;
  return layout?.slots || layout?.portrait?.slots;
}

// Keep full-size buttons on the standard top rail. Text, optional shortcuts
// and safe insets all vary between games, even at the same viewport width.
export function watchRail(rail) {
  const table = rail.closest('#table');
  const menu = rail.querySelector('[data-cmd="table-menu"]');
  const felt = table.querySelector('#felt');
  const prefs = rail.querySelector('.rail-prefs');
  const tools = rail.querySelector('.rail-tools');
  function fit() {
    if (!rail.clientWidth) return;
    delete rail.dataset.fold;
    if (table.hasAttribute('data-control-slots') || getComputedStyle(rail).flexDirection === 'column') return;
    const bounds = rail.getBoundingClientRect();
    const right = bounds.right - parseFloat(getComputedStyle(rail).paddingRight);
    // The opposite portrait can bridge the top rail. Leave room on both
    // sides even when the menu still fits at the far end of the screen.
    const opposite = felt.querySelector('.nameplate.seat-2')?.getBoundingClientRect();
    const bridge = opposite?.width && opposite.top < bounds.bottom && opposite.bottom > bounds.top &&
      !table.hasAttribute('data-side-controls');
    const fits = () => menu.getBoundingClientRect().right <= right + .5 && (!bridge ||
      prefs.getBoundingClientRect().right + 4 <= opposite.left &&
      tools.getBoundingClientRect().left >= opposite.right + 4);
    // Rivers and orientation also have entries in the table menu.
    for (const step of ['title','brand','format','rivers','orient']) {
      if (fits()) break;
      rail.dataset.fold = step;
    }
  }
  const size = new ResizeObserver(fit);
  size.observe(rail);
  size.observe(felt);
  const contents = new MutationObserver(fit);
  contents.observe(rail, { childList: true });
  contents.observe(prefs, { childList: true, subtree: true });
  contents.observe(rail.querySelector('.table-type'), { childList: true });
  contents.observe(table, { attributes: true, attributeFilter: ['data-control-slots'] });
  new MutationObserver(changes => {
    if (changes.some(change => change.oldValue !== felt.getAttribute(change.attributeName))) fit();
  }).observe(felt, { attributes: true, attributeOldValue: true, attributeFilter: ['data-rack-layout','data-sanma'] });
  document.fonts.addEventListener('loadingdone', fit);
}

// Keep each command in the host's normal event path, including on the
// menu when the user has rotated a crowded table or folded a shortcut.
function shortcutMenu() {
  const tools = [
    ['rivers','layers','捨て牌'], ['journal','history','対局記録'], ['rules','scroll-text','卓のルール'],
    ['yaku','book-open','役一覧'], ['help','circle-help','遊び方'], ['settings','settings','環境設定'],
  ];
  if (hasSlots()) {
    tools.push(['dora','layers','ドラと表示牌'], ['expand','maximize','卓を拡大']);
    if (document.querySelector('#game-rail [data-cmd="scenario"]')) tools.push(['scenario','check','課題を確認']);
    const order = controlsFor(game.table.controlLayout, innerHeight >= innerWidth).slots?.menu ?? [];
    const rank = ([key]) => order.includes(key) ? order.indexOf(key) : order.length;
    tools.sort((a,b) => rank(a) - rank(b));
  }
  const labels = hasSlots() && document.querySelector('#game-rail [data-cmd="labels"]');
  return tools.map(args=>tool(...args)).join('') + (labels
    ? `<button class="rail-tool" data-cmd="labels" aria-pressed="${labels.getAttribute('aria-pressed')}">${menuText('名札')}</button>` : '');
}
export function railHTML() {
  const labels = game.table?.layout?.labels === 'hub';
  const autoWin = menuText('自動和了');
  const custom = hasSlots();
  const additions = custom ? extraTools.map(args=>tool(...args)).join('') : '';
  const captions = custom && !game.ui?.icons ? ' data-captions' : '';
  const assists = custom ? handTools.filter(([key]) => game.table?.assists?.[key]).map(([key,label]) =>
    `<button role="switch" data-cmd="${key}" aria-label="${menuText(label)}" title="${menuText(label)}" aria-checked="false"><span>${menuText(label)}</span><small aria-hidden="true">${menuText('切')}</small></button>`).join('') : '';
  return `<div class="rail-name"><img draggable="false" src="${import.meta.env.BASE_URL}${game.mark}.svg" alt=""><h1>${escape(game.title)}</h1></div>
    <div class="table-type"></div>
    ${labels || custom ? `<div class="rail-inspect">
      ${labels ? `<button type="button" data-cmd="labels" aria-pressed="false" title="${menuText('各席の名札とドラ欄を表示')}">${menuText('名札')}</button>` : ''}
      ${custom || game.table.wall === 'tiles' ? `<button type="button" data-cmd="dora" aria-haspopup="dialog" aria-label="${escape(menuTitles.dora)}">${menuText('ドラ')}</button>` : ''}
    </div>` : ''}
    <div class="rail-prefs" role="group" aria-label="${menuText('対局アシスト')}">
      ${assists}${markerControls(game.table, false, notation)}
      <button role="switch" data-pref="noCalls" aria-checked="false"><i></i><span>${menuText('鳴有')}</span></button>
      <button role="switch" data-pref="autoWin" aria-checked="false" aria-label="${autoWin}" title="${menuText('ロン・ツモを自動で宣言')}"><span>${autoWin}</span><small aria-hidden="true">${menuText('切')}</small></button></div>
    <div class="rail-tools"${captions}>${additions}${tool('rivers', 'layers', '捨て牌')}${tool('rules', 'scroll-text', '卓のルール', 'wide-tool')}${tool('yaku', 'book-open', '役一覧', 'wide-tool')}${orientationButton()}${tool('expand', 'maximize', '卓を拡大', 'symbol-tool')}${tool('table-menu', 'sliders-horizontal', '卓上メニュー', 'symbol-tool')}</div>`;
}
export function updateRail(prefs, sanma = false) {
  const calls = document.querySelector('.rail-prefs [data-pref="noCalls"]');
  const label = t(prefs.noCalls ? '鳴無' : prefs.valueCallsOnly ? '役鳴' : '鳴有');
  const base = prefs.noCalls ? 'チー・ポン・大明槓を見送ります'
    : prefs.valueCallsOnly ? '役牌のポン・大明槓を確認します' : 'チー・ポン・大明槓を確認します';
  const description = notation.text(sanma ? base.replace('チー・', '') : base)
    + (sanma ? t('。北抜きとロンは可能です') : '');
  calls.querySelector('span').textContent = label;
  calls.setAttribute('aria-label', t('鳴きなし（鳴有・役鳴・鳴無）'));
  calls.setAttribute('aria-checked', String(prefs.noCalls));
  calls.setAttribute('aria-description', t('現在は{label}。{description}。',{label,description}));
  calls.title = label + ' · ' + description;
  const win = document.querySelector('.rail-prefs [data-pref="autoWin"]');
  win.querySelector('small').textContent = t(prefs.autoWin ? '入' : '切');
  win.setAttribute('aria-checked', String(prefs.autoWin));
}
export function menuHTML(name, state, prefs, log, tab, seat, announced = 0) {
  if (name === 'journal') return scoresHTML(state, log, tab);
  if (name === 'dora') {
    const bonuses = bonusTiles(state);
    const rows = state.dora.map((indicator, index) => {
      const bonus = bonuses[index];
      return `<tr><th scope="row">${index ? menuText('槓ドラ') + ' ' + index : menuText('表ドラ')}</th><td>${tile(indicator)}<span>${escape(tileName(indicator))}</span></td><td aria-hidden="true">→</td><td>${tile(bonus, { bonuses })}<strong>${escape(tileName(bonus))}</strong></td></tr>`;
    }).join('');
    const note = [state.rules?.sanma && '三麻では一萬の次は九萬、九萬の次は一萬です。抜いた北は1枚1翻。西が表示牌なら、その分も加わります。',
      '手牌・副露・河のドラは金色に光ります。赤ドラや槓ドラを含め、1枚で2翻以上になる牌は少し強く光ります。表示牌の次の牌は1枚につき1翻。同じ表示牌が2枚なら、そのドラは1枚で2翻になります。和了には別に役が必要です。'].filter(Boolean).map(menuText).join(locale === 'ja' || locale.startsWith('zh') ? '' : ' ');
    return `<table class="dora-guide"><thead><tr><td></td><th scope="col">${menuText('表示牌')}</th><td></td><th scope="col">${menuText('ドラ')}</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="dora-note">${note}</p>`;
  }
  if (name === 'rivers') {
    const bonuses = bonusTiles(state);
    const player = state.players[seat];
    const tabs = state.players
      .map(
        (p) =>
          `<button data-seat="${p.id}" aria-pressed="${p.id === seat}">${escape(t(p.wind))} · ${escape(playerName(p))}</button>`,
      )
      .join('');
    const discards = player.discards
      .map(
        (d, i) =>
          `<span class="record-tile${d.called ? ' was-called' : ''}" title="${escape(t('{n} 打目',{n:i + 1}))}${d.riichi ? ' · ' + menuText('立直') : ''}${d.called ? ' · ' + menuText('鳴かれた牌') : ''}">${tile(d.tile, { size: 'river', bonuses, sideways: d.riichi })}${d.called ? `<small>${menuText('鳴')}</small>` : ''}</span>`,
      )
      .join('');
    const melds = player.melds.map(m => meldHTML(m, seat, 'hand', { bonuses })).join('');
    const declared = state.result?.title === '流局' && '東南西北'.indexOf(player.wind) < announced;
    const hand = declared && state.result.revealed.find(h => h.id === seat);
    return `<div class="river-view"><div class="river-tabs">${tabs}</div>
    ${riverProfile(player, state)}
      ${player.north ? `<h3>${escape(t('抜き北　{n} 枚',{n:player.north}))}</h3><div class="record-hand">${tile('z4', { bonuses: [...bonuses,'z4'] }).repeat(player.north)}</div>` : ''}
      ${declared ? `<h3>${menuText(hand ? 'テンパイ' : 'ノーテン')}</h3>${hand ? `<div class="record-hand">${hand.hand.map(code => tile(code, { bonuses })).join('')}</div>` : ''}` : ''}
      ${melds ? `<h3>${menuText('鳴き・槓')}</h3><div class="record-melds">${melds}</div>` : ''}
      <div class="river-view-head"><h3>${escape(t('{name}の捨て牌',{name:playerName(player)}))}</h3><span>${escape(t('{n} 打',{n:player.discards.length}))}</span></div>
      <div class="record-river">${discards || `<p>${menuText('まだ捨て牌はありません。')}</p>`}</div></div>`;
  }
  return `<div class="salon-menu"><div class="menu-grid">${shortcutMenu()}</div>
  ${displaySettings()}
  <div class="speed-label"><span>${icon('fast-forward')}${menuText('対局速度')}</span><div class="segments">${['ゆっくり', '標準', '速い'].map((v, i) => `<button data-speed="${i}" aria-pressed="${prefs.speed === i}">${menuText(v)}</button>`).join('')}</div></div>
  ${hasSlots() ? switchRow('noCalls', menuText('鳴きなし'), prefs.noCalls) + switchRow('autoWin', menuText('自動和了'), prefs.autoWin) : ''}
  ${game.table?.assists?.tenpaiAuto ? switchRow('tenpaiAutoRiichi', menuText('立直成立時に聴牌オートを開始'), prefs.tenpaiAutoRiichi, menuText('自分の立直が成立すると、その局のツモ切りと和了を自動化します。')) : ''}
  ${markerControls(game.table, true, notation)}
  ${switchRow('valueCallsOnly', menuText('鳴有を役牌だけにする'), prefs.valueCallsOnly, menuText('役鳴では、白・發・中と場風・自風のポン、大明槓を確認します。鳴無の間は相手の捨て牌への鳴きを見送ります。ロンは可能です。'))}
  ${switchRow('muted', menuText('消音'), prefs.muted)}
  <button class="table-exit" data-cmd="title">${icon('door-open')}${menuText('保存してタイトルへ')}</button></div>`;
}
