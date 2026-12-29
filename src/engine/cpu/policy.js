import ComputerPlayer from '@kobalab/majiang-ai'
import { MatchPlayer } from './player.js'
import { createPolicyClient, policyFallback, policyIdentity } from './policy-client.js'
import Majiang from '../core.js'
import { legalActions } from '../actions.js'
import { handTiles, meldInfo, riverTile, WINDS } from '../presentation.js'
import { rulesForMatch } from '../rules.js'

// Log the command itself. An index in a policy's sorted list need not correspond
// to the same move after a code update. A separate queue per seat also handles
// several asynchronous replies to the same discard arriving in either order.
export function command({ type, reply }) {
  return reply.dapai ?? reply.gang ?? reply.fulou ?? type
}

export function validPolicyLog(log, abilities = false) {
  return Array.isArray(log) && log.length <= 200 && [...log].every(key => {
    if (typeof key !== 'string') return false
    if (abilities && /^@(?:redeal|pass|[mps]\d|z[1-7])$/.test(key)) return true
    return key.length <= 6 && (/^(?:abort|tsumo|ron|pass|(?:[mps]\d|z[1-7])_?\*?)$/.test(key)
      || Majiang.Shoupai.valid_mianzi(key) === key)
  })
}

// A power changes only the private pre-draw rack. Reconcile the bot's
// unseen counts (including the red-five slots) before processing the one
// real draw. Melds, turn counters and the other three boards stay intact.
function correctRack(bot, tiles) {
  const old = bot.shoupai._bingpai
  const next = new Majiang.Shoupai(tiles)._bingpai
  for (const suit of ['m','p','s','z']) {
    const pool = bot._suanpai._paishu[suit]
    for (let i = 0; i < pool.length; i++) pool[i] += old[suit][i] - next[suit][i]
  }
  bot.shoupai._bingpai = next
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
    id, ...policyIdentity(profile, strength),
    rules: Object.fromEntries(ruleKeys.map(k => [k, rules[k]])),
    hand, drawn, players, event, firstDealer: model.qijia,
    roundWind: WINDS[model.zhuangfeng], roundNumber: model.jushu + 1,
    honba: model.changbang, riichiSticks: model.lizhibang,
    remaining: model.shan.paishu, dora: [...model.shan.baopai],
    legalActions: actions, defaultAction: actions[legal.indexOf(fallback)],
  }
}

export function standardProfile(profile) {
  const styled = profile?.characterStyles !== false
  if (styled && profile?.stats?.length === 5) return profile
  return { stats:[3,3,3,3,3], tactic:styled ? profile?.tactic : undefined }
}

export function createPolicySeat({
  gameId, id, profile, engine = 'default', fallback = 'default', strength, rules = rulesForMatch(),
  getGame, getLog, getReplay, onChoice, onResult, workerFactory, standardAxes = true,
}) {
  // A custom chart can use different axes. Never reinterpret those values
  // as the built-in player's five tendencies when falling back.
  const standard = standardProfile(engine === 'default' || standardAxes ? profile : null)
  const bot = engine === 'stock' ? new ComputerPlayer() : new MatchPlayer(standard, strength)
  const client = engine !== 'default' && engine !== 'stock'
    ? createPolicyClient({ gameId, engine, workerFactory,
      onResult: result => onResult?.(result, fallback, standard === profile) }) : null
  let disposed = false

  return {
    action(msg, done) {
      if (disposed) return
      if (msg.zimo?.rack) correctRack(bot, msg.zimo.rack)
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
        const move = legal[index] ?? policyFallback(legal, fallback, defaultAction)
        getLog().push(command(move))
        onChoice()
        done(move.reply)
      }
      if (client) client.ask(serial => snapshot(bot, msg, profile, strength, rules, legal, defaultAction, serial), commit)
      else commit()
    },
    dispose() {
      disposed = true
      client?.dispose()
    },
  }
}
