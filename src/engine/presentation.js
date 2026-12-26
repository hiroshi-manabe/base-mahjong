import Majiang from './core.js'

export const WINDS = ['東', '南', '西', '北']
const SOURCE_OFFSET = { '+': 1, '=': 2, '-': 3 }

const DRAW_NAMES = {
  '荒牌平局': '流局',
  '九種九牌': '九種九牌',
  '四風連打': '四風連打',
  '四家立直': '四家立直',
  '四開槓': '四槓散了',
  '三家和': '三家和',
  '流し満貫': '流し満貫',
}

// toString retains the draw as the last tile even if the hand contains a duplicate.
export function handTiles(hand) {
  const concealed = hand.toString().split(',')[0]
  const tiles = Array.from(concealed.matchAll(/([mpsz])(\d+)/g))
    .flatMap(([, suit, ranks]) => [...ranks].map(rank => suit + rank))
  const drawn = hand._zimo?.length === 2 ? tiles.pop() : null
  return { tiles, drawn }
}

function sourceSeat(owner, source, count) {
  return (owner + (source === '-' ? count - 1 : SOURCE_OFFSET[source])) % count
}

export function meldInfo(code, ownerId, count = 4) {
  const suit = code[0]
  const digits = code.match(/\d/g)
  const source = code.match(/[+=-]/)?.[0]
  const kind = digits.length === 4 ? 'kan'
    : new Set(digits.map(n => n === '0' ? '5' : n)).size === 1 ? 'pon' : 'chi'
  // The two middle tiles of an ankan are face-up. Show its red five there.
  if (kind === 'kan' && !source && digits.includes('0')) {
    digits.splice(digits.indexOf('0'), 1)
    digits.splice(1, 0, '0')
  }
  const calledIndex = source ? code.indexOf(source) - 2 : -1
  const from = source ? sourceSeat(ownerId, source, count) : null
  return {
    kind, tiles: digits.map(n => suit + n), calledIndex, from, concealed: !source,
    ...(count === 3 && { relative: SOURCE_OFFSET[source] ?? null }),
    added: /[+=-]\d$/.test(code) && kind === 'kan',
  }
}

export function riverTile(code) {
  return {
    tile: code.slice(0, 2), called: /[+=-]$/.test(code),
    tsumogiri: code.includes('_'), riichi: code.includes('*'),
  }
}

function orderedDeltas(model, deltas) {
  return model.defen.map((_, id) => deltas[model.player_id.indexOf(id)])
}

export function roundResult(model, msg, handWaits = tenpaiWaits) {
  const count = model.player_id.length
  const result = {
    yaku: [], fu: 0, han: 0, yakuman: 0, points: 0, hand: [], melds: [], uraDora: [], revealed: [],
  }
  if (msg.pingju) {
    const draw = msg.pingju
    return {
      ...result, kind: 'draw', title: DRAW_NAMES[draw.name] || draw.name,
      deltas: orderedDeltas(model, draw.fenpei),
      // Nagashi mangan settles from the rivers. The core also records each tenpai
      // hand for its internal draw procedure, but those are not public evidence.
      revealed: draw.name === '流し満貫' ? [] : draw.shoupai.flatMap((code, seat) => {
        if (!code) return []
        const hand = Majiang.Shoupai.fromString(code)
        const { tiles, drawn } = handTiles(hand)
        const id = model.player_id[seat]
        // Structural waits come only from a declared hand. A hidden noten
        // hand or an abortive draw can never produce a wait hint.
        return [{ id, hand: drawn ? [...tiles, drawn] : tiles, melds: hand._fulou.map(m => meldInfo(m, id, count)),
          waits: draw.name === '荒牌平局' ? handWaits(hand) : [] }]
      }),
    }
  }

  const score = msg.hule
  const selfDraw = score.baojia == null
  const winner = model.player_id[score.l]
  const hand = Majiang.Shoupai.fromString(score.shoupai)
  const { tiles, drawn } = handTiles(hand)
  return {
    ...result, kind: selfDraw ? 'tsumo' : 'ron', title: selfDraw ? 'ツモ' : 'ロン',
    winner, loser: selfDraw ? null : model.player_id[score.baojia],
    points: score.defen, fu: score.fu || 0, han: score.fanshu || 0, yakuman: score.damanguan || 0,
    yaku: score.hupai.map(y => ({
      name: y.name.replace(/^翻牌 /, '役牌 ').replaceAll('幺', '么'),
      han: typeof y.fanshu === 'number' ? y.fanshu : 0,
      yakuman: typeof y.fanshu === 'string' ? y.fanshu.length : 0,
      // The win's baojia is the discarder seat. A yaku's baojia is a
      // direction relative to the winner and applies just to this yakuman.
      ...(y.baojia ? { liable: model.player_id[sourceSeat(score.l, y.baojia, count)] } : {}),
    })),
    hand: drawn ? [...tiles, drawn] : tiles, melds: hand._fulou.map(m => meldInfo(m, winner, count)),
    uraDora: score.fubaopai || [], deltas: orderedDeltas(model, score.fenpei),
  }
}

