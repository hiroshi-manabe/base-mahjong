import { handRecord } from './records.js'
import Majiang from './core.js'
import ComputerPlayer from '@kobalab/majiang-ai'
import { MatchPlayer } from './cpu/player.js'
import { command, createPolicySeat, standardProfile, validPolicyLog } from './cpu/policy.js'
import { seatPolicies } from './cpu-options.js'
import { policyStatus } from './cpu/policy-client.js'
import { fallbackByPolicy, formatGames } from '../games/lineups.js'
import { cpuFor, defaultAxes, policyIds, profileFor, supportsFormat } from '../games/formats.js'
import { createScenario } from './scenario.js'
import { StylePlayer } from './personality.js'
import { playersFor } from '../games/players.js'
import { validLineup } from '../games/seating.js'
import { normalizePlayerName } from '../player-name.js'
import { coreRuleOptions, rulesForMatch } from './rules.js'
import { scoringOptions, SCORE_PAIRS, settlement, endsMatch } from './scoring.js'
import { legalActions } from './actions.js'
import { discardPreviews, handTiles, meldInfo, roundResult, visibleTable } from './presentation.js'
import { createSanmaMatch } from './sanma/bridge.js'

const DEFAULT_NAMES = ['あなた', '下家', '対面', '上家']
const SAVE_VERSION = 3
function knownLineup(ids, byCharacter) {
  return validLineup(ids, id => byCharacter.get(id))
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
    // Identify the public fourth tile even when two pons have been upgraded.
    case 'gang': return /[+=-]\d$/.test(data.m)
      ? { type: 'kan', player, tile: data.m[0] + data.m.at(-1) }
      : { type: 'kan', player }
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
  if (saved?.lineup !== undefined && !knownLineup(saved.lineup, byCharacter)) return null
  if (![1, 2, SAVE_VERSION].includes(saved?.version) || !Array.isArray(saved.names) || saved.names.length !== 4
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

export function restoreRound(game, wall, saved) {
  const { zhuangfeng, jushu, changbang, lizhibang, defen } = saved
  Object.assign(game.model, { zhuangfeng, jushu, changbang, lizhibang, defen: [...defen] })
  game._max_jushu = saved.maxHand
  wall._pai = [...saved.wall]
  wall._baopai = [wall._pai[4]]
  wall._fubaopai = game._rule['裏ドラあり'] ? [wall._pai[9]] : null
}

// Save simultaneous replies together in player-ID order. An empty row is an
// automatic step or unanimous pass. Record only when the referee advances,
// so a pending response is never treated as an already played move.
function moveRow(status, replies) {
  const selfDraw = status === 'zimo' || status === 'gangzimo'
  return replies.flatMap((reply, id) => {
    const type = reply.hule ? (selfDraw ? 'tsumo' : 'ron') : reply.daopai ? 'abort' : null
    const key = command({ type, reply })
    return key ? [id + key] : []
  })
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

  zimo() {
    // Calls may have changed the next seat. Never manipulate a replacement draw.
    this.refilled = this.scenario?.beforeDraw(this)
    super.zimo()
  }

  dapai(code) {
    // Once the core publishes dapai it has already merged the draw and
    // deleted the discarded tile. Inspect the slot before that happens.
    this.beforeDiscard?.(code)
    super.dapai(code)
  }

  call_players(type, messages, timeout) {
    if (this.moves && ['zimo', 'gangzimo', 'fulou', 'gang', 'dapai'].includes(this._status))
      this.moves.push(moveRow(this._status, this._reply))
    if (type === 'zimo' && this.onAbility) {
      // The core has already drawn and masked the four messages. Finish the
      // intervention before *any* player sees the draw or computes legality.
      this._status = type
      this.intervention = this.onAbility(messages[this.model.lunban])
    }
    super.call_players(type, messages, timeout)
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

export function automaticDiscard(game, choices, id) {
  return choices.length === 1 && choices[0].type === 'discard'
    && game.model.shoupai[game.model.player_id.indexOf(id)].lizhi
}

// The live table and the offline referee use the same treatment of riichi
// deposits, identical drawn tiles and successive ron results.
export function handView(game, rules, opponentTedashi) {
  let unpaidRiichi = null
  let result = null
  const wins = []
  let handIndex
  const implicitDraws = []
  game.beforeDiscard = code => {
    handIndex = undefined
    if (code.includes('_')) return
    const { lunban, player_id, shoupai, he } = game.model
    const id = player_id[lunban]
    const hand = shoupai[lunban]
    const tile = code.slice(0, 2)
    const actual = id !== 0 && opponentTedashi === 'actual'
    if (!actual && hand._zimo !== tile) return
    // Keep identical copies in the standing hand distinct from the draw.
    // CPU decisions name a face, so use the first exact match among equals.
    const index = handTiles(hand).tiles.indexOf(tile)
    if (index >= 0) {
      if (actual) handIndex = index
    } else if (hand._zimo === tile) {
      // The core can offer both 'p5' and 'p5_' for a drawn five when the
      // only other five is red. Correct the display without changing the
      // command, CPU observations or decision indexes in existing saves.
      implicitDraws.push([id, he[lunban]._pai.length])
    }
  }

  function update(msg, seq, intervention) {
    const event = { seq, ...(intervention ? {type:'scenario', player:0, intervention} : eventFor(game.model, msg)) }
    // The hand's lizhi flag precedes the ron check. Show the sideways tile
    // immediately, but only show a riichi marker once the core takes the stick.
    // A rejected declaration stays unpaid across both ron results and replay.
    if (event.type === 'riichi') unpaidRiichi = { player: event.player, sticks: game.model.lizhibang }
    else if (unpaidRiichi && game.model.lizhibang > unpaidRiichi.sticks) unpaidRiichi = null
    if (msg.hule || msg.pingju) result = roundResult(game.model, msg)
    if (msg.pingju) result.dealerRepeats = rules.length !== 'single' && game._lianzhuang
    if (msg.hule && result.kind === 'ron') {
      // Earlier winners have already been paid by the time a second ron is
      // published. Keep the original breakdowns even across checkpoint replay.
      const win = result
      result = { ...win, previousWins: [...wins], moreWinners: game._hule.length > 0 }
      wins.push(win)
    }
    if (msg.dapai && handIndex !== undefined) event.handIndex = handIndex
    return { event, result }
  }
  function table(round) {
    const state = visibleTable(game, round)
    for (const [id, index] of implicitDraws) state.players[id].discards[index].tsumogiri = true
    if (unpaidRiichi) state.players[unpaidRiichi.player].riichi = false
    return state
  }
  return { update, table }
}

export function createLocalMatch(options = {}, publish = () => {}, save = () => {}) {
  if ((options.resume?.rules ?? options.rules)?.sanma === true)
    return createSanmaMatch(options, publish, save)
  const gameId = options.gameId ?? options.resume?.gameId ?? 'base'
  const byCharacter = new Map(playersFor(gameId).map(profile => [profile.id, profile]))
  const definition = formatGames[gameId]
  if (!supportsFormat(definition, false, options.modeId)) throw Error('Invalid game or lineup')
  const settings = cpuFor(definition)
  // A valid wall from a different game or engine generation cannot be
  // replayed by guessing another cast. Leave the original save untouched.
  const saved = options.resume
  if (saved && ((saved.gameId ?? 'base') !== gameId || saved.version > SAVE_VERSION ||
      (Array.isArray(saved.lineup) && saved.lineup.some((id, seat) =>
        !byCharacter.has(id) || seat > 0 && byCharacter.get(id).avatarOnly)))) {
    throw Error('Invalid game or lineup')
  }
  const previous = readCheckpoint(saved, gameId, byCharacter)
  // A mode must not issue a second deal for a damaged saved attempt.
  if (saved && (options.requireResume || saved.version === SAVE_VERSION) && !previous) throw Error('Invalid suspended match')
  const rules = rulesForMatch(previous?.rules || options.rules)
  if (!previous && (!settings.strengthSelection || !options.rules?.level)) rules.level = settings.strength
  // Pre-roster saves must replay with the original CPU for the decisions
  // array to reconstruct the same turn. Never substitute a new random cast.
  const ids = previous ? previous.lineup : options.lineup
  const lineup = knownLineup(ids, byCharacter) ? [...ids] : null
  if (!lineup && (gameId !== 'base' || ids != null)) throw Error('Invalid game or lineup')
  // Seat 0 selects the avatar only. A matching CPU still uses its own style.
  const people = [1,2,3].map(id => lineup ? byCharacter.get(lineup[id]) : null)
  const profiles = people.map(p => profileFor(definition, p))
  const advanced = previous?.version === SAVE_VERSION
  const modeId = options.modeId
  const spec = options.scenario
  if (spec !== undefined && (!modeId || !spec || previous && !advanced)) throw Error('Invalid scenario mode')
  if (advanced && (previous.modeId !== modeId || JSON.stringify(previous.scenario) !== JSON.stringify(spec) ||
      !Array.isArray(previous.cpu) || !Array.isArray(previous.cpuLog) || previous.cpuLog.length !== 3 ||
      ![...previous.cpuLog].every((log,i) => validPolicyLog(log, !!spec?.abilities?.[i+1]))))
    throw Error('Invalid saved mode or CPU log')
  // New recordings use the V3 command log even for the built-in CPU. On
  // resume these commands reproduce the current hand without a new search.
  // V1/V2 retain their historical players regardless of later policy changes.
  const recording = options.recordReplay === true && modeId == null && !spec
  const policies = fallbackByPolicy[gameId]
  const cpu = (!previous || advanced) && seatPolicies(profiles,rules.level,policyIds(definition),
    advanced ? previous.cpu : options.cpu ?? (spec || recording ? [null,null,null] : undefined))
  const policiesInPlay = policyStatus(cpu, false, options.inspectCPU)
  const version = previous?.version ?? (cpu ? SAVE_VERSION : 2)
  const scenario = spec && createScenario(spec, rules)
  const cpuReplay = advanced ? previous.cpuLog.map(row => [...row]) : [[],[],[]]
  const cpuLog = [[],[],[]]
  // Freeze the human's display name at the first deal. A later preference
  // change must not rename a suspended match or its eventual record.
  const names = lineup ? lineup.map(id => byCharacter.get(id).name) : [...(previous?.names || options.names || DEFAULT_NAMES)]
  if (lineup || options.playerName !== undefined)
    names[0] = previous?.names[0] ?? (normalizePlayerName(options.playerName) || DEFAULT_NAMES[0])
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
  const replayHands = recording && Array.isArray(previous?.replayHands) ? [...previous.replayHands] : []
  const history = []
  const replay = [...(previous?.decisions || [])]
  let round = null
  let pending = []
  let callback = null
  let decisionMessage
  let presentation = null
  let current = null
  let started = false
  let disposed = false
  let dealTimer
  let sequence = 0
  let speed = options.speedMs ?? 210
  let restoring = Boolean(previous)
  let view
  let standings = null

  const human = { action: receive }
  const opponents = profiles.map((profile, i) => {
    if (version === 1) return people[i] ? new StylePlayer(standardProfile(people[i])) : new ComputerPlayer()
    if (cpu) return createPolicySeat({gameId, id:i+1, rules,
      profile:profileFor(definition, people[i], false, cpu[i]) ?? {characterStyles:false},
      standardAxes:settings.axes === defaultAxes,
      ...cpu[i], fallback:policies[cpu[i].engine], getGame:()=>game, getLog:()=>cpuLog[i], getReplay:()=>cpuReplay[i],
      onResult(result, fallback, styled) { policiesInPlay.record(i, result, fallback, styled) },
      onChoice() { if (!restoring) checkpoint() }})
    return new MatchPlayer(standardProfile(profile), rules.level)
  })
  const game = new TableGame([human, ...opponents],
    () => {}, Majiang.rule(coreRuleOptions(rules)), 'リーチ麻雀')
  game.presentation = !!options.presentation
  game.scenario = scenario
  game.model.player = names
  if (spec?.abilities) game.onAbility = msg => {
    const id = game.model.player_id[msg.zimo.l]
    if (!id || !spec.abilities[id]) return
    const saved = cpuReplay[id-1].shift()
    if (saved === undefined && replay.length) throw Error('Missing saved CPU ability')
    const { command, rack, intervention, spent } = scenario.cpuDraw(game, msg, saved)
    cpuLog[id-1].push(command)
    if (!restoring) checkpoint()
    if (rack) {
      msg.zimo.rack = rack
      return { intervention, spent }
    }
  }
  game.onDeal = wall => {
    if (round) record.hands.push(handRecord(game.model, game._paipu.log.at(-1)))
    if (round && recording) replayHands.push({ round, moves: game.moves })
    const resumeDeal = !round && !!previous
    if (resumeDeal) restoreRound(game, wall, previous.round)
    else if (cpuReplay.some(row=>row.length)) throw Error('Unused CPU decisions')
    for (const row of cpuLog) row.length = 0
    const favorPlan = scenario?.deal(game, wall, resumeDeal, resumeDeal ? previous.round.favorPlan : undefined)
    round = snapshotRound(game, wall)
    if (favorPlan) round.favorPlan = favorPlan
    history.length = 0
    view = handView(game, rules, options.opponentTedashi)
    if (recording) game.moves = []
    standings = null
    if (!restoring) checkpoint()
  }

  function checkpoint() {
    if (disposed || !round) return
    save({ version, gameId, rules, names, ...(lineup && { lineup }), firstDealer, round, decisions: [...history],
      ...(recording && { replayHands: [...replayHands] }),
      ...(cpu && {cpu, cpuLog:cpuLog.map((row,i)=>row.concat(cpuReplay[i])), ...(modeId && {modeId}), ...(spec && {scenario:spec})}),
      ...(!previous || previous.record || record.hands.length ? { record: { ...record, hands: [...record.hands] } } : {}) })
  }

  function accept(index) {
    if (!callback || !pending[index]) return false
    const action = pending[index]
    const done = callback
    history.push(index)
    callback = null
    pending = []
    if (!restoring) {
      checkpoint()
      current = { ...current, actions: [], awaitingPresentation: false }
      publish(current)
    }
    if (action.type === 'exchange' || action.type === 'redeal') {
      // Keep the underlying draw pending. The same action index replays the
      // intervention before any subsequent discard when restoring this hand.
      const spent = scenario.apply(game,action)
      receive(decisionMessage,done,action.type,spent)
    } else done(action.reply)
    return true
  }

  function receive(msg, done, intervention, spent) {
    if (disposed) return
    if (msg.kaiju) return done()
    const { event, result } = view.update(msg, ++sequence, intervention)
    if (spent) event.spent = spent
    if (!intervention && msg.zimo) {
      if (game.refilled) event.refilled = game.refilled
      if (game.intervention) Object.assign(event, game.intervention)
    }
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
    if (msg.jieju) {
      standings = msg.jieju.rank.map((rank, id) => ({
        id, rank, score: msg.jieju.defen[id], points: Number(msg.jieju.point[id]),
      })).sort((a, b) => a.rank - b.rank)
    }
    const choices = done ? legalActions(game, msg) : []
    if (scenario && done) choices.push(...scenario.actions(game,msg))
    const forcedDiscard = automaticDiscard(game, choices, 0)
    if (done) {
      callback = null
      pending = []
      if (choices.length && !forcedDiscard) {
        callback = done
        decisionMessage = msg
        pending = choices.map((choice, index) => ({ ...choice, id: sequence + '-' + index }))
      }
    }
    if (restoring && callback && replay.length) {
      if (accept(replay.shift())) return
      if (advanced) throw Error('Invalid saved player decision')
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
      const table = view.table(round)
      if (lineup) for (const player of table.players) player.characterId = lineup[player.id]
      current = {
        ...table, previews: discardPreviews(game, table, pending), event, result, rules,
        legacyCPU: version === 1,
        ...policiesInPlay.view(), ...(scenario && {scenario:scenario.view(game)}),
        ...(standings ? { record: { ...record, hands: [...record.hands, handRecord(game.model, game._paipu.log.at(-1))],
          gameId, ...(modeId && { modeId }), rules, lineup: lineup || [], standings, names, date: Date.now(), legacy: version === 1 } } : {}),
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
    replay() {
      if (!recording || !round) return null
      return structuredClone({ format: 'base-mahjong', version: 1, gameId, rules, names, firstDealer,
        hands: [...replayHands, { round, moves: game.moves }] })
    },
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
      for (const seat of opponents) seat.dispose?.()
      game.stop()
    },
  }
}
