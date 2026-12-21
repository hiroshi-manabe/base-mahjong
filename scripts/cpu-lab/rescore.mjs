// Hold the winning hand and discarder fixed. This measures how the
// payment changes, not how the players would adapt to a different rule.
import assert from 'node:assert/strict'
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import Majiang from '../../src/engine/core.js'

function price(win, wind, indicators, rule, noRed, noUra) {
  const has = name => win.hupai.some(y => y.name === name)
  const tiles = noRed ? win.shoupai.replaceAll('0', '5') : win.shoupai
  const hand = Majiang.Shoupai.fromString(tiles)
  const ron = hand._zimo + '_+=-'[(win.baojia + 4 - win.l) % 4]
  hand.dapai(hand._zimo + '_', false)
  const params = Majiang.Util.hule_param({
    rule, zhuangfeng: wind, menfeng: win.l,
    lizhi: has('ダブル立直') ? 2 : +has('立直'), yifa: has('一発'),
    haidi: has('河底撈魚') ? 2 : 0, qianggang: has('槍槓'),
    baopai: indicators, fubaopai: noUra ? null : win.fubaopai,
  })
  return Majiang.Util.hule(hand, ron, params).defen
}

const groups = new Map()
let games = 0, excluded = 0
assert(process.argv.length > 2, 'Specify CPU_EXAMPLES files')
for (const name of process.argv.slice(2)) {
  for await (const line of createInterface({ input: createReadStream(name) })) {
    const { seed, pending } = JSON.parse(line)
    const seat = pending[0][0]
    let wind, indicators, rule
    games++
    for (const [id, msg] of pending) {
      // Both recorded seats receive the same outcome.
      if (id !== seat) continue
      if (msg.kaiju) rule = msg.kaiju.rule
      if (msg.qipai) {
        wind = msg.qipai.zhuangfeng
        indicators = [msg.qipai.baopai]
      }
      if (msg.kaigang) indicators.push(msg.kaigang.baopai)
      const win = msg.hule
      if (!win || win.baojia == null) continue
      if (win.damanguan) { excluded++; continue }
      const declared = win.hupai.some(y => y.name.endsWith('立直'))
      const type = declared ? win.hupai.some(y => y.name === '一発') ? 'ippatsu' : 'riichi'
        : /[+=-]/.test(win.shoupai) ? 'open' : 'closed'
      const values = [
        price(win, wind, indicators, rule, false, false),
        price(win, wind, indicators, rule, true, false),
        price(win, wind, indicators, rule, false, true),
        price(win, wind, indicators, rule, true, true),
      ]
      assert.equal(values[0], win.defen, 'Cannot reproduce ron at seed ' + seed)
      const key = (seed % 11 ? 'train' : 'validation') + ' ' + type
      const sums = groups.get(key) ?? [0, 0, 0, 0, 0]
      sums[0]++
      values.forEach((v, i) => { sums[i + 1] += v / (win.l === 0 ? 1.5 : 1) })
      groups.set(key, sums)
    }
  }
}
console.log({ games, excluded })
console.log('split type n standard no-red no-ura neither | ratios')
for (const [kind, [n, ...sums]] of groups) {
  console.log(kind, n, ...sums.map(v => Math.round(v/n)), '|', ...sums.map(v => +(v/sums[0]).toFixed(3)))
}
