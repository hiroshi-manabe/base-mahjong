import ComputerPlayer from '@kobalab/majiang-ai'
import { playerStyle } from '../personality.js'
import { shape } from './shape.js'
import { Position, isValue } from './position.js'
import { advance, chooseDiscard } from './search.js'
import { passRon } from './waits.js'
import { kokushiPlan, shouldAbortNine } from './terminals.js'
import { lockedWaitValue, splitFourthKan, splitKanValue } from './abort.js'
import { callAdvice } from './advice.js'

// Estimate the incremental value of drawing from the dead wall and the
// exposure from a new indicator. In particular, an opponent in riichi
// also gets a possible extra ura. Never inspect the actual replacement.
function kanValue(player, pos, hand, distance, kind) {
  const open = kind === 'direct'
  const row = advance(player, pos, hand)
  if (row.distance > distance || !row.live || (row.potential && !row.potential.route)) return -Infinity
  if (open && !row.distance && !row.ron) return -Infinity
  const danger = pos.threat
  // Beginner and Standard use a simple defensive threshold. Strong
  // evaluates split kans separately, including replacement wins.
  if (!pos.strong && splitFourthKan(player))
    return danger >= 0.85 && row.distance > 1 && pos.rank <= 2 ? 1500 : -Infinity
  const chance = Math.min(1, row.live / pos.unseen)
  const extraDraw = open && (pos.turn+1)%4 === pos.seat ? 0 : 1
  // Tenpai and one-shanten hands are most likely to use extra han/fu.
  const benefit = [540, 210, 80, 25][Math.min(3, row.distance)] +
    chance * (row.distance ? extraDraw * 800 : 2500 + extraDraw * 3500)
  const exposure = pos.opponents.reduce((v, o) => v + o.ready * o.price *
    (o.riichi && pos.rule['カン裏あり'] && pos.rule['裏ドラあり'] ? 0.14 : 0.07), 0)
  const lead = !pos.left && pos.rank === 1 ? 400 : 0
  return row.value + benefit - (pos.rule['カンドラあり'] ? exposure * pos.caution + lead : 0)
}

// Receives the same filtered messages as any seat. No game, referee,
// wall, opponent hands, random generator or elapsed time enters search.
export class MatchPlayer extends ComputerPlayer {
  constructor(profile, level = 'normal', learned = true) {
    super()
    this.style = playerStyle(profile)
    this.level = level
    this.advice = level === 'strong' && learned
    this.bias = level === 'strong' ? 0.56 : 1
  }

  qipai(data) {
    this.passed = Array.from({ length: 4 }, () => new Set())
    this.ippatsu = Array(4).fill(false)
    super.qipai(data)
  }

  dapai(data) {
    // A discard seen since an opponent's last turn cannot be ronned
    // by them until their next turn. Their permanent safe tiles live in
    // SuanPai; these temporary sets also cover following a fresh discard.
    this.passed[data.l].clear()
    const face = data.p[0] + (+data.p[1] || 5)
    for (const safe of this.passed) safe.add(face)
    this.ippatsu[data.l] = data.p.endsWith('*')
    super.dapai(data)
  }

  fulou(data) {
    this.ippatsu.fill(false)
    super.fulou(data)
  }

  gang(data) {
    this.ippatsu.fill(false)
    super.gang(data)
  }

  select_dapai() {
    if (this.shoupai.lizhi) return this.get_dapai(this.shoupai)[0]
    const best = chooseDiscard(this, new Position(this))
    return best.tile + (best.riichi ? '*' : '')
  }

  select_pingju() {
    if (!this.allow_pingju(this.shoupai)) return false
    if (this.level !== 'strong') return shape(this.shoupai) >= 4
    return shouldAbortNine(this, new Position(this))
  }

  select_hule(data, special) {
    this.passedWin = false
    if (!super.select_hule(data, special)) return false
    if (this.level === 'strong' && data?.p && !special && !this.shoupai.lizhi) {
      this.passedWin = passRon(this, new Position(this), data)
    }
    return !this.passedWin
  }

