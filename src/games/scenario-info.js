import { t } from '../i18n/index.js'

// Describe privileges without giving away scripted draws or other seats' tiles.
const seat = id => t(['自分', '下家', '対面', '上家'][id])
export function scenarioDescription(spec) {
  if (!spec) return ''
  const labels = []
  if (spec.wall) labels.push(t('初局の牌山を指定'))
  if (spec.hands) labels.push(t('初局の配牌を指定'))
  if (spec.draws) labels.push(t('初局のツモ順を指定'))
  if (spec.indicator) labels.push(t('初局のドラ表示牌を指定'))
  if (spec.reveal?.hands) labels.push(t('手牌公開（{seats}）',{seats:spec.reveal.hands.map(seat).join('・')}))
  if (spec.reveal?.waits) labels.push(t('待ち公開（{seats}）',{seats:spec.reveal.waits.map(seat).join('・')}))
  if (spec.reveal?.next) labels.push(t('ツモ予告 {n}枚',{n:spec.reveal.next}))
  if (spec.favor) {
    const {player,uses,chance=1} = spec.favor
    const odds = chance < 1 ? t('・抽選{chance}%',{chance:Number((chance*100).toPrecision(3))}) : ''
    labels.push(t('{seat}のツモ優遇（各局{uses}回まで{odds}）',{seat:seat(player),uses,odds}))
  }
  if (spec.ippatsu) labels.push(t('{seats}の一発ツモ補助',{seats:spec.ippatsu.map(seat).join('・')}))
  if (spec.exchange) labels.push(t('交換 各局{n}回',{n:spec.exchange}))
  if (spec.redeal) labels.push(t('配り直し'))
  for (const [id, {capacity,initial=capacity,recharge,exchange,redeal}] of Object.entries(spec.abilities ?? {})) {
    const costs = [exchange && t('交換に{n}',{n:exchange}), redeal && t('配り直しに{n}',{n:redeal})].filter(Boolean).join('・')
    const refill = recharge ? t('、第2通常ツモから毎回+{n}',{n:recharge}) : ''
    labels.push(t('{seat}の能力（各局{initial}/{capacity}{refill}、{costs}消費）',{seat:seat(id),initial,capacity,refill,costs}))
  }
  return labels.join(' ／ ')
}
