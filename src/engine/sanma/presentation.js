import Majiang from '../core.js'
import { LABELS } from '../actions.js'
import { WINDS, handTiles, meldInfo, previewScorer, roundResult } from '../presentation.js'
import { winRecord } from '../records.js'
import { face, waits } from './hand.js'
import { scoreWin, winPayments } from './scoring.js'

const handOf = code => Majiang.Shoupai.fromString(code)

// These are the same wind-relative '+/-' codes as on a four-player
// table, but there is no opposite seat between the two opponents.
const meld = (code, owner) => meldInfo(code, owner, 3)

export function publicActions(actions, seq, owner = 0) {
  return actions.map(({ type, tile, drawn, meld: code }, index) => {
    if (type === 'nine') type = 'abort'
    const choice = { type, label: LABELS[type], id: seq + '-' + index }
    if (code) Object.assign(choice, meld(code, owner))
    if (tile) choice.tile = tile
    if (drawn !== undefined) choice.drawn = drawn
    return choice
  })
}

// Referee seats rotate in wind order. The screen and policy worker see
// stable IDs. Only the screen adds a name or a portrait.
export function publicPlayers({ players, seats }) {
  return seats.map((_, id) => {
    const seat = players.indexOf(id)
    const p = seats[seat]
    return {
      id, wind: WINDS[seat], score: p.score, riichi: !!p.riichi, north: p.north,
      melds: p.melds.map(code => meld(code, id)),
      discards: p.river.map(({ tile, called, riichi, drawn }) => ({ tile, called, riichi, tsumogiri: drawn })),
    }
  })
}

// As on the four-player table, the quote excludes situational yaku,
// unknown ura, honba and deposits. Only the two actual seats pay tsumo.
function scoreWait(hand, tile, remaining, params) {
  const { seat } = params
  const ron = scoreWin({ ...params, hand, tile, from: (seat + 1) % 3 })
  const tsumo = scoreWin({ ...params, hand: hand.clone().zimo(tile) })
  let payments = null
  if (tsumo && !tsumo.yaku.some(y => y.baojia)) {
    const delta = winPayments([tsumo])
    payments = seat === 0 ? [-delta[1]] : [-delta[3 - seat], -delta[0]]
  }
  return { tile, remaining, ron: ron?.points ?? null, tsumo: tsumo?.points ?? null, payments }
}

function hints(view, table, hand, actions) {
  const { seat, roundWind, seats, pending } = view
  const self = seats[seat]
  const first = !self.river.length && seats.every(s => !s.melds.length && !s.north)
  const params = riichi => ({ riichi, seat, roundWind, north: self.north, indicators: table.dora })
  const extra = seats.flatMap(s => Array(s.north).fill('z4'))
  // The declarer still holds three copies of a proposed concealed kan.
  if (pending?.kind === 'ankan' && pending.seat !== seat) extra.push(...meld(pending.meld, pending.seat).tiles)
  else if (pending?.type === 'kan' || pending?.type === 'nuki') extra.push(pending.tile)
  const preview = previewScorer(table, { reds: { p: 1, s: 1 }, declared: self.riichi,
    riichiLevel: first ? 2 : 1, params, score: scoreWait, extra })
  const river = self.river.map(d => face(d.tile))
  const blocked = tiles => tiles.some(t => river.includes(t))
  if (view.waits.length) {
    if (view.furiten) {
      table.furitenReason = blocked(view.waits) ? '捨て牌フリテン'
        : self.riichi ? '立直後フリテン' : '同巡フリテン'
    }
    table.waitPreview = preview(hand, view.waits, view.furiten)
  }
  if (table.shanten > 0) return
  const declarations = actions.filter(a => a.type === 'riichi').map(a => a.tile)
  for (const code of new Set(actions.filter(a => a.type === 'discard').map(a => a.tile))) {
    const next = hand.clone().dapai(code)
    const tiles = waits(next)
    if (!tiles.length) continue
    const furiten = Boolean(self.riichi && view.passed) || tiles.includes(face(code)) || blocked(tiles)
    table.previews[code] = preview(next, tiles, furiten, declarations.includes(code))
  }
  if (!table.shanten && !view.waits.length && !Object.keys(table.previews).length &&
      !(self.riichi && view.actions.some(a => a.type === 'discard')))
    table.shanten = 1
}

