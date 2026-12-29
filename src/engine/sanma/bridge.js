import { playersFor } from '../../games/players.js'
import { validLineup } from '../../games/seating.js'
import { normalizePlayerName } from '../../player-name.js'
import { fallbackByPolicy, formatGames } from '../../games/lineups.js'
import { cpuFor, policyIds, profileFor, supportsFormat } from '../../games/formats.js'
import { seatPolicies } from '../cpu-options.js'
import { validateScenario } from '../scenario-options.js'
import { LEVELS } from '../scoring.js'
import Majiang from '../core.js'
import { handTiles } from '../presentation.js'
import { createPolicyClient, policyFallback, policyStatus } from '../cpu/policy-client.js'
import { policyContext } from './policy.js'
import { SanmaMatch, chooseAction } from './index.js'
import { openingWall, shuffleWall } from './wall.js'
import { handRecord, publicActions, sanmaTable, scoreSheets, visibleHand } from './presentation.js'

const VERSION = 3
const defaultNames = ['あなた', '下家', '上家']

function restore(saved, gameId, modeId, scenario) {
  const r = saved.round
  if (saved.version !== VERSION || saved.gameId !== gameId || saved.rules?.sanma !== true
    || !['single', 'east', 'south'].includes(saved.rules.length) || ![0, 1, 2].includes(saved.firstDealer)
    || saved.modeId !== modeId || JSON.stringify(saved.scenario) !== JSON.stringify(scenario)
    || saved.rules.level !== undefined && (typeof saved.rules.level !== 'string' || !Object.hasOwn(LEVELS, saved.rules.level))
    || !Array.isArray(saved.names) || saved.names.length !== 3
    || !saved.names.every(n => typeof n === 'string') || !Array.isArray(saved.decisions)
    || saved.decisions.length > 256 || !saved.decisions.every(n => Number.isInteger(n) && n >= 0)
    || !r || !Array.isArray(r.wall) || ![0, 1, 2].includes(r.jushu) || ![0, 1, 2].includes(r.zhuangfeng)
    || !Array.isArray(r.defen) || r.defen.length !== 3 || !r.defen.every(n => Number.isInteger(n) && n >= 0)
    || ![r.changbang, r.lizhibang, r.sequence].every(n => Number.isSafeInteger(n) && n >= 0)
    || !Array.isArray(saved.record?.hands) || typeof saved.record.id !== 'string')
    throw Error('Invalid suspended sanma match')

  return roundStart(saved)
}

function roundStart({ round: r, firstDealer }) {
  const hand = r.zhuangfeng * 3 + r.jushu
  const scores = [0, 1, 2].map(seat => r.defen[(firstDealer + hand + seat) % 3])
  return { hand, scores, sticks: r.lizhibang, honba: r.changbang }
}

function choices(view) {
  if (view.actions.length !== 1) return view.actions
  const { type } = view.actions[0]
  return type === 'pass' || (type === 'discard' && view.seats[view.seat].riichi) ? [] : view.actions
}

function snapshot(game, view, wall, sequence) {
  return {
    zhuangfeng: view.roundWind, jushu: game.hand % 3, changbang: view.honba,
    lizhibang: view.sticks, defen: game.scores, wall, sequence,
  }
}

