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
import { handRecord, publicActions, sanmaTable, scoreSheets } from './presentation.js'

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

  const hand = r.zhuangfeng * 3 + r.jushu
  const scores = [0, 1, 2].map(seat => r.defen[(saved.firstDealer + hand + seat) % 3])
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
  const record = saved ? { ...saved.record, hands: [...saved.record.hands] } : {
    id: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
    partial: false, hands: [],
  }
  let first = saved?.firstDealer ?? options.firstDealer
  let wall = saved?.round.wall
  if (scenario && (!start || start.hand === 0 && start.honba === 0)) {
    first ??= Math.floor(Math.random() * 3)
    wall = openingWall(scenario.hands, first, wall)
  }
  wall ??= shuffleWall()
  const game = new SanmaMatch({ length: rules.length, first, wall, ...start })
  const metadata = { version: VERSION, gameId, rules, names, ...(lineup && { lineup }), firstDealer: game.first,
    ...(cpu && { cpu }), ...(modeId && { modeId }), ...(scenario && { scenario }) }
  let sequence = saved?.round.sequence ?? 0
  let restoring = !!saved
  let round
  const decisions = []
  let savedCount = -1

  function checkpoint() {
    if (savedCount === decisions.length) return
    savedCount = decisions.length
    save({ ...metadata, round, decisions: [...decisions], record: { ...record, hands: [...record.hands] } })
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

  function* events() {
    for (;;) {
      let view = game.view(0)
      round = snapshot(game, view, wall, sequence)
      decisions.length = 0
      savedCount = -1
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
        if (i + 1 < sheets.length) {
          if (restoring && saved.decisions[decisions.length] !== 0) throw Error('Invalid saved ron step')
          decisions.push(0)
        }
      }
      if (restoring) throw Error('Extra saved sanma decisions')
      record.hands.push(handRecord(view, sheets, round.defen[0]))
      if (view.final) {
        const { rank, defen, point } = view.final
        const standings = rank.map((rank, id) => ({ id, rank, score: defen[id], points: Number(point[id]) }))
          .sort((a, b) => a.rank - b.rank)
        yield { view, event: { type: 'end' }, result, standings }
        return
      }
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
    const { view, event, actions = [], result = null, standings = null, beforeDraw, resumed } = packet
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