// The referee deals with East's first draw already in hand, and resolves a
// direct kan together with the replacement. Split those public events without
// exposing the draw, even in a hint, before the presentation is acknowledged.
export function visibleHand(view, beforeDraw = false) {
  const { pending, turn } = view
  const hand = handOf(view.hand)
  if (beforeDraw && view.seat === turn) hand.dapai(hand._zimo)
  // The declaration tile is shown separately until both opponents pass.
  // It must not also occupy a slot in the standing hand.
  if (view.seat === turn && ['nuki', 'kan'].includes(pending?.type)) hand.dapai(pending.tile)
  return hand
}

export function sanmaTable(view, names, lineup, actions, beforeDraw = false) {
  const { players, pending, turn, result } = view
  const hand = visibleHand(view, beforeDraw)
  const { tiles, drawn } = handTiles(hand)
  const table = {
    roundWind: WINDS[view.roundWind], handNumber: view.handIndex % 3 + 1,
    honba: view.honba, riichiSticks: view.sticks, remaining: view.remaining + Number(beforeDraw),
    // Hide the same draw at both ends of the wall. The initial deal is
    // the only beforeDraw packet without a replacement to withhold.
    replacements: Math.max(0, view.replacements - Number(beforeDraw)),
    turn: players[turn], dora: view.indicators, hand: tiles, drawn,
    pending: pending && {
      type: pending.type, player: players[pending.seat], tile: pending.tile,
      ...(pending.kind && { kind: pending.kind }),
    },
    shanten: Majiang.Util.xiangting(hand), waits: beforeDraw ? [] : view.waits,
    furiten: !beforeDraw && view.furiten, furitenReason: null, waitPreview: null, previews: {},
    players: publicPlayers(view).map((p, id) => {
      const extra = turn === players.indexOf(id) && !beforeDraw &&
        (view.phase === 'turn' || result?.type === 'tsumo' || result?.reason === 'nine')
      return { ...p, name: names[id], ...(lineup && { characterId: lineup[id] }),
        concealedCount: 13 - p.melds.length * 3 + Number(extra) }
    }),
  }
  if (!beforeDraw && !result) hints(view, table, hand, actions)
  return table
}

function winningHand(win) {
  const hand = handOf(win.hand)
  if (win.from != null) hand.zimo(win.tile)
  return hand.toString().replace('*', '')
}

// Convert only the declared hands to the shared score-sheet format. The
// referee has already settled both winners at once, but the table shows
// one transfer at a time, with honba and deposits awarded exactly once.
export function scoreSheets(view) {
  const { result, players, seats } = view
  const model = { player_id: players, defen: seats.map(p => p.score) }
  if (!result.wins) {
    const name = result.reason === 'nine' ? '九種九牌' : result.reason === 'fourKans' ? '四開槓'
      : result.nagashi.some(Boolean) ? '流し満貫' : '荒牌平局'
    const pingju = { name, shoupai: result.hands ?? [], fenpei: result.delta }
    return [{ ...roundResult(model, { pingju }, waits), dealerRepeats: view.length !== 'single' && result.repeat }]
  }
  const deposits = result.delta.reduce((sum, n) => sum + n, 0) / 1000
  return result.wins.map((win, i) => {
    const hule = {
      l: win.seat, baojia: win.from, defen: win.points, fu: win.fu, fanshu: win.han,
      damanguan: win.yakuman, hupai: win.yaku, shoupai: winningHand(win),
      fubaopai: seats[win.seat].riichi ? result.ura : [],
      fenpei: winPayments([win], i ? 0 : view.honba, i ? 0 : deposits),
    }
    return { ...roundResult(model, { hule }), north: seats[win.seat].north,
      tile: win.tile, source: result.source?.type ?? 'tsumo',
      ...(result.source?.kind && { sourceKind: result.source.kind }) }
  })
}

export function handRecord(view, sheets, startScore) {
  const self = view.seats[view.seat]
  const draw = sheets[0].kind === 'draw' ? sheets[0].title : ''
  const wins = draw ? [] : sheets.map((sheet, i) =>
    winRecord(sheet, winningHand(view.result.wins[i]), self.river.length))
  return {
    round: WINDS[view.roundWind] + '一二三'[view.handIndex % 3] + '局', honba: view.honba,
    wind: WINDS[view.seat], riichi: self.riichi ? self.river.findIndex(d => d.riichi) + 1 : 0,
    open: self.melds.some(code => /[+-]/.test(code)), draw,
    tenpai: draw === '流局' && view.result.tenpai[view.seat],
    nagashi: draw === '流し満貫' && view.result.nagashi[view.seat],
    wins, delta: self.score - startScore,
  }
}