// One event stream for play and review. The referee may resolve several
// screen events together, including a kan, its indicator and the next draw.
function* handEvents(game, view, playMoves, nextRon) {
  yield { view, event: { type: 'deal' }, beforeDraw: true }

  let played = {}
  while (!view.result) {
    const player = view.players[view.turn]
    const event = view.pending ? { type: view.pending.type, tile: view.pending.tile, player }
      : { type: played.call?.type === 'pon' ? 'pon' : 'draw', player }
    if (played.handIndex !== undefined) event.handIndex = played.handIndex
    const choice = yield { view, event, actions: choices(view) }
    const previous = view
    played = yield* playMoves(view, choice)
    view = game.view(0)
    if (view.result) break
    if (played.call?.kind === 'daiminkan') {
      yield { view, event: { type: 'kan', player: view.players[view.turn], tile: played.call.tile }, beforeDraw: true }
    }
    for (let i = previous.indicators.length; i < view.indicators.length; i++) {
      // A deferred kan dora precedes the discard. An immediate reveal
      // follows the confirmed kan but still precedes the replacement.
      const drawing = view.phase === 'turn'
      yield { view: { ...(drawing ? view : previous), indicators: view.indicators.slice(0, i + 1) },
        event: { type: 'dora', tile: view.indicators[i] }, beforeDraw: drawing }
    }
  }

  const sheets = scoreSheets(view)
  let result
  for (const [i, sheet] of sheets.entries()) {
    const draw = sheet.kind === 'draw'
    result = sheet.kind === 'ron' ? { ...sheet, previousWins: sheets.slice(0, i),
      moreWinners: i + 1 < sheets.length } : sheet
    const event = draw ? { type: 'drawGame' } : { type: sheet.kind, player: sheet.winner }
    yield { view, event, result, owed: sheets.slice(i), actions: [{ type: 'next' }] }
    if (i + 1 < sheets.length) nextRon()
  }
  return { view, sheets, result }
}

function packetTable(packet, names, lineup) {
  const { view, event, actions = [], standings, beforeDraw } = packet
  const table = sanmaTable(view, names, lineup, actions, beforeDraw)
  if (event.type === 'deal' || standings) table.turn = null
  if (event.type === 'draw' && event.player === 0) event.tile = table.drawn
  if (packet.owed) {
    for (const { deltas } of packet.owed) {
      for (const p of table.players) p.score -= deltas[p.id]
      table.riichiSticks += deltas.reduce((sum, d) => sum + d, 0) / 1000
    }
  }
  if (standings) {
    table.riichiSticks = 0
    for (const { id, score } of standings) table.players[id].score = score
  }
  return table
}

function commitMoves(game, moves, decisions) {
  const played = {}
  for (const { id, actions, index, hand } of moves) {
    const action = actions[index]
    if (!action) throw Error('Invalid saved sanma decision')
    if (action.type === 'pon' || action.kind === 'daiminkan') played.call = action
    // Derive this only in the screen bridge. Putting it in the referee's
    // pending action would also send it to both responding CPU policies.
    if (hand && !action.drawn && (action.type === 'discard' || action.type === 'riichi')) {
      const slot = handTiles(Majiang.Shoupai.fromString(hand)).tiles.indexOf(action.tile)
      if (slot >= 0) played.handIndex = slot
    }
    decisions.push(index)
    game.act(id, action.id)
  }
  return played
}

function newRecord() {
  return {
    id: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
    partial: false, hands: [],
  }
}

// A move is one legal option index per actor, in the referee's wind order.
// Keep the pair of replies to a declaration atomic, even when both must pass.
// Never fall through to the CPU when a recording stops at a choice.
function review(record, handIndex, visit) {
  const hand = record.hands[handIndex]
  if (!Number.isInteger(handIndex) || handIndex < 0 || !Array.isArray(hand?.moves)
      || hand.moves.length > 256 || !hand.moves.every(n => Number.isInteger(n) && n >= 0))
    throw Error('Invalid sanma replay hand')
  const { round, moves } = hand
  const game = new SanmaMatch({ length: record.rules.length, first: record.firstDealer, wall: round.wall,
    ...roundStart({ round, firstDealer: record.firstDealer }), singleRound: true })
  const decisions = []
  let views
  function* playRecorded() {
    const batch = game.actors.map((id, i) => ({
      id, actions: views[id].actions, index: moves[decisions.length + i],
    }))
    return commitMoves(game, batch, decisions)
  }
  function nextRon() {
    // Two wins have already been adjudicated together. A save made after
    // advancing the first score sheet also contains its acknowledgement.
    if (decisions.length < moves.length) {
      if (moves[decisions.length] !== 0) throw Error('Invalid sanma replay ron step')
      decisions.push(0)
    }
  }
  let cursor = 0
  for (const packet of handEvents(game, game.view(0), playRecorded, nextRon)) {
    const acting = !!packet.actions && !packet.result
    views = [packet.view, game.view(1), game.view(2)]
    visit(packet, views, acting ? game.actors : [], cursor++, decisions.length)
    if (acting && decisions.length === moves.length) break
  }
  if (decisions.length !== moves.length) throw Error('Extra sanma replay moves')
}

