// Both sides use the isolated study viewer, which owns its in-memory data.
// Only press the controls a player could press, once both tables are ready.
import { games, loadGame } from '../src/games/registry.js'

const $ = selector => document.querySelector(selector)
const params = new URLSearchParams(location.search)
const settings = { game: 'slate', level: 'both', scene: 'start' }
const auto = $('#auto')
auto.checked = !params.has('manual')
const controls = document.querySelectorAll('button[data-game], button[data-scene], button[data-level]')
for (const button of controls) {
  const [key, value] = Object.entries(button.dataset)[0]
  if (params.get(key) === value) settings[key] = value
  button.onclick = () => {
    settings[key] = value
    render()
  }
}
const dimensions = {}
for (const id of ['slate', 'voltage']) {
  if (games[id]) dimensions[id] = (await loadGame(id)).table.resolution.landscape
}

const routes = {
  start: ['タイトル → 卓選択 → 一局戦', 'title'],
  quick: ['タイトル → 一局戦', 'title'],
  ron: ['ロン → 精算 → 最終順位 → タイトル', 'ron'],
  win: ['ツモ → 精算 → 最終順位', 'win'],
  yakuman: ['役満 → 精算 → 最終順位 → 卓選択', 'yakuman'],
  draw: ['最終打牌 → 流局 → 精算 → 最終順位', 'draw'],
  next: ['ツモ → 精算 → 次局の配牌', 'win'],
  resume: ['卓上メニュー → タイトル → 対局再開', 'table'],
  menu: ['環境設定 → 卓選択 → 卓のルール → タイトル', 'title'],
}

const phases = {
  title:'タイトル', setup:'卓選択', start:'対局開始', resume:'再開', advance:'次へ',
  next:'次局', win:'和了', draw:'流局', final:'最終順位', back:'タイトル', reselect:'卓選択', menu:'メニュー',
}
const openings = { seats:'対局者', round:'局名', deal:'配牌' }

function label(doc) {
  const transition = doc.getElementsByClassName('game-transition')[0]
  if (transition) {
    const { transition: name, part } = transition.dataset
    return (phases[name] ?? name) + (part === 'out' ? ' ・ 暗転' : ' ・ 登場')
  }
  if (doc.querySelector('.transition-bridge')) return
  const dialog = doc.querySelector('#dialog[open]')
  if (dialog) {
    if (dialog.dataset.scoreView === 'final') return '最終順位'
    const show = dialog.querySelector('.score-scene')?.dataset.show
    if (show === 'reading') {
      const seat = dialog.querySelector('.draw-player[data-active]')
      if (seat) return seat.querySelector('h4 span').textContent + ' ' + seat.querySelector('[data-declaration]').textContent
      return dialog.dataset.scoreView === 'draw' ? '流局' : dialog.querySelector('[data-ink]')?.textContent
    }
    if (show === 'transfer') return '点棒移動'
    if (show === 'settled') return '精算'
    return dialog.getAttribute('aria-label')
  }
  if (doc.body.dataset.screen === 'title') return 'タイトル'
  if (doc.body.dataset.screen === 'select') return '卓選択'
  if (doc.body.dataset.screen !== 'table') return
  if (doc.querySelector('#table-loading:not([hidden])')) return '読み込み'
  const intro = doc.querySelector('#round-intro:not([hidden])')
  if (intro) {
    if (intro.hasAttribute('data-arriving')) return
    const count = doc.querySelector('#table').dataset.dealt
    if (count != null && intro.dataset.step === 'deal') return '配牌 ' + count + '枚'
    return openings[intro.dataset.step] ?? '開局'
  }
  return doc.querySelector('#table-fx .call-stroke')?.textContent || '対局'
}

// Record actual DOM changes, independent of the preset duration, voice
// length, loading cost or CPU speed. Keep recent history in manual play.
function observe(doc, pane, signal) {
  const history = pane.querySelector('ol')
  const current = pane.querySelector('output')
  const clock = pane.querySelector('time')
  history.addEventListener('scroll', () => history.classList.toggle('scrolled', history.scrollLeft > 0), { signal })
  let origin
  const record = () => {
    const name = label(doc)
    if (!name || name === current.textContent) return
    const now = performance.now()
    origin ??= now
    current.textContent = name
    const step = document.createElement('li')
    const stamp = document.createElement('time')
    clock.textContent = stamp.textContent = ((now - origin) / 1000).toFixed(3) + ' s'
    step.append(stamp, name)
    history.append(step)
    if (history.children.length > 64) history.firstElementChild.remove()
    history.scrollLeft = history.scrollWidth
  }
  const changes = new MutationObserver(record)
  changes.observe(doc.body, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['data-screen','hidden','data-part','data-step','data-dealt','open','data-show','data-active'],
  })
  signal.addEventListener('abort', () => changes.disconnect(), { once: true })
  record()
}

function mount(view, level) {
  const { game, scene } = settings
  const pane = $('#pane').content.firstElementChild.cloneNode(true)
  pane.dataset.level = level
  pane.querySelector('h2 b').textContent = 'L' + level
  pane.querySelector('h2 span').textContent = level === '1' ? '作品設定' : '作品設定 ＋ 拡張'
  pane.querySelector('ol').setAttribute('aria-label', 'L' + level + ' の経過時刻')
  pane.querySelector('output').textContent = '準備中'
  const [w, h] = dimensions[game]
  pane.style.setProperty('--ratio', w / h)
  const stage = pane.querySelector('.stage')
  const frame = document.createElement('iframe')
  frame.width = w
  frame.height = h
  frame.title = games[game].title + ' L' + level
  const query = new URLSearchParams({ game, level, scene: routes[scene][1], manual: 1 })
  if (scene === 'next') query.set('next', '1')
  frame.src = './level2.html?' + query
  stage.append(frame)
  $('#comparison').append(pane)
  const resize = () => { frame.style.transform = 'scale(' + stage.getBoundingClientRect().width / w + ')' }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  view.signal.addEventListener('abort', () => observer.disconnect(), { once: true })
  resize()
  return { frame, pane }
}

