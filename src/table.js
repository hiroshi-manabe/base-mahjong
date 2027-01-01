import { t, locale, number, playerName } from './i18n/index.js';
import { notation } from './games/current-notation.js';
import { escape } from './html.js';
import { waitPolicy } from './games/wait-panel.js';
import { tableSeat } from './games/seating.js';
import { hasOpponentDraw } from './discard-origin.js';
import './games/assists.css';
import { meterData, tableDice } from './games/table-ornaments.js';
import { mountScoreGaps, safeWinds } from './games/assists.js';
import { actionOrder } from './games/table-options.js';
import { callFocusTiles, handCallOptions } from './games/call-focus.js';
import { wallSpec } from './games/wall.js';
import { handAction } from './call-controls.js';
import { countPlayerName } from './player-name.js';
import { discardStyles, prepareRivers, riverRows } from './river-layout.js';
import { tile, tileName } from './tiles.js';
import { bonusTile, bonusTiles, bonusCount } from './dora.js';
import { icon } from './icons.js';
import { avatar, character } from './games/content.js';
import { game } from './games/catalog.js';
import { profileFor } from './games/formats.js';
import { artIndex, characterName, duelArt } from './duel-art.js';
import './melds.css';

const kanji = '〇一二三四五六七八九';
export const names = ['あなた', '旅人', '白鶴', '夜梟'];
// The opening normally introduces the selected character, not the generic
// player label. Prefer a nickname saved with this match when present.
export const selfName = p => p.id === 0 && p.name !== names[0] ? p.name : '';
const seats = ['自分', '下家', '対面', '上家'].map(v => t(v));
export { escape, tableSeat };
const frame = '<div class="inner-frame" aria-hidden="true"></div>';
export const lengths = { single: t('一局戦'), east: t('東風戦'), south: t('半荘戦') };
export const format = (value) => number(Number(value));
export const roundName = (state) => t('{wind}{n}局', {wind:t(state.roundWind), n:locale === 'ja' ? kanji[state.handNumber] : state.handNumber});
export const openingTitle = (s) => s.honba ? roundName(s) + '　' + (locale === 'ja' ? kanji[s.honba] ?? s.honba : s.honba) + t('本場') : roundName(s);
export function openingNote(s, previous) {
  const finalWind = { east: '東', south: '南' }[s.rules.length];
  if (!finalWind) return '';
  if (s.roundWind === finalWind && s.handNumber === (s.rules.sanma ? 3 : 4)) return 'オーラス';
  if (s.roundWind !== previous?.roundWind &&
      '東南西北'.indexOf(s.roundWind) > '東南西北'.indexOf(finalWind) && s.handNumber === 1)
    return t('{wind}入', {wind:t(s.roundWind)});
  return '';
}
export function portrait(players, id, mood = 'normal') {
  const person = character(players[id]?.characterId);
  if (person) return avatar(person.id, 'portrait', mood);
  return `<img class="portrait" draggable="false" src="${import.meta.env.BASE_URL}art/player-${artIndex(players, id)}.webp" width="44" height="44" alt="">`;
}
const windBadge = (player) =>
  `<span data-dealer="${t('親')}" class="wind ${player.wind === '東' ? 'dealer' : ''}">${t(player.wind)}</span>`;

function playingStyle(state, player) {
  if (player.id === 0 || state.legacyCPU) return;
  return profileFor(game, character(player.characterId), state.rules?.sanma, state.cpu?.[player.id - 1])?.style;
}

export function openingHTML(s, note = openingNote(s)) {
  const lineup = [...'東南西北'].slice(0, s.players.length).map((wind) => {
    const p = s.players.find(player => player.wind === wind);
    const player = character(p.characterId);
    // A numbered CPU card uses the label for its playing style. The human
    // only borrows the portrait, even when facing that same character.
    const nickname = selfName(p);
    const name = (game.art?.numbered && playingStyle(s, p)) || player?.name ||
      (p.id === 0 ? characterName(s.players, p.id) : p.name);
    return `<div class="opening-seat${p.id === 0 ? ' self' : ''}">
      ${duelArt(s.players, p.id, 'opening-art')}
      ${p.id === 0 ? `<span class="opening-ribbon">${t(nickname ? '自分' : 'あなた')}</span>` : ''}
      <div class="opening-player"><span>${t(wind)}</span>${nickname ? `<bdi data-font="name">${escape(nickname)}</bdi>` : escape(name)}<strong>${format(p.score)}</strong></div>
    </div>`;
  }).join('');
  const [round, honba] = openingTitle(s).split('　');
  return `<div class="opening-lineup">${lineup}</div>
    <div class="opening-title"><span>${t(note) || lengths[s.rules.length]}</span>${round}${honba ? `<span>${honba}</span>` : ''}</div>
    <button class="opening-skip" type="button">${t('スキップ')} ${icon('fast-forward')}</button>`;
}

