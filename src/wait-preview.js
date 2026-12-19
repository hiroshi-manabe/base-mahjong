import { tile, tileName } from './tiles.js';
import { format } from './table.js';
import './wait-preview.css';

function face({ tile: code, remaining }, bonuses, compact = false) {
  return `<span class="wait-face${remaining ? '' : ' exhausted'}">${tile(code, { size: 'mini', bonuses })}<span>${compact ? '' : '残り'}${remaining}枚</span></span>`;
}

function tsumoValue({ tsumo, payments }) {
  if (!tsumo) return '<small>役なし</small>';
  if (!payments) return `<small>計</small>${format(tsumo)}`;
  if (payments.length === 1) return `${format(payments[0])}<small>オール</small>`;
  return payments.map(format).join('<small> / </small>');
}

// Compare ordinary waits in separate columns. For large multi-sided waits,
// share the amounts without losing the individual faces or their counts.
function columns(scores, furiten, bonuses) {
  const groups = new Map();
  for (const score of scores) {
    const ron = furiten ? '<small class="blocked">フリテン</small>'
      : score.ron ? format(score.ron) : '<small>役なし</small>';
    const tsumo = tsumoValue(score);
    const key = scores.length > 3 ? [furiten ? null : score.ron, score.tsumo, score.payments].join('|') : score.tile;
    if (!groups.has(key)) groups.set(key, { ron, tsumo, faces: [] });
    groups.get(key).faces.push(face(score, bonuses, scores.length > 3));
  }
  return [...groups.values()];
}

function scoreTable(groups, dealer) {
  const ron = groups.map(g => `<td>${g.ron}</td>`).join('');
  const tsumo = groups.map(g => `<td>${g.tsumo}</td>`).join('');
  return `<table class="wait-values">
    <thead><tr><th scope="col">待ち牌</th>${groups.map(g => `<th scope="col"><div class="wait-faces">${g.faces.join('')}</div></th>`).join('')}</tr></thead>
    <tbody><tr class="wait-ron"><th scope="row">ロン</th>${ron}</tr>
    <tr class="wait-tsumo"><th scope="row">ツモ${dealer ? '' : '<small>子 / 親</small>'}</th>${tsumo}</tr></tbody>
  </table>`;
}

export function waitPreviewHTML(hint, { code, riichi, self, bonuses, showScores }) {
  const declaring = riichi && !!hint.riichiScores;
  const scores = declaring ? hint.riichiScores : hint.scores;
  const title = code ? `打 ${tileName(code)} → 聴牌` : '聴牌';
  const level = hint.riichiLevel === 2 ? 'ダブル立直' : '立直';
  const badge = declaring || self.riichi ? `<strong>${level}</strong>` : '';
  const total = hint.waits.reduce((sum, wait) => sum + wait.remaining, 0);
  const head = `<div class="wait-title"><b>${title}</b>${badge}<span>${hint.waits.length}種　残り ${total} 枚</span></div>`;
  if (!showScores) {
    const waits = hint.waits.map(w => `<span>${face(w, bonuses)}${!declaring && !w.ronYaku ? '（通常ロン役なし）' : ''}</span>`);
    return `${head}<div class="wait-counts">${hint.furiten ? `<b class="blocked">${code ? '打牌後' : ''}フリテン</b>` : ''}${waits.join('')}</div>`;
  }
  const groups = columns(scores, hint.furiten, bonuses);
  let tables = '';
  for (let i = 0; i < groups.length; i += 3) {
    tables += scoreTable(groups.slice(i, i + 3), self.wind === '東');
  }
  return `<div class="wait-sheet${scores.length > 3 ? ' multi-wait' : ''}" style="--wait-columns:${Math.min(scores.length, 3)}">${head}${tables}</div>`;
}
