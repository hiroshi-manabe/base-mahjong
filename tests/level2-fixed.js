import { games, loadGame } from '../src/games/registry.js'

// The inner viewer owns the trial checkpoint. Resize its viewport without
// navigating either frame when the player switches between layout modes.
const stage = document.querySelector('main')
const trial = document.querySelector('#trial')
const status = document.querySelector('output')
const turn = document.querySelector('#turn')
const query = new URLSearchParams(location.search)
const controls = document.querySelectorAll('button[data-game], button[data-mode], button[data-orientation]')
const tables = {}
for (const button of document.querySelectorAll('button[data-game]')) {
  const id = button.dataset.game
  if (!games[id]) {
    status.textContent = 'framework モードで起動してください'
    throw Error('Missing study game: ' + id)
  }
  const { title, table } = await loadGame(id)
  tables[id] = table
  button.title = title
}
const game = Object.hasOwn(tables, query.get('game')) ? query.get('game') : 'slate'
const settings = { game, mode: tables[game].resolution ? 'fixed' : 'responsive', orientation: tables[game].orientation ?? 'auto' }
let turned = false

function fit() {
  const { clientWidth: w, clientHeight: h } = stage
  if (!w || !h) return
  const { game, mode, orientation } = settings
  const wide = orientation === 'auto' ? w > h : orientation === 'landscape'
  const mismatch = wide !== (w > h)
  if (!mismatch) turned = false
  // Respect the game's minimum viewport without changing the requested
  // aspect ratio on very short screens.
  const [x, y] = mismatch ? [h, w] : [w, h]
  const min = Math.max(1, 320 / x, 285 / y)
  const responsive = [Math.round(x * min) + Number(wide && x === y), Math.round(y * min)]
  const fixed = tables[game].resolution?.[wide ? 'landscape' : 'portrait']
  // A portrait override tests the same hand outside the author's chosen
  // orientation. Label the synthetic dimensions separately from the game.
  const [width, height] = mode === 'responsive' ? responsive : fixed ?? (wide ? [1024, 768] : [390, 844])
  const scale = Math.min(w / (turned ? height : width), h / (turned ? width : height))
  trial.style.width = width + 'px'
  trial.style.height = height + 'px'
  trial.style.setProperty('--scale', scale)
  trial.style.setProperty('--turn', (turned ? wide ? 90 : -90 : 0) + 'deg')
  status.textContent = (mode === 'responsive' ? '可変' : fixed ? '作品' : '試験') + ' ' + width + ' × ' + height + '　' + Math.round(scale * 100) + '%'
  turn.hidden = !mismatch
  turn.textContent = turned ? '回転を戻す' : '卓を90°回転'
}

const hint = document.querySelector('#hint')
let observer
trial.addEventListener('load', () => {
  observer?.disconnect()
  const felt = trial.contentDocument.querySelector('#game')?.contentDocument?.querySelector('#felt')
  if (!felt) return
  const show = () => {
    const perspective = felt.hasAttribute('data-perspective')
    const fallback = !perspective && tables[settings.game].projection === 'perspective'
    hint.textContent = perspective ? '遠近' : fallback ? '平行（退避）' : '平行'
    hint.title = fallback ? '遠近表示に必要な卓の幅が不足しているため平行表示に切り替えました' : '現在の卓の投影'
  }
  observer = new MutationObserver(show)
  observer.observe(felt, { attributes: true, attributeFilter: ['data-perspective'] })
  show()
})

function render(restart) {
  history.replaceState(null, '', '?' + new URLSearchParams(settings))
  document.body.dataset.theme = settings.game
  for (const b of controls) {
    const [key, value] = Object.entries(b.dataset)[0]
    b.setAttribute('aria-pressed', settings[key] === value)
  }
  fit()
  if (restart) trial.src = './level2.html?manual=1&scene=table&game=' + settings.game
}

for (const b of controls) {
  const [key, value] = Object.entries(b.dataset)[0]
  if (query.get(key) === value) settings[key] = value
  b.onclick = () => {
    if (settings[key] === value) return
    settings[key] = value
    render(key === 'game')
  }
}
turn.onclick = () => { turned = !turned; fit() }
document.querySelector('#replay').onclick = () => render(true)
// On narrow screens the turn button can wrap the toolbar. Apply its
// resulting size on the next frame, outside the observer delivery loop.
let scheduled
new ResizeObserver(() => {
  cancelAnimationFrame(scheduled)
  scheduled = requestAnimationFrame(fit)
}).observe(stage)
render(true)
