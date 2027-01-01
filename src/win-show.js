import './win-show.css';
import { displayFor } from './games/display-options.js';
import './games/score-layout.css';
import './games/result-frames.css';
import { mountResultFrames } from './games/result-frames.js';
import { bonusTiles } from './dora.js';
import { duelArt } from './duel-art.js';
import { augmentOpening, augmentReading, replaceResult, resultEntry } from './games/extensions.js';
import { readingData } from './games/extension-host.js';
import { prepareScoreArt } from './games/score-art.js';
import { settlementData, standingsData } from './games/results.js';
import { countBalances, transferPlan } from './games/transfer.js';
import { t, locale, playerName } from './i18n/index.js';
import { game } from './games/catalog.js';
import { notation } from './games/current-notation.js';
import { icon } from './icons.js';
import { sound } from './sound.js';
import { drawLabel, escape, format, meldHTML, portrait, roundName } from './table.js';
import { tile, tileName } from './tiles.js';

const inkDigits = '〇一二三四五六七八九';
const signed = (n) => (n > 0 ? '+' : '') + format(n);
const html = (key, args) => escape(t(key, args));
const resultText = text => escape(notation.text(text));
const seat = p => t('{wind}家', { wind:t(p.wind) });
const rank = n => html('{n}位', { n });
const yakuName = yaku => escape(notation.yaku(yaku.name));

export function limitName(r, rules) {
  if (r.yakuman) return r.yakuman === 1 ? '役満' : (inkDigits[r.yakuman] || r.yakuman) + '倍役満';
  if (r.han >= 13) return '数え役満';
  if (r.han >= 11) return '三倍満';
  if (r.han >= 8) return '倍満';
  if (r.han >= 6) return '跳満';
  if (r.han >= 5 || r.fu * 2 ** (r.han + 2) >= (rules.kiriage ? 1920 : 2000)) return '満貫';
  return '';
}

export function yakuCues(yaku) {
  const paired = new Set();
  return yaku.flatMap((item, index) => {
    if (paired.has(index)) return [];
    const wind = /^(場風|自風) ([東南西北])$/.exec(item.name);
    if (wind) {
      const counterpart = (wind[1] === '場風' ? '自風' : '場風') + ' ' + wind[2];
      const other = yaku.findIndex(candidate => candidate.name === counterpart);
      if (other > index) {
        paired.add(other);
        return [{ name: 'ダブ' + wind[2], han: item.han + yaku[other].han,
          label: item.name + '・' + counterpart, rows: [index, other] }];
      }
    }
    return [{ ...item, label: item.name, rows: [index] }];
  });
}

function yakuValue(yaku) {
  if (yaku.yakuman) return (yaku.yakuman > 1 ? (inkDigits[yaku.yakuman] || yaku.yakuman) + '倍' : '') + '役満';
  return yaku.han + ' 翻';
}

// The extension contract and recording cues use the original Japanese amount.
// Only the visible captions and accessibility labels follow the UI language.
function valueText(yaku) {
  return yaku.yakuman || locale === 'ja' ? notation.text(yakuValue(yaku)) : t('{n} 翻', { n:yaku.han });
}

function handRow(tiles, melds, id, dora, rules, win = false) {
  const bonuses = bonusTiles({ dora, rules });
  // Only the bottom row contributes to the length of each meld.
  const slots = melds.reduce((sum, m) => {
    return sum + m.tiles.length - Number(!!m.added) + (m.concealed ? .15 : .49);
  }, tiles.length);
  const faces = tiles.map((v, i) => tile(v, {
    bonuses, size: win ? 'hand' : 'mini', classes: win && i === tiles.length - 1 ? 'winning-tile' : '',
  }));
  return `<div class="win-hand" style="--slots:${slots}">${faces.join('')}${melds.map((m) => meldHTML(m, id, win ? 'hand' : 'mini', { bonuses })).join('')}</div>`;
}

