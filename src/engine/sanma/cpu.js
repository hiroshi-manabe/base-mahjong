import Majiang from '../core.js'
import { shape } from '../cpu/shape.js'
import { bonusCount } from '../../dora.js'
import { face } from './hand.js'
import { dora } from './scoring.js'

const discards = player => new Set(player.river.map(({ tile }) => face(tile)))
const kans = player => player.melds.filter(m => m.match(/\d/g).length === 4).length

// Open the hand for an established value set or all simples. A North
// triplet and extracted Norths don't supply the yaku for an open hand.
function openYaku(hand, seat, roundWind) {
  const values = [seat + 1, roundWind + 1, 5, 6, 7]
  if (values.some(n => hand._bingpai.z[n] >= 3 ||
      hand._fulou.some(m => m.startsWith('z' + n)))) return true
  return !/[mz19]/.test(hand.toString())
}

function response(view, hand, pass, allowKan) {
  const before = shape(hand)
  for (const action of view.actions) {
    if (action === pass || (action.type === 'kan' && !allowKan)) continue
    const next = hand.clone().fulou(action.meld)
    if (!openYaku(next, view.seat, view.roundWind)) continue
    // A pon must be followed by a legal discard, a kan by a draw.
    const after = action.type === 'kan' ? shape(next) :
      Math.min(...next.get_dapai().map(p => shape(next.clone().dapai(p))))
    // A direct kan uses an existing concealed triplet. It can keep
    // shanten unchanged and buy a draw when the hand is already open.
    if (after < before || (action.type === 'kan' && after === before && !hand.menqian))
      return action
  }
  return pass
}

// Only the acting seat's public view is needed. Compare a North extraction
// with discarding North before its replacement is known, so breaking a
// pair, a kokushi hand or tenpai still costs a step.
export function chooseAction(view) {
  const { actions, seats, seat, unseen } = view
  if (actions.length < 2) return actions[0]
  const win = actions.find(a => a.type === 'ron' || a.type === 'tsumo')
  if (win) return win

  const hand = Majiang.Shoupai.fromString(view.hand)
  const threats = seats.filter((s, i) => i !== seat && s.riichi).map(discards)
  const allowKan = !threats.length &&
    (seats.reduce((sum, s) => sum + kans(s), 0) < 3 || kans(seats[seat]) === 3)
  const pass = actions.find(a => a.type === 'pass')
  if (pass) return threats.length ? pass : response(view, hand, pass, allowKan)

  const nine = actions.find(a => a.type === 'nine')
  if (nine && shape(hand) >= 3 && Majiang.Util.xiangting_guoshi(hand) > 2) return nine
  if (allowKan) {
    const kan = actions.find(a => a.type === 'kan' && shape(hand.clone().gang(a.meld)) <= shape(hand))
    if (kan) return kan
  }

  const ownRiver = discards(seats[seat])
  const bonuses = view.indicators.map(dora)
  let best, highest = -Infinity
  for (const action of actions) {
    const extracting = action.type === 'nuki'
    if (!extracting && action.type !== 'discard') continue
    const { tile } = action
    const kind = face(tile)
    const { distance, outs } = shape(hand.clone().dapai(tile), true)
    // The public counts exclude the missing manzu ranks and count red
    // fives together with ordinary fives. A called discard still counts
    // for furiten and as a safe tile against the discarder.
    const live = outs.reduce((sum, p) => sum + (unseen[p] ?? 0), 0)
    const furiten = !distance && outs.some(p => ownRiver.has(p) || (!extracting && p === kind))
    const riichi = !extracting && !distance && live && !furiten &&
      actions.find(a => a.type === 'riichi' && a.tile === tile && a.drawn === action.drawn)
    const danger = threats.filter(river => !river.has(kind)).length
    // Prefer a step of progress to marginal gains in live draws or dora.
    // Against riichi we can give up a step when still far from tenpai.
    let score = -distance + live / 80
    score += extracting ? 0.25 : -0.1 * bonusCount(tile, bonuses)
    if (riichi) score += 0.12
    if (furiten) score -= 0.1
    if (!live) score -= 0.4
    score -= danger * (distance >= 2 ? 1.6 : distance === 1 ? 0.5 : 0.1)
    if (score > highest) {
      highest = score
      best = riichi || action
    }
  }
  return best
}
