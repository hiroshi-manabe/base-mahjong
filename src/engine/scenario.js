import Majiang from './core.js'
import { legalActions } from './actions.js'
import { handTiles } from './presentation.js'
import { validateScenario } from './scenario-options.js'

// The core deals 13 consecutive tiles at a time, starting with East, from
// the end of the array. Indices 0..13 form the dead wall. Reserve all seats
// before filling any gaps so a partial hand can't consume a scripted draw.
function arrange(spec, model, wall, restoring) {
  if (!spec.wall && !spec.hands && !spec.draws && !spec.indicator) return
  const slots = spec.wall ? [...spec.wall] : Array(136)
  for (const [id, hand] of Object.entries(spec.hands ?? {})) {
    const seat = (+id + 8 - model.qijia - model.jushu) % 4
    hand.forEach((tile, i) => { slots[135 - seat * 13 - i] = tile })
  }
  spec.draws?.forEach((tile, i) => { slots[83 - i] = tile })
  if (spec.indicator) slots[4] = spec.indicator
  if (restoring) {
    if (slots.some((tile, i) => wall._pai[i] !== tile)) throw Error('Mismatched scenario wall')
    return
  }
  if (!spec.wall) {
    const pool = [...wall._pai]
    slots.forEach(tile => {
      const i = pool.indexOf(tile)
      if (i < 0) throw Error('Scenario tile unavailable')
      pool.splice(i, 1)
    })
    // Removing the first matching copy biases the remaining copies. Sample
    // the unassigned slots afresh, only before saving the opening wall.
    for (let i = 0; i < slots.length; i++) {
      if (!slots[i]) slots[i] = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]
    }
  }
  wall._pai = slots
  wall._baopai = [wall._pai[4]]
  if (wall._fubaopai) wall._fubaopai = [wall._pai[9]]
}

function waits(hand) {
  // Show an opponent's last settled waits during their draw. After a chi or
  // pon there is no settled hand until the player makes a legal discard.
  if (hand._zimo?.length === 2) hand = hand.clone().dapai(hand._zimo)
  return !hand._zimo && Majiang.Util.xiangting(hand) === 0 ? Majiang.Util.tingpai(hand) : []
}

// One trial per possible ordinary draw, including positions reserved by the
// script. Previewing, exchanging or restoring the hand never rolls again.
function favorTrials(chance = 1, restoring, saved) {
  if (chance === 1) {
    if (restoring && saved !== undefined) throw Error('Unexpected scenario favor plan')
    return
  }
  if (!restoring) return Array.from({ length: 70 }, () => Math.random() < chance)
  if (!Array.isArray(saved) || saved.length !== 70 || ![...saved].every(v => typeof v === 'boolean'))
    throw Error('Invalid scenario favor plan')
  return [...saved]
}

// Choose blind, using only this player's tiles. Preserve a ready hand and
// prefer exchanging an isolated honor or terminal over breaking a group.
function chooseAbility(hand, choices) {
  const distance = Majiang.Util.xiangting(hand)
  if (distance <= 0) return
  const redeal = choices.find(a => a.type === 'redeal')
  if (redeal && distance >= 3) return redeal
  let best, score = Infinity
  for (const action of choices) {
    const p = action.tile
    if (!p) continue
    const next = Majiang.Util.xiangting(hand.clone().dapai(p))
    const cost = next * 4 + (p[0] === 'z' ? 0 : /[19]/.test(p) ? 1 : p[1] === '0' ? 3 : 2)
    if (cost < score) { best = action; score = cost }
  }
  return best
}