// The panel projects an entire plane. A wall, however, descends from
// its face towards the centre of the composition. Counter the plane's
// lateral drift without measuring the animated or partially hidden row.
function projectWinningRow(hand) {
  let x = 0;
  const slots = [];
  for (const tile of hand.querySelectorAll('.mj-tile')) {
    const stacked = tile.closest('.stacked-kan');
    if (stacked && tile === stacked.lastElementChild) {
      slots.push([tile, slots.at(-1)[1]]);
      continue;
    }
    const group = tile.closest('.meld');
    if (group && group.firstElementChild === (stacked || tile)) x += .15;
    if (tile.classList.contains('winning-tile')) x += .2;
    const width = tile.classList.contains('mj-tile--sideways') ? 1.34 : 1;
    slots.push([tile, x + width / 2]);
    x += width;
  }
  for (const [tile, centre] of slots) {
    // Project the foot onto the plane of the faces. A typical 14-tile
    // row spans 83cqw at a distance of 65cqw. Bank the eye by -3°,
    // then select the closest of seven views (.075 tile widths apart).
    const offset = centre / x - .5;
    const pitch = 20 * Math.PI / 180, depth = 16 / 21;
    const shift = depth * (Math.sin(-3 * Math.PI / 180) * Math.sin(pitch) - offset * 83 / 65)
      / (Math.cos(pitch) + depth * 83 / (65 * x));
    tile.style.setProperty('--wall-view', Math.min(6, Math.round(Math.abs(shift) / .075)));
    tile.style.setProperty('--wall-sign', shift < 0 ? -1 : 1);
    tile.style.setProperty('--wall-order', -1 - Math.round(Math.abs(offset) * 100));
  }
}

function indicators(label, tiles) {
  if (!tiles?.length) return '';
  return `<span class="score-indicators"><span>${resultText(label)}</span>${tiles.map((v) => tile(v, { size: 'mini' })).join('')}</span>`;
}

function paymentRoute(data) {
  if (game.table?.effects?.transfer !== 'flow') return '';
  const route = transferPlan(data)?.route?.replace(/[東南西北]/g, wind => t(wind));
  return route ? `<div class="payment-route">${escape(route)}</div>` : '';
}

function showRanks() {
  return game.table?.display && displayFor(game.table.display, matchMedia('(orientation: portrait)').matches).ranks;
}

function rankBadge({beforeRank,afterRank}) {
  return `<span class="payment-rank" aria-label="${html('精算前 {before} 位、精算後 {after} 位', {before:beforeRank, after:afterRank})}">${beforeRank === afterRank ? '' : beforeRank + '→'}${rank(afterRank)}</span>`;
}

function payments(s) {
  const r = s.result;
  const extras = [];
  const draw = r.kind === 'draw';
  const data = settlementData(s);
  const { seats, wins, deposits, honbaPoints } = data;
  const ranks = showRanks();
  const liabilities = wins.flatMap(w => w.yaku.filter(y => y.liable != null));
  const multiple = wins.length > 1 || r.moreWinners;
  if (!draw) {
    if (multiple) extras.push(html(r.moreWinners ? 'ダブロン　1人目' : 'ダブロン合計'));
    if (r.kind === 'ron') extras.push(html('放銃 {name}', {name:playerName(s.players[r.loser])}));
    for (const y of liabilities) {
      const payer = s.players[y.liable];
      extras.push(`<span class="pao-note">${html('責任払い　{seat} {name}（{yaku}）', {seat:seat(payer), name:playerName(payer), yaku:notation.yaku(y.name)})}</span>`);
    }
    if (honbaPoints > 0) extras.push(html('本場 {n}点', {n:format(honbaPoints)}));
    if (deposits > 0) extras.push(html('供託 {n}点', {n:format(deposits)}));
  } else {
    if (!r.deltas.some(Boolean)) extras.push(html('点棒移動なし'));
    else if (r.title === '流局') extras.push(resultText('ノーテン罰符'));
    if (s.riichiSticks) extras.push(html('供託 {n}本', {n:s.riichiSticks}));
  }
  const players = draw ? drawSeats(s) : s.players;
  return `<section class="score-pay" aria-label="${html('点棒移動')}"><div class="deltas">${players.map((p) => {
    const { before, after, delta: d, winner: won, discarder: dealtIn, liable } = seats[p.id];
    // A negative balance change alone (ordinary tsumo or noten) is neutral.
    const mood = won ? 'happy' : dealtIn || liable ? 'sad' : 'normal';
    const badge = liable ? `<b class="pao-badge" title="${html('責任払い')}">${html('包')}</b>` : '';
    return `<div class="delta${won ? ' winner' : ''}" data-seat="${p.id}">
      ${portrait(s.players, p.id, mood)}<span>${ranks ? rankBadge(seats[p.id]) : ''}<b class="payment-wind">${html(p.wind)}</b><bdi data-font="name">${escape(playerName(p))}</bdi>${badge}</span>
      <div class="payment-balance">${d ? `<span>${format(before)} ↓</span>` : ''}<small>${format(after)}<span class="score-unit"> ${html('点')}</span></small></div>
      <strong class="${d > 0 ? 'gain' : d < 0 ? 'loss' : 'even'}">${signed(d)}</strong></div>`;
  }).join('')}</div>${extras.length ? '<div class="score-pay-title">' + extras.join('　') + '</div>' : ''}${paymentRoute(data)}</section>`;
}

