import { handRecord } from './records.js'
import Majiang from './core.js'
import ComputerPlayer from '@kobalab/majiang-ai'
import { MatchPlayer } from './cpu/player.js'
import { StylePlayer } from './personality.js'
import { playersFor } from '../games/players.js'
import { coreRuleOptions, rulesForMatch } from './rules.js'
import { scoringOptions, SCORE_PAIRS, settlement, endsMatch } from './scoring.js'
import { legalActions } from './actions.js'
import { discardPreviews, meldInfo, roundResult, visibleTable } from './presentation.js'

const DEFAULT_NAMES = ['あなた', '下家', '対面', '上家']
const SAVE_VERSION = 2
function validLineup(ids, byCharacter) {
  return Array.isArray(ids) && ids.length === 4 && new Set(ids).size === 4
    && [...ids].every(id => byCharacter.has(id))
}

function eventFor(model, msg) {
  const [key, data] = Object.entries(msg)[0]
  const player = model.player_id[data.l]
  switch (key) {
    case 'qipai': return { type: 'deal' }
    case 'zimo': case 'gangzimo':
      return player === 0 ? { type: 'draw', player, tile: data.p } : { type: 'draw', player }
    case 'dapai': return { type: data.p.includes('*') ? 'riichi' : 'discard', player, tile: data.p.slice(0, 2) }
    case 'fulou': return { type: meldInfo(data.m, player).kind, player }
    case 'gang': return { type: 'kan', player }
    case 'kaigang': return { type: 'dora', tile: data.baopai }
    case 'hule': return { type: data.baojia == null ? 'tsumo' : 'ron', player }
    case 'pingju': return { type: 'drawGame' }
    case 'jieju': return { type: 'end' }
    default: throw new Error('Unexpected game event: ' + key)
  }
}

function snapshotRound(game, wall) {
  const { zhuangfeng, jushu, changbang, lizhibang, defen } = game.model
  return {
    zhuangfeng, jushu, changbang, lizhibang, defen: [...defen], maxHand: game._max_jushu,
    wall: [...wall._pai],
  }
}

function readCheckpoint(saved, gameId, byCharacter) {
  if ((saved?.gameId ?? 'base') !== gameId) return null
  if (saved?.lineup !== undefined && !validLineup(saved.lineup, byCharacter)) return null
  if (![1, SAVE_VERSION].includes(saved?.version) || !Array.isArray(saved.names) || saved.names.length !== 4
    || !saved.names.every(name => typeof name === 'string') || !Number.isInteger(saved.firstDealer)
    || saved.firstDealer < 0 || saved.firstDealer > 3 || !Array.isArray(saved.decisions)
    || saved.decisions.length > 200 || !saved.decisions.every(n => Number.isInteger(n) && n >= 0)) return null

  // Missing v1 fields mean the core defaults in force when that match began.
  const rules = { ...scoringOptions({}), bustEnd: true, agariYame: true, tenpaiRenchan: true, extension: true, ...saved.rules }
  if (!['east', 'south', 'single'].includes(rules.length)
    || Object.entries(rulesForMatch()).some(([k, v]) => typeof v === 'boolean' && typeof rules[k] !== 'boolean')
    || Object.entries(scoringOptions(rules)).some(([k, v]) => rules[k] !== v)) return null

  const r = saved.round
  if (!r || !Array.isArray(r.wall) || r.wall.length !== 136 || !Array.isArray(r.defen)
    || r.defen.length !== 4 || ![r.zhuangfeng, r.jushu, r.changbang, r.lizhibang, r.maxHand,
      ...r.defen].every(Number.isInteger) || r.zhuangfeng < 0 || r.zhuangfeng > 3
    || r.jushu < 0 || r.jushu > 3 || r.changbang < 0 || r.lizhibang < 0
    || r.defen.some(n => n % 100 !== 0)
    || r.defen.reduce((sum, n) => sum + n, 0) + r.lizhibang * 1000 !== 4 * SCORE_PAIRS[rules.points][0]) return null

  const wall = new Majiang.Shan(Majiang.rule(coreRuleOptions(rules)))
  return [...r.wall].sort().join() === [...wall._pai].sort().join() ? { ...saved, rules } : null
}

function restoreRound(game, wall, saved) {
  const { zhuangfeng, jushu, changbang, lizhibang, defen } = saved
  Object.assign(game.model, { zhuangfeng, jushu, changbang, lizhibang, defen: [...defen] })
  game._max_jushu = saved.maxHand
  wall._pai = [...saved.wall]
  wall._baopai = [wall._pai[4]]
  wall._fubaopai = game._rule['裏ドラあり'] ? [wall._pai[9]] : null
}

export class TableGame extends Majiang.Game {
  say(name, seat) {
    this.announcing = true
    super.say(name, seat)
  }

