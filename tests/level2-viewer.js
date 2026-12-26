import { scenario } from './fixtures/game-scenes.mjs'
import { kanHand } from './fixtures/kan-hand.js'
import { games, loadGame } from '../src/games/registry.js'
import { playersFor } from '../src/games/players.js'

const $ = selector => document.querySelector(selector)
const works = [...document.querySelectorAll('[data-game]')]
const scenes = [...document.querySelectorAll('[data-scene]')]
const query = new URLSearchParams(location.search)
// Measurement runs use the complete viewport and trigger the decision
// after the observer is attached. The ordinary viewer still autoplays.
const manual = query.has('manual')
if (manual) document.body.classList.add('measure')
let game = works.find(b => b.dataset.game === query.get('game')) ?? works[0]
let scene = scenes.find(b => b.dataset.scene === query.get('scene')) ?? scenes[0]
const level = $('#level')
const theme = $('#theme')
const preset = $('#preset')
const playback = $('#playback')
for (const select of [preset, playback]) {
  select.value = query.get(select.id) ?? ''
  if (select.selectedIndex < 0) select.selectedIndex = 0
  select.onchange = render
}
const themes = new Map()
const fit = $('#fit')
const stage = $('#stage')
const sizes = {}
let fixed = !manual && query.get('fit') === '1'
for (const button of works) {
  const id = button.dataset.game
  if (!games[id]) continue
  const definition = await loadGame(id)
  sizes[id] = definition.table?.resolution?.landscape
  themes.set(id, definition.themes ?? [])
}

// The comparison toolbar lives outside the author's logical viewport.
// Fit the existing iframe so switching size never restarts a decision.
function resize() {
  const frame = stage.firstElementChild
  if (!frame) return
  const size = sizes[game.dataset.game]
  fit.setAttribute('aria-pressed', fixed)
  if (!fixed || !size) return frame.removeAttribute('style')
  const [width,height] = size
  const scale = Math.min(stage.clientWidth / width, stage.clientHeight / height)
  frame.style.cssText = `position:absolute;left:50%;top:50%;width:${width}px;height:${height}px;transform:translate(-50%,-50%) scale(${scale})`
}
new ResizeObserver(resize).observe(stage)
fit.onclick = () => {
  fixed = !fixed
  const params = new URLSearchParams(location.search)
  if (fixed) params.set('fit','1')
  else params.delete('fit')
  history.replaceState(null,'','?' + params)
  resize()
}
level.value = query.get('level') === '1' ? '1' : query.get('stock') === '1' ? 'stock' : '2'

for (const button of works) {
  const entry = games[button.dataset.game]
  if (entry) {
    button.querySelector('span').textContent = entry.label
    button.setAttribute('aria-label', entry.title)
    button.title = entry.title
  }
  button.onclick = () => { game = button; render() }
}
for (const button of scenes) {
  $('#compact').add(new Option(button.textContent, button.dataset.scene))
  button.onclick = () => { scene = button; render() }
}
$('#compact').onchange = event => scenes[event.target.selectedIndex].click()
theme.onchange = render
// An extension can own the contact light. A preset comparison always
// uses the shared renderer, and changing levels restores the work's choice.
if (preset.value) level.value = '1'
preset.onchange = () => {
  if (preset.value) level.value = '1'
  render()
}
level.onchange = () => { preset.value = ''; render() }
$('#replay').onclick = render
$('#retry').onclick = () => location.reload()

// Reconstruct the same turn with each game's own matching four-player lineup.
function trialData({ id, prefix }, name) {
  const data = new Map()
  if (name !== 'play' && name !== 'title') {
    const key = name === 'draw' ? 'last' : name === 'discard' ? 'table' : name
    const hand = name === 'kan' ? kanHand() : scenario('base', key)
    if (manual && query.has('next')) { hand.rules.length = 'east'; hand.round.maxHand = 3 }
    hand.version = 2
    hand.gameId = id
    hand.lineup = ['a', 'b', 'c', 'd']
    hand.names = hand.lineup.map((code, i) => i ? playersFor(id).find(player => player.id === code).name : 'あなた')
    hand.record = { id: 'lab-' + id + '-' + key, partial: false, hands: [] }
    data.set(prefix + 'checkpoint', JSON.stringify(hand))
  }
  const prefs = name === 'play' || name === 'title' ? {} : { confirm: false }
  if (playback.value === 'brief') prefs.concise = true
  if (playback.value === 'listen') Object.assign(prefs, { muted:false, effects:true, voice:true })
  if (theme.value) prefs.theme = theme.value
  data.set(prefix + 'prefs', JSON.stringify(prefs))
  return data
}

