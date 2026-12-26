import Majiang from '../core.js'
import { kinds } from './wall.js'

export const face = tile => tile.replace('0', '5')
export const terminal = tile => tile[0] === 'z' || tile[1] === '1' || tile[1] === '9'

export function waits(hand) {
  if (hand._zimo || Majiang.Util.xiangting(hand) !== 0) return []
  // The shared core excludes a fifth copy locked in the hand or its melds.
  return Majiang.Util.tingpai(hand).filter(p => kinds.includes(p))
}

export function selfActions(player, canReplace, canKan, canDeclare, first) {
  const { hand, riichi } = player
  const actions = []
  const drawn = hand._zimo
  const afterPon = drawn.length > 2
  for (const p of hand.get_dapai()) {
    // A red five and a freshly drawn normal five are distinct choices.
    if (p === drawn && p[1] === '5' && p[0] !== 'z') {
      const counts = hand._bingpai[p[0]]
      if (counts[5] - counts[0] === 1) continue
    }
    const info = { tile: p.slice(0, 2), drawn: p.endsWith('_') }
    actions.push({ type: 'discard', ...info })
    if (canDeclare && hand.menqian && !riichi && waits(hand.clone().dapai(p)).length)
      actions.push({ type: 'riichi', ...info })
  }
  if (afterPon) return actions

  if (first && kinds.filter(p => terminal(p) && hand._bingpai[p[0]][p[1]]).length >= 9)
    actions.push({ type: 'nine' })
  if (canReplace && hand._bingpai.z[4] && (!riichi || drawn === 'z4'))
    actions.push({ type: 'nuki', tile: 'z4', drawn: drawn === 'z4' })
  if (canKan) {
    for (const meld of hand.get_gang_mianzi()) {
      const kind = /^[mpsz]\d{4}$/.test(meld) ? 'ankan' : 'kakan'
      // The core already limits riichi to a kan of the just-drawn type.
      if (riichi && waits(hand.clone().gang(meld)).join() !== player.waits.join()) continue
      const tile = kind === 'ankan' ? meld.slice(0, 2) : meld[0] + meld.at(-1)
      actions.push({ type: 'kan', kind, meld, tile })
    }
  }
  return actions
}

export function furiten(player) {
  return player.passed || player.river.some(d => player.waits.includes(face(d.tile)))
}

// Unseen includes opponents' concealed hands and the unrevealed wall.
// Called tiles have moved to the meld but remain in the discarder’s history.
export function unseenTiles(seats, seat, indicators, pending) {
  const unseen = Object.fromEntries(kinds.map(p => [p, 4 - seats[seat].hand._bingpai[p[0]][p[1]]]))
  for (const p of indicators) unseen[face(p)]--
  for (const { north, river, hand } of seats) {
    unseen.z4 -= north
    for (const { tile, called } of river) if (!called) unseen[face(tile)]--
    for (const meld of hand._fulou)
      for (const rank of meld.match(/\d/g)) unseen[face(meld[0] + rank)]--
  }
  // A proposed kan or extraction hasn't left the declarer's hand yet.
  if (pending && pending.seat !== seat && (pending.type === 'kan' || pending.type === 'nuki'))
    unseen[face(pending.tile)] -= pending.kind === 'ankan' ? 4 : 1
  return unseen
}
