import { scoringOptions, SCORE_PAIRS, UMA } from './scoring.js'

export const supportsSanma = gameId => gameId === 'base' || gameId === 'tsukikage'

export const DEFAULT_RULES = Object.freeze({
  length: 'east',
  ...scoringOptions({}),
  redFives: true,
  openTanyao: true,
  doubleRon: true,
  ippatsu: true,
  uraDora: true,
  kiriage: false,
  bustEnd: true,
  agariYame: true,
})

export function rulesForMatch(settings = {}) {
  const rules = { ...DEFAULT_RULES, ...settings, ...scoringOptions(settings) }
  const fullMatch = rules.length === 'south'
  rules.tenpaiRenchan = rules.length !== 'single' && (settings.tenpaiRenchan ?? fullMatch)
  rules.extension = rules.length !== 'single' && (settings.extension ?? fullMatch)
  return rules
}

export function coreRuleOptions(settings) {
  const rules = rulesForMatch(settings)
  const [start, base] = SCORE_PAIRS[rules.points]
  const red = rules.redFives ? 1 : 0
  return {
    '配給原点': start,
    '返し点': base,
    '順位点': UMA[rules.uma].map(n => n.toFixed(1)),
    '終局点': rules.target,
    '場数': { single: 0, east: 1, south: 2 }[rules.length] ?? 1,
    '連荘方式': rules.length === 'single' ? 0 : rules.tenpaiRenchan ? 2 : 1,
    '延長戦方式': rules.extension ? 1 : 0,
    '赤牌': { m: red, p: red, s: red },
    'クイタンあり': rules.openTanyao,
    '最大同時和了数': rules.doubleRon ? 2 : 1,
    '一発あり': rules.ippatsu,
    '裏ドラあり': rules.uraDora,
    '切り上げ満貫あり': rules.kiriage,
    'トビ終了あり': rules.bustEnd,
    'オーラス止めあり': rules.agariYame,
    '喰い替え許可レベル': 0,
  }
}