function tilePiece(code, size, bonuses, sideways = false, solid = true, classes) {
  const face = tile(code, { size, sideways, bonuses, classes });
  if (!solid) return face;
  return `<span class="meld-piece${sideways ? ' sideways' : ''}${code === '_' ? ' face-down' : ''}">${face}<i class="tile-solid" aria-hidden="true"></i></span>`;
}

export function meldHTML(meld, owner, size = 'mini', { onTable = false, column, upper, bonuses } = {}) {
  const { tiles, calledIndex, concealed, added, from } = meld;
  const piece = (code, sideways = false, classes) => tilePiece(code, size, bonuses, sideways, onTable, classes);
  const track = column ? ` style="--meld-column:${column}"${upper ? ' data-upper-kan' : ''}` : '';
  if (concealed)
    return `<span class="meld closed-kan"${track} role="group" aria-label="${t('暗槓')}">${tiles.map((v, i) => piece(i === 0 || i === 3 ? '_' : v)).join('')}</span>`;
  const called = tiles[calledIndex];
  const upright = tiles.filter((_, index) => index !== calledIndex && (!added || index !== tiles.length - 1));
  const relative = meld.relative ?? (from - owner + 4) % 4;
  const position = relative === 3 ? 0 : relative === 2 ? 1 : upright.length;
  const pieces = upright.map((v) => piece(v));
  const side = piece(called, true);
  pieces.splice(
    position,
    0,
    added ? `<span class="stacked-kan">${side}${piece(tiles.at(-1), true, meld.pending ? 'kan-pending' : '')}</span>` : side,
  );
  const source = ['', '下家', '対面', '上家'][relative];
  const direct = !added && tiles.length === 4;
  const label = added ? t('加槓') : direct ? t('大明槓') : ({ chi: t('チー'), pon: t('ポン') })[meld.kind] || t('副露');
  return `<span class="meld${direct ? ' direct-kan' : ''}"${track} role="group" aria-label="${t('{seat}からの{call}', {seat:t(source),call:label})}">${pieces.join('')}</span>`;
}

// Keep the declaration visible during both replies and on a winning
// ron. A robbed tile never joins the confirmed melds or extracted Norths.
function publicClaim(s, id) {
  if (!s.rules?.sanma) return;
  if (s.pending?.player === id) return s.pending;
  if (s.result?.loser === id) return { type: s.result.source, kind: s.result.sourceKind, tile: s.result.tile };
}

function claimName(claim) {
  if (claim?.type === 'nuki') return t('北抜き');
  if (claim?.type === 'kan') return t(claim.kind === 'ankan' ? '暗槓' : '加槓');
  return '';
}

function tableMelds(s, player, bonuses) {
  // Keep the first call on the right. Only two complete four-tile rows
  // can share a column. A pon may still grow into an added kan.
  const groups = player.melds.slice().reverse();
  const claim = publicClaim(s, player.id);
  if (claim?.kind === 'kakan') {
    const same = code => code.replace('0', '5') === claim.tile.replace('0', '5');
    const index = groups.findIndex(m => m.kind === 'pon' && same(m.tiles[0]));
    const pon = groups[index];
    if (pon) groups[index] = { ...pon, added: true, pending: true, tiles: [...pon.tiles, claim.tile] };
  }
  const [first, second] = player.id ? player.melds.filter(m => m.tiles.length === 4 && !m.added) : [];
  const base = second && groups.filter(m => m !== second);
  return groups.map(meld => meldHTML(meld, player.id, 'mini', {
    onTable: true, bonuses,
    // Column one is the concealed hand. The grid only applies when the
    // measured rack needs a second row, including after a resize.
    column: base && base.indexOf(meld === second ? first : meld) + 2,
    upper: meld === second,
  })).join('');
}