// Moving a candidate from the hand to the river does not change what is visible.
// Keep red fives separate here, even though furiten and structural waits group them.
function visibleCounts(table, extra) {
  const counts = {}
  const seen = tile => { counts[tile] = (counts[tile] || 0) + 1 }
  table.hand.forEach(seen)
  if (table.drawn) seen(table.drawn)
  table.dora.forEach(seen)
  for (const player of table.players) {
    player.discards.filter(d => !d.called).forEach(d => seen(d.tile))
    player.melds.forEach(m => m.tiles.forEach(seen))
  }
  extra.forEach(seen)
  return counts
}

function scoreWait(hand, tile, remaining, param) {
  const ron = Majiang.Util.hule(hand, tile + '+', param)
  const tsumo = Majiang.Util.hule(hand.clone().zimo(tile), null, param)
  // The usual all / child + dealer split is misleading for a liability payment.
  let payments = null
  if (tsumo?.defen && !tsumo.hupai.some(y => y.baojia)) {
    const child = -tsumo.fenpei[param.menfeng === 1 ? 2 : 1]
    payments = param.menfeng === 0 ? [child] : [child, -tsumo.fenpei[0]]
  }
  return { tile, remaining, ron: ron?.defen || null, tsumo: tsumo?.defen || null, payments }
}

function waitScorer(game, table) {
  const seat = game.model.player_id.indexOf(0)
  const rule = game._rule
  // Score the hand only. Unknown ura, situational yaku, honba and deposits stay out.
  const params = lizhi => Majiang.Util.hule_param({
    rule, zhuangfeng: game.model.zhuangfeng, menfeng: seat, lizhi, baopai: table.dora,
  })
  const declared = game.model.shoupai[seat].lizhi ? game._lizhi[seat] || 1 : 0
  const riichiLevel = game._diyizimo ? 2 : 1
  return previewScorer(table, { reds: rule['赤牌'], declared, riichiLevel, params, score: scoreWait })
}

export function previewScorer(table, { reds, declared, riichiLevel, params, score, extra = [] }) {
  const counts = visibleCounts(table, extra)
  const base = params(declared)
  return (hand, tiles, furiten, canDeclare = false) => {
    const waits = []
    const scores = []
    for (const tile of tiles) {
      const red = tile[1] === '5' && tile[0] !== 'z' ? tile[0] + '0' : null
      const seenRed = red ? counts[red] || 0 : 0
      const remaining = Math.max(0, 4 - (counts[tile] || 0) - seenRed)
      const redLeft = red ? Math.min(remaining, Math.max(0, reds[tile[0]] - seenRed)) : 0
      // Retain one structural row for a dead wait, which still matters for furiten.
      if (remaining > redLeft || !remaining) scores.push(score(hand, tile, remaining - redLeft, base))
      if (redLeft) scores.push(score(hand, red, redLeft, base))
      // Both colors have the same yaku eligibility. Red dora changes points only.
      waits.push({ tile, remaining, ronYaku: scores.at(-1).ron !== null })
    }
    const preview = { furiten, waits, scores }
    if (declared) preview.riichiLevel = declared
    if (canDeclare) {
      const riichi = params(riichiLevel)
      preview.riichiLevel = riichiLevel
      preview.riichiScores = scores.map(({ tile, remaining }) => score(hand, tile, remaining, riichi))
    }
    return preview
  }
}

