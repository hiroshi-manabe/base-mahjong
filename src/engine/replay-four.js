import Majiang from './core.js'
import { TableGame, automaticDiscard, handView, restoreRound } from './match.js'
import { coreRuleOptions, rulesForMatch } from './rules.js'
import { handTiles } from './presentation.js'
import { legalActions } from './actions.js'
import { command } from './cpu/policy.js'

const ids = [0, 1, 2, 3]

function actionKey(id, action) {
  return action.type === 'pass' ? null : id + command(action)
}

function authoringChoices(offset, legal) {
  const actors = legal.flatMap((options, id) => options.length ? [{
    id, actions: options.map(action => {
      const { reply, ...details } = action
      const meld = reply.fulou ?? reply.gang
      return { ...details, ...(meld && { meld }), key: actionKey(id, action) }
    }),
  }] : [])
  return { offset, actors }
}

// One row per draw, discard, call or kan. A missing key means pass only
// where the referee actually allows it. Require unique, ordered seat IDs.
function resolve(row, legal) {
  if (!Array.isArray(row) || row.length > 3) throw Error('Invalid replay move')
  let index = 0
  const selected = legal.map((options, id) => {
    if (!options.length) return
    const move = options.find(a => a.type !== 'pass' && actionKey(id, a) === row[index])
    if (move) index++
    const choice = move ?? options.find(a => a.type === 'pass')
    if (!choice) throw Error('Illegal replay move')
    return choice
  })
  if (index !== row.length) throw Error('Unexpected replay reply')
  return selected
}

// A standard paipu records the winning claim, not unsuccessful replies.
// Infer passes at the other seats and let the referee verify every step.
function inferRow(log, index, model) {
  if (log[index]?.kaigang) index++
  const next = log[index]
  if (!next) throw Error('Incomplete paipu')
  const id = l => model.player_id[l]
  if (next.dapai) return [id(next.dapai.l) + next.dapai.p]
  const meld = next.gang ?? next.fulou
  if (meld) return [id(meld.l) + meld.m]
  if (next.hule) {
    if (next.hule.baojia == null) return [id(next.hule.l) + 'tsumo']
    const claims = []
    for (let i = index; log[i]?.hule && claims.length < 3; i++) claims.push(id(log[i].hule.l) + 'ron')
    return claims.sort()
  }
  if (next.pingju?.name === '九種九牌') return [id(model.lunban) + 'abort']
  if (next.pingju?.name === '三家和') return ids.filter(i => i !== id(model.lunban)).map(i => i + 'ron')
  return []
}

function sameEvent(event, expected) {
  const [type, data] = Object.entries(event)[0]
  const source = expected?.[type]
  if (!source || Object.keys(expected).length !== 1) return false
  const fields = {
    qipai: ['zhuangfeng', 'jushu', 'changbang', 'lizhibang', 'defen', 'baopai', 'shoupai'],
    zimo: ['l', 'p'], gangzimo: ['l', 'p'], dapai: ['l', 'p'],
    gang: ['l', 'm'], fulou: ['l', 'm'], kaigang: ['baopai'],
    hule: ['l', 'baojia', 'shoupai'], pingju: ['name'],
  }
  return fields[type].every(key => JSON.stringify(data[key]) === JSON.stringify(source[key]))
}

// The core adds a deferred kan indicator to the log after the discard
// (or new kan), but notifies the table before it. Accept either ordering.
function sameLog(log, source) {
  if (source.length !== log.length) return false
  for (let i = 0; i < log.length; i++) {
    if (sameEvent(log[i], source[i])) continue
    if (!source[i]?.kaigang || !log[i + 1]?.kaigang || !sameEvent(log[i], source[i + 1])
      || !sameEvent(log[i + 1], source[i])) return false
    i++
  }
  return true
}