  select_fulou(discard) {
    if (this.shoupai.lizhi || this.passedWin) return
    const from = '_+=-'[(discard.l + 4 - this._menfeng) % 4]
    const tile = discard.p.slice(0, 2) + from
    const calls = [...this.get_peng_mianzi(this.shoupai, tile), ...this.get_chi_mianzi(this.shoupai, tile)]
    const [kan] = this.get_gang_mianzi(this.shoupai, tile)
    if (!calls.length && !kan) return
    const { call, tactic } = this.style
    const strong = this.level === 'strong'
    if (call === 1 && !strong) return
    const pos = new Position(this, true)
    if (strong && kokushiPlan(pos, this.shoupai)) return
    const pass = advance(this, pos, this.shoupai, null, strong)
    const ready = pass.distance === 0 && pass.live && pass.ron
    if (ready && !kan) return
    const honor = isValue(tile[0], +tile[1], this._menfeng, pos.wind)
    const multiplier = 1 + (call - 3) * this.bias * 0.28 +
      (honor && tactic === 'honors' ? 0.38 : 0)
    const threshold = Math.max(0, pass.value) * (this.shoupai.menqian && !strong ? 1.15 : 0.94)
    // Use the actual settlement comparison near the end. Elsewhere,
    // combine call log-odds with character style and the gain from
    // calling. Keep the latter bounded, since it is already a feature.
    const consult = this.advice && pos.left > 0 && pos.remaining > 5
    // A small negative cutoff leaves room for speculative calls. The
    // more aggressive candidate also dealt in more often in testing.
    let best = threshold, choice, bestVote = -0.15
    for (const m of ready ? [] : calls) {
      const hand = this.shoupai.clone().fulou(m)
      if (shape(hand) > pass.distance) continue
      const row = chooseDiscard(this, pos, hand, true)
      if (row.distance >= pass.distance && !honor && !m.includes('0')) continue
      if (row.distance > pass.distance || (row.potential && !row.potential.route)) continue
      if (!row.distance && !row.ron && pos.remaining > 5) continue
      if (tactic === 'pairs' && !/^[mpsz](\d)\1\1/.test(m.replaceAll('0','5')) && row.distance) continue
      const value = row.score * multiplier + (honor ? 140 : 0)
      if (consult) {
        const vote = callAdvice(pos, pass, row, m, tile) + (call - 3) * 0.48 +
          (tactic === 'honors' && honor ? 0.55 : 0) +
          0.45 * Math.tanh((row.score - pass.value) / 1200)
        if (vote > bestVote) {
          bestVote = vote
          choice = m
          best = Math.max(value, threshold)
        }
      }
      else if (value > best) { best = value; choice = m }
    }
    if (kan && strong && splitFourthKan(this)) {
      const score = splitKanValue(this, pos, this.shoupai.clone().fulou(kan))
      return score > Math.max(best, pass.value) ? kan : choice
    }
    if (kan && pass.distance <= 1 && (!this.shoupai.menqian || (honor && !ready))) {
      const hand = this.shoupai.clone().fulou(kan)
      const score = kanValue(this, pos, hand, pass.distance, 'direct')
      if (score * Math.min(1, multiplier) > Math.max(best, pass.value)) return kan
    }
    return choice
  }

  select_gang() {
    const kans = this.get_gang_mianzi(this.shoupai)
    if (!kans.length) return
    const pos = new Position(this)
    if (pos.strong && kokushiPlan(pos, this.shoupai)) return
    const split = pos.strong && splitFourthKan(this)
    if (this.shoupai.lizhi) {
      if (!split) return kans[0] // already checked for an unchanged wait
      const score = splitKanValue(this, pos, this.shoupai.clone().gang(kans[0]))
      return score > lockedWaitValue(this, pos) ? kans[0] : undefined
    }
    const discard = chooseDiscard(this, pos)
    const distance = shape(this.shoupai)
    let best = discard.score, choice
    for (const m of kans) {
      const added = /[+=-]\d$/.test(m)
      const rob = added ? pos.risk(m[0] + m.at(-1)) : 0
      if (rob > 400) continue
      const after = this.shoupai.clone().gang(m)
      const value = split ? splitKanValue(this, pos, after)
        : kanValue(this, pos, after, distance, added ? 'added' : 'closed')
      if (value - rob > best) { best = value - rob; choice = m }
    }
    return choice
  }
}
