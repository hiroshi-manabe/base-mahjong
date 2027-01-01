import { t, locale, number } from '../i18n/index.js';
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
  return `${sanma ? t('三人打ち')+'・' : ''}${lengths[checkpoint.rules?.length] || t('対局')}　${hand}　${Number(r.changbang) || 0}${t('本場')}`;
}

export function ruleSummary(rules) {
  if (rules.sanma) return t('二〜八萬なし・チーなし・北抜きあり')+'\n'+t('ツモ損あり・35,000点持ち 40,000点返し');
  const common = [
    rules.redFives ? t('赤あり') : t('赤なし'),
    rules.openTanyao ? t('喰いタン') : t('喰いタンなし'),
    rules.doubleRon ? t('ダブロン') : t('頭ハネ'),
  ].join('・');
  const [start, end] = SCORE_PAIRS[rules.points];
  const score = rules.points === '25/30' && rules.uma === '10-20' ? '' :
    locale !== 'ja' ? '\n'+t('{start}持ち {end}返し ウマ{uma}',{start:number(start),end:number(end),uma:rules.uma==='none'?t('なし'):rules.uma}) :
    `\n${start/10000}万持ち ${end/10000}万返し ウマ${rules.uma === 'none' ? 'なし' : rules.uma}`;
  if (rules.length === 'single') return common + score;
  const repeat = rules.tenpaiRenchan ? notation.text('テンパイ連荘') : t('アガリ連荘');
  const extra = t(!rules.extension ? '延長なし' : rules.length === 'east' ? '南入あり' : '西入あり');
  return `${repeat}・${extra}\n${common}${score}`;
}

export function matchControls(rules) {
  const cpu = cpuFor(game, rules.sanma);
  const strength = !cpu.strengthSelection ? '' : `<select name="level" aria-label="${t('CPUの強さ')}" title="${t('CPUの強さ')}">
      ${Object.entries(LEVELS).map(([key, label]) =>
        `<option value="${key}" ${(rules.level ?? cpu.strength) === key ? 'selected' : ''}>CPU　${t(label)}</option>`).join('')}
    </select>`;
  return `<span id="rule-summary">${escape(ruleSummary(rules))}</span><div class="match-controls">
    ${strength}
    <button data-cmd="custom-rules">${icon(rules.sanma ? 'scroll-text' : 'sliders-horizontal')}${t('卓のルール')}</button>
  </div>`;
}
