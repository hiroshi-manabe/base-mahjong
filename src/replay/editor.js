import { tile, tileName } from '../tiles.js'
import { escape } from '../table.js'
import { notation } from '../games/current-notation.js'
import { bonusTile } from '../dora.js'
import { yakuNamesFor } from '../guide.js'
import { balance, compose, draftDeal, remaining, windOf } from './composer.js'
import './editor.css'

const winds = ['東', '南', '西', '北']

const layout = `
<header>
  <button type="button" data-back>戻る</button>
  <h2>局面作成</h2>
  <button type="submit">この局を開く</button>
</header>
<p class="bm-notice" role="alert"></p>
<div class="bm-body">
  <section class="bm-deal">
    <div class="bm-line">
      <h3>配牌</h3>
      <select name="count" aria-label="人数"></select>
      <button type="button" data-undo>元に戻す</button>
    </div>
    <div class="bm-seats"></div>
    <div class="bm-rack"></div>
    <div class="bm-next">
      <div><h3>ツモ順 <small>親の第一ツモから順に</small></h3><div class="bm-draws"></div></div>
      <div><h3>表示牌</h3><div class="bm-indicator"></div></div>
    </div>
    <div class="bm-line bm-pick">
      <strong aria-live="polite"></strong>
      <button type="button" data-clear>1枚消す</button>
      <button type="button" data-row>列を消す</button>
    </div>
    <div class="bm-palette"></div>
    <p>枠を選んでから牌を押すと次の枠に進みます。数字は残り枚数です。空欄は局を開くときに自動で埋まります。</p>
    <p class="bm-source">元の配牌と牌山から一局分のコピーを作ります。打牌や鳴きの履歴は引き継ぎません。</p>
  </section>
  <section class="bm-options">
    <h3>練習の設定</h3>
    <label>タイトル<input name="title" maxlength="40" placeholder="練習局"></label>
    <div class="bm-fields">
      <label>目標<select name="goal">
        <option value="practice">自由練習</option><option value="win">${escape(notation.text('和了する'))}</option>
        <option value="points">得点を狙う</option><option value="yaku">役を作る</option>
      </select></label>
      <label>${escape(notation.text('和了点の下限'))}<input name="points" type="number" min="100" max="999900" step="100" inputmode="numeric" required></label>
      <label>${escape(notation.text('和了役'))}<select name="yaku"></select></label>
    </div>
    <h3>場の設定</h3>
    <div class="bm-fields bm-round">
      <label>場風<select name="zhuangfeng"></select></label>
      <label>局<select name="jushu"></select></label>
      <label>親<select name="dealer"></select></label>
    </div>
    <div class="bm-fields">
      <label>本場<input name="changbang" type="number" min="0" max="999" inputmode="numeric" required></label>
      <label>供託（本）<input name="lizhibang" type="number" min="0" max="999" inputmode="numeric" required></label>
    </div>
    <h3>持ち点 <small>100点単位</small></h3>
    <div class="bm-fields bm-scores"></div>
    <p class="bm-total" aria-live="polite"></p>
    <button type="button" data-balance></button>
  </section>
</div>`

function choices(select, values, current) {
  select.replaceChildren(...values.map(([value, label]) => new Option(label, value)))
  select.value = current
}

function control() {
  const button = document.createElement('button')
  button.type = 'button'
  return button
}

export function goalYaku(three, current) {
  // Nagashi is settled as a draw. The score sheet names each dragon.
  const yaku = yakuNamesFor(three).filter(y => y !== '流し満貫')
    .flatMap(y => y === '役牌' ? ['役牌 白', '役牌 發', '役牌 中'] : [y])
  return [...new Set([...yaku, current])]
}

