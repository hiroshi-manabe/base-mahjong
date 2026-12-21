import ComputerPlayer from '@kobalab/majiang-ai'
import Majiang from './core.js'
import { bonusCount, bonusTile } from '../dora.js'

export function playerStyle({ stats, tactic }) {
  const [call, value, defense, riichi, speed] = stats
  return { call, value, defense, riichi, speed, tactic }
}

// Version 1 save files contain human decisions but no CPU move log.
// Retain their policy here for deterministic replay and comparison.
export class StylePlayer extends ComputerPlayer {
  constructor(profile) {
    super()
    this.style = playerStyle(profile)
  }

  // Weight terminal values in the AI's search tree. The referee still awards
  // actual points. Use 3,900 as the neutral pivot for low vs high scores.
  get_defen(hand, ron) {
    const points = super.get_defen(hand, ron)
    if (this.style.value === 3 || !points) return points
    return 3900 * (points / 3900) ** (1 + (this.style.value - 3) * 0.22)
  }

  eval_fulou(...args) {
    if (this.style.call === 1) return 0
    return super.eval_fulou(...args) * (1 + (this.style.call - 3) * 0.3)
  }

  // A slower style accepts a temporary loss of shape for a better hand.
  // Keep the stock filter on the number of useful draws before a backtrack.
  eval_backtrack(hand, pool, back, min) {
    const factor = 1 + (3 - this.style.speed) * 0.15
    return super.eval_backtrack(hand, pool, back, min / factor) * factor
  }

  flushSuit() {
    if (this.style.tactic !== 'flush') return
    const hand = this.shoupai
    const count = s => hand._bingpai[s].slice(1).reduce((a, b) => a + b, 0)
      + hand._fulou.filter(m => m[0] === s).length * 3
    return ['m', 'p', 's'].find(s => count(s) >= 6 && count(s) + count('z') >= 9
      && hand._fulou.every(m => m[0] === s || m[0] === 'z'))
  }

  select_fulou(discard) {
    const { call, defense, tactic } = this.style
    if (call === 1 || this.shoupai.lizhi) return
    const threatened = this._model.shoupai.some(hand => hand.lizhi)
    if (threatened && defense === 5) return
    const suit = this.flushSuit()
    if (suit && ![suit, 'z'].includes(discard.p[0])) return
    const distance = Majiang.Util.xiangting(this.shoupai)
    if (call === 2 && this.shoupai.menqian && distance >= 3) return
    if (tactic === 'honors' && !threatened && distance > 0 && discard.p[0] === 'z'
      && [this._menfeng + 1, this._model.zhuangfeng + 1, 5, 6, 7].includes(+discard.p[1])) {
      const source = ['', '+', '=', '-'][(discard.l + 4 - this._menfeng) % 4]
      const [pon] = this.get_peng_mianzi(this.shoupai, discard.p.slice(0, 2) + source)
      if (pon && Majiang.Util.xiangting(this.shoupai.clone().fulou(pon)) <= distance) return pon
    }

    // majiang-ai supplies scores for all positive-value legal calls at
    // <= 2 shanten. Further away it uses its own yaku-aware shape search.
    const choices = []
    const stock = super.select_fulou(discard, distance <= 2 ? choices : undefined)
    if (tactic === 'pairs' && stock && !/^[mpsz](\d)\1\1/.test(stock.replaceAll('0', '5'))) return
    if (!choices.length || threatened || call === 3) return stock
    const [pass, ...calls] = choices
    if (call === 2 && this.shoupai.menqian) {
      const best = calls.find(c => c.m === stock)
      return best && best.ev > pass.ev * 1.5 ? stock : undefined
    }
    if (stock || distance === 0 || call < 4) return stock
    const threshold = pass.ev * (call === 5 ? 0.55 : 0.8)
    return calls.filter(c => c.n_xiangting < distance && c.ev > threshold)
      .sort((a, b) => b.ev - a.ev)[0]?.m
  }

  select_dapai() {
    const { defense, tactic, speed } = this.style
    if (this.shoupai.lizhi) return super.select_dapai()
    const info = []
    const normal = super.select_dapai(info)
    const base = normal.replace('*', '')
    const legal = this.get_dapai(this.shoupai)
    const risk = this._suanpai.suan_weixian_all(this.shoupai._bingpai)
    const distance = Majiang.Util.xiangting(this.shoupai)
    if (risk && defense > 3 && (distance > 0 || (defense === 5 && risk(base) >= 3.2))) {
      const safe = legal.reduce((a, b) => risk(a) <= risk(b) ? a : b, base)
      if (risk(safe) < risk(base)) return safe
    }
    let tile = base
    const suit = this.flushSuit()
    if ((!risk || defense <= 2) && (speed > 3 || tactic === 'dora' || tactic === 'pairs' || suit || risk)) {
      const bonuses = this.shan.baopai.map(bonusTile)
      const choices = info.filter(x => x.ev > 0 && x.n_xiangting === distance)
      const max = Math.max(0, ...choices.map(x => x.ev))
      const width = Math.max(1, ...choices.map(x => x.n_tingpai))
      let best = -Infinity
      for (const { p, ev, n_tingpai } of choices) {
        if (risk && defense === 2 && (distance > 1 || risk(p) >= 8)) continue
        let score = ev / max + Math.max(0, speed - 3) * 0.32 * n_tingpai / width
        if (tactic === 'dora') score -= 0.6 * bonusCount(p, bonuses)
        if (suit && ![suit, 'z'].includes(p[0])) score += 0.65
        if (tactic === 'pairs' && this.shoupai._bingpai[p[0]][+p[1] || 5] >= 2) score -= 0.5
        if (score > best) {
          // Search info omits the draw suffix. Resolve against the real
          // discard list, preserving kuikae restrictions and tsumogiri.
          tile = legal.includes(p + '_') ? p + '_' : legal.includes(p) ? p : base
          best = score
        }
      }
    }
    if (tile === base && this.style.riichi === 3) return normal
    return this.declare(tile) ? tile + '*' : tile
  }

  declare(tile) {
    const { riichi, tactic } = this.style
    if (!this.allow_lizhi(this.shoupai, tile)) return false
    if (riichi === 5) return true
    const hand = this.shoupai.clone().dapai(tile)
    const waits = Majiang.Util.tingpai(hand)
    const remaining = waits.reduce((n, p) => n + this._suanpai._paishu[p[0]][p[1]], 0)
    if (remaining === 0) return false
    if (riichi >= 3 && tactic !== 'wait') return true
    const canRon = waits.some(p => this._suanpai._paishu[p[0]][p[1]] > 0
      && Majiang.Game.allow_hule(this._rule, hand, p + '+', this._model.zhuangfeng, this._menfeng, false, true))
    if (!canRon) return true
    if (tactic === 'wait') return remaining >= 5
    return riichi === 2 && remaining >= 6 && !this._model.shoupai.some(h => h.lizhi)
  }
}
