import './win-show.css';
import { bonusTile } from './dora.js';
import { duelArt } from './duel-art.js';
import { icon } from './icons.js';
import { sound } from './sound.js';
import { drawLabel, escape, format, meldHTML, portrait, roundName } from './table.js';
import { tile, tileName } from './tiles.js';

const inkDigits = '〇一二三四五六七八九';
const signed = (n) => (n > 0 ? '+' : '') + format(n);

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

function handRow(tiles, melds, id, indicators, win = false) {
  const bonuses = indicators.map(bonusTile);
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
    // Perspective is 65cqw over an 83–89cqw row. Compensate the
    // 3 degree bank and reserve a little inward lean at the foot.
    const offset = centre / x - .5;
    const shift = -.016 - .30 * offset;
    tile.style.setProperty('--wall-view', Math.round(Math.abs(shift) / .03));
    tile.style.setProperty('--wall-sign', shift < 0 ? -1 : 1);
    tile.style.setProperty('--wall-order', -1 - Math.round(Math.abs(offset) * 100));
  }
}

function indicators(label, tiles) {
  if (!tiles?.length) return '';
  return `<span class="score-indicators"><span>${label}</span>${tiles.map((v) => tile(v, { size: 'mini' })).join('')}</span>`;
}

function payments(s) {
  const r = s.result;
  const extras = [];
  const draw = r.kind === 'draw';
  // Each ron is scored separately. By the second win the table already
  // includes the first payout. Reconstruct the pre-settlement balances
  // from the engine's transfers, keeping the deposit on just one win.
  const wins = draw ? [] : [...(r.previousWins ?? []), r];
  const liabilities = wins.flatMap(w => w.yaku.filter(y => y.liable != null));
  const multiple = wins.length > 1 || r.moreWinners;
  if (!draw) {
    const deposits = wins.flatMap(w => w.deltas).reduce((sum, d) => sum + d, 0);
    const honba = wins.reduce((sum, w) => sum + w.deltas[w.winner] - w.points, 0) - deposits;
    if (multiple) extras.push(r.moreWinners ? 'ダブロン　1人目' : 'ダブロン合計');
    if (r.kind === 'ron') extras.push('放銃 ' + escape(s.players[r.loser].name));
    for (const y of liabilities) {
      const payer = s.players[y.liable];
      extras.push(`<span class="pao-note">責任払い　${escape(payer.wind)}家 ${escape(payer.name)}（${escape(y.name)}）</span>`);
    }
    if (honba > 0) extras.push('本場 ' + format(honba) + '点');
    if (deposits > 0) extras.push('供託 ' + format(deposits) + '点');
  } else {
    if (!r.deltas.some(Boolean)) extras.push('点棒移動なし');
    else if (r.title === '流局') extras.push('ノーテン罰符');
    if (s.riichiSticks) extras.push('供託 ' + s.riichiSticks + '本');
  }
  const players = draw ? drawSeats(s) : s.players;
  return `<section class="score-pay" aria-label="点棒移動"><div class="deltas">${players.map((p) => {
    const after = p.score + r.deltas[p.id];
    const d = draw ? r.deltas[p.id] : wins.reduce((sum, w) => sum + w.deltas[p.id], 0);
    // A negative balance change alone (ordinary tsumo or noten) is neutral.
    const won = wins.some(w => w.winner === p.id);
    const dealtIn = r.kind === 'ron' && r.loser === p.id;
    const liable = liabilities.some(y => y.liable === p.id);
    const mood = won ? 'happy' : dealtIn || liable ? 'sad' : 'normal';
    const badge = liable ? '<b class="pao-badge" title="責任払い">包</b>' : '';
    return `<div class="delta${won ? ' winner' : ''}" data-seat="${p.id}">
      ${portrait(s.players, p.id, mood)}<span><b class="payment-wind">${escape(p.wind)}</b>${escape(p.name)}${badge}</span>
      <div class="payment-balance">${d ? `<span>${format(after - d)} ↓</span>` : ''}<small>${format(after)}<span class="score-unit"> 点</span></small></div>
      <strong class="${d > 0 ? 'gain' : d < 0 ? 'loss' : 'even'}">${signed(d)}</strong></div>`;
  }).join('')}</div>${extras.length ? '<div class="score-pay-title">' + extras.join('　') + '</div>' : ''}</section>`;
}

