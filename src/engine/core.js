import Majiang from '@kobalab/majiang-core'

// The match worker has its own copy of the core. In majiang-core 1.4.1 the
// referee, CPU players and scoring helpers all use this same Util object.
// Apply the table rule here so even internal checks (e.g. ankan after riichi
// and exhaustive draws) see the same candidates as the discard preview.
const coreTingpai = Majiang.Util.tingpai
Majiang.Util.tingpai = (hand, evaluate) => {
  const candidates = coreTingpai(hand, evaluate)
  if (!candidates?.length || !hand._fulou.length) return candidates

  // The core already excludes four concealed copies. Include every tile
  // locked in a meld, including the fourth tile of a kan. _bingpai[s][5]
  // already counts red fives. Rivers and indicators never enter this count.
  const used = {}
  for (const meld of hand._fulou) {
    const suit = meld[0]
    for (const rank of meld.match(/\d/g)) {
      const n = rank === '0' ? '5' : rank
      const tile = suit + n
      used[tile] = (used[tile] ?? hand._bingpai[suit][n]) + 1
    }
  }
  return candidates.filter(tile => (used[tile] ?? 0) < 4)
}

export default Majiang