// The core's shape calculation can return zero even when every completion
// would require a fifth copy. A wait with zero unseen copies still counts.
function tenpaiWaits(hand, shanten = Majiang.Util.xiangting(hand)) {
  return shanten === 0 && !hand._zimo ? Majiang.Util.tingpai(hand) : []
}

export function discardPreviews(game, table, actions) {
  const previews = {}
  const legal = actions.filter(a => a.type === 'discard')
  if (!legal.length || table.shanten > 0) return previews
  const normalize = tile => tile.replace('0', '5')
  const declarations = new Set(actions.filter(a => a.type === 'riichi').map(a => a.tile))
  const model = game.model
  const seat = model.player_id.indexOf(0)
  const river = table.players[0].discards.map(d => normalize(d.tile))
  const preview = waitScorer(game, table)
  for (const code of new Set(legal.map(a => a.tile))) {
    const hand = model.shoupai[seat].clone().dapai(code)
    const tiles = tenpaiWaits(hand)
    if (!tiles.length) continue
    const furiten = (hand.lizhi && !game._neng_rong[seat]) || tiles.some(t => t === normalize(code) || river.includes(t))
    previews[code] = preview(hand, tiles, furiten, declarations.has(code))
  }
  return previews
}

export function visibleTable(game, round) {
  const model = game.model
  const finished = game._status === 'jieju'
  const seat = model.player_id.indexOf(0)
  const humanHand = model.shoupai[seat]
  const hand = handTiles(humanHand)
  let shanten = Majiang.Util.xiangting(humanHand)
  const waits = tenpaiWaits(humanHand, shanten)
  if (shanten === 0 && !waits.length) {
    // On our turn the hand is tenpai if at least one legal discard works.
    const canKeepTenpai = humanHand._zimo && humanHand.get_dapai()
      .some(p => tenpaiWaits(humanHand.clone().dapai(p)).length)
    if (!canKeepTenpai) shanten = 1
  }
  // _neng_rong describes ron between turns. While choosing a discard the
  // waits can change, so only the per-discard previews describe furiten.
  const canShowWait = waits.length && !['hule', 'pingju', 'jieju'].includes(game._status)
    && !(model.lunban === seat && ['fulou', 'gang'].includes(game._status))
  let furitenReason = null
  if (canShowWait && !game._neng_rong[seat]) {
    if (waits.some(tile => model.he[seat].find(tile))) furitenReason = '捨て牌フリテン'
    else furitenReason = humanHand.lizhi ? '立直後フリテン' : '同巡フリテン'
  }
  const table = {
    roundWind: WINDS[round.zhuangfeng], handNumber: round.jushu + 1,
    honba: round.changbang, riichiSticks: finished ? 0 : model.lizhibang, remaining: model.shan.paishu,
    turn: finished ? null : model.player_id[model.lunban] ?? null, dora: model.shan.baopai,
    hand: hand.tiles, drawn: hand.drawn, shanten, waits,
    furiten: !!furitenReason, furitenReason,
    players: model.player.map((name, id) => {
      const seat = model.player_id.indexOf(id)
      const playerHand = model.shoupai[seat]
      return {
        id, name, wind: WINDS[seat], score: model.defen[id], riichi: playerHand.lizhi,
        concealedCount: 13 - playerHand._fulou.length * 3 + (playerHand._zimo ? 1 : 0),
        melds: playerHand._fulou.map(m => meldInfo(m, id)), discards: model.he[seat]._pai.map(riverTile),
      }
    }),
  }
  table.waitPreview = canShowWait ? waitScorer(game, table)(humanHand, waits, table.furiten) : null
  return table
}
