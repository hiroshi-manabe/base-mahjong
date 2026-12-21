// Optional offline opponent. Convert each seat's public messages to
// MJAI events. Every proposed action must also exist in the local rules.
import assert from 'node:assert/strict'
import Stock from '@kobalab/majiang-ai'

const directions = '_+=-'
const player = (actor, direction) => (actor + directions.indexOf(direction)) % 4

export function tile(p) {
  if (!p) return '?'
  if (p[0] === 'z') return 'ESWNPFC'[p[1] - 1]
  return p[1] === '0' ? '5' + p[0] + 'r' : p[1] + p[0]
}

function hand(h) {
  if (!h) return Array(13).fill('?')
  const tiles = []
  let suit
  for (const c of h) {
    if ('mpsz'.includes(c)) suit = c
    else tiles.push(tile(suit + c))
  }
  assert.equal(tiles.length, 13)
  return tiles
}

export function meld(m, actor) {
  const consumed = m.match(/\d/g).map(n => tile(m[0] + n))
  const i = m.search(/[+=-]/)
  if (i === -1) return { type: 'ankan', actor, consumed }
  if (/^[mpsz]\d{3}[+=-]\d$/.test(m)) return { type: 'kakan', actor, pai: consumed.pop(), consumed }
  const type =
    consumed.length === 4 ? 'daiminkan' : /^[mpsz](\d)\1\1/.test(m.replaceAll('0', '5')) ? 'pon' : 'chi'
  const [pai] = consumed.splice(i - 2, 1)
  return { type, actor, target: player(actor, m[i]), pai, consumed }
}

function sameMeld(m, move) {
  const candidate = meld(m, move.actor)
  return (
    candidate.type === move.type &&
    candidate.pai === move.pai &&
    candidate.target === move.target &&
    candidate.consumed.sort().join() === move.consumed.toSorted().join()
  )
}

export class S42Seat extends Stock {
  constructor(request) {
    super()
    this.request = request
  }

  ask() {
    const moves = this.request({ seat: this._id, events: this.events })
    this.events = []
    // MJAI's nine-terminals request is a ryukyoku event without an actor.
    // Check it against this seat's first draw in action_zimo.
    for (const move of moves) {
      if (move.actor == null && ['none', 'ryukyoku'].includes(move.type)) continue
      assert.equal(move.actor, this._id, JSON.stringify(move))
    }
    return moves
  }

  action_qipai(data) {
    const ids = this.model.player_id
    const tehais = Array(4)
    data.shoupai.forEach((h, i) => {
      if (i !== this._menfeng) assert(!h)
      tehais[ids[i]] = hand(h)
    })
    this.events = [
      { type: 'start_game', names: ['0', '1', '2', '3'] },
      {
        type: 'start_kyoku',
        honba: data.changbang,
        kyotaku: data.lizhibang,
        oya: ids[0],
        scores: [...this.model.defen],
        tehais,
        bakaze: 'ESWN'[data.zhuangfeng],
        kyoku: data.jushu + 1,
        dora_marker: tile(data.baopai),
      },
    ]
    this.declarer = null
    this._callback()
  }

  acceptRiichi() {
    if (this.declarer === null) return
    this.events.push({ type: 'reach_accepted', actor: this.declarer })
    this.declarer = null
  }

  discard(moves) {
    const move = moves.at(-1)
    assert.equal(move.type, 'dahai')
    const legal = this.get_dapai(this.shoupai)
    const p = legal.find(p => tile(p) === move.pai && p.endsWith('_') === move.tsumogiri)
    assert(p, JSON.stringify({ move, legal }))
    const reach = moves[0].type === 'reach'
    if (reach) assert(this.allow_lizhi(this.shoupai, p))
    this._callback({ dapai: p + (reach ? '*' : '') })
  }

  action_zimo(data, replacement) {
    this.acceptRiichi()
    const actor = this.model.player_id[data.l]
    if (actor !== this._id) assert(!data.p)
    this.events.push({ type: 'tsumo', actor, pai: tile(data.p) })
    if (actor !== this._id) return this._callback()
    const win = this.select_hule(null, replacement)
    const kans = this.get_gang_mianzi(this.shoupai)
    if (this.shoupai.lizhi && !kans.length && !win)
      return this._callback({ dapai: this.get_dapai(this.shoupai)[0] })
    const moves = this.ask()
    const move = moves[0]
    if (move.type === 'hora') {
      assert(win)
      return this._callback({ hule: '-' })
    }
    if (move.type === 'ryukyoku') {
      assert(this.allow_pingju(this.shoupai))
      return this._callback({ daopai: '-' })
    }
    if (['ankan', 'kakan'].includes(move.type)) {
      const m = kans.find(m => sameMeld(m, move))
      assert(m, JSON.stringify({ move, kans }))
      return this._callback({ gang: m })
    }
    this.discard(moves)
  }

  action_dapai(data) {
    const actor = this.model.player_id[data.l]
    if (data.p.endsWith('*')) {
      // Own reach was already sent to obtain the declaration discard.
      if (actor !== this._id) this.events.push({ type: 'reach', actor })
      this.declarer = actor
    }
    this.events.push({ type: 'dahai', actor, pai: tile(data.p), tsumogiri: data.p.includes('_') })
    const pass = () => this._callback(this.select_daopai() ? { daopai: '-' } : undefined)
    if (actor === this._id) return pass()
    const p = data.p.slice(0, 2) + directions[(data.l + 4 - this._menfeng) % 4]
    const h = this.shoupai
    const calls = [...this.get_chi_mianzi(h, p), ...this.get_peng_mianzi(h, p), ...this.get_gang_mianzi(h, p)]
    const win = this.select_hule(data)
    if (!win && !calls.length) return pass()
    const [move] = this.ask()
    if (move.type === 'none') return pass()
    if (move.type === 'hora') {
      assert(win)
      return this._callback({ hule: '-' })
    }
    const m = calls.find(m => sameMeld(m, move))
    assert(m, JSON.stringify({ move, calls }))
    this._callback({ fulou: m })
  }

  action_fulou(data) {
    this.acceptRiichi()
    const move = meld(data.m, this.model.player_id[data.l])
    this.events.push(move)
    if (data.l === this._menfeng && move.type !== 'daiminkan') this.discard(this.ask())
    else this._callback()
  }

  action_gang(data) {
    this.events.push(meld(data.m, this.model.player_id[data.l]))
    if (data.l !== this._menfeng && this.select_hule(data, true) && this.ask()[0].type === 'hora')
      return this._callback({ hule: '-' })
    this._callback()
  }

  kaigang(data) {
    this.events.push({ type: 'dora', dora_marker: tile(data.baopai) })
    super.kaigang(data)
  }
}
