import { wallSpec } from '../games/wall.js'

// Sanma reports both North and kan draws. In yonma the referee puts the
// kan in the meld list before anyone can rob it. Only count melds on a
// draw frame, including the draw shown before a deferred kan indicator.
function atDraw(table) {
  return table.replacements ?? table.players.reduce((sum, p) =>
    sum + p.melds.filter(m => m.kind === 'kan').length, 0)
}

export function replacementCount(steps, index) {
  for (let i = index; i >= 0; i--) {
    const { table } = steps[i]
    if (table.replacements != null || table.event.type === 'draw') return atDraw(table)
  }
  return 0
}

// Practice has no recorded continuation. The inspector opens at a player
// decision, including a possible response to an unconfirmed added kan.
function atDecision(table) {
  if (table.replacements != null) return table.replacements
  return atDraw(table) - Number(table.event.type === 'kan')
}

// Offsets start at the replacement end, as in wallStacks. In majiang-core
// all five primary indicators are consecutive, followed by all five ura.
// Pair them for display while keeping the original index for provenance.
function wallIndex(offset, sanma) {
  if (sanma) return 107 - offset
  if (offset < 4 || offset >= 14) return offset
  return 4 + Math.floor((offset - 4) / 2) + 5 * (offset % 2)
}

function recordedDraws(steps) {
  const draws = new Map()
  let previous = 0
  for (const [event, { table }] of steps.entries()) {
    if (table.event.type !== 'draw') continue
    const used = atDraw(table)
    const offset = used > previous ? used - 1 : 14 + used + table.remaining
    draws.set(offset, { event, recorded: table.event.player })
    previous = used
  }
  return draws
}

function rank(tile) {
  if (!tile) return Infinity
  return 'mpsz'.indexOf(tile[0]) * 10 + (Number(tile[1]) || 5.5)
}

// Study only. The caller supplies the private round separately from the
// public table. Return fresh, immutable values, never the engine wall or
// a tile supplied solely to make an incomplete imported game playable.
export function inspectWall({ round, table, seat = 0, steps, index, estimated = false }) {
  const { players, remaining, turn, result } = table
  const { draws, firstIndicator } = wallSpec(players.length)
  const replacements = steps ? replacementCount(steps, index) : atDecision(table)
  const boundary = 14 + replacements
  const end = boundary + remaining
  const history = recordedDraws(steps ?? [])
  const nextPlayer = turn == null ? players.find(p => p.wind === '東').id : (turn + 1) % players.length
  const shownUra = Math.max(result?.uraDora?.length ?? 0,
    ...(result?.previousWins ?? []).map(win => win.uraDora.length))
  function cell(offset, status, revealed = false) {
    const slot = wallIndex(offset, players.length === 3)
    const known = round.knownWall ? round.knownWall[slot] : !estimated
    const draw = history.get(offset)
    const future = !result && status === 'live'
    return Object.freeze({
      tile: known ? round.wall[slot] : null, stack: Math.floor(offset / 2), status, revealed,
      next: future && offset === end - 1,
      projected: future ? (nextPlayer + end - 1 - offset) % players.length : null,
      recorded: draw?.recorded ?? null, event: draw?.event ?? null,
    })
  }

  const live = [], rinshan = [], dora = [], ura = [], reserve = []
  const totals = new Map()
  for (let offset = 14 + draws - 1; offset >= 14; offset--) {
    const status = offset >= end ? 'drawn' : offset < boundary ? 'reserved' : 'live'
    const item = cell(offset, status)
    live.push(item)
    if (status === 'live') totals.set(item.tile, (totals.get(item.tile) ?? 0) + 1)
  }
  // Keep a fixed slot for each ordinary draw. The dimmed tail in live
  // also appears in its current role below. In sanma the fourth and fifth
  // indicator pairs enter the 14-tile dead wall through replenishment.
  for (let offset = 0; offset < boundary; offset++) {
    const pair = Math.floor(offset / 2) - firstIndicator
    if (pair < 0) rinshan.push(cell(offset, offset < replacements ? 'drawn' : 'rinshan'))
    else if (pair >= 5) reserve.push(cell(offset, 'reserved'))
    else if (offset % 2) ura.push(cell(offset, 'ura', pair < shownUra))
    else dora.push(cell(offset, 'dora', pair < table.dora.length))
  }
  const counts = [...totals].sort(([a], [b]) => rank(a) - rank(b))
    .map(([tile, count]) => Object.freeze({ tile, count }))
  return Object.freeze({ remaining, replacements, seat,
    live: Object.freeze(live), rinshan: Object.freeze(rinshan), dora: Object.freeze(dora),
    ura: Object.freeze(ura), reserve: Object.freeze(reserve), counts: Object.freeze(counts) })
}
