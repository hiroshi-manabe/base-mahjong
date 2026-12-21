import { lengths, roundName } from '../table.js';

export function checkpointLabel(checkpoint) {
  const r = checkpoint?.round;
  const wind = '東南西北'[r?.zhuangfeng];
  if (!wind || !Number.isInteger(r.jushu) || r.jushu < 0 || r.jushu > 3) return '';
  const hand = roundName({ roundWind: wind, handNumber: r.jushu + 1 });
  return `${lengths[checkpoint.rules?.length] || '対局'}　${hand}　${Number(r.changbang) || 0}本場`;
}

export function ruleSummary(rules) {
  const common = [
    rules.redFives ? '赤あり' : '赤なし',
    rules.openTanyao ? '喰いタンあり' : '喰いタンなし',
    rules.doubleRon ? 'ダブロンあり' : '頭ハネ',
  ].join(' ・ ');
  if (rules.length === 'single') return common;
  const repeat = rules.tenpaiRenchan ? 'テンパイ連荘' : 'アガリ連荘';
  const extra = !rules.extension ? '延長なし' : rules.length === 'east' ? '南入あり' : '西入あり';
  return `${repeat} ・ ${extra}\n${common}`;
}
