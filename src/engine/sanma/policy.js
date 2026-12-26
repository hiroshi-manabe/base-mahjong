import Majiang from '../core.js'
import { handTiles, WINDS } from '../presentation.js'
import { policyIdentity } from '../cpu/policy-client.js'
import { publicActions, publicPlayers } from './presentation.js'

// Build from the acting CPU's view, never from the human's table or the
// checkpoint. The offered North has not yet joined the declarer's counter.
export function policyContext(view, profile, strength, rules, firstDealer, fallback, serial) {
  const id = view.players[view.seat]
  const { tiles: hand, drawn } = handTiles(Majiang.Shoupai.fromString(view.hand))
  const { pending } = view
  const event = pending
    ? { type: pending.type, player: view.players[pending.seat], tile: pending.tile,
      ...(pending.kind && { kind: pending.kind }) }
    : drawn ? { type: 'draw', player: id, tile: drawn, replacement: view.replacement }
      : { type: 'pon', player: id }
  const legalActions = publicActions(view.actions, serial, id)
  return {
    id, ...policyIdentity(profile, strength), rules, hand, drawn,
    players: publicPlayers(view), event, firstDealer,
    roundWind: WINDS[view.roundWind], roundNumber: view.handIndex % 3 + 1,
    honba: view.honba, riichiSticks: view.sticks,
    remaining: view.remaining, dora: view.indicators,
    legalActions, defaultAction: legalActions[view.actions.indexOf(fallback)],
  }
}
