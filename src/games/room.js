import { lengths, roundName } from '../table.js';
import { LEVELS, SCORE_PAIRS } from '../engine/scoring.js';
import { icon } from '../icons.js';
import { game } from './catalog.js';
import { cpuFor } from './formats.js';
import { notation } from './current-notation.js';
import { escape } from '../html.js';

export function checkpointLabel(checkpoint) {
  const r = checkpoint?.round;
  const wind = '東南西北'[r?.zhuangfeng];
  const sanma = checkpoint?.rules?.sanma;
  if (!wind || !Number.isInteger(r.jushu) || r.jushu < 0 || r.jushu > (sanma ? 2 : 3)) return '';
  const hand = roundName({ roundWind: wind, handNumber: r.jushu + 1 });
  return `${sanma ? '三人打ち・' : ''}${lengths[checkpoint.rules?.length] || '対局'}　${hand}　${Number(r.changbang) || 0}本場`;
}

export function ruleSummary(rules) {
  if (rules.sanma) return '二〜八萬なし・チーなし・北抜きあり\nツモ損あり・35,000点持ち 40,000点返し';
  const common = [
    rules.redFives ? '赤あり' : '赤なし',
    rules.openTanyao ? '喰いタン' : '喰いタンなし',
    rules.doubleRon ? 'ダブロン' : '頭ハネ',
  ].join('・');
  const [start, end] = SCORE_PAIRS[rules.points];
  const score = rules.points === '25/30' && rules.uma === '10-20' ? '' :
    `\n${start/10000}万持ち ${end/10000}万返し ウマ${rules.uma === 'none' ? 'なし' : rules.uma}`;
  if (rules.length === 'single') return common + score;
  const repeat = rules.tenpaiRenchan ? notation.text('テンパイ連荘') : 'アガリ連荘';
  const extra = !rules.extension ? '延長なし' : rules.length === 'east' ? '南入あり' : '西入あり';
  return `${repeat}・${extra}\n${common}${score}`;
}

export function matchControls(rules) {
  const cpu = cpuFor(game, rules.sanma);
  const strength = !cpu.strengthSelection ? '' : `<select name="level" aria-label="CPUの強さ" title="CPUの強さ">
      ${Object.entries(LEVELS).map(([key, label]) =>
        `<option value="${key}" ${(rules.level ?? cpu.strength) === key ? 'selected' : ''}>CPU　${label}</option>`).join('')}
    </select>`;
  return `<span id="rule-summary">${escape(ruleSummary(rules))}</span><div class="match-controls">
    ${strength}
    <button data-cmd="custom-rules">${icon(rules.sanma ? 'scroll-text' : 'sliders-horizontal')}卓のルール</button>
  </div>`;
}
