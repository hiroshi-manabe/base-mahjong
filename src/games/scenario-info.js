// Describe privileges without giving away scripted draws or other seats' tiles.
const seats = ['自分', '下家', '対面', '上家']
export function scenarioDescription(spec) {
  if (!spec) return ''
  const labels = []
  if (spec.wall) labels.push('初局の牌山を指定')
  if (spec.hands) labels.push('初局の配牌を指定')
  if (spec.draws) labels.push('初局のツモ順を指定')
  if (spec.indicator) labels.push('初局のドラ表示牌を指定')
  if (spec.reveal?.hands) labels.push('手牌公開（' + spec.reveal.hands.map(id=>seats[id]).join('・') + '）')
  if (spec.reveal?.waits) labels.push('待ち公開（' + spec.reveal.waits.map(id=>seats[id]).join('・') + '）')
  if (spec.reveal?.next) labels.push('ツモ予告 ' + spec.reveal.next + '枚')
  if (spec.favor) {
    const {player,uses,chance=1} = spec.favor
    const odds = chance < 1 ? '・抽選' + Number((chance*100).toPrecision(3)) + '%' : ''
    labels.push(seats[player] + 'のツモ優遇（各局' + uses + '回まで' + odds + '）')
  }
  if (spec.ippatsu) labels.push(spec.ippatsu.map(id=>seats[id]).join('・') + 'の一発ツモ補助')
  if (spec.exchange) labels.push('交換 各局' + spec.exchange + '回')
  if (spec.redeal) labels.push('配り直し')
  for (const [id, {capacity,initial=capacity,recharge,exchange,redeal}] of Object.entries(spec.abilities ?? {})) {
    const costs = [exchange && '交換に' + exchange, redeal && '配り直しに' + redeal].filter(Boolean).join('・')
    const refill = recharge ? '、第2通常ツモから毎回+' + recharge : ''
    labels.push(seats[id] + 'の能力（各局' + initial + '/' + capacity + refill + '、' + costs + '消費）')
  }
  return labels.join(' ／ ')
}