function winScene(s, rules) {
  const r = s.result;
  const winner = s.players[r.winner];
  const limit = limitName(r, rules) || '和了';
  const award = notation.term(limit);
  const stamp = r.source === 'nuki' ? '北抜きにロン' : r.kind === 'ron' ? 'ロン' : 'ツモ';
  const points = format(r.points);
  const breakdown = r.yakuman ? notation.text(limit) : r.fu
    ? notation.characters(t('{fu} 符　{han} 翻', {fu:r.fu, han:r.han})) : valueText(r);
  // In a multiple ron, only the winner entitled to each ura may use it.
  const winningRow = w => handRow(w.hand, w.melds, w.winner, s.dora.concat(w.uraDora || []), rules, true);
  const earlier = (r.previousWins || []).map(w =>
    `<details class="earlier-win"><summary>${resultText('先の和了')}　${escape(playerName(s.players[w.winner]))}　${format(w.points)} ${html('点')}</summary>
       ${winningRow(w)}
       <p>${w.yaku.map(y => `<bdi data-yaku>${yakuName(y)}</bdi> ${escape(valueText(y))}`).join('　')}</p>
     </details>`).join('');
  return `<div class="score-hero">
      ${duelArt(s.players, r.winner, 'score-art', r.yakuman || r.han >= 13 ? 'yakuman' : 'win')}
      <div class="score-performance" aria-live="polite" aria-atomic="true">
        <span class="score-ordinal"></span><strong class="score-brush" data-ink></strong><span class="score-value" data-ink-value></span>
      </div>
      <div class="score-player">${escape(seat(winner))}　<bdi data-font="name">${escape(playerName(winner))}</bdi></div>
      <div class="score-reading-track" aria-hidden="true">${r.yaku.map(() => '<i></i>').join('')}</div>
    </div>
    <div class="score-scroll">
      <div class="score-verdict total">${portrait(s.players, r.winner, 'happy')}
        <div class="score-nameplate"><bdi>${roundName(s)}</bdi> ${escape(seat(winner))}${s.honba ? ` <span>${html('{n}本場', {n:s.honba})}</span>` : ''}<br><bdi class="score-winner">${escape(playerName(winner))}</bdi>　${html(stamp)}</div>
        <div class="score-award" style="--figures:${[...award].length + points.length * .7}"><bdi data-limit="${limit}">${escape(award)}</bdi> <strong>${points}</strong> <span>${html('点')}</span></div>
      </div>
      ${winningRow(r)}
      <div class="score-review">
        <section class="score-yaku" aria-label="${html('成立役')}">
          <dl class="yaku-lines">${r.yaku.map((y) => `<div><dt>${yakuName(y)}</dt><dd>${escape(valueText(y))}</dd></div>`).join('')}</dl>
          <div class="score-total"><span>${html('合計')}</span><span>${escape(breakdown)}</span></div>
        </section>${payments(s)}
      </div>${earlier}
    </div>`;
}

function drawSeats(s) {
  return [...'東南西北'].slice(0, s.players.length).map(wind => s.players.find(p => p.wind === wind));
}

function drawSummary(s) {
  const count = s.result.revealed.length;
  if (!count) return notation.text('全員ノーテン');
  if (count === s.players.length) return notation.text('全員テンパイ');
  return locale === 'ja' ? notation.term('聴牌') + ' ' + count + ' 家' : t('聴牌 {count} 家', {count});
}

function drawProgress(s) {
  if (s.rules?.length === 'single') return t('一局戦終了');
  const { dealerRepeats, deltas } = s.result;
  if (dealerRepeats == null) return '';
  // Leave the match-end decision to the engine on the last hand, during
  // extensions or after a player goes below zero.
  const lastWind = s.rules?.length === 'south' ? '南' : '東';
  const possibleEnd = '東南西北'.indexOf(s.roundWind) > '東南西北'.indexOf(lastWind)
    || (s.roundWind === lastWind && s.handNumber === s.players.length)
    || ((s.rules?.sanma || s.rules?.bustEnd) && s.players.some(p => p.score + deltas[p.id] < 0));
  if (possibleEnd) {
    const dealer = s.players.find(p => p.wind === '東');
    return notation.text(s.result.revealed.some(h => h.id === dealer.id) ? '親聴牌' : '親ノーテン');
  }
  return t(dealerRepeats ? '連荘・{n}本場' : '親流れ・{n}本場', {n:s.honba + 1});
}

function publicWaits(result, seat) {
  const waits = result.revealed.find(h => h.id === seat)?.waits ?? [];
  if (!waits.length) return '';
  const names = waits.map(tileName);
  const short = names.length > 3 ? names.slice(0, 2).join('・') + ' ' + t('ほか{n}', {n:names.length - 2}) : names.join('・');
  return `<span class="public-waits" aria-label="${html('待ち')}　${escape(names.join('・'))}">${html('待ち')} ${escape(short)}</span>`;
}

