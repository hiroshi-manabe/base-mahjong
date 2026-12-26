import ComputerPlayer from '@kobalab/majiang-ai'
import { MatchPlayer } from './player.js'
import Majiang from '../core.js'
import { legalActions } from '../actions.js'
import { handTiles, meldInfo, riverTile, WINDS } from '../presentation.js'
import { rulesForMatch } from '../rules.js'

// Log the command itself. An index in a policy's sorted list need not correspond
// to the same move after a code update. A separate queue per seat also handles
// several asynchronous replies to the same discard arriving in either order.
function command({ type, reply }) {
  return reply.dapai ?? reply.gang ?? reply.fulou ?? type
}

export function validPolicyLog(log) {
  return Array.isArray(log) && log.length <= 200 && [...log].every(key =>
    typeof key === 'string' && key.length <= 6 &&
    (/^(?:abort|tsumo|ron|pass|(?:[mps]\d|z[1-7])_?\*?)$/.test(key)
      || Majiang.Shoupai.valid_mianzi(key) === key))
}

const ruleKeys = Object.keys(rulesForMatch())

// Read the CPU's own filtered board, never the referee's wall or hand objects.
// Leave player names (including the human's entered name) out of worker data.
function snapshot(bot, msg, profile, strength, rules, legal, fallback, serial) {
  const model = bot.model
  const id = bot._id
  const { tiles: hand, drawn } = handTiles(bot.shoupai)
  const players = model.defen.map((score, i) => {
    const seat = model.player_id.indexOf(i)
    const rack = model.shoupai[seat]
    return {
      id: i, score, wind: WINDS[seat], riichi: rack.lizhi,
      discards: model.he[seat]._pai.map(riverTile),
      melds: rack._fulou.map(m => meldInfo(m, i)),
    }
  })
  const event = { player: model.player_id[model.lunban] }
  if (msg.dapai) Object.assign(event, {
    type: msg.dapai.p.endsWith('*') ? 'riichi' : 'discard', tile: msg.dapai.p.slice(0,2),
  })
  else if (msg.gang) Object.assign(event, { type: 'kan', tile: msg.gang.m[0] + msg.gang.m.at(-1) })
  else if (msg.fulou) event.type = meldInfo(msg.fulou.m, id).kind
  else Object.assign(event, { type: 'draw', tile: drawn, replacement: !!msg.gangzimo })

  const actions = legal.map(({ reply, ...properties }, i) => ({ ...properties, id: serial + '-' + i }))
  return {
    id, characterId: profile.id, strength, style: { stats: [...profile.stats], tactic: profile.tactic },
    rules: Object.fromEntries(ruleKeys.map(k => [k, rules[k]])),
    hand, drawn, players, event, firstDealer: model.qijia,
    roundWind: WINDS[model.zhuangfeng], roundNumber: model.jushu + 1,
    honba: model.changbang, riichiSticks: model.lizhibang,
    remaining: model.shan.paishu, dora: [...model.shan.baopai],
    legalActions: actions, defaultAction: actions[legal.indexOf(fallback)],
  }
}

function startWorker() {
  return new Worker(new URL('./policy-worker.js', import.meta.url), { type: 'module' })
}

export function createPolicySeat({
  gameId, id, profile, engine = 'default', fallback = 'default', strength, rules = rulesForMatch(),
  getGame, getLog, getReplay, onChoice, workerFactory = startWorker,
}) {
  const bot = engine === 'stock' ? new ComputerPlayer() : new MatchPlayer(profile, strength)
  let custom = engine !== 'default' && engine !== 'stock'
  let worker, timer, serial = 0, disposed = false

  function stopWorker() {
    clearTimeout(timer)
    worker?.terminate()
    worker = null
    custom = false
  }

  // A failed or stalled policy costs at most one timeout per seat and match.
  // The normal player has observed every message so its fallback stays current.
  function ask(context, decide) {
    const request = serial
    const reply = data => {
      if (disposed || !custom || serial !== request) return
      clearTimeout(timer)
      if (data?.failed) stopWorker()
      const index = context.legalActions.findIndex(a => a.id === data?.id)
      serial++
      decide(index)
    }
    const failure = () => reply({ failed: true })
    try {
      worker ??= workerFactory()
      worker.onerror = event => { event.preventDefault(); failure() }
      worker.onmessageerror = failure
      worker.onmessage = ({ data }) => { if (data?.serial === request) reply(data) }
      timer = setTimeout(failure, 1000)
      worker.postMessage({ gameId, engine, serial: request, context })
    }
    catch { failure() }
  }

  return {
    action(msg, done) {
      if (disposed) return
      const legal = done ? legalActions(getGame(), msg, id) : []
      if (legal.length < 2) {
        bot.action(msg)
        done?.(legal[0]?.reply)
        return
      }
      const replay = getReplay()
      if (replay.length) {
        bot.action(msg)
        const key = replay.shift()
        const move = legal.find(a => command(a) === key)
        if (!move) throw Error('Invalid saved CPU decision')
        getLog().push(key)
        done(move.reply)
        return
      }

      // Resolve the default before posting. A custom policy can keep it on
      // almost every turn and specialize only a few tactical decisions.
      let reply
      bot.action(msg, choice => { reply = choice ?? {} })
      const defaultAction = legal.find(a => Object.keys(a.reply).length === Object.keys(reply).length &&
        Object.entries(a.reply).every(([k, v]) => reply[k] === v))
        ?? legal.find(a => ['tsumo', 'ron', 'pass'].includes(a.type)) ?? legal[0]
      function commit(index) {
        // A practice deal may depend on the draw order. Keep defaultAction
        // intact for a working policy even if its failure mode is different.
        const move = legal[index] ?? (fallback === 'tsumogiri'
          ? legal.find(a => a.type === 'discard' && a.drawn) ?? legal.find(a => a.type === 'pass')
          : undefined) ?? defaultAction
        getLog().push(command(move))
        onChoice()
        done(move.reply)
      }
      if (custom) ask(snapshot(bot, msg, profile, strength, rules, legal, defaultAction, serial), commit)
      else commit()
    },
    dispose() {
      disposed = true
      stopWorker()
    },
  }
}