export function mountEditor(root, { record, handIndex, counts = [4, 3], onOpen, onBack }) {
  const form = document.createElement('form')
  form.id = 'bm-compose'
  form.className = 'bm-editor'
  form.innerHTML = layout
  root.replaceChildren(form)
  const find = selector => form.querySelector(selector)
  const field = name => form.elements.namedItem(name)
  const notice = find('.bm-notice')
  const count = record?.names.length ?? (counts.includes(4) ? 4 : 3)
  const drafts = new Map([[count, draftDeal(count, record, handIndex)]])
  let draft, seat, group, slot
  const undo = []

  choices(field('count'), counts.map(n => [n, n === 3 ? '三人打ち' : '四人打ち']), count)
  field('count').disabled = counts.length === 1
  field('count').onchange = () => {
    const n = Number(field('count').value)
    if (!drafts.has(n)) drafts.set(n, draftDeal(n))
    show(drafts.get(n))
  }
  find('[data-back]').onclick = () => onBack()
  form.onsubmit = event => {
    event.preventDefault()
    try {
      onOpen(compose(draft))
    } catch (error) {
      notice.textContent = error.message
      notice.scrollIntoView({ block: 'nearest' })
    }
  }

  const slots = []
  function makeRow(container, row, length) {
    for (let i = 0; i < length; i++) {
      const button = control()
      button.dataset.slot = row === 'indicator' ? row : row + i
      button.onclick = () => select(row, i)
      slots.push({ button, row, i })
      find(container).append(button)
    }
  }
  makeRow('.bm-rack', 'hand', 13)
  makeRow('.bm-draws', 'draw', 12)
  makeRow('.bm-indicator', 'indicator', 1)

  function select(row, i) {
    group = row
    slot = i
    render()
  }
  const tiles = row => row === 'hand' ? draft.hands[seat] : row === 'draw' ? draft.draws : [draft.indicator]
  function change(code, entire = false) {
    const before = tiles(group).slice()
    undo.push({ seat, group, slot, before })
    if (group === 'indicator') draft.indicator = code
    else if (entire) tiles(group).fill(null)
    else tiles(group)[slot] = code
    if (entire) slot = 0
    else if (code && slot + 1 < before.length) slot++
    render()
  }
  find('[data-clear]').onclick = () => change(null)
  find('[data-row]').onclick = () => change(null, true)
  find('[data-undo]').onclick = () => {
    const last = undo.pop()
    if (!last) return
    seat = last.seat
    if (last.group === 'indicator') draft.indicator = last.before[0]
    else if (last.group === 'hand') draft.hands[seat] = last.before
    else draft.draws = last.before
    select(last.group, last.slot)
  }

  function render() {
    draft.names.forEach((name, id) => {
      const wind = winds[windOf(draft, id)]
      const button = find('[data-seat="' + id + '"]')
      button.setAttribute('aria-pressed', seat === id)
      button.firstChild.textContent = wind
      button.lastChild.textContent = draft.hands[id].filter(Boolean).length + '/13'
      field('score' + id).previousSibling.textContent = wind + '　' + name
    })
    for (const { button, row, i } of slots) {
      const code = tiles(row)[i]
      const selected = row === group && i === slot
      const label = row === 'indicator' ? notation.text('ドラ表示牌') : (row === 'hand' ? '配牌 ' : 'ツモ ') + (i + 1) + '枚目'
      const face = code ? tileName(code) : '空き'
      button.setAttribute('aria-pressed', selected)
      button.setAttribute('aria-label', label + '　' + face)
      if (code) button.innerHTML = tile(code, { size: 'mini' })
      else button.textContent = row === 'indicator' ? '＋' : i + 1
      if (selected) find('.bm-pick strong').textContent = label + (code ? '・' + face : '')
    }
    const indicator = find('[data-slot="indicator"]')
    indicator.title = draft.indicator ? notation.text('ドラは') + tileName(bonusTile(draft.indicator, draft.rules)) : notation.text('ドラ表示牌')
    const stock = remaining(draft)
    for (const button of form.querySelectorAll('[data-tile]')) {
      const code = button.dataset.tile
      const copies = stock.get(code)
      button.disabled = !copies
      button.lastChild.textContent = copies
      button.setAttribute('aria-label', tileName(code) + ' 残り' + copies + '枚')
    }
    find('[data-undo]').disabled = !undo.length
    find('[data-clear]').disabled = !tiles(group)[slot]
    find('[data-row]').disabled = group === 'indicator' || !tiles(group).some(Boolean)
  }

  function goalFields() {
    for (const key of ['points', 'yaku']) {
      const hide = draft.scenario.goal !== key
      field(key).disabled = hide
      field(key).parentElement.hidden = hide
    }
  }

  function scoreTotal() {
    const delta = balance(draft)
    const target = find('.bm-total')
    const button = find('[data-balance]')
    target.classList.toggle('bm-error', delta !== 0)
    target.textContent = !Number.isFinite(delta) ? '持ち点と供託を入力してください。'
      : delta ? Math.abs(delta).toLocaleString('ja-JP') + '点' + (delta > 0 ? '不足' : '超過')
        : '供託込みで ' + (draft.defen.reduce((a, b) => a + b) + draft.lizhibang * 1000).toLocaleString('ja-JP') + ' 点'
    button.hidden = !delta || !!(delta % 100) || draft.defen.at(-1) + delta < 0
    button.textContent = draft.names.at(-1) + 'の持ち点で調整'
  }
  find('[data-balance]').onclick = () => {
    const last = draft.names.length - 1
    field('score' + last).value = draft.defen[last] += balance(draft)
    scoreTotal()
    notice.textContent = ''
  }

  function show(value) {
    draft = value
    seat = 0
    undo.length = 0
    notice.textContent = ''
    find('.bm-source').hidden = !draft.original
    if (draft.estimated) find('.bm-source').textContent = '元の牌譜で確認できないツモは空欄です。指定した牌はコピー先のツモ順に反映します。打牌や鳴きの履歴は引き継ぎません。'
    const { names, scenario } = draft
    const three = names.length === 3
    choices(field('zhuangfeng'), names.map((_, i) => [i, winds[i]]), draft.zhuangfeng)
    choices(field('jushu'), names.map((_, i) => [i, (i + 1) + '局']), draft.jushu)
    choices(field('dealer'), names.map((name, i) => [i, name]), draft.dealer)
    choices(field('yaku'), goalYaku(three, scenario.yaku).map(y => [y, notation.yaku(y)]), scenario.yaku)
    for (const key of ['title', 'goal', 'points']) field(key).value = scenario[key]
    for (const key of ['changbang', 'lizhibang']) field(key).value = draft[key]
    find('.bm-seats').replaceChildren()
    find('.bm-scores').replaceChildren()
    names.forEach((name, id) => {
      const button = control()
      button.dataset.seat = id
      const label = document.createElement('span')
      label.textContent = name
      button.append(document.createElement('b'), label, document.createElement('small'))
      button.onclick = () => {
        seat = id
        select('hand', Math.max(0, draft.hands[id].indexOf(null)))
      }
      find('.bm-seats').append(button)
      const score = document.createElement('label')
      score.innerHTML = '<span></span><input type="number" step="100" inputmode="numeric" required>'
      const input = score.lastChild
      input.name = 'score' + id
      input.min = three ? 0 : -1000000
      input.max = 1000000
      input.value = draft.defen[id]
      find('.bm-scores').append(score)
    })
    const stock = remaining(draft)
    find('.bm-palette').replaceChildren()
    for (const suit of 'mpsz') {
      const strip = document.createElement('div')
      for (const rank of '1234567890') {
        const code = suit + rank
        if (!stock.has(code)) continue
        const button = control()
        button.dataset.tile = code
        button.innerHTML = tile(code, { size: 'mini' }) + '<small></small>'
        button.onclick = () => change(code)
        strip.append(button)
      }
      find('.bm-palette').append(strip)
    }
    goalFields()
    scoreTotal()
    select('hand', 0)
  }

  form.oninput = event => {
    notice.textContent = ''
    const { name, value, valueAsNumber } = event.target
    if (name === 'count') return
    if (name.startsWith('score')) draft.defen[Number(name.slice(5))] = valueAsNumber
    else if (['title', 'goal', 'yaku', 'points'].includes(name)) {
      draft.scenario[name] = name === 'points' ? valueAsNumber : value
      goalFields()
    } else {
      draft[name] = value === '' ? NaN : Number(value)
      if (name === 'dealer') render()
    }
    scoreTotal()
  }
  show(drafts.get(count))
}