function drawLedger(s) {
  const r = s.result;
  const ranks = showRanks() && settlementData(s).seats;
  return `<section class="draw-ledger" data-players="${s.players.length}" aria-label="${resultText('流局の点棒移動')}">
    <div class="draw-context"><b>${roundName(s)}</b><span>${html('{n} 本場', {n:s.honba})}</span>
      ${s.riichiSticks ? `<span>${html('供託 {n} 本', {n:s.riichiSticks})}</span>` : ''}</div>
    <div class="draw-reason"><b>${resultText('流局')}</b><span>${escape(drawSummary(s))}</span>
      <small>${r.deltas.some(Boolean) ? resultText('ノーテン罰符') : html('点棒移動なし')}</small><small>${escape(drawProgress(s))}</small>
      ${game.table?.effects?.transfer === 'flow' ? paymentRoute(settlementData(s)) : ''}</div>
    ${s.players.map(p => {
      const label = drawLabel(r.revealed.some(h => h.id === p.id));
      const d = r.deltas[p.id];
      return `<div data-seat="${p.id}" class="draw-account ${d > 0 ? 'gain' : d < 0 ? 'loss' : 'even'}">
        <div>${ranks ? rankBadge(ranks[p.id]) : ''}<span>${html(p.wind)}</span><b data-font="name" dir="auto">${escape(playerName(p))}</b><em data-declaration="${label.status}">${escape(label.text)}</em></div>
        <strong>${d ? signed(d) : '±0'}</strong>
        <small>${format(p.score)}<span> → ${format(p.score + d)}</span></small>
      </div>`;
    }).join('')}</section>`;
}

function declarationRow(s, p, announced, active = false, hints = false) {
  const open = announced && s.result.revealed.find(hand => hand.id === p.id);
  const melds = p.melds || [];
  const rack = open ? handRow(open.hand, open.melds, p.id, s.dora, s.rules)
    : handRow(Array(13 - melds.length * 3).fill('_'), melds, p.id, s.dora, s.rules);
  const label = announced ? drawLabel(open) : null;
  const waits = hints && open?.waits?.length
    ? `<p class="draw-waits">${html('待ち')}　${escape(open.waits.map(tileName).join('・'))}</p>` : '';
  return `<section class="draw-player"${active ? ' data-active' : ''}><div class="draw-player-head"><h4><span>${escape(seat(p))}</span>${escape(playerName(p))}</h4><strong${label ? ` data-declaration="${label.status}"` : ''}>${escape(label?.text ?? '')}</strong></div>${rack}${waits}</section>`;
}

function drawScene(s) {
  const r = s.result;
  const exhaustive = r.title === '流局';
  const title = notation.text(r.title);
  const detail = exhaustive ? '聴牌宣言' : r.title === '流し満貫' ? '流し満貫成立' : '途中流局';
  const hands = exhaustive
    ? `<div class="score-declarations">${drawSeats(s).map(p => declarationRow(s, p, false)).join('')}</div>`
    : `<div class="score-reveals">${r.revealed.map(p =>
        `<section><h4>${escape(seat(s.players[p.id]))}　${escape(playerName(s.players[p.id]))}</h4>${handRow(p.hand, p.melds, p.id, s.dora, s.rules)}</section>`
      ).join('')}</div>`;
  const backdrop = s.players[0].characterId ? game.art?.result : 'art/moon-lake.webp';
  const art = backdrop ? `<img class="score-art" src="${import.meta.env.BASE_URL}${backdrop}" alt="">`
    : '<div class="score-art" style="background:var(--cloth)"></div>';
  return `${art}
    <div class="score-scroll"><div class="score-draw-hero">
    <span class="score-round">${roundName(s)}　${html('{n} 本場', {n:s.honba})}</span>
    <div class="score-draw-title"><h3 class="score-brush" data-long="${[...title].length > 3}">${escape(title)}</h3><p aria-live="polite" aria-atomic="true">${resultText(detail)}</p></div>
    </div><div class="score-details">${hands}${payments(s)}</div></div>`;
}

function nextButton(s) {
  const next = s.actions.find((a) => a.type === 'next');
  return next ? `<button type="button" class="score-primary" data-action="${escape(next.id)}">${html('次へ')}${icon('chevron-right')}</button>` : '';
}