function river(player, seat, last, showCalledDiscards, bonuses) {
  let carryRiichi = false, declaration = -1;
  const visible = [];
  for (const [index, d] of player.discards.entries()) {
    // Only transfer the riichi marker if its original slot is omitted.
    if (d.called && !showCalledDiscards) {
      carryRiichi ||= d.riichi;
      continue;
    }
    const sideways = d.riichi || carryRiichi;
    if (sideways) declaration = visible.length;
    carryRiichi = false;
    const active = !d.called && last?.player === player.id && index === player.discards.length - 1;
    const discard = tile(d.tile, {
      size: 'river', onTable: true, bonuses,
      sideways,
      called: d.called,
      classes: [active ? 'latest-tile' : '', d.tsumogiri ? 'tsumogiri' : ''].join(' '),
    });
    visible.push(discard);
  }
  const styles = discardStyles(seat, declaration);
  const slots = visible.map((discard, i) =>
    `<span class="river-slot" style="${styles[i] ?? ''}"><i class="river-shadow" aria-hidden="true"></i>${discard}</span>`);
  const rows = riverRows(seat, slots).map(({ style, tiles }) =>
    `<div class="river-row" style="${style}">${tiles.join('')}</div>`);
  return `<div class="river-anchor seat-${seat}" data-player="${player.id}"><div class="river" data-inspect-seat="${player.id}" aria-label="${escape(t('{player}の捨て牌',{player:playerName(player)}))}">${rows.join('')}</div></div>`;
}

// A short cast label never replaces the human's chosen name or the full
// identity recorded for this match and read aloud by the river buttons.
const tableName = p => p.id === 0 ? playerName(p) : character(p.characterId)?.tableName || playerName(p);

const display = game.table?.display;
const anyDisplay = key => display && [display, display.portrait, display.landscape].some(d => d?.[key]);
function seatBadge(state, p, current, declaration) {
  const meter = display?.badgeMeter && display.badgeMeter !== 'none' && meterData(state, p, display.badgeMeter);
  const { players } = state;
  const seat = tableSeat(players, p.id);
  const role = p.id === 0 ? character(p.characterId)?.tableName || characterName(players, 0) : seats[seat];
  const name = tableName(p);
  const letters = Math.max(1, countPlayerName(name));
  const style = letters <= 4 && playingStyle(state, p);
  return `<button type="button" class="nameplate seat-${seat} ${current ? 'current' : ''}" data-river-owner="${p.id}" data-avatar="${escape(p.characterId || '')}" ${meter?.label ? `aria-description="${meter.label}"` : ''}aria-label="${seats[seat]}、${t(p.wind)}${t('家')}、${escape(playerName(p))}${t('の捨て牌を見る、')}${format(p.score)}${t('点')}${p.riichi ? '、' + riichiLabel : ''}${declaration ? '、' + escape(declaration.text) : ''}">
    ${portrait(players, p.id)}<span class="seat-text">
      <span class="seat-role" data-short="${escape(role.slice(0,1))}">${windBadge(p)}<span>${escape(role)}</span></span><span class="seat-name" style="--letters:${letters}">${escape(name)}</span>
      ${style ? `<span class="seat-style">${escape(style)}</span>` : ''}
    </span>${meter ? meter.html : ''}${declaration ? `<strong data-declaration="${declaration.status}" class="seat-declaration${declaration.active ? ' speaking' : ''}">${escape(declaration.text)}</strong>`
      : p.riichi ? `<span class="riichi-pin" aria-hidden="true">${riichiLabel}</span>` : ''}</button>`;
}

function opponent(s, p, current, declaration, revealed, bonuses) {
  const players = s.players;
  const seat = tableSeat(players, p.id);
  const backs = Array.from({ length: Math.max(0, Math.min(14, p.concealedCount)) }, () =>
    tile('_', { size: 'back' }),
  ).join('');
  const lowered = Boolean(declaration || revealed);
  const laid = lowered
    ? (revealed?.hand ?? Array(p.concealedCount).fill('_')).map(code => tilePiece(code, 'river', bonuses)).join('')
    : backs;
  const melding = tableMelds(s, p, bonuses);
  // A kan also replaces three concealed slots. Keep the draw slot empty
  // between turns so centering the whole row never moves the other tiles.
  const slots = 14 - 3 * p.melds.length;
  const pending = (!lowered || revealed?.winning) && hasOpponentDraw(s, p);
  return `<div class="rack-anchor seat-${seat}" data-player="${p.id}"><div class="opponent-hand seat-${seat}" data-inspect-seat="${p.id}" aria-label="${escape(t('{player}の手牌',{player:playerName(p)}))}"><div class="concealed${lowered ? ' laid-hand' : ''}${pending ? ' draw-pending' : ''}" style="--slots:${slots}">${laid}</div>${melding}</div></div>${seatBadge(s, p, current, declaration)}`;
}

export function drawLabel(ready) {
  return ready ? { status: 'tenpai', text: notation.term('テンパイ') } : { status: 'noten', text: notation.term('ノーテン') };
}