function winScene(s, rules) {
  const r = s.result;
  const winner = s.players[r.winner];
  const limit = limitName(r, rules) || '和了';
  const stamp = r.kind === 'ron' ? 'ロン' : 'ツモ';
  const points = format(r.points);
  const breakdown = r.yakuman ? limit : `${r.fu ? r.fu + ' 符　' : ''}${r.han} 翻`;
  // In a multiple ron, only the winner entitled to each ura may use it.
  const winningRow = w => handRow(w.hand, w.melds, w.winner, s.dora.concat(w.uraDora || []), true);
  const earlier = (r.previousWins || []).map(w =>
    `<details class="earlier-win"><summary>先の和了　${escape(s.players[w.winner].name)}　${format(w.points)} 点</summary>
       ${winningRow(w)}
       <p>${w.yaku.map(y => escape(y.name) + ' ' + yakuValue(y)).join('　')}</p>
     </details>`).join('');
  return `<div class="score-hero">
      ${duelArt(s.players, r.winner, 'score-art', r.yakuman || r.han >= 13 ? 'yakuman' : 'win')}
      <div class="score-performance" aria-live="polite" aria-atomic="true">
        <span class="score-ordinal"></span><strong class="score-brush" data-ink></strong><span class="score-value" data-ink-value></span>
      </div>
      <div class="score-player">${escape(winner.wind)}家　${escape(winner.name)}</div>
      <div class="score-reading-track" aria-hidden="true">${r.yaku.map(() => '<i></i>').join('')}</div>
    </div>
    <div class="score-scroll">
      <div class="score-verdict total">${portrait(s.players, r.winner, 'happy')}
        <div class="score-nameplate">${roundName(s)} ${escape(winner.wind)}家${s.honba ? ` <span>${s.honba}本場</span>` : ''}<br>${escape(winner.name)}　${stamp}</div>
        <div class="score-award" style="--figures:${limit.length + points.length * .7}">${limit} <strong>${points}</strong> <span>点</span></div>
      </div>
      ${winningRow(r)}
      <div class="score-review">
        <section class="score-yaku" aria-label="成立役">
          <dl class="yaku-lines">${r.yaku.map((y) => `<div><dt>${escape(y.name)}</dt><dd>${yakuValue(y)}</dd></div>`).join('')}</dl>
          <div class="score-total"><span>合計</span><span>${breakdown}</span></div>
        </section>${payments(s)}
      </div>${earlier}
    </div>`;
}

function drawSeats(s) {
  return [...'東南西北'].map(wind => s.players.find(p => p.wind === wind));
}

function drawSummary(s) {
  const count = s.result.revealed.length;
  return count === 0 ? '全員ノーテン' : count === 4 ? '全員テンパイ' : '聴牌 ' + count + ' 家';
}

function drawProgress(s) {
  if (s.rules?.length === 'single') return '一局戦終了';
  const { dealerRepeats, deltas } = s.result;
  if (dealerRepeats == null) return '';
  // Leave the match-end decision to the engine on the last hand, during
  // extensions or after a player goes below zero.
  const lastWind = s.rules?.length === 'south' ? '南' : '東';
  const possibleEnd = '東南西北'.indexOf(s.roundWind) > '東南西北'.indexOf(lastWind)
    || (s.roundWind === lastWind && s.handNumber === 4)
    || (s.rules?.bustEnd && s.players.some(p => p.score + deltas[p.id] < 0));
  if (possibleEnd) {
    const dealer = s.players.find(p => p.wind === '東');
    return s.result.revealed.some(h => h.id === dealer.id) ? '親聴牌' : '親ノーテン';
  }
  return (dealerRepeats ? '連荘' : '親流れ') + '・' + (s.honba + 1) + '本場';
}