export function resultHTML(s, rules) {
  if (!s.result) return '';
  const win = s.result.kind !== 'draw';
  const nextFirst = game.table?.display && displayFor(game.table.display, matchMedia('(orientation: portrait)').matches).resultActions === 'nextFirst';
  const replay = win ? '役をもう一度' : s.result.title === '流局' ? '宣言をもう一度' : '';
  return `<article class="score-scene ${win ? 'score-win' : 'score-draw'}" data-show="settled">${win ? winScene(s, rules) : drawScene(s)}
    <div class="score-controls">
      ${nextFirst ? nextButton(s) : ''}
      ${replay ? `<button type="button" data-score="replay" aria-label="${html(replay)}">${html('もう一度')}</button><button type="button" data-score="skip">${html('結果へ')}${icon('chevron-right')}</button>` : ''}
      ${win ? `<div class="score-dora">${indicators('ドラ表示', s.dora)}${indicators('裏ドラ表示', s.result.uraDora)}</div>` : ''}
      ${nextFirst ? '' : nextButton(s)}
    </div></article>`;
}

export function finalHTML(s) {
  const champion = s.standings.find((p) => p.rank === 1);
  const self = s.standings.find((p) => p.id === 0);
  return `<article class="score-scene score-final">${duelArt(s.players, champion.id, 'score-art', 'win')}
    <div class="score-scroll"><div class="score-final-hero">
    <div class="score-player">${html('首位')}　<bdi data-font="name">${escape(playerName(s.players[champion.id]))}</bdi></div>
    <div class="score-final-title"><span>${html('あなたの順位')}</span><h3 class="score-brush">${rank(locale === 'ja' ? inkDigits[self.rank] : self.rank)}</h3></div>
    </div><div class="score-details standings"><div class="score-standing-label"><h4>${html(s.rules?.sanma ? '三麻　最終順位' : '最終順位')}</h4><span>${html('持ち点 ／ 成績')}</span></div>
      ${s.standings.map((p) => {
        const mood = p.rank === 1 ? 'happy' : p.rank === s.players.length ? 'sad' : 'normal';
        return `<div data-seat="${p.id}" class="standing ${p.id === 0 ? 'self' : ''}"><b>${locale === 'ja' ? `${p.rank}<small>位</small>` : rank(p.rank)}</b>${portrait(s.players, p.id, mood)}
          <span data-font="name" dir="auto">${escape(playerName(s.players[p.id]))}</span><span class="standing-score">${format(p.score)}<small> ${html('点')}</small></span><strong>${p.points > 0 ? '+' : ''}${p.points.toFixed(1)}</strong></div>`;
      }).join('')}
    </div></div><div class="score-controls"><button data-cmd="title">${icon('door-open')}${html('タイトルへ')}</button><button data-cmd="choose" class="score-primary">${html('次の対局を選ぶ')}${icon('chevron-right')}</button></div></article>`;
}

// The active result owns its narration, timers and event handlers. A second ron or a restored
// result can replace the first in the same native dialog without a close event.
let mounted;

export function stopScoreShow() {
  if (!mounted) return;
  mounted.abort();
  mounted = null;
  sound.clear();
}

function dwell(ms, signal) {
  if (signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
  });
}