function drawSeat(s, p, announced, speaker) {
  if (s.result?.title !== '流局') return {};
  const order = '東南西北'.indexOf(p.wind) + 1;
  if (order > announced) return {};
  const revealed = s.result.revealed.find(h => h.id === p.id);
  return { revealed, declaration: { ...drawLabel(revealed), active: p.id === speaker } };
}

const riichiLabel = escape(notation.yaku('立直'));
const readyLabel = escape(notation.term('聴牌'));
const doraName = notation.yaku('ドラ');
const doraLabel = s => `${doraName}${t('表示牌')} ${s.dora.map(tileName).join('・')}。${doraName}${t('を確認')}`;

// A diagram of the public draw count, not a reconstruction of the
// wall. The compass already announces the number to screen readers.
function countWall({ remaining, players }) {
  if (game.table?.wall !== 'count') return '';
  const { draws } = wallSpec(players.length);
  const count = Math.max(0, Math.min(draws, remaining));
  return `<div class="count-wall" aria-hidden="true">${t('残り {n} 枚',{n:count})}
    <div>${'<i></i>'.repeat(count)}${'<i class="spent"></i>'.repeat(draws - count)}</div></div>`;
}

const hubLabels = game.table?.layout?.labels === 'hub';

function counters(s) {
  return `<span title="${t('本場')}" aria-label="${s.honba}${t('本場')}"><i class="stick honba"></i>${s.honba}</span><span title="${t('供託')}" aria-label="${t('供託')} ${s.riichiSticks}${t('本')}"><i class="stick bet" aria-hidden="true"></i>${s.riichiSticks}</span>`;
}

// Sanma has fixed tile rules. Its saved settings deliberately omit both
// four-player switches, even when the same game offers both formats.
export function tableRuleLabels(rules) {
  return {
    tanyao: t(rules.sanma || rules.openTanyao ? '喰いタンあり' : '喰いタンなし'),
    reds: t(rules.sanma || rules.redFives ? '赤ドラあり' : '赤ドラなし'),
  };
}

function tableSummary({ rules }) {
  if (!hubLabels || !rules) return '';
  const { tanyao, reds } = tableRuleLabels(rules);
  return `<button type="button" class="table-summary" data-cmd="rules" aria-haspopup="dialog" title="${t('卓のルール')}">
    <strong>${lengths[rules.length]}</strong>
    <span>${tanyao}</span>
    <span>${escape(notation.text(reds))}</span>
  </button>`;
}

function doraContents(s) {
  const doraTiles = s.dora.map(code => tile(code, { size: 'indicator' })).join('');
  const back = anyDisplay('doraBack') ? tile('_',{size:'indicator'}) : '';
  const closedSlots = `<span class="dora-slot" aria-hidden="true">${back}</span>`.repeat(Math.max(0, 5 - s.dora.length));
  const left = anyDisplay('remaining') ? `<div class="display-remaining"><small>${t('残り')}</small><b>${s.remaining}</b></div>` : '';
  return `${left}<div class="dora-line">${doraTiles}${closedSlots}</div>
    <div class="table-counters">${counters(s)}</div>`;
}

export function feltHTML(s, last, options) {
  return `${frame}${tableSummary(s)}
    <div class="dora"><button type="button" class="board-label dora-inspect" data-cmd="dora" aria-haspopup="dialog" aria-label="${escape(doraLabel(s))}">${escape(doraName)}<span>${t('表示牌')}</span>${icon('chevron-right')}</button>${doraContents(s)}</div>
    ${piecesHTML(s, last, options)}`;
}

function gapOption(s) {
  const option = game.table?.assists?.scoreGaps;
  return s.phase === 'playing' && option !== 'off' && option;
}

// A replacement draw can arrive between pointerdown and pointerup on
// the dora inspector. Keep the actual button attached so the browser
// can finish the click, even when the number of indicators has changed.
export function renderFelt(felt, s, last, options) {
  const gaps = gapOption(s);
  const previous = gaps && felt.querySelector('[data-gap-view]')?.dataset.gapView;
  const panel = felt.querySelector(':scope > .dora');
  if (!panel) {
    felt.innerHTML = feltHTML(s, last, options);
  } else {
    const pieces = piecesHTML(s, last, options);
    const button = panel.querySelector('.dora-inspect');
    button.setAttribute('aria-label', doraLabel(s));
    function replaceAfter(node, markup) {
      while (node.nextSibling) node.nextSibling.remove();
      node.insertAdjacentHTML('afterend', markup);
    }
    replaceAfter(button, doraContents(s));
    replaceAfter(panel, pieces);
  }
  if (gaps) mountScoreGaps(felt, gaps, s.players, previous);
}