  delay(callback, timeout) {
    // The core leaves a default pause *after* say() for its own view. Our
    // worker has no voice there: the table speaks once the move is published.
    // Keep explicit delays and non-call pauses, including abortive draws.
    const anotherRon = this._status === 'hule' && this._hule.length > 0
    const tripleDraw = this._hule?.length === 3 && this._rule['最大同時和了数'] === 2
    if (this.presentation && (this.announcing || anotherRon) && !tripleDraw && timeout == null) timeout = 0
    this.announcing = false
    return super.delay(callback, timeout)
  }

  qipai() {
    const wall = new Majiang.Shan(this._rule)
    this.onDeal(wall)
    super.qipai(wall)
  }

  hule() {
    // Apply the table's triple-ron draw rule when all three players rob an added
    // kan as well. The upstream discard path already handles ordinary triple ron.
    if (this._status === 'gang' && this._rule['最大同時和了数'] === 2 && this._hule.length === 3) {
      const hands = this.model.shoupai.map((hand, seat) => this._hule.includes(seat) ? hand.toString() : '')
      return this.pingju('三家和', hands)
    }
    super.hule()
  }

  last() {
    const m = this.model
    const hand = m.zhuangfeng * 4 + m.jushu
    m.lunban = -1
    this._view?.update()
    if (endsMatch(this._rule, hand, m.defen, m.qijia, this._lianzhuang, this._no_game))
      return this.delay(() => this.jieju(), 0)
    if (!this._lianzhuang) {
      m.jushu = (hand + 1) % 4
      m.zhuangfeng = Math.floor((hand + 1) / 4)
    }
    this.delay(() => this.qipai(), 0)
  }

  jieju() {
    const { defen, qijia, lizhibang } = this.model
    const result = settlement(this._rule, defen, qijia, lizhibang)
    this.model.defen = result.defen
    Object.assign(this._paipu, result)
    const messages = Array.from({ length: 4 }, () => ({ jieju: structuredClone(this._paipu) }))
    this.call_players('jieju', messages, this._wait)
    this._view?.summary(this._paipu)
    this._handler?.()
  }
}