export function threeFrames(record, handIndex) {
  const frames = []
  review(record, handIndex, (packet, views, actors, cursor, offset) => {
    const { event, result = null, beforeDraw } = packet
    event.seq = record.hands[handIndex].round.sequence + cursor + 1
    const table = { ...packetTable(packet, record.names), event, result, rules: record.rules,
      phase: result ? 'result' : 'playing', actions: [], standings: null, awaitingPresentation: false }
    // Deferred dora is displayed over the previous draw. The referee has
    // already discarded, so its current opponent views would be one step ahead.
    const racks = event.type === 'dora' && !beforeDraw ? frames.at(-1).racks
      : views.map(view => handTiles(visibleHand(view, beforeDraw)))
    const frame = { table, racks, cursor,
      choices: views.map((view, id) => actors.includes(id) && choices(view).length > 0) }
    if (actors.length) {
      frame.author = { offset, actors: actors.map(id => {
        const legal = views[id].actions
        const actions = publicActions(legal, event.seq, id).map(({ id: _, ...action }, key) => {
          const { meld } = legal[key]
          return { ...action, ...(meld && { meld }), key }
        })
        return { id, actions }
      }) }
    }
    frames.push(frame)
  })
  return frames
}

export function threeBranch(record, handIndex, cursor, seat) {
  if (!Number.isInteger(cursor) || cursor < 0 || ![0, 1, 2].includes(seat))
    throw Error('Invalid sanma replay cursor or seat')
  let count
  review(record, handIndex, (packet, views, actors, step, offset) => {
    if (cursor === step && actors.includes(seat) && choices(views[seat]).length) count = offset
  })
  if (count === undefined) throw Error('No decision at sanma replay cursor')
  // Rotate fixed IDs only. The wall, legal options and replies are already
  // wind-relative and therefore independent of which player is human.
  const rotate = items => items.slice(seat).concat(items.slice(0, seat))
  const { round, moves } = record.hands[handIndex]
  return {
    version: VERSION, gameId: record.gameId, singleRound: true, rules: { ...record.rules, length: 'single' },
    firstDealer: (record.firstDealer + 3 - seat) % 3, names: rotate(record.names),
    round: { ...round, defen: rotate(round.defen), wall: [...round.wall] },
    decisions: moves.slice(0, count), record: newRecord(),
  }
}