// An ankan has no existing pon to hold a provisional fourth tile. Use
// the same reserved space as a North declaration, outside the count.
function northRow(s, player, bonuses) {
  const claim = publicClaim(s, player.id);
  const pending = claim?.kind === 'kakan' ? '' : claimName(claim);
  const count = player.north ?? 0;
  if (!count && !pending) return '';
  const label = escape(playerName(player)) + (count ? t('の抜き北') + count + t('枚') : '') + (pending ? '、' + pending + t('宣言牌') : '');
  return `<div class="nuki-row seat-${tableSeat(s.players, player.id)}" data-player="${player.id}" data-north="${count}" data-inspect-seat="${player.id}" role="group" aria-label="${label}">
    ${count ? `<span class="nuki-confirmed">${tile('z4', { size: 'mini', bonuses: [...bonuses, 'z4'] }).repeat(count)}<b>×${count}</b></span>` : ''}
    ${pending ? `<span class="claim-tile ${claim.type}-pending">${tile(claim.tile, { size: 'mini', bonuses })}</span>` : ''}
  </div>`;
}

function piecesHTML(s, last, { announced = 0, drawSettled = false, drawSpeaker, winnerOpen, openHands, showCalledDiscards = false } = {}) {
  prepareRivers(!!s.rules?.sanma);
  const turn = s.result?.title === '流局' ? null : s.turn;
  const players = drawSettled && s.result?.title === '流局'
    ? s.players.map(p => ({ ...p, score: p.score + s.result.deltas[p.id] })) : s.players;
  const compass = players.map((p) => {
    const score = format(p.score);
    return `<button type="button" class="center-seat seat-${tableSeat(players, p.id)}${turn === p.id ? ' current' : ''}" data-river-owner="${p.id}" aria-label="${escape(playerName(p))}、${t(p.wind)}${t('家')}、${score}${t('点')}${t('、捨て牌を見る')}">
      <span class="seat-identity">${windBadge(p)}<span class="seat-label">${escape(tableName(p))}</span></span><strong class="table-score${score.length > 6 ? ' long-score' : ''}">${score}</strong></button>`;
  }).join('');
  const bonuses = bonusTiles(s);
  const rivers = players.map((p) => river(p, tableSeat(players, p.id), last, showCalledDiscards, bonuses));
  const round = `<b>${roundName(s)}</b><div ${s.remaining === 0 ? 'data-wall-empty ' : ''}aria-label="${t('残り {n} 枚',{n:s.remaining})}"><strong>${s.remaining}</strong></div>${hubLabels || anyDisplay('counters') || anyDisplay('doraAt') ? `<div class="hub-counters">${counters(s)}</div>` : ''}`;
  const dealer = players.find(p => p.wind === '東');
  const pin = dealer && anyDisplay('dealer') ? `<i class="dealer-pin seat-${tableSeat(players,dealer.id)}" aria-hidden="true">${t('親')}</i>` : '';
  const dice = anyDisplay('dice') ? tableDice(s) : '';
  const display = gapOption(s) ? `<button type="button" class="round-display">${round}</button>`
    : `<div class="round-display">${round}</div>`;
  return `${countWall(s)}${players
      .slice(1)
      .map((p) => {
        const { declaration, revealed } = drawSeat(s, p, announced, drawSpeaker);
        // Ron stays in the discarder’s river. Only the standing tiles
        // already on this rack turn over. Tsumo keeps its separate slot.
        const win = winnerOpen && s.result?.winner === p.id &&
          {winning:true, hand:s.result.hand.slice(0,p.concealedCount)};
        return opponent(s, p, turn === p.id, declaration, win || openHands?.[p.id] || revealed, bonuses);
      })
      .join('')}
    ${s.rules?.sanma ? players.map(p => northRow(s, p, bonuses)).join('') : ''}
    <div class="ground">
      <div class="compass" aria-label="${t('持ち点・局・残り枚数')}">
        <div class="compass-face">
          <div class="compass-ring">${compass}${display}${pin}${dice}</div>
          ${players.filter((p) => p.riichi).map((p) => `<div class="bet-anchor seat-${tableSeat(players, p.id)}" data-player="${p.id}"><i class="stick bet" aria-hidden="true"></i></div>`).join('')}
        </div>
      </div>
      <div class="river-plane">${rivers.join('')}</div>
    </div>`;
}