function performAction(doc, name) {
  if (name === 'riichi') {
    const declare = doc.querySelector('#rack [data-cmd="riichi"]')
    if (!declare) return false
    declare.click()
  }
  const label = { pon: 'ポン', ron: 'ロン', smallTsumo: 'ツモ', yakumanRon: 'ロン', declaration: 'ロン', chankan: 'ロン', win: 'ツモ', yakuman: 'ツモ' }[name]
  const button = label
    ? [...doc.querySelectorAll('#rack .call-btn[data-action]')].find(b => b.textContent === label)
    : doc.querySelector('#rack .drawn[data-action]')
  if (!button) return false
  button.click()
  return true
}

function render() {
  const id = game.dataset.game
  const name = scene.dataset.scene
  const params = new URLSearchParams({ game: id })
  if (theme.dataset.game !== id) {
    theme.dataset.game = id
    theme.replaceChildren(...(themes.get(id) ?? []).map(([key, label]) =>
      new Option(label, key, false, key === query.get('theme'))))
  }
  if (theme.selectedIndex > 0) params.set('theme', theme.value)
  if (fixed) params.set('fit','1')
  if (manual) params.set('manual', '1')
  for (const select of [preset, playback]) if (select.value) params.set(select.id, select.value)
  if (level.value === 'stock') params.set('stock', '1')
  if (level.value === '1') params.set('level', '1')
  history.replaceState(null, '', '?' + params + '&scene=' + name)
  document.body.dataset.theme = id
  for (const b of works) b.setAttribute('aria-pressed', b === game)
  for (const b of scenes) b.setAttribute('aria-pressed', b === scene)
  $('#compact').value = name
  $('#replay').title = name === 'play' ? '別の配牌で一局打つ' : '同じ局面をもう一度'
  const notice = $('#notice')
  notice.hidden = false
  $('#retry').hidden = true
  $('#status').textContent = scene.textContent + 'の準備中…'
  stage.replaceChildren()

  function fail(message) {
    stage.replaceChildren()
    notice.hidden = $('#retry').hidden = false
    $('#status').textContent = message
  }
  if (!games[id]) return fail('試遊には開発サーバーの framework モードが必要です。')

  const frame = document.createElement('iframe')
  frame.id = 'game'
  frame.title = games[id].title
  frame.allowFullscreen = true
  frame.allow = 'autoplay'
  frame.inert = true
  frame.level2Storage = trialData(games[id], name)
  frame.src = '/?' + params
  const timeout = setTimeout(() => {
    if (frame.isConnected && !notice.hidden) fail('局面を読み込めませんでした。')
  }, 15000)
  frame.addEventListener('game-load-error', () => {
    if (frame.isConnected) fail('対局を開始できませんでした。')
  }, { once: true })
  function reveal() {
    clearTimeout(timeout)
    notice.hidden = true
  }
  // Give the starting position a beat before pressing the game's own
  // controls. Never act against a newer scene or a hidden tab.
  function act() {
    if (!frame.isConnected) return
    if (document.hidden) return requestAnimationFrame(act)
    if (!performAction(frame.contentDocument, name)) return fail('指定の局面を再現できませんでした。')
    frame.inert = false
  }
  function waitForHand() {
    if (!frame.isConnected) return
    if (!frame.contentDocument.querySelector('#rack [data-action]')) return requestAnimationFrame(waitForHand)
    reveal()
    if (manual || name === 'table' || name === 'kan') frame.inert = false
    else if (playback.value === 'listen') {
      // The user gesture belongs to the game document on iOS. A click
      // dispatched from the toolbar alone cannot unlock the AudioContext.
      frame.inert = false
      const doc = frame.contentDocument
      const start = doc.createElement('button')
      start.type = 'button'
      start.className = 'listen-preview'
      start.textContent = '音付きで再生'
      start.style.cssText = 'position:fixed;z-index:10000;left:50%;top:44%;translate:-50% -50%;padding:14px 22px;color:white;background:#142333;border:2px solid #82e1f7;border-radius:8px'
      start.onclick = () => { start.remove(); frame.inert = true; setTimeout(act, 400) }
      doc.body.append(start)
    } else setTimeout(act, 550)
  }
  frame.addEventListener('game-ready', () => {
    const doc = frame.contentDocument
    if (name === 'play' || name === 'title') {
      if (name === 'play') {
        doc.querySelector('[data-cmd="choose"]').click()
        function start() {
          if (!frame.isConnected) return
          const single = doc.querySelector('[name="length"][value="single"]')
          if (!single) return requestAnimationFrame(start)
          single.click()
          doc.querySelector('[data-cmd="sit"]').click()
        }
        start()
      }
      reveal()
      frame.inert = false
    } else {
      const resume = doc.querySelector('[data-cmd="resume"]')
      if (!resume) return fail('試遊用の局面が見つかりません。')
      resume.click()
      requestAnimationFrame(waitForHand)
    }
  }, { once: true })
  stage.append(frame)
  resize()
}

render()