export function createLocalMatch(options = {}, publish = () => {}, save = () => {}) {
  const gameId = options.gameId ?? options.resume?.gameId ?? 'base'
  const byCharacter = new Map(playersFor(gameId).map(profile => [profile.id, profile]))
  const previous = readCheckpoint(options.resume, gameId, byCharacter)
  const version = previous?.version ?? SAVE_VERSION
  const rules = rulesForMatch(previous?.rules || options.rules)
  // Pre-roster saves must replay with the original CPU for the decisions
  // array to reconstruct the same turn. Never substitute a new random cast.
  const ids = previous ? previous.lineup : options.lineup
  const lineup = validLineup(ids, byCharacter) ? [...ids] : null
  if (gameId !== 'base' && (gameId !== 'tsukikage' || !lineup)) throw Error('Invalid game or lineup')
  const names = lineup ? lineup.map((id, seat) => seat ? byCharacter.get(id).name : 'あなた')
    : [...(previous?.names || options.names || DEFAULT_NAMES)]
  const firstDealer = previous?.firstDealer ?? options.firstDealer ?? Math.floor(Math.random() * 4)
  // Pre-statistics saves have no earlier hands. Keep them playable and flag
  // partial records so we never fabricate missing hands.
  const savedRecord = previous?.record
  const record = typeof savedRecord?.id === 'string' && Array.isArray(savedRecord.hands)
    ? { ...savedRecord, hands: [...savedRecord.hands] } : {
    id: previous ? 'old-' + previous.round.wall.reduce((n, t) => Math.imul(n ^ (t.charCodeAt(0) * 16 + +t[1]), 16777619) >>> 0, 1)
      : crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
    partial: !!previous, hands: [],
  }
  const history = []
  const replay = [...(previous?.decisions || [])]
  let round = null
  let pending = []
  let callback = null
  let presentation = null
  let current = null
  let started = false
  let disposed = false
  let dealTimer
  let sequence = 0
  let speed = options.speedMs ?? 210
  let restoring = Boolean(previous)
  let unpaidRiichi = null
  let result = null
  const wins = []
  let standings = null

  const human = { action: receive }
  const opponents = Array.from({ length: 3 }, (_, i) => {
    const profile = lineup ? byCharacter.get(lineup[i+1]) : null
    if (version === 1) return profile ? new StylePlayer(profile) : new ComputerPlayer()
    return new MatchPlayer(profile ?? { stats: [3,3,3,3,3] }, rules.level)
  })
  const game = new TableGame([human, ...opponents],
    () => {}, Majiang.rule(coreRuleOptions(rules)), 'リーチ麻雀')
  game.presentation = !!options.presentation
  game.model.player = names
  game.onDeal = wall => {
    if (round) record.hands.push(handRecord(game.model, game._paipu.log.at(-1)))
    if (!round && previous) restoreRound(game, wall, previous.round)
    round = snapshotRound(game, wall)
    history.length = 0
    wins.length = 0
    unpaidRiichi = null
    result = null
    standings = null
    if (!restoring) checkpoint()
  }

  function checkpoint() {
    if (disposed || !round) return
    save({ version, gameId, rules, names, ...(lineup && { lineup }), firstDealer, round, decisions: [...history],
      ...(!previous || previous.record || record.hands.length ? { record: { ...record, hands: [...record.hands] } } : {}) })
  }

  function accept(index) {
    if (!callback || !pending[index]) return false
    const reply = pending[index].reply
    const done = callback
    history.push(index)
    callback = null
    pending = []
    if (!restoring) {
      checkpoint()
      current = { ...current, actions: [], awaitingPresentation: false }
      publish(current)
    }
    done(reply)
    return true
  }

  function receive(msg, done) {
    if (disposed) return
    if (msg.kaiju) return done()
    const event = { seq: ++sequence, ...eventFor(game.model, msg) }
    // The hand's lizhi flag precedes the ron check. Show the sideways tile
    // immediately, but only show a riichi marker once the core takes the stick.
    // A rejected declaration stays unpaid across both ron results and replay.
    if (event.type === 'riichi') unpaidRiichi = { player: event.player, sticks: game.model.lizhibang }
    else if (unpaidRiichi && game.model.lizhibang > unpaidRiichi.sticks) unpaidRiichi = null
    // The core sends a dora notice without a reply, immediately followed by a
    // draw, discard or kan. Its mutable model can already include that action.
    // Reveal just the new indicator on the table the player last saw.
    if (msg.kaigang) {
      if (!restoring) {
        current = { ...current, event, dora: [...current.dora, event.tile],
          actions: [], previews: {}, awaitingPresentation: false }
        publish(current)
      }
      return
    }
    if (msg.hule || msg.pingju) result = roundResult(game.model, msg)
    if (msg.pingju) result.dealerRepeats = rules.length !== 'single' && game._lianzhuang
    if (msg.hule && result.kind === 'ron') {
      // Earlier winners have already been paid by the time a second ron is
      // published. Keep the original breakdowns even across checkpoint replay.
      const win = result
      result = { ...win, previousWins: [...wins], moreWinners: game._hule.length > 0 }
      wins.push(win)
    }
    if (msg.jieju) {
      standings = msg.jieju.rank.map((rank, id) => ({
        id, rank, score: msg.jieju.defen[id], points: Number(msg.jieju.point[id]),
      })).sort((a, b) => a.rank - b.rank)
    }
    const choices = done ? legalActions(game, msg) : []
    const forcedDiscard = choices.length === 1 && choices[0].type === 'discard'
      && game.model.shoupai[game.model.player_id.indexOf(0)].lizhi
    if (done) {
      callback = null
      pending = []
      if (choices.length && !forcedDiscard) {
        callback = done
        pending = choices.map((choice, index) => ({ ...choice, id: sequence + '-' + index }))
      }
    }
    if (restoring && callback && replay.length) {
      if (accept(replay.shift())) return
      replay.length = 0
    }
    const hold = game.presentation && done && !restoring && !result && !standings
    if (restoring && (callback || standings)) {
      restoring = false
      game.dwell = speed
      if (!standings) checkpoint()
    }
    // The core's dwell timer runs concurrently and advances only after all
    // four replies. Hold the human seat's automatic reply, or lock its choices
    // until presentation finishes. An acknowledgement never selects a move.
    const automatic = forcedDiscard ? () => done(choices[0].reply) : choices.length ? null : done
    if (hold) presentation = { seq: event.seq, automatic }
    if (!restoring) {
      const table = visibleTable(game, round)
      if (lineup) for (const player of table.players) player.characterId = lineup[player.id]
      if (unpaidRiichi) table.players[unpaidRiichi.player].riichi = false
      current = {
        ...table, previews: discardPreviews(game, table, pending), event, result, rules,
        legacyCPU: version === 1,
        ...(standings ? { record: { ...record, hands: [...record.hands, handRecord(game.model, game._paipu.log.at(-1))],
          gameId, rules, lineup: lineup || [], standings, names, date: Date.now(), legacy: version === 1 } } : {}),
        phase: standings ? 'finished' : result ? 'result' : 'playing',
        actions: pending.map(({ reply, ...action }) => action), standings, awaitingPresentation: !!hold,
      }
      if (standings) save(null)
      publish(current)
    }
    if (hold || disposed) return
    if (msg.qipai && !restoring && options.dealMs > 0) dealTimer = setTimeout(done, options.dealMs)
    else automatic?.()
  }

  return {
    start() {
      if (started || disposed) return
      started = true
      game.dwell = restoring ? 0 : speed
      game.kaiju(firstDealer)
    },
    presented(seq) {
      if (disposed || !presentation || presentation.seq !== seq) return false
      const { automatic } = presentation
      presentation = null
      automatic?.()
      return true
    },
    act(id) {
      if (disposed || presentation) return false
      return accept(pending.findIndex(action => action.id === id))
    },
    setSpeed(ms) {
      if (!Number.isFinite(ms) || ms < 0) return
      speed = ms
      if (!restoring) game.dwell = speed
    },
    dispose() {
      disposed = true
      pending = []
      callback = null
      presentation = null
      clearTimeout(dealTimer)
      game.stop()
    },
  }
}