// Artwork can replace the lettering, never the engine's command or label.
function decision(type, style, target, label) {
  const source = game.table?.actionImages?.[type];
  const text = escape(t(label));
  const inner = source
    ? `<span>${text}</span><img class="action-image" src="${escape(import.meta.env.BASE_URL + source)}" draggable="false" alt="">`
    : text;
  const layout = game.table?.actionLayout ? ` data-decision="${type}"` : '';
  return `<button class="call-btn ${style}" ${target}${layout}>${inner}</button>`;
}

// Keep all legal alternatives reachable on narrow screens. Most decisions take
// a single tap; only a call with more than one tile combination opens a picker.
function callButtons(actions, riichi, picker, bonuses, handOptions) {
  if (riichi) return `<button class="call-btn" data-cmd="cancel-riichi">${t('取消')}</button>`;
  const calls = actions.filter(a => !['discard', 'riichi', 'next'].includes(a.type));
  const variants = picker && calls.filter(a => a.type === picker);
  if (variants?.length > 1) {
    const back = `<button class="call-btn" data-call-picker="">${t('戻る')}</button>`;
    if (handOptions && game.table.callSelection === 'hand') return back;
    const choices = variants.map(a => {
      const label = t(a.label) + ' ' + a.tiles.map(tileName).join('・');
      const muted = handOptions && !handOptions.matching.has(a) ? ' call-muted' : '';
      return `<button class="call-btn variant${muted}" data-action="${escape(a.id)}" aria-label="${escape(label)}"><span class="call-tiles">${a.tiles.map(v => tile(v, { size: 'mini', bonuses })).join('')}</span></button>`;
    });
    return choices.join('') + back;
  }
  const buttons = [];
  for (const type of actionOrder(game.table?.actionOrder)) {
    const group = actions.filter(a => a.type === type);
    if (!group.length) continue;
    if (type === 'riichi') {
      buttons.push(decision(type, 'primary', 'data-cmd="riichi"', t('リーチ')));
      continue;
    }
    const choice = group[0];
    const style = type === 'ron' || type === 'tsumo' ? 'win' : type === 'pass' ? 'pass' : 'primary';
    const target = group.length > 1 ? `data-call-picker="${type}"` : `data-action="${escape(choice.id)}"`;
    buttons.push(decision(type, style, target, choice.label));
  }
  return buttons.join('');
}

function handStatus(s, bonuses, showWaits) {
  if (!s.waits?.length) return `<span>${s.shanten === -1 ? escape(notation.text('和了形')) : s.shanten === 0 ? readyLabel : s.shanten + ' ' + t('向聴')}</span>`;
  if (!showWaits) return `<span>${readyLabel}</span>`;
  const faces = s.waits.map(v => tile(v, { size: 'mini', bonuses })).join('');
  if (!s.waitPreview) return `<span>${readyLabel}</span><span class="waits">${t('待ち')} ${faces}</span>`;
  return `<button class="waits" data-cmd="waits" aria-expanded="false" aria-controls="wait-preview" aria-label="${t('待ち牌の詳細')}　${s.waits.map(tileName).join('、')}">${t('待ち')} ${faces}</button>`;
}

