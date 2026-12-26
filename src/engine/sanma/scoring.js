import Majiang from '../core.js'

const rule = Majiang.rule()

// The core counts dora in the hand, including the winning tile and all
// four tiles in each quad. Its predecessor of 9m is 8m, ours is 1m.
function coreIndicator(indicator) {
  return indicator === 'm1' ? 'm8' : indicator
}

export function dora(indicator) {
  return Majiang.Shan.zhenbaopai(coreIndicator(indicator))
}

function addNorthBonus(yaku, north, indicators, name) {
  const bonus = north * indicators.filter(p => p === 'z3').length
  if (!bonus) return
  const row = yaku.find(y => y.name === name)
  if (row) row.fanshu += bonus
  else yaku.push({ name, fanshu: bonus })
}

function basicPoints({ fu, han, yakuman }) {
  if (yakuman) return 8000 * yakuman
  if (han >= 13) return 8000
  if (han >= 11) return 6000
  if (han >= 8) return 4000
  if (han >= 6) return 3000
  return Math.min(2000, fu * 2 ** (han + 2))
}

const roundUp = value => 100 * Math.ceil(value / 100)

// What each actual seat owes for one win. A pao yaku and a second,
// unrelated yakuman have distinct payers, even within the same hand.
function charges(win, honba) {
  const { seat, from, yaku } = win
  const owed = [0, 0, 0]
  let base = basicPoints(win)
  const pao = yaku.find(y => y.baojia)
  if (pao) {
    const liable = (seat + (pao.baojia === '+' ? 1 : 2)) % 3
    const portion = 8000 * pao.fanshu.length
    if (from == null) {
      // Settle the tsumo loss first, then concentrate that amount on one seat.
      owed[liable] += portion * (seat === 0 ? 4 : 3)
      base -= portion
      if (!base) {
        owed[liable] += 200 * honba
        return owed
      }
    } else {
      owed[liable] += portion / 2 * (seat === 0 ? 6 : 4)
      base -= portion / 2
    }
  }
  if (from != null) {
    owed[from] += roundUp(base * (seat === 0 ? 6 : 4)) + 200 * honba
  } else {
    for (let payer = 0; payer < 3; payer++) {
      if (payer === seat) continue
      owed[payer] += roundUp(base * (payer === 0 || seat === 0 ? 2 : 1)) + 100 * honba
    }
  }
  return owed
}

// Seats are winds (East = 0). For tsumo the hand already includes the draw.
// For ron the caller supplies the tile separately, including its red status.
export function scoreWin({
  hand, seat, roundWind = 0, from = null, tile, riichi = 0, ippatsu = false,
  rinshan = false, chankan = false, last = false, first = false,
  north = 0, indicators = [], ura = [],
}) {
  const tsumo = from == null
  const ron = tsumo ? null : tile + (from === (seat + 1) % 3 ? '+' : '-')
  const hidden = riichi ? ura : []
  const params = Majiang.Util.hule_param({
    rule, zhuangfeng: roundWind, menfeng: seat,
    lizhi: riichi, yifa: riichi && ippatsu && !rinshan,
    qianggang: !tsumo && chankan, lingshang: tsumo && rinshan,
    haidi: last && !rinshan ? (tsumo ? 1 : 2) : 0,
    tianhu: first && tsumo ? (seat === 0 ? 1 : 2) : 0,
    baopai: indicators.map(coreIndicator), fubaopai: hidden.map(coreIndicator),
  })
  const result = Majiang.Util.hule(hand, ron, params)
  if (!result?.defen) return null
  const { hupai: yaku, fu = 0, damanguan: yakuman = 0 } = result
  // Extracted North is outside the hand and cannot qualify a yaku-less win.
  if (north && !yakuman) {
    addNorthBonus(yaku, north, indicators, 'ドラ')
    addNorthBonus(yaku, north, hidden, '裏ドラ')
    yaku.push({ name: '抜きドラ', fanshu: north })
  }
  const han = yakuman ? 0 : yaku.reduce((n, y) => n + y.fanshu, 0)
  const win = { seat, from, tile: tsumo ? hand._zimo : tile, fu, han, yakuman, yaku }
  win.points = charges(win, 0).reduce((sum, points) => sum + points, 0)
  return win
}

// The referee supplies ron winners in turn order from the discarder.
// Only the first gets the deposits and the extra payment for honba.
export function winPayments(wins, honba = 0, sticks = 0) {
  const delta = [0, 0, 0]
  wins.forEach((win, index) => {
    if (index === 0) delta[win.seat] += 1000 * sticks
    charges(win, index === 0 ? honba : 0).forEach((points, payer) => {
      delta[payer] -= points
      delta[win.seat] += points
    })
  })
  return delta
}
