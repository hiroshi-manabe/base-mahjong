import { t } from './i18n/index.js';
import { notation } from './games/current-notation.js';
import { waitData } from './games/wait-panel.js';
import { tile, tileName } from './tiles.js';
import { escape, format } from './table.js';
import './wait-preview.css';

function face({ tile: code, remaining }, bonuses, compact = false) {
  const count = remaining == null ? '' : `<span>${compact ? '' : t('残り')}${remaining}${t('枚')}</span>`;
  return `<span class="wait-face${remaining === 0 ? ' exhausted' : ''}">${tile(code, { size: 'mini', bonuses })}${count}</span>`;
}

function tsumoValue({ tsumo, payments }) {
  if (!tsumo) return `<small>${t('役なし')}</small>`;
  if (!payments) return `<small>${t('計')}</small>${format(tsumo)}`;
  if (payments.length === 1) return `${format(payments[0])}<small>${t('オール')}</small>`;
  return payments.map(format).join('<small> / </small>');
}

// Compare ordinary waits in separate columns. For large multi-sided waits,
// share the amounts without losing the individual faces or their counts.
function columns(scores, furiten, bonuses) {
  const groups = new Map();
  for (const score of scores) {
    const ron = furiten ? `<small class="blocked">${t('フリテン')}</small>`
      : score.ron ? format(score.ron) : `<small>${t('役なし')}</small>`;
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
    <thead><tr><th scope="col">${t('待ち牌')}</th>${groups.map(g => `<th scope="col"><div class="wait-faces">${g.faces.join('')}</div></th>`).join('')}</tr></thead>
    <tbody><tr class="wait-ron"><th scope="row">${t('ロン')}</th>${ron}</tr>
    <tr class="wait-tsumo"><th scope="row">${t('ツモ')}${dealer ? '' : `<small>${t('子 / 親')}</small>`}</th>${tsumo}</tr></tbody>
  </table>`;
}

export function waitPreviewHTML(hint, options) {
  return renderWaitData(waitData(hint, options), options.bonuses);
}

export function renderWaitData({ discard: code, riichi, dealer, waits, furiten, scores }, bonuses) {
  const title = (code ? `${t('打')} ${tileName(code)} → ` : '') + escape(notation.term('聴牌'));
  const badge = riichi ? `<strong>${escape(notation.yaku(riichi === 2 ? 'ダブル立直' : '立直'))}</strong>` : '';
  const total = waits[0]?.remaining == null ? '' : `　${t('残り {n} 枚',{n:waits.reduce((sum, w) => sum + w.remaining, 0)})}`;
  const head = `<div class="wait-title"><b>${title}</b>${badge}<span>${waits.length}${t('種')}${total}</span></div>`;
  if (!scores) {
    const faces = waits.map(w => `<span>${face(w, bonuses)}${!w.ronYaku ? t('（通常ロン役なし）') : ''}</span>`);
    return `${head}<div class="wait-counts">${furiten ? `<b class="blocked">${code ? t('打牌後') : ''}${t('フリテン')}</b>` : ''}${faces.join('')}</div>`;
  }
  const groups = columns(scores, furiten, bonuses);
  let tables = '';
  for (let i = 0; i < groups.length; i += 3) {
    tables += scoreTable(groups.slice(i, i + 3), dealer);
  }
  return `<div class="wait-sheet${scores.length > 3 ? ' multi-wait' : ''}" style="--wait-columns:${Math.min(scores.length, 3)}">${head}${tables}</div>`;
}