// Use the real referee synchronously, with no AI and no timers. It still
// resolves competing calls, furiten, replacement draws and scoring. Stop
// exactly at an unfinished response, including an unanswered discard.
function play(record, handIndex, { frames, branch, source } = {}) {
  if (!Number.isInteger(handIndex) || handIndex < 0 || handIndex >= record.hands.length)
    throw Error('Invalid replay hand')
  const { round } = record.hands[handIndex]
  const moves = source ? [] : record.hands[handIndex].moves
  if (!Array.isArray(moves) || moves.length > 200) throw Error('Invalid replay moves')
  let msg, view, cursor = 0, offset = 0
  const players = ids.map(id => ({
    action(message) {
      if (id !== 0) return
      if (!message.kaigang) {
        msg = message
        return
      }
      // The referee can already have mutated the model for the next action.
      // Reveal the indicator on the previous pose, just like the live table.
      if (frames) {
        const { event } = view.update(message, cursor + 1)
        const { table, racks } = frames.at(-1)
        frames.push({ table: { ...table, event, dora: [...table.dora, event.tile] },
          racks, cursor, choices: ids.map(() => false) })
      }
      cursor++
    },
  }))
  const game = new TableGame(players, null, Majiang.rule(coreRuleOptions(record.rules)), 'リーチ麻雀')
  game._sync = true
  game.model.player = [...record.names]
  game.onDeal = wall => restoreRound(game, wall, round)
  game.last = () => game.jieju()
  if (frames) view = handView(game, record.rules)
  game.kaiju(record.firstDealer)
  game.qipai()
  const log = game._paipu.log[0]
  let reached = false
  while (!msg.jieju) {
    const decision = !(msg.qipai || msg.hule || msg.pingju)
    const legal = ids.map(id => decision ? legalActions(game, msg, id) : [])
    const choices = legal.map((options, id) => !!options.length && !automaticDiscard(game, options, id))
    if (frames) {
      const { event, result } = view.update(msg, cursor + 1)
      const table = { ...view.table(round), event, result, rules: record.rules,
        phase: result ? 'result' : 'playing', actions: [], previews: {}, standings: null, awaitingPresentation: false }
      const racks = ids.map(id => handTiles(game.model.shoupai[game.model.player_id.indexOf(id)]))
      frames.push({ table, racks, choices, cursor, ...(decision && { author: authoringChoices(offset, legal) }) })
    }
    if (cursor === branch?.cursor) reached = choices[branch.seat]
    let selected = []
    if (decision) {
      if (source) moves.push(inferRow(source, log.length, game.model))
      if (offset === moves.length) break
      selected = resolve(moves[offset++], legal)
    }
    for (const id of ids) {
      const action = selected[id]
      if (branch && action && cursor < branch.cursor) {
        const rotated = (id + 4 - branch.seat) % 4
        if (!rotated && choices[id]) branch.decisions.push(legal[id].indexOf(action))
        if (rotated && legal[id].length > 1) branch.cpuLog[rotated - 1].push(command(action))
      }
      game.reply(id, action?.reply)
    }
    cursor++
    game.next()
  }
  if (offset !== moves.length) throw Error('Unused replay moves')
  if (branch && !reached) throw Error('No player decision at replay cursor')
  if (source && !sameLog(log, source)) throw Error('Paipu does not match the hand')
  return { moves, paipu: msg.jieju }
}

export function fourFrames(record, handIndex) {
  const frames = []
  play(record, handIndex, { frames })
  return frames
}

export function fourBranch(record, handIndex, cursor, seat) {
  if (!Number.isInteger(cursor) || cursor < 0 || !ids.includes(seat)) throw Error('Invalid replay cursor or seat')
  const decisions = [], cpuLog = [[], [], []]
  play(record, handIndex, { branch: { cursor, seat, decisions, cpuLog } })
  // The wall is dealt in wind order. Rotate IDs, scores and first dealer
  // together, keeping seat-relative calls and the original round number.
  const rotate = values => ids.map(id => values[(id + seat) % 4])
  const round = record.hands[handIndex].round
  const rules = rulesForMatch({ ...record.rules, length: 'single' })
  return {
    version: 3, gameId: record.gameId, rules, names: rotate(record.names),
    firstDealer: (record.firstDealer + 4 - seat) % 4,
    round: { ...round, wall: [...round.wall], defen: rotate(round.defen), maxHand: 0 },
    cpu: cpuLog.map(() => ({ engine: 'default', strength: rules.level })), cpuLog, decisions,
  }
}

export function fourPaipu(record) {
  const log = []
  let result
  for (const index of record.hands.keys()) {
    result = play(record, index).paipu
    if (!result) throw Error('Incomplete replay hand')
    log.push(result.log[0])
  }
  if (!result) throw Error('Empty replay')
  return { ...result, log }
}

export function fourMoves(record, handIndex, paipu) {
  if (!Array.isArray(paipu) || paipu.length > 210) throw Error('Invalid paipu')
  return play(record, handIndex, { source: paipu }).moves
}