// State lives on the referee, never on a CPU or in a presentation extension.
// A replay starts with the original, already arranged wall. The counters and
// every subsequent swap follow from committed draws and logged decisions.
export function createScenario(options, rules) {
  const spec = structuredClone(validateScenario(options, rules))
  const { reveal, favor, abilities } = spec
  let scripted, favored, favorPlan, drawIndex, exchange, redeal, swapped, accounts

  function deal(game, wall, restoring = false, savedPlan) {
    const m = game.model
    // A repeated dealer win must not repeat a solved opening indefinitely.
    const first = m.zhuangfeng === 0 && m.jushu === 0 && m.changbang === 0
    if (first) arrange(spec, m, wall, restoring)
    scripted = first ? spec.draws?.length ?? 0 : 0
    favored = favor?.uses ?? 0
    drawIndex = 0
    favorPlan = favorTrials(favor?.chance, restoring, savedPlan)
    exchange = spec.exchange ?? 0
    redeal = spec.redeal ?? 0
    accounts = {}
    for (const [id, power] of Object.entries(abilities ?? {})) {
      accounts[id] = { balance: power.initial ?? power.capacity, draws: 0, redealt: false }
    }
    swapped = false
    return favorPlan?.slice()
  }

  // Look ahead at most three normal draws, assuming no intervening calls.
  // Preview, exchange and the actual draw choose the same physical tile.
  function project(game, count) {
    const m = game.model
    const pile = [...m.shan._pai]
    // A declared kan consumes a replacement tile before any normal draw.
    const kan = game._status === 'gang' || (game._status === 'fulou' && game._gang)
    if (kan) pile.shift()
    const projected = []
    for (let i = 0; i < count && pile.length > 14; i++) {
      const seat = (m.lunban + 1 + i) % 4
      const player = m.player_id[seat]
      let index = -1, useFavor = false
      if (drawIndex + i >= scripted) {
        if (spec.ippatsu?.includes(player) && game._yifa[seat] && !kan) {
          const winning = waits(m.shoupai[seat])
          index = pile.findLastIndex((tile, j) => j >= 14 && winning.includes(tile.replace('0', '5')))
        }
        if (index < 0 && favored && favor.player === player && (!favorPlan || favorPlan[drawIndex + i])) {
          index = pile.findLastIndex((tile, j) => j >= 14 && favor.tiles.includes(tile))
          useFavor = index >= 0
        }
      }
      if (index < 0) index = pile.length - 1
      projected.push({ tile: pile[index], index, useFavor })
      pile[index] = pile.at(-1)
      pile.pop()
    }
    return projected
  }

  function beforeDraw(game) {
    swapped = false
    const m = game.model
    const id = m.player_id[(m.lunban + 1) % 4]
    const account = accounts[id]
    let refilled = 0
    if (account && account.draws++ > 0) {
      const { capacity, recharge = 0 } = abilities[id]
      refilled = Math.min(recharge, capacity - account.balance)
      account.balance += refilled
    }
    const draw = (favored || spec.ippatsu) && project(game, 1)[0]
    drawIndex++
    if (!draw) return refilled
    const pile = game.model.shan._pai
    pile[draw.index] = pile.at(-1)
    pile[pile.length - 1] = draw.tile
    if (draw.useFavor) favored--
    return refilled
  }

  function remaining(id, type) {
    const account = accounts[id]
    if (!account) return id === 0 ? (type === 'exchange' ? exchange : redeal) : 0
    const cost = abilities[id][type]
    if (!cost) return 0
    return type === 'redeal' ? Number(!account.redealt && account.balance >= cost)
      : Math.floor(account.balance / cost)
  }

  function view(game) {
    const out = { hands: {}, waits: {}, next: [], exchange: remaining(0, 'exchange'), redeal: remaining(0, 'redeal') }
    if (abilities) {
      out.charges = {}
      for (const [id, {capacity, exchange, redeal}] of Object.entries(abilities)) {
        out.charges[id] = { balance: accounts[id].balance, capacity, ...(exchange && {exchange}), ...(redeal && {redeal}) }
      }
    }
    if (!reveal || ['hule','pingju','jieju'].includes(game._status)) return out
    const m = game.model
    for (const id of reveal.hands ?? []) {
      const { tiles, drawn } = handTiles(m.shoupai[m.player_id.indexOf(id)])
      out.hands[id] = drawn ? [...tiles, drawn] : tiles
    }
    for (const id of reveal.waits ?? []) out.waits[id] = waits(m.shoupai[m.player_id.indexOf(id)])
    if (reveal.next) out.next = project(game, reveal.next).map(draw => draw.tile)
    return out
  }

  function available(game, id) {
    const m = game.model, seat = m.lunban
    if (game._status !== 'zimo' || m.player_id[seat] !== id || !m.shan.paishu) return []
    const hand = m.shoupai[seat]
    if (hand.lizhi || hand._zimo?.length !== 2) return []
    const { tiles } = handTiles(hand)
    const choices = []
    if (remaining(id, 'exchange') && !swapped) {
      for (const tile of new Set(tiles)) choices.push({ type: 'exchange', tile, label: '交換' })
    }
    if (remaining(id, 'redeal') && game._diyizimo && !m.he[seat]._pai.length && tiles.length === 13 && m.shan.paishu >= 13) {
      choices.push({ type: 'redeal', label: '配り直し' })
    }
    return choices
  }

  function actions(game, msg) {
    return msg.zimo?.l === game.model.lunban ? available(game, 0) : []
  }

  function apply(game, action, id = 0) {
    if (!available(game, id).some(a => a.type === action.type && a.tile === action.tile))
      throw Error('Scenario action unavailable')
    const m = game.model, seat = m.lunban
    const original = m.shoupai[seat]
    const { tiles, drawn } = handTiles(original)
    const pile = m.shan._pai
    if (action.type === 'exchange') {
      const [{ index }] = project(game, 1)
      tiles[tiles.indexOf(action.tile)] = pile[index]
      pile[index] = action.tile
      swapped = true
    }
    else {
      // Spread the sorted outgoing hand through the live wall so the next
      // thirteen draws are not just the old hand in suit order.
      for (let i = 0; i < 13; i++) {
        const index = pile.length - 1 - Math.floor(i * m.shan.paishu / 13)
        ;[tiles[i], pile[index]] = [pile[index], tiles[i]]
      }
    }
    const replacement = new Majiang.Shoupai(tiles).zimo(drawn)
    replacement._fulou = [...original._fulou]
    m.shoupai[seat] = replacement
    if (accounts[id]) {
      const cost = abilities[id][action.type]
      accounts[id].balance -= cost
      if (action.type === 'redeal') accounts[id].redealt = true
      return cost
    }
    if (action.type === 'redeal') redeal--
    else exchange--
  }

  // A configured CPU makes one decision before normal play on each ordinary
  // draw. Record a pass too, so a changed strategy cannot alter a saved hand.
  function cpuDraw(game, msg, replay) {
    const seat = game.model.lunban, id = game.model.player_id[seat]
    const choices = available(game, id)
    const priority = choices.length && legalActions(game, msg, id).some(a => a.type !== 'discard')
    const legal = priority ? [] : choices
    const command = action => '@' + (action.tile ?? action.type)
    let chosen
    if (replay !== undefined) {
      chosen = legal.find(action => command(action) === replay)
      if (!chosen && replay !== '@pass') throw Error('Invalid saved CPU ability')
    }
    else if (legal.length) chosen = chooseAbility(game.model.shoupai[seat], legal)
    if (!chosen) return { command: '@pass' }
    const spent = apply(game, chosen, id)
    return { command: command(chosen), spent, intervention: chosen.type,
      rack: handTiles(game.model.shoupai[seat]).tiles }
  }

  return { deal, beforeDraw, view, actions, apply, cpuDraw }
}