export function createSanmaMatch(options, publish, save) {
  const saved = options.resume
  const gameId = options.gameId ?? saved?.gameId ?? 'base'
  const byId = new Map(playersFor(gameId).map(p => [p.id, p]))
  const lineup = saved ? saved.lineup : options.lineup
  const { modeId } = options
  const definition = formatGames[gameId]
  if (!supportsFormat(definition, true, modeId)
      || (lineup != null || gameId !== 'base') && !validLineup(lineup, id => byId.get(id), 3))
    throw Error('Invalid game or lineup')
  const requested = saved?.rules ?? options.rules
  const settings = cpuFor(definition, true)
  const rules = { sanma: true, length: requested?.length ?? 'east' }
  if (options.scenario !== undefined && !modeId) throw Error('Invalid scenario mode')
  const scenario = options.scenario === undefined ? undefined : structuredClone(validateScenario(options.scenario, rules))
  const start = saved && restore(saved, gameId, modeId, scenario)
  if (start && scenario && options.firstDealer !== undefined && saved.firstDealer !== options.firstDealer)
    throw Error('Invalid saved scenario dealer')
  if (settings.strengthSelection) rules.level = typeof requested?.level === 'string' && Object.hasOwn(LEVELS, requested.level)
    ? requested.level : settings.strength
  const people = [1,2].map(id => lineup && byId.get(lineup[id]))
  const cpu = seatPolicies(people.map(p => profileFor(definition, p, true)), rules.level ?? settings.strength,
    policyIds(definition, true), saved ? saved.cpu : options.cpu, true)
  const policiesInPlay = policyStatus(cpu, true, options.inspectCPU)
  const clients = cpu?.map(({ engine, strength }, i) => {
    if (engine === 'sanma-default') return null
    const fallback = fallbackByPolicy[gameId][engine]
    return {
      ...createPolicyClient({ gameId, engine, onResult: result => policiesInPlay.record(i, result, fallback) }),
      strength, fallback, profile: profileFor(definition, people[i], true, cpu[i]) ?? { characterStyles:false },
    }
  })
  const names = lineup ? lineup.map(id => byId.get(id).name)
    : [...(saved?.names ?? options.names ?? defaultNames)]
  if (names.length !== 3 || !names.every(name => typeof name === 'string')) throw Error('Invalid sanma names')
  if (lineup || options.playerName !== undefined)
    names[0] = saved?.names[0] ?? (normalizePlayerName(options.playerName) || defaultNames[0])
  const record = saved ? { ...saved.record, hands: [...saved.record.hands] } : newRecord()
  const recording = options.recordReplay === true && modeId == null
  const replayHands = recording && Array.isArray(saved?.replayHands) ? [...saved.replayHands] : []
  const singleRound = saved?.singleRound === true && rules.length === 'single'
  let first = saved?.firstDealer ?? options.firstDealer
  let wall = saved?.round.wall
  if (scenario && (!start || start.hand === 0 && start.honba === 0)) {
    first ??= Math.floor(Math.random() * 3)
    wall = openingWall(scenario.hands, first, wall)
  }
  wall ??= shuffleWall()
  const game = new SanmaMatch({ length: rules.length, first, wall, singleRound, ...start })
  const metadata = { version: VERSION, gameId, rules, names, ...(lineup && { lineup }), firstDealer: game.first,
    ...(singleRound && { singleRound }), ...(cpu && { cpu }), ...(modeId && { modeId }), ...(scenario && { scenario }) }
  let sequence = saved?.round.sequence ?? 0
  let restoring = !!saved
  let round
  const decisions = []
  let savedCount = -1

  function checkpoint() {
    if (savedCount === decisions.length) return
    savedCount = decisions.length
    save({ ...metadata, round, decisions: [...decisions], record: { ...record, hands: [...record.hands] },
      ...(recording && { replayHands: [...replayHands] }) })
  }

  // Store the chosen option of every actor in referee order, including CPU
  // replies. A later change to the CPU must not alter an interrupted hand.
  function* playMoves(view, choice) {
    const replay = restoring && decisions.length < saved.decisions.length
    const requests = []
    const moves = game.actors.map((id, offset) => {
      const acting = id === 0 ? view : game.view(id)
      const move = { id, actions: acting.actions, index: choice ?? 0 }
      if (id !== 0 && options.opponentTedashi === 'actual' && acting.phase === 'turn')
        move.hand = acting.hand
      if (replay) move.index = saved.decisions[decisions.length + offset]
      else if (id !== 0) {
        const standard = chooseAction(acting)
        const client = clients?.[id - 1]
        if (client && acting.actions.length > 1) {
          requests.push(done => client.ask(
            serial => policyContext(acting, client.profile, client.strength, rules, game.first, standard, serial),
            index => {
              const action = acting.actions[index] ?? policyFallback(acting.actions, client.fallback, standard)
              move.index = acting.actions.indexOf(action)
              done()
            }))
        } else move.index = acting.actions.indexOf(standard)
      }
      return move
    })
    // Ask both responders at once. Each sees the same declaration and
    // neither learns the other's decision. Commit in referee order only.
    if (requests.length) yield { ask(resume) {
      let remaining = requests.length
      for (const request of requests) request(() => { if (--remaining === 0) resume() })
    } }
    return commitMoves(game, moves, decisions)
  }

  function* events() {
    for (;;) {
      const initial = game.view(0)
      round = snapshot(game, initial, wall, sequence)
      decisions.length = 0
      savedCount = -1
      const { view, sheets, result } = yield* handEvents(game, initial, playMoves, () => {
        if (restoring && saved.decisions[decisions.length] !== 0) throw Error('Invalid saved ron step')
        decisions.push(0)
      })
      if (restoring) throw Error('Extra saved sanma decisions')
      record.hands.push(handRecord(view, sheets, round.defen[0]))
      if (view.final) {
        const { rank, defen, point } = view.final
        const standings = rank.map((rank, id) => ({ id, rank, score: defen[id], points: Number(point[id]) }))
          .sort((a, b) => a.rank - b.rank)
        yield { view, event: { type: 'end' }, result, standings }
        return
      }
      if (recording) replayHands.push({ round, moves: [...decisions] })
      wall = shuffleWall()
      game.advance(wall)
    }
  }

  const iterator = events()
  let speed = options.speedMs ?? 210
  let started = false, disposed = false, waiting = false
  let timer, current, held, queued

  function display(packet) {
    if (disposed) return
    const { event, actions = [], result = null, standings = null, resumed } = packet
    const table = packetTable(packet, names, lineup)
    if (standings) {
      table.record = { ...record, gameId, ...(modeId && { modeId }), rules, names, lineup: lineup ?? [], standings, date: Date.now(), legacy: false }
      save(null)
    }
    held = !!options.presentation && !resumed && !result && event.type !== 'dora'
    current = { ...table, event, result, standings, rules, ...policiesInPlay.view(), legacyCPU: false, awaitingPresentation: held,
      phase: standings ? 'finished' : result ? 'result' : 'playing', actions: publicActions(actions, event.seq) }

    // Animation and CPU dwell run in parallel. Acknowledgements cannot
    // select a move and a manual decision closes its buttons immediately.
    if (!result && !resumed && event.type !== 'dora') {
      const delay = event.type === 'deal' && !held ? Math.max(speed, options.dealMs ?? 0) : speed
      timer = setTimeout(() => {
        timer = null
        if (queued) {
          const next = queued
          queued = null
          display(next)
        } else if (!held && !current.actions.length) advance()
      }, delay)
    }
    publish(current)
    if (event.type === 'dora') advance()
  }

  function advance(index) {
    if (disposed || waiting) return
    let packet
    do {
      packet = iterator.next(index).value
      if (packet.ask) {
        waiting = true
        packet.ask(() => { waiting = false; advance() })
        return
      }
      packet.event.seq = ++sequence
    } while (restoring && (decisions.length < saved.decisions.length || !packet.actions?.length))
    packet.resumed = restoring
    restoring = false
    if (!packet.standings) checkpoint()
    if (timer) queued = packet
    else display(packet)
  }

  return {
    replay() {
      if (!recording || !round) return null
      return structuredClone({ format: 'base-mahjong', version: 1, gameId, rules, names, firstDealer: game.first,
        hands: [...replayHands, { round, moves: decisions }] })
    },
    start() {
      if (started || disposed) return
      started = true
      advance()
    },
    act(id) {
      if (disposed || held || !current) return false
      const index = current.actions.findIndex(a => a.id === id)
      if (index < 0) return false
      current = { ...current, actions: [], awaitingPresentation: false }
      publish(current)
      advance(index)
      return true
    },
    presented(seq) {
      if (disposed || !held || seq !== current.event.seq) return false
      held = false
      if (!timer && !current.actions.length) advance()
      return true
    },
    setSpeed(ms) {
      if (Number.isFinite(ms) && ms >= 0) speed = ms
    },
    dispose() {
      disposed = true
      clearTimeout(timer)
      clients?.forEach(client => client?.dispose())
      iterator.return()
    },
  }
}