function drawLedger(s) {
  const r = s.result;
  return `<section class="draw-ledger" aria-label="流局の点棒移動">
    <div class="draw-context"><b>${roundName(s)}</b><span>${s.honba} 本場</span>
      ${s.riichiSticks ? `<span>供託 ${s.riichiSticks} 本</span>` : ''}</div>
    <div class="draw-reason"><b>流局</b><span>${drawSummary(s)}</span>
      <small>${r.deltas.some(Boolean) ? 'ノーテン罰符' : '点棒移動なし'}</small><small>${drawProgress(s)}</small></div>
    ${s.players.map(p => {
      const label = drawLabel(r.revealed.some(h => h.id === p.id));
      const d = r.deltas[p.id];
      return `<div data-seat="${p.id}" class="draw-account ${d > 0 ? 'gain' : d < 0 ? 'loss' : 'even'}">
        <div><span>${escape(p.wind)}</span><b>${escape(p.name)}</b><em data-declaration="${label.status}">${label.text}</em></div>
        <strong>${d ? signed(d) : '±0'}</strong>
        <small>${format(p.score)}<span> → ${format(p.score + d)}</span></small>
      </div>`;
    }).join('')}</section>`;
}

function declarationRow(s, p, announced, active = false, hints = false) {
  const open = announced && s.result.revealed.find(hand => hand.id === p.id);
  const melds = p.melds || [];
  const rack = open ? handRow(open.hand, open.melds, p.id, s.dora)
    : handRow(Array(13 - melds.length * 3).fill('_'), melds, p.id, s.dora);
  const label = announced ? drawLabel(open) : null;
  const waits = hints && open?.waits?.length
    ? `<p class="draw-waits">待ち　${open.waits.map(tileName).join('・')}</p>` : '';
  return `<section class="draw-player"${active ? ' data-active' : ''}><div class="draw-player-head"><h4><span>${p.wind}家</span>${escape(p.name)}</h4><strong${label ? ` data-declaration="${label.status}"` : ''}>${label?.text ?? ''}</strong></div>${rack}${waits}</section>`;
}

function drawScene(s) {
  const r = s.result;
  const exhaustive = r.title === '流局';
  const detail = exhaustive ? '聴牌宣言' : r.title === '流し満貫' ? '流し満貫成立' : '途中流局';
  const hands = exhaustive
    ? `<div class="score-declarations">${drawSeats(s).map(p => declarationRow(s, p, false)).join('')}</div>`
    : `<div class="score-reveals">${r.revealed.map(p =>
        `<section><h4>${escape(s.players[p.id].wind)}家　${escape(s.players[p.id].name)}</h4>${handRow(p.hand, p.melds, p.id, s.dora)}</section>`
      ).join('')}</div>`;
  const art = s.players[0].characterId ? '<div class="score-art" style="background:var(--cloth)"></div>'
    : `<img class="score-art" src="${import.meta.env.BASE_URL}art/moon-lake.webp" alt="">`;
  return `${art}
    <div class="score-scroll"><div class="score-draw-hero">
    <span class="score-round">${roundName(s)}　${s.honba} 本場</span>
    <div class="score-draw-title"><h3 class="score-brush" data-long="${r.title.length > 3}">${escape(r.title)}</h3><p aria-live="polite" aria-atomic="true">${detail}</p></div>
    </div><div class="score-details">${hands}${payments(s)}</div></div>`;
}

function nextButton(s) {
  const next = s.actions.find((a) => a.type === 'next');
  return next ? `<button type="button" class="score-primary" data-action="${escape(next.id)}">次へ${icon('chevron-right')}</button>` : '';
}

export function resultHTML(s, rules) {
  if (!s.result) return '';
  const win = s.result.kind !== 'draw';
  const replay = win ? '役をもう一度' : s.result.title === '流局' ? '宣言をもう一度' : '';
  return `<article class="score-scene ${win ? 'score-win' : 'score-draw'}" data-show="settled">${win ? winScene(s, rules) : drawScene(s)}
    <div class="score-controls">
      ${replay ? `<button type="button" data-score="replay" aria-label="${replay}">もう一度</button><button type="button" data-score="skip">結果へ${icon('chevron-right')}</button>` : ''}
      ${win ? `<div class="score-dora">${indicators('ドラ表示', s.dora)}${indicators('裏ドラ表示', s.result.uraDora)}</div>` : ''}
      ${nextButton(s)}
    </div></article>`;
}