export function rackHTML(s, { riichi, picker, callFirst = null, selected, discard = 'immediate', showHints, automatic, announced = 0, drawSettled = false, drawSpeaker, winnerOpen }) {
  const self = drawSettled && s.result?.title === '流局'
    ? { ...s.players[0], score: s.players[0].score + s.result.deltas[0] } : s.players[0];
  const { declaration, revealed } = drawSeat(s, self, announced, drawSpeaker);
  const winning = winnerOpen && s.result?.winner === 0;
  const lowered = Boolean(declaration || winning);
  const bonuses = bonusTiles(s);
  const active = s.actions.some(a => a.type === (riichi ? 'riichi' : 'discard'));
  const choice = selected == null ? null : handAction(s, s.actions, riichi, selected);
  const entries = [
    ...s.hand.map((code) => ({ code, drawn: false })),
    ...(s.drawn ? [{ code: s.drawn, drawn: true }] : []),
  ];
  const handOptions = picker && s.phase === 'playing' && !s.presenting
    ? handCallOptions(s.hand, s.actions, picker, game.table?.callSelection, callFirst) : null;
  const focus = !handOptions && game.table?.layout?.callFocus === true && s.phase === 'playing' && !s.presenting
    ? callFocusTiles(s.actions, picker) : null;
  const hints = waitPolicy(game.table?.waitPanel, { showHints }, riichi || self.riichi);
  const markSafe = game.table?.assists?.safeTiles && showHints && s.phase === 'playing' && !s.presenting;
  // Reserve the separate draw slot between turns. A hand immediately
  // after chi/pon already fills it, even though there is no drawn tile.
  const reserve = !s.drawn && entries.length === 13 - self.melds.length * 3;
  const tiles = entries
    .map(({ code, drawn }, index) => {
      if (lowered) return tilePiece(revealed || winning ? code : '_', 'hand', bonuses);
      const action = handAction(s, s.actions, riichi, index);
      const count = bonusCount(code, bonuses);
      const bonus = count ? `、${escape(doraName)}${count}` : '';
      const hint = (hints.markers || hints.preview) && action && s.previews?.[code];
      const marker = hint && hints.markers ? 'data-ready' : '';
      const preview = hint && hints.preview ? `data-preview="${code}" aria-description="${t('打牌後の待ちを表示')}"`
        : marker ? `aria-description="${t('打牌後に')}${readyLabel}"` : '';
      const winds = markSafe && action ? safeWinds(s.players, code) : [];
      const safety = winds.length ? '、' + winds.map(v => t(v)).join('・') + t('家の現物') : '';
      const badge = winds.length ? `<span class="safe-winds${winds.length === 3 ? ' three' : ''}" aria-hidden="true">${winds.map(v => t(v)).join('')}</span>` : '';
      const slot = handOptions?.slots.get(index);
      const muted = (handOptions ? !slot : focus && !focus.has(code)) ? ' call-muted' : '';
      const select = action && discard === 'button';
      const pressed = handOptions ? callFirst === index : selected === index;
      let intent = select ? t('を選択') : action ? t('を打牌') : '';
      let target = action ? `data-hand="${index}" data-action="${escape(action.id)}"` : 'disabled';
      if (slot) {
        target = `data-call-tile="${index}"`;
        intent = pressed ? t('の選択を解除') : t('を鳴きに使う');
        if (slot.action) {
          target += ` data-call-partner="${slot.partner}"`;
          intent = t('と{tile}で{call}',{tile:tileName(s.hand[slot.partner]),call:t(slot.action.label)});
        }
      }
      return `<button ${marker} ${preview} class="hand-tile${muted} ${count ? 'hand-dora' : ''} ${count >= 2 ? 'multi-dora' : ''} ${drawn ? 'drawn' : ''} ${pressed ? 'selected' : ''}" ${target} ${select || slot ? `aria-pressed="${pressed}"` : ''} aria-label="${drawn ? t('ツモ牌') + ' ' : ''}${tileName(code)}${escape(intent)}${bonus}${safety}">${tile(code)}${badge}</button>`;
    })
    .join('');
  let message = t('他家の手番');
  if (s.presenting) message = s.presenting;
  else if (s.phase === 'result' || s.phase === 'finished') message = t('対局結果');
  else if (automatic?.type === 'ron' || automatic?.type === 'tsumo') message = t('和了を宣言中');
  else if (handOptions) message = callFirst !== null ? 'もう1枚を選択' :
    game.table.callSelection === 'both' ? '手牌か組み合わせを選択' : '鳴く牌を選択';
  else if (choice && discard === 'button') message = t('「打牌」で確定');
  else if (riichi) message = t('立直の宣言牌を選択');
  else if (s.actions.some(a => a.type === 'tsumo')) message = t('ツモできます');
  else if (s.actions.some(a => a.type === 'ron')) {
    const claim = claimName(s.pending);
    message = claim ? claim + t('にロンできます') : t('ロンできます');
  }
  else if (active)
    message = choice ? 'もう一度押して打牌' : discard === 'immediate' ? '牌を選んで打牌' : '打つ牌を選択';
  else if (s.actions.length) message = t('鳴くか選択');
  let callBar = s.presenting ? '' : s.phase === 'playing' ? callButtons(s.actions, riichi, picker, bonuses, handOptions)
    : `<button class="call-btn primary" data-cmd="result">${t('結果を見る')}</button>`;
  if (discard === 'button' && active && !picker && !s.presenting && s.phase === 'playing') {
    const target = choice ? `data-action="${escape(choice.id)}" aria-label="${riichi ? riichiLabel + t('して') : ''}${tileName(choice.tile)}${t('を打牌')}"` : 'disabled';
    callBar += `<button type="button" class="call-btn primary" data-confirm-discard ${target}>${t('打牌')}</button>`;
  }
  return `${frame}<div class="rack-header">${seatBadge(s, self, s.turn === 0 && s.result?.title !== '流局', declaration)}
    <div class="turn-message ${active || s.actions.length ? 'active' : !s.presenting && s.phase === 'playing' && !automatic ? 'idle' : ''}"><i></i>${escape(notation.text(message))}</div></div>
    <div id="wait-preview" class="wait-preview" hidden role="status" aria-atomic="true"></div>
    <div class="rack-pieces"><div class="hand${reserve ? ' reserve-draw' : ''}${lowered ? ' laid-hand' : ''}${winning && s.drawn ? ' win-draw' : ''}">${tiles}</div><div class="own-melds">${tableMelds(s, self, bonuses)}</div></div>
    <div class="rack-foot"><div class="hand-state">${icon('layers')}${s.furiten ? `<span class="warning">${escape(notation.text(s.furitenReason || t('フリテン')))}</span>` : ''}${showHints ? handStatus(s, bonuses, hints.current) : t('手牌')}</div>
    <div class="call-actions" role="group" aria-label="${discard === 'button' ? t('打牌')+'・' : ''}${t('鳴き・')}${escape(notation.term('和了'))}${t('の選択')}">${callBar}</div></div>`;
}

