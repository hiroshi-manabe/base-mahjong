import { meldInfo } from './presentation.js'

export const LABELS = {
  discard: '打牌', riichi: 'リーチ', chi: 'チー', pon: 'ポン', kan: 'カン',
  tsumo: 'ツモ', ron: 'ロン', abort: '九種九牌', pass: '見送り', next: '次へ', nuki: '北抜き',
}

function choice(type, reply, properties = {}) {
  return { type, label: LABELS[type], ...properties, reply }
}

function discardActions(game, riichi) {
  const discards = riichi ? game.allow_lizhi() || [] : game.get_dapai()
  return discards.map(p => choice(riichi ? 'riichi' : 'discard', { dapai: riichi ? p + '*' : p }, {
    tile: p.slice(0, 2), drawn: p.includes('_'),
  }))
}

function callActions(melds, fromDiscard, ownerId) {
  return melds.map(m => {
    const data = meldInfo(m, ownerId)
    return choice(data.kind, fromDiscard ? { fulou: m } : { gang: m }, {
      tiles: data.tiles, calledIndex: data.calledIndex, from: data.from,
    })
  })
}

// Game is the final arbiter of all four replies. Read its own legality predicates so
// seat order, furiten and the red/non-red discard choice agree with adjudication.
export function legalActions(game, msg, playerId = 0) {
  const seat = game.model.player_id.indexOf(playerId)
  const draw = msg.zimo || msg.gangzimo
  if (draw?.l === seat) {
    const actions = discardActions(game, false)
    if (game.allow_hule()) actions.push(choice('tsumo', { hule: '-' }))
    if (game.allow_pingju()) actions.push(choice('abort', { daopai: '-' }))
    return [...actions, ...discardActions(game, true), ...callActions(game.get_gang_mianzi(), false, playerId)]
  }
  if (msg.fulou?.l === seat && !/^.[0-9]{4}/.test(msg.fulou.m)) return discardActions(game, false)
  if (msg.hule || msg.pingju) return [choice('next', {})]

  const discard = msg.dapai
  const addedKan = msg.gang && !/^.[0-9]{4}$/.test(msg.gang.m)
  if ((!discard && !addedKan) || game.model.lunban === seat) return []
  const actions = []
  if (game.allow_hule(seat)) actions.push(choice('ron', { hule: '-' }))
  if (discard) {
    actions.push(...callActions([
      ...game.get_gang_mianzi(seat), ...game.get_peng_mianzi(seat), ...game.get_chi_mianzi(seat),
    ], true, playerId))
  }
  if (actions.length) actions.push(choice('pass', {}))
  return actions
}