function updateURL() {
  const query = new URLSearchParams(settings)
  if (!auto.checked) query.set('manual', '1')
  history.replaceState(null, '', '?' + query)
}

let session
function manual() {
  if (auto.checked) {
    auto.checked = false
    updateURL()
  }
  session.automatic = false
  $('#status').textContent = '手動操作'
}

// Check the visible dialog, not a stale button left in a closed dialog.
// Re-query after the preview pause in case a result replaced its contents.
function play(view, scene, panes) {
  const setup = '#foyer [data-cmd="choose"]'
  const close = '#dialog[open] [data-cmd="close"]'
  const back = '#foyer [data-cmd="title"]'
  const next = '#dialog[open] [data-show="settled"] .score-controls [data-action]'
  const last = '#dialog[open][data-score-view="final"] .score-controls '
  const hand = '#rack [data-action]'
  const steps = {
    start: [setup, '#foyer input[name="length"][value="single"]', '#foyer [data-cmd="sit"]'],
    quick: ['#foyer [data-cmd="quick"]'],
    menu: ['#foyer [data-cmd="settings"]', close, setup, '#foyer [data-cmd="custom-rules"]', close, back],
    resume: ['#game-rail [data-cmd="table-menu"]', '#dialog[open] [data-cmd="title"]', '#foyer [data-cmd="resume"]'],
    draw: ['#rack .drawn[data-action]', next],
  }[scene] ?? ['#rack .call-btn.win[data-action]', next]
  if (scene === 'ron') steps.push(last + '[data-cmd="title"]')
  if (scene === 'yakuman') steps.push(last + '[data-cmd="choose"]')
  const end = {
    start: hand, quick: hand, next: hand, menu: setup, resume: hand, ron: setup, yakuman: back,
  }[scene] ?? last + '[data-cmd="choose"]'
  // While the game frame is still inert, touches land on its parent.
  // Stop automatic operation there too, before the first button is ready.
  function takeOver(event) {
    if (event.isTrusted && view.automatic) manual()
  }
  function listen(doc) {
    for (const type of ['pointerdown', 'keydown', 'touchstart'])
      doc.addEventListener(type, takeOver, { capture:true, passive:true, signal:view.signal })
  }
  let deadline = performance.now() + 20000
  let ready
  function tick(now) {
    if (view.signal.aborted) return
    if (document.hidden) {
      ready = null
      deadline = now + 20000
      return requestAnimationFrame(tick)
    }
    const controls = panes.map(slot => {
      const viewer = slot.frame.contentDocument
      if (viewer && slot.viewer !== viewer) {
        slot.viewer = viewer
        listen(viewer)
      }
      const frame = viewer?.querySelector('#game')
      const doc = frame?.contentDocument
      if (!doc?.body?.dataset.screen) return
      if (doc !== slot.doc) {
        slot.doc = doc
        observe(doc, slot.pane, view.signal)
        listen(doc)
      }
      if (frame.inert || !doc.getElementById('round-intro')?.hidden || !doc.getElementById('table-loading')?.hidden
        || doc.getElementsByClassName('game-transition').length) return
      const target = doc.querySelector(steps[0] ?? end)
      if (!target || target.disabled || target.closest('[inert], [hidden]')) return
      return target
    })
    if (!view.automatic && panes.every(pane => pane.doc)) return
    if (now > deadline) {
      view.automatic = false
      $('#status').textContent = '操作を中止しました。手動で続けられます。'
      return
    }
    if (controls.every(Boolean)) {
      if (!steps.length) {
        view.automatic = false
        $('#status').textContent = '自動操作完了　そのまま遊べます'
        return
      }
      ready ??= now
      if (now - ready >= (steps[0].startsWith('#dialog') ? 1200 : 750)) {
        for (const target of controls) target.click()
        steps.shift()
        ready = null
        deadline = now + 20000
      }
    } else ready = null
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

function render() {
  session?.abort()
  session = new AbortController()
  session.automatic = auto.checked
  updateURL()
  document.body.dataset.game = settings.game
  for (const button of controls) {
    const [key, value] = Object.entries(button.dataset)[0]
    button.setAttribute('aria-pressed', settings[key] === value)
  }
  $('#comparison').replaceChildren()
  $('#route').textContent = routes[settings.scene][0]
  $('#random').hidden = settings.level !== 'both' || !['start', 'quick', 'next'].includes(settings.scene)
  if (!dimensions[settings.game]) {
    $('#status').textContent = 'framework モードで起動してください'
    return
  }
  $('#status').textContent = auto.checked ? '自動操作中' : '手動操作'
  const levels = settings.level === 'both' ? ['1', '2'] : [settings.level]
  play(session, settings.scene, levels.map(level => mount(session, level)))
}

auto.onchange = () => {
  if (auto.checked) render()
  else {
    updateURL()
    manual()
  }
}
$('#replay').onclick = render
render()
