// Reduce one completed core log while the previous seat order is still available.
// Never persist a wall or an opponent's concealed tiles in the statistics database.
import { roundResult, WINDS } from './presentation.js'

export function winRecord({ winner, loser, points, yaku, han, yakuman, deltas }, code, discards) {
  return { winner, loser, points, yaku, han, yakuman, loss: loser === 0 ? -deltas[0] : 0,
    ...(winner === 0 ? { code, turn: discards + 1 } : {}) }
}

export function handRecord(model, log) {
  const { qipai: start } = log[0]
  const seat = model.player_id.indexOf(0)
  let discards = 0, riichi = 0, open = false
  const wins = []
  let draw = '', tenpai = false, nagashi = false
  for (const [i, event] of log.entries()) {
    const { dapai, fulou, pingju, hule } = event
    if (dapai?.l === seat) {
      discards++
      // Ron on the declaration tile cancels the declaration.
      if (dapai.p.includes('*') && !log[i + 1]?.hule && log[i + 1]?.pingju?.name !== '三家和')
        riichi = discards
    }
    if (fulou?.l === seat) open = true
    if (pingju) {
      draw = roundResult(model, event).title
      tenpai = draw === '流局' && !!pingju.shoupai[seat]
      nagashi = draw === '流し満貫' && pingju.fenpei[seat] > 0
    }
    if (hule) wins.push(winRecord(roundResult(model, event), hule.shoupai, discards))
  }
  // Include paid sticks and all ron awards once. Final unclaimed sticks
  // belong to match settlement, not to the last hand.
  const delta = log.reduce((sum, e) => sum + ((e.hule || e.pingju)?.fenpei[seat] ?? 0), riichi ? -1000 : 0)
  return { round: WINDS[start.zhuangfeng] + '一二三四'[start.jushu] + '局', honba: start.changbang,
    wind: WINDS[seat], riichi, open, draw, tenpai, nagashi, wins, delta }
}