export function finalHTML(s) {
  const champion = s.standings.find((p) => p.rank === 1);
  const self = s.standings.find((p) => p.id === 0);
  return `<article class="score-scene score-final">${duelArt(s.players, champion.id, 'score-art', 'win')}
    <div class="score-scroll"><div class="score-final-hero">
    <div class="score-player">首位　${escape(s.players[champion.id].name)}</div>
    <div class="score-final-title"><span>あなたの順位</span><h3 class="score-brush">${inkDigits[self.rank]}位</h3></div>
    </div><div class="score-details standings"><div class="score-standing-label"><h4>最終順位</h4><span>持ち点 ／ 成績</span></div>
      ${s.standings.map((p) => {
        const mood = p.rank === 1 ? 'happy' : p.rank === 4 ? 'sad' : 'normal';
        return `<div class="standing ${p.id === 0 ? 'self' : ''}"><b>${p.rank}<small>位</small></b>${portrait(s.players, p.id, mood)}
          <span>${escape(s.players[p.id].name)}</span><span class="standing-score">${format(p.score)}<small> 点</small></span><strong>${p.points > 0 ? '+' : ''}${p.points.toFixed(1)}</strong></div>`;
      }).join('')}
    </div></div><div class="score-controls"><button data-cmd="title">${icon('door-open')}タイトルへ</button><button data-cmd="choose" class="score-primary">次の対局を選ぶ${icon('chevron-right')}</button></div></article>`;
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

export function mountScoreShow(dialog, name, s, { autoplay = true, onSeats, onCue, prefs = {} } = {}) {
  stopScoreShow();
  delete dialog.dataset.scoreView;
  delete dialog.dataset.boardDraw;
  delete dialog.dataset.drawDetails;
  if (name !== 'result' && name !== 'final') return;
  dialog.dataset.scoreView = name === 'final' ? 'final' : s.result.kind === 'draw' ? 'draw' : 'win';
  if (name === 'final') {
    if (autoplay && !prefs.concise && !document.hidden) dialog.querySelector('.score-final').classList.add('arriving');
    return;
  }
  const exhaustive = name === 'result' && s.result.kind === 'draw' && s.result.title === '流局';
  if (dialog.dataset.scoreView !== 'win' && !exhaustive) return;

  const scene = dialog.querySelector('.score-scene');
  if (dialog.dataset.scoreView === 'win') projectWinningRow(scene.querySelector('.win-hand'));
  const stage = scene.querySelector('.score-performance');
  const ink = stage?.querySelector('[data-ink]');
  const value = stage?.querySelector('[data-ink-value]');
  const ordinal = stage?.querySelector('.score-ordinal');
  const boardDraw = exhaustive && onSeats;
  const controls = scene.querySelector('.score-controls');
  const next = controls.querySelector('[data-action]');
  dialog.toggleAttribute('data-board-draw', !!boardDraw);
  if (boardDraw) {
    controls.insertAdjacentHTML('beforebegin', drawLedger(s));
    const details = document.createElement('button');
    details.type = 'button';
    details.className = 'draw-details-button';
    details.textContent = '手牌・精算';
    details.onclick = () => {
      const expanded = dialog.toggleAttribute('data-draw-details');
      details.textContent = expanded ? '卓を見る' : '手牌・精算';
    };
    controls.prepend(details);
  }
  const declarations = scene.querySelector('.score-declarations');
  const caption = scene.querySelector('.score-draw-title p');
  const track = [...scene.querySelectorAll('.score-reading-track i')];
  const yakuRows = [...scene.querySelectorAll('.yaku-lines > div')];
  const cues = declarations || !stage ? [] : yakuCues(s.result.yaku);

  function highlightRows(indices) {
    scene.toggleAttribute('data-double-wind', indices.length === 2);
    yakuRows.forEach((row, index) => row.classList.toggle('reading-yaku', indices.includes(index)));
  }
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const silent = prefs.muted || prefs.voice === false || prefs.volume === 0;
  const lifetime = new AbortController();
  let sequence;
  mounted = lifetime;
  lifetime.signal.addEventListener('abort', () => sequence?.abort(), { once: true });

  function settle() {
    sequence?.abort();
    const skipFocused = document.activeElement === controls.querySelector('[data-score="skip"]');
    scene.dataset.show = 'settled';
    scene.removeAttribute('data-opening');
    if (next) next.disabled = false;
    highlightRows([]);
    if (exhaustive) {
      declarations.innerHTML = drawSeats(s).map(p => declarationRow(s, p, true, false, prefs.showHints !== false)).join('');
      caption.textContent = drawSummary(s);
      if (boardDraw) onSeats(4, true);
    }
    // Do not move keyboard focus from Skip to Next on a held Enter key.
    if (skipFocused) {
      scene.tabIndex = -1;
      scene.focus({ preventScroll: true });
    }
  }

  function showInk(text, amount, label, opening = false) {
    scene.toggleAttribute('data-opening', opening);
    ink.textContent = text;
    ink.style.setProperty('--glyphs', [...text].length);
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
    sequence?.abort();
    sequence = new AbortController();
    const { signal } = sequence;
    // Keep the caption quiet during normal playback. Show it only while a cue is waiting for audio.
    async function withLoadingCaption(start) {
      const original = ordinal.textContent;
      const timer = setTimeout(() => {
        if (signal.aborted) return;
        ordinal.dataset.loading = '';
        ordinal.textContent = '役の音声を読み込み中…';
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
    if (next) next.disabled = true;
    scene.querySelector('.score-scroll').scrollTop = 0;
    if (replayFocused) {
      scene.querySelector('[data-score="skip"]').focus({ preventScroll: true });
    }
    if (exhaustive) {
      if (boardDraw) {
        delete dialog.dataset.drawDetails;
        scene.querySelector('.draw-details-button').textContent = '手牌・精算';
        onSeats(0);
      }
      const seats = drawSeats(s);
      const batch = prefs.concise && silent;
      declarations.innerHTML = seats.map(p => declarationRow(s, p, false)).join('');
      caption.textContent = roundName(s) + '　' + s.honba + ' 本場';
      await dwell(prefs.concise ? 240 : 420, signal);
      if (signal.aborted) return;
      if (batch) {
        declarations.innerHTML = seats.map(p => declarationRow(s, p, true)).join('');
      } else {
        for (const [index, player] of seats.entries()) {
          if (signal.aborted) return;
          const tenpai = s.result.revealed.some(p => p.id === player.id);
          const label = drawLabel(tenpai);
          caption.innerHTML = `${player.wind}家　${escape(player.name)}　<strong data-declaration="${label.status}">${label.text}</strong>`;
          if (index) declarations.children[index - 1].removeAttribute('data-active');
          declarations.children[index].outerHTML = declarationRow(s, player, true, true);
          if (boardDraw) onSeats(index + 1, false, player.id);
          const voice = sound.drawDeclaration(player.id, tenpai, signal).catch(() => {});
          await Promise.all([dwell(900, signal), voice.then(() => dwell(60, signal))]);
        }
      }
      if (signal.aborted) return;
      // Keep all four labels, but no speaker, while the points are counted.
      declarations.querySelector('[data-active]')?.removeAttribute('data-active');
      if (boardDraw) onSeats(4);
      caption.textContent = drawSummary(s);
      await dwell(batch ? 420 : 220, signal);
      if (signal.aborted) return;
      scene.dataset.show = 'transfer';
      if (intro) onCue?.('transfer', s);
      await dwell(prefs.concise ? 250 : 480, signal);
      if (!signal.aborted) settle();
      return;
    }
    track.forEach((dot) => dot.classList.remove('lit'));
    highlightRows([]);
    sound.prepareYaku(cues, signal);
    if (intro) {
      const ron = s.result.kind === 'ron';
      showInk(ron ? 'ロン' : 'ツモ', '', '和了', true);
      const duration = prefs.concise ? 440 : limitName(s.result, s.rules || {}) ? 1150 : 850;
      await Promise.all([dwell(duration, signal), withLoadingCaption(() => sound.waitForOpeningYaku(cues[0], signal))]);
    }
    for (const [i, yaku] of cues.entries()) {
      if (signal.aborted) return;
      showInk(yaku.label, yakuValue(yaku), `成立役　${i + 1} ／ ${cues.length}`);
      yaku.rows.forEach(index => track[index].classList.add('lit'));
      highlightRows(yaku.rows);
      await Promise.all([dwell(prefs.concise ? 450 : 900, signal), withLoadingCaption(onReady => sound.narrateYaku(yaku, { signal, onReady }).catch(() => {}))]);
    }
    if (!signal.aborted) {
      settle();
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
  else if (autoplay && !document.hidden && !s.result.moreWinners) onCue?.('win', s);
}