export const declarations = { chi: t('チー'), pon: t('ポン'), kan: t('カン'), nuki: t('北抜き'), riichi: t('リーチ'), ron: t('ロン'), tsumo: t('ツモ') };

// Store only public event data. Concealed draws and private options never
// enter the journal. Entries from earlier versions retain their literal text.
export function journalEntry(s) {
  const { type, player, tile, intervention } = s.event;
  const entry = {type,roundWind:s.roundWind,handNumber:s.handNumber};
  if (s.players[player]) {
    const {id,name,characterId} = s.players[player];
    entry.actor = {id,name,characterId};
  }
  if (intervention) entry.intervention = intervention;
  else if (type === 'deal') entry.honba = s.honba;
  else if (type === 'discard' || type === 'riichi') entry.tile = tile;
  else if (type === 'drawGame') entry.reason = s.result.title;
  else if (type === 'dora') {
    entry.tile = tile;
    entry.bonus = bonusTile(tile,s.rules);
  } else if (type !== 'end' && !Object.hasOwn(declarations,type)) return;
  return entry;
}

function journalText(e) {
  if (!e.type) return e.text;
  const player = playerName(e.actor);
  if (e.intervention) return (e.actor?.id ? player + '　' : '') + t(e.intervention === 'exchange' ? '手牌を1枚交換' : '手牌を配り直し');
  switch (e.type) {
    case 'deal': return e.honba + t('本場') + '　' + t('配牌');
    case 'riichi': return player + '　' + notation.yaku('立直') + '　' + tileName(e.tile);
    case 'discard': return player + '　' + t('打') + ' ' + tileName(e.tile);
    case 'drawGame': return notation.text(e.reason);
    case 'dora': return `${notation.yaku('槓ドラ')}　${tileName(e.bonus)}（${t('表示牌')} ${tileName(e.tile)}）`;
    case 'end': return t('対局終了');
    default: return player + '　' + declarations[e.type];
  }
}

export function scoresHTML(s, log, tab) {
  const tabs = `<div class="score-tabs" aria-label="${t('卓情報')}"><button data-tab="scores" aria-pressed="${tab === 'scores'}">${icon('users')}${t('対局者')}</button><button data-tab="log" aria-pressed="${tab === 'log'}">${icon('history')}${t('対局ログ')}</button></div>`;
  if (tab === 'log')
    return (
      tabs +
      `<div class="log-list">${
        log
          .slice(-40)
          .reverse()
          .map(
            (e) =>
              `<div class="log-row"><small>${escape(e.round ?? roundName(e))}</small><span>${escape(journalText(e))}</span></div>`,
          )
          .join('') || t('配牌中…')
      }</div>`
    );
  return (
    tabs +
    `<div class="roster">${s.players
      .map(
        (p) => `<div class="player ${p.id === 0 ? 'self' : ''}">
    ${portrait(s.players, p.id)}<div class="player-info"><div>${windBadge(p)}<b>${escape(playerName(p))}</b></div><small>${p.id === 0 ? 'PLAYER' : 'CPU'}${p.riichi ? ' · ' + riichiLabel : ''}</small></div>
    <strong>${format(p.score)}</strong></div>`,
      )
      .join('')}</div>`
  );
}

export function switchRow(key, text, value, description = '') {
  return `<button class="switch-row" data-pref="${key}" role="switch" aria-checked="${!!value}"><span>${text}${description ? `<small>${description}</small>` : ''}</span><i class="toggle"></i></button>`;
}
