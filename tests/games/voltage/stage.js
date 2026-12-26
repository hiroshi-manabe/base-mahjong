import './skin.css'
import './voltage.css'
import { strike } from './strike.js'
import { pincer } from './pincer.js'

function commentary({ event, players, dora, remaining, roundWind, handNumber, honba, win }, tileName) {
  const round = roundWind + '一二三四'[handNumber - 1] + '局' + (honba ? '　' + honba + '本場' : '')
  if (win) return players[win.winner].wind + '家、' + (win.kind === 'ron' ? 'ロン！' : 'ツモ！')
  if (!event) return round
  const { type, player, tile } = event
  const lead = players[player]?.wind + '家、'
  switch (type) {
    case 'deal': return round + '　開始！'
    case 'discard':
      if (remaining === 0) return lead + '最後の一打は' + tileName(tile)
      if (tile[1] === '0') return lead + 'ここで' + tileName(tile) + '切り！'
      return lead + tileName(tile) + (remaining <= 12 ? 'で勝負！' : 'を切った')
    case 'riichi': return lead + tileName(tile) + 'で立直！'
    case 'chi': return lead + 'チーで仕掛ける！'
    case 'pon': return lead + 'ポンで動いた！'
    case 'kan': return lead + 'カンを宣言！'
    case 'dora': return '新しいドラ表示牌は' + tileName(dora.at(-1))
    case 'drawGame': return '局終了'
    case 'end': return '対局終了'
    default: return round
  }
}

export default function stage({ layer, signal, subscribe, locate, tileName, claimWinLight, winOverlay }) {
  layer.style.containerType = 'size'
  layer.innerHTML = `<div class="voltage-hud">
      <div class="voltage-feed"><b>実況</b><span data-font="message"></span></div>
      <div class="voltage-meter"><i></i></div>
    </div>`
  const feed = layer.querySelector('.voltage-feed span')
  const meter = layer.querySelector('.voltage-meter')
  let seq, bolt, timer
  function clearStrike() {
    clearTimeout(timer)
    bolt?.remove()
    bolt = null
  }
  signal.addEventListener('abort', clearStrike, { once: true })
  window.addEventListener('resize', clearStrike, { signal })
  document.addEventListener('visibilitychange', clearStrike, { signal })
  subscribe(state => {
    const { event, remaining, resume, reducedMotion, win } = state
    meter.dataset.remaining = remaining
    meter.style.setProperty('--remaining', remaining / 70)
    meter.style.setProperty('--charge', remaining > 12 ? '#56fff1' : '#ff5377')
    if (event && seq === event.seq) return
    seq = event?.seq
    clearStrike()
    // A draw updates the meter, leaving the last public call on the air.
    // Resuming never replays a previous discard or strike.
    if (resume || event?.type !== 'draw' || !feed.textContent) {
      feed.textContent = commentary(resume ? { ...state, event: null, win: null } : state, tileName)
      feed.dataset.seq = seq
    }
    if (!win || reducedMotion || resume) return
    if (win.kind === 'tsumo') {
      if (win.winner !== 0 || win.tier < 1) return
      const overlay = winOverlay()
      if (!overlay) return
      pincer(overlay, win)
      claimWinLight()
      return
    }
    const target = locate('win', win.loser ?? win.winner)
    if (!target) return
    bolt = strike(layer, target, locate('seat', win.winner), win)
    if (!claimWinLight()) return clearStrike()
    timer = setTimeout(clearStrike, win.durationMs)
  })
}