export function mountScoreShow(dialog, name, s, { autoplay = true, entrance, onSeats, onCue, prefs = {} } = {}) {
  stopScoreShow();
  delete dialog.dataset.scoreView;
  delete dialog.dataset.boardDraw;
  delete dialog.dataset.drawDetails;
  if (name !== 'result' && name !== 'final') return;
  dialog.dataset.scoreView = name === 'final' ? 'final' : s.result.kind === 'draw' ? 'draw' : 'win';
  const scene = dialog.querySelector('.score-scene');
  const lifetime = new AbortController();
  mounted = lifetime;
  const direct = game.transitions?.timing?.transferMs === 0;
  const target = dialog.dataset.scoreView === 'draw' ? 'result.settlement' : 'result.' + dialog.dataset.scoreView;
  const renderer = resultEntry(target, direct && name !== 'final');
  // The Level 2 renderer owns its replacement. Use authored coordinates
  // only while the matching host nodes are present.
  const prepareFrames = () => !renderer && game.scoreArt?.frames ?
    mountResultFrames(dialog, scene, game.scoreArt.frames, s.players.length, lifetime.signal, notation.text('和了詳細')) : undefined;
  let updateFrames = dialog.dataset.scoreView === 'draw' ? undefined : prepareFrames();
  if (name === 'final') {
    if (game.table?.standings) scene.dataset.standings = game.table.standings;
    if (autoplay && !prefs.concise && !document.hidden) scene.classList.add('arriving');
    replaceResult(renderer, scene.querySelector('.score-scroll'), lifetime.signal, standingsData(s));
    return;
  }
  if (game.table?.payments) scene.dataset.payments = game.table.payments;
  const exhaustive = s.result.kind === 'draw' && s.result.title === '流局';

  // Replacements mount only on the completed sheet. Replay restores the
  // real nodes before touching the winning hand, narration or declarations.
  let dismissSheet;
  function presentSheet() {
    if (dismissSheet) return;
    const win = s.result.kind !== 'draw';
    const sheet = win ? scene.querySelector('.score-scroll') :
      scene.querySelector('.draw-ledger') ?? scene.querySelector('.score-pay');
    dismissSheet = replaceResult(renderer, sheet, lifetime.signal, settlementData(s));
  }
  if (dialog.dataset.scoreView !== 'win' && !exhaustive) return presentSheet();

  if (dialog.dataset.scoreView === 'win') projectWinningRow(scene.querySelector('.win-hand'));
  const stage = scene.querySelector('.score-performance');
  const ink = stage?.querySelector('[data-ink]');
  const value = stage?.querySelector('[data-ink-value]');
  const ordinal = stage?.querySelector('.score-ordinal');
  const boardDraw = exhaustive && onSeats;
  const { drawWaits = 'off', transfer = 'static' } = game.table?.effects ?? {};
  const waits = prefs.showHints === false ? 'off' : drawWaits;
  const controls = scene.querySelector('.score-controls');
  const next = controls.querySelector('[data-action]');
  dialog.toggleAttribute('data-board-draw', !!boardDraw);
  function ledgerWaits(visible) {
    if (waits !== 'all' || !boardDraw) return;
    for (const row of scene.querySelectorAll('.draw-account')) {
      const current = row.querySelector('.public-waits');
      if (!visible) current?.remove();
      else if (!current) row.querySelector('strong').insertAdjacentHTML('beforebegin',
        publicWaits(s.result, Number(row.dataset.seat)));
    }
  }
  if (boardDraw) {
    controls.insertAdjacentHTML('beforebegin', drawLedger(s));
    const details = document.createElement('button');
    details.type = 'button';
    details.className = 'draw-details-button';
    details.textContent = t('手牌・精算');
    details.onclick = () => {
      const expanded = dialog.toggleAttribute('data-draw-details');
      details.textContent = t(expanded ? '卓を見る' : '手牌・精算');
      updateFrames?.();
    };
    controls.prepend(details);
    updateFrames = prepareFrames();
  }
  const declarations = scene.querySelector('.score-declarations');
  const caption = scene.querySelector('.score-draw-title p');
  const track = [...scene.querySelectorAll('.score-reading-track i')];
  const yakuRows = [...scene.querySelectorAll('.yaku-lines > div')];
  const cues = declarations || !stage ? [] : yakuCues(s.result.yaku);
  // Voice and Level 2 extensions receive the original cues and award key.
  const captions = cues.map(cue => ({ ...cue, label: notation.yaku(cue.label) }));
  const award = scene.querySelector('[data-limit]');
  const limit = award?.dataset.limit;
  if (stage && game.scoreArt?.layout && game.scoreArt.layout !== 'classic') {
    scene.dataset.scoreLayout = game.scoreArt.layout;
    const skin = game.table?.skin;
    for (const key of ['panel', 'accent', 'edge', 'text'])
      if (skin?.[key]) scene.style.setProperty('--reading-' + key, skin[key]);
  }
  const words = stage && prepareScoreArt(game.scoreArt, scene, s.result, captions, lifetime.signal);

  function highlightRows(indices) {
    scene.toggleAttribute('data-double-wind', indices.length === 2);
    yakuRows.forEach((row, index) => row.classList.toggle('reading-yaku', indices.includes(index)));
    if (indices.length && (dialog.dataset.resultFrame === 'reading' || scene.dataset.scoreLayout === 'panel')) {
      const panel = scene.querySelector(dialog.dataset.resultFrame === 'reading' ? '.score-yaku' : '.score-review');
      const row = yakuRows[indices[0]];
      if (panel.scrollHeight > panel.clientHeight)
        panel.scrollTop = row.offsetTop - (panel.clientHeight - row.offsetHeight) / 2;
    }
  }
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const silent = prefs.muted || prefs.voice === false || prefs.volume === 0;
  let sequence;
  let finishCount;
  function stopCount() {
    finishCount?.();
    finishCount = undefined;
  }
  function count(ms) {
    if (transfer !== 'static' && !dismissSheet && !prefs.concise && !media.matches && !document.hidden)
      finishCount = countBalances(scene, settlementData(s), ms, format);
  }
  lifetime.signal.addEventListener('abort', () => {
    sequence?.abort();
    stopCount();
  }, { once: true });

  function settle() {
    stopCount();
    sequence?.abort();
    const skipFocused = document.activeElement === controls.querySelector('[data-score="skip"]');
    scene.dataset.show = 'settled';
    updateFrames?.();
    scene.removeAttribute('data-opening');
    if (next) next.disabled = false;
    highlightRows([]);
    if (exhaustive) {
      declarations.innerHTML = drawSeats(s).map(p => declarationRow(s, p, true, false, prefs.showHints !== false)).join('');
      caption.textContent = drawSummary(s);
      if (boardDraw) onSeats(s.players.length, true);
      ledgerWaits(true);
    }
    presentSheet();
    // Do not move keyboard focus from Skip to Next on a held Enter key.
    if (skipFocused) {
      scene.tabIndex = -1;
      scene.focus({ preventScroll: true });
    }
  }

  function showInk(text, amount, label, opening = false, word) {
    scene.toggleAttribute('data-opening', opening);
    ink.replaceChildren(word ?? text);
    ink.style.setProperty('--caption-glyphs', [...text].length);
    ink.style.setProperty('--painted-glyphs', word?.dataset.glyphs ?? [...text].length);
    value.textContent = amount;
    ordinal.textContent = label;
    delete ordinal.dataset.loading;
    if (!media.matches) {
      stage.getAnimations().forEach((a) => a.cancel());
      stage.animate([{ opacity: 0.18, transform: 'translate(8px, 2px) scale(1.045)' },
        { opacity: 1, transform: 'translate(0) scale(1)' }], { duration: 320, easing: 'cubic-bezier(.15,.75,.25,1)' });
    }
  }

  async function play(intro) {
    stopCount();
    dismissSheet?.();
    dismissSheet = undefined;
    sequence?.abort();
    sequence = new AbortController();
    const { signal } = sequence;
    // The author's settings are visual minima. Speech can run longer.
    // Replay reevaluates the user's current motion preference.
    const timing = (prefs.concise || media.matches ? null : game.transitions?.timing) ?? {};
    // Keep the caption quiet during normal playback. Show it only while a cue is waiting for audio.
    async function withLoadingCaption(start) {
      const original = ordinal.textContent;
      const timer = setTimeout(() => {
        if (signal.aborted) return;
        ordinal.dataset.loading = '';
        ordinal.textContent = t('役の音声を読み込み中…');
      }, 1000);
      function ready() {
        clearTimeout(timer);
        if (signal.aborted || !ordinal.hasAttribute('data-loading')) return;
        delete ordinal.dataset.loading;
        ordinal.textContent = original;
      }
      try { await start(ready); } finally { ready(); }
    }
    const replayFocused = scene.querySelector('[data-score="replay"]') === document.activeElement;
    scene.dataset.show = 'reading';
    updateFrames?.();
    if (next) next.disabled = true;
    scene.querySelector('.score-scroll').scrollTop = 0;
    if (replayFocused) {
      scene.querySelector('[data-score="skip"]').focus({ preventScroll: true });
    }
    // Do not consume a short yaku or seat declaration behind a long wipe.
    // Skip and dialog dismissal can still stop this sequence immediately.
    if (intro && entrance) {
      await entrance;
      if (signal.aborted) return;
    }
    if (exhaustive) {
      if (boardDraw) {
        delete dialog.dataset.drawDetails;
        scene.querySelector('.draw-details-button').textContent = t('手牌・精算');
        ledgerWaits(false);
        onSeats(0);
      }
      const seats = drawSeats(s);
      const batch = prefs.concise && silent;
      declarations.innerHTML = seats.map(p => declarationRow(s, p, false)).join('');
      caption.textContent = roundName(s) + '　' + t('{n} 本場', {n:s.honba});
      await dwell(prefs.concise ? 240 : timing.drawIntroMs ?? 420, signal);
      if (signal.aborted) return;
      if (batch) {
        declarations.innerHTML = seats.map(p => declarationRow(s, p, true)).join('');
      } else {
        for (const [index, player] of seats.entries()) {
          if (signal.aborted) return;
          const tenpai = s.result.revealed.some(p => p.id === player.id);
          const label = drawLabel(tenpai);
          caption.innerHTML = `${escape(seat(player))}　${escape(playerName(player))}　<strong data-declaration="${label.status}">${escape(label.text)}</strong>`;
          const waiting = waits !== 'off' && tenpai && publicWaits(s.result, player.id);
          if (waiting) {
            if (waits === 'replace') caption.querySelector('strong').remove();
            caption.insertAdjacentHTML('beforeend', waiting);
          }
          if (index) declarations.children[index - 1].removeAttribute('data-active');
          declarations.children[index].outerHTML = declarationRow(s, player, true, true);
          const turn = boardDraw && onSeats(index + 1, false, player.id, signal);
          const voice = sound.drawDeclaration(player.id, tenpai, signal).catch(() => {});
          await Promise.all([turn, dwell(timing.drawSeatMs ?? 900, signal), voice.then(() => dwell(60, signal))]);
        }
      }
      if (signal.aborted) return;
      // Keep all four labels, but no speaker, while the points are counted.
      declarations.querySelector('[data-active]')?.removeAttribute('data-active');
      if (boardDraw) onSeats(s.players.length);
      caption.textContent = drawSummary(s);
      await dwell(batch ? 420 : timing.drawHoldMs ?? 220, signal);
      if (signal.aborted) return;
      if (!direct) {
        ledgerWaits(true);
        scene.dataset.show = 'transfer';
        updateFrames?.();
        count(timing.transferMs ?? 480);
      }
      if (intro) onCue?.('transfer', s);
      if (!direct) await dwell(prefs.concise ? 250 : timing.transferMs ?? 480, signal);
      if (!signal.aborted) settle();
      return;
    }
    track.forEach((dot) => dot.classList.remove('lit'));
    highlightRows([]);
    sound.prepareYaku(cues, signal);
    // A work can put the win announcement directly on the table. Keep
    // the separate yakuman opening and all actual yaku announcements.
    const announced = game.table?.announcements?.win && !prefs.concise && !media.matches;
    const yakuman = s.result.yakuman || s.result.han >= 13;
    if (intro && (!announced || yakuman)) {
      const ron = s.result.kind === 'ron';
      showInk(t(ron ? 'ロン' : 'ツモ'), '', notation.term('和了'), true);
      const limitMs = timing.limitIntroMs ?? 1150;
      const duration = prefs.concise ? 440 : yakuman ? timing.yakumanIntroMs ?? limitMs
        : limitName(s.result, s.rules || {}) ? limitMs : timing.winIntroMs ?? 850;
      augmentOpening(scene.querySelector('.score-hero'), s.result, signal, duration);
      await Promise.all([dwell(duration, signal), withLoadingCaption(() => sound.waitForOpeningYaku(cues[0], signal))]);
    }
    for (const [i, yaku] of cues.entries()) {
      if (signal.aborted) return;
      const amount = yakuValue(yaku);
      showInk(captions[i].label, valueText(yaku), t('成立役　{n} ／ {total}', {n:i+1, total:cues.length}), false, words?.[i]);
      yaku.rows.forEach(index => track[index].classList.add('lit'));
      highlightRows(yaku.rows);
      const stop = !prefs.concise && !media.matches ? augmentReading(stage.parentElement,
        readingData(s.result, yaku, i, cues.length, limit, amount), signal) : null;
      try {
        await Promise.all([dwell(prefs.concise ? 450 : timing.yakuMs ?? 900, signal),
          withLoadingCaption(onReady => sound.narrateYaku(yaku, { signal, onReady }).catch(() => {}))]);
      } finally { stop?.(); }
    }
    if (!signal.aborted && timing.winTotalMs) {
      // Borrow the actual word, including a possibly pending decode. Skip,
      // replay and dialog dismissal all return it to the settlement sheet.
      highlightRows([]);
      const word = award.firstElementChild;
      scene.dataset.total = '';
      award.parentElement.hidden = true;
      showInk(award.textContent, format(s.result.points) + ' ' + t('点'), t('合計'), false, word);
      signal.addEventListener('abort', () => {
        delete scene.dataset.total;
        award.parentElement.hidden = false;
        if (word) award.replaceChildren(word);
      }, { once: true });
      await dwell(timing.winTotalMs, signal);
    }
    if (!signal.aborted) {
      settle();
      if (!direct) count(timing.transferMs ?? 640);
      if (intro && !s.result.moreWinners) onCue?.('win', s);
    }
  }

  scene.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button?.dataset.score === 'skip') {
      settle();
      // A slow seat recording may still be waiting to announce ron or tsumo.
      sound.clear();
      // A second tap must never land on a newly revealed result action.
      controls.inert = true;
      void dwell(330, lifetime.signal).then(() => { controls.inert = false; });
    } else if (button?.dataset.score === 'replay') {
      sound.clear();
      void play(false);
    }
  }, { signal: lifetime.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); }, { signal: lifetime.signal });
  media.addEventListener('change', () => { if (media.matches) settle(); }, { signal: lifetime.signal });
  if (autoplay && (!media.matches || (exhaustive && !silent)) && !document.hidden) void play(true);
  else if (exhaustive) settle();
  else {
    presentSheet();
    if (autoplay && !document.hidden && !s.result.moreWinners) onCue?.('win', s);
  }
}
