import Majiang from '../core.js'
import { shape } from './shape.js'
import { liveCopies, evaluateWait } from './waits.js'

// Four kans by one owner keep playing for suukantsu. Count the three
// existing kans, before committing the candidate under consideration.
export function splitFourthKan(player) {
  return player._n_gang === 3 && player._rule['途中流局あり'] &&
    player.shoupai._fulou.filter(m => m.match(/\d/g).length === 4).length < 3
}

// A split fourth kan gives us exactly one replacement draw. A win on
// that draw or ron on our discard still precedes the redeal. Average
// over the public inventory, keeping the indicators currently visible.
export function splitKanValue(player, pos, hand) {
  const waits = shape(hand) === 0 ? shape(hand, true).outs : []
  const param = Majiang.Util.hule_param({
    rule: pos.rule, zhuangfeng: pos.wind, menfeng: pos.seat,
    lizhi: Number(hand.lizhi), lingshang: true, baopai: player.shan.baopai,
    changbang: pos.honba, lizhibang: pos.sticks,
  })
  const redeal = pos.abortValue()
  let total = 0
  for (const [s, pool] of Object.entries(pos.pool)) for (let n = 1; n < pool.length; n++) {
    const face = s + n
    for (const [draw, copies] of liveCopies(pos.pool, face)) {
      if (!copies) continue
      const next = hand.clone().zimo(draw)
      if (waits.includes(face)) {
        const win = Majiang.Util.hule(next, null, param)
        total += copies * (pos.after(win.fenpei) - pos.miss)
      }
      else {
        // After riichi only the replacement itself can be discarded.
        const risk = Math.min(...player.get_dapai(next).map(p => pos.risk(p)))
        total += copies * (redeal - risk * pos.caution)
      }
    }
  }
  return total / pos.unseen
}

// A legal kan after riichi preserves the wait, but a split fourth kan
// removes every chance to win after the replacement. Compare with the
// locked discard, including the yaku of the already paid declaration.
export function lockedWaitValue(player, pos) {
  const tile = player.get_dapai(player.shoupai)[0]
  const hand = player.shoupai.clone().dapai(tile)
  const wait = evaluateWait(player, pos, hand, shape(hand, true).outs, tile, 1)
  return wait.value - pos.risk(tile) * pos.caution
}
