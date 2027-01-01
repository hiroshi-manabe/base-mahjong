import { t, playerName } from '../i18n/index.js'
import { label as html, seatLabel } from './labels.js'
import { tile, tileName } from '../tiles.js'
import { game } from '../games/catalog.js'
import { notation } from '../games/current-notation.js'
import { escape } from '../table.js'
import { wallPairs } from '../games/wall.js'
import { inspectWall } from './wall.js'
import './wall-panel.css'

const face = code => code ? tile(code,{size:'mini'}) : `<span class="bm-unknown" role="img" aria-label="${html('不明')}">?</span>`
const wind = (table, id) => id == null ? '' : table.players[id].wind
const pressed = (el,on) => el.setAttribute('aria-pressed',String(on))

// Keep consumed and replenished slots in place so a seek never renumbers
// the rest of the wall. The dead wall below shows the replenished tiles
// in their new roles.
function sequence(wall, table, actual) {
  function cell(item, i) {
    const {status,tile:code,stack,recorded,projected,next,revealed} = item
    const spent = status==='drawn'
    const moved = status==='reserved'
    const id = spent || actual ? recorded : projected
    const owner = wind(table,id)
    const label = escape([t('{n}枚目',{n:i+1}),code?tileName(code):t('不明'),next?t('次の通常ツモ'):'',
      owner && seatLabel(owner),t(spent?'ツモ済み':moved?'王牌に補充':revealed?'表示中':'')].filter(Boolean).join('　'))
    return `<span class="bm-slot" data-status="${status}" title="${label}" aria-label="${label}" role="img"
      ${spent?'':'data-stack="'+stack+'"'}${next?' data-next':''}${revealed?' data-revealed':''}
      ${!spent && id===wall.seat?' data-own':''}>${face(code)}<small>${moved?html('補'):owner?html(owner):'·'}</small></span>`
  }
  const strip = (name,key) => !wall[key].length ? '' :
    `<div class="bm-strip" data-part="${key}"><span>${escape(notation.text(name))}</span>${wall[key].map(cell).join('')}</div>`
  return `<div class="bm-key"><b>${html('次の通常ツモ')}</b><b>${html('{wind}家のツモ',{wind:t(wind(table,wall.seat))})}</b><span>${html('薄色はツモ済み')}</span></div>
    <div class="bm-line" data-part="live">${wall.live.map(cell).join('')}</div>
    <div class="bm-dead"><div>${strip('嶺上牌','rinshan')}${strip('補充','reserve')}</div>
      <div>${strip('ドラ表示','dora')}${strip('裏表示','ura')}</div></div>
    <p>${html('王牌は14枚。表示中の牌に金線が付きます。')}${wall.replacements?html('「補」は王牌に移った位置です。'):''}</p>`
}

function counts(wall,table) {
  const totals = new Map(wall.counts.map(c=>[c.tile,c.count]))
  const suits = [['m','萬子'],['p','筒子'],['s','索子'],['z','字牌']]
  const unknown = totals.get(null)
  return `<p>${html(unknown
    ? '王牌を除く残り {n} 枚のうち不明 {unknown} 枚。数字は確認できた枚数、? は未確認です。'
    : '王牌を除く残り {n} 枚。赤五は別に数えます。',{n:wall.remaining,unknown})}</p>` +
    suits.map(([s,name])=>{
      const ranks = s==='z'?'1234567':s==='m' && table.players.length===3?'19':
        table.rules.redFives===false?'123456789':'1234506789'
      return `<div class="bm-stock"><strong>${html(name)}</strong><div>${[...ranks].map(r=>{
        const code=s+r, n=totals.get(code) || 0
        return `<span data-total="${n}">${face(code)}<b>${unknown ? n ? n+'+' : '?' : n}</b></span>`
      }).join('')}</div></div>`
    }).join('')
}

// A separate modal leaves the current table, scroll position and active
// decision mounted. A split view scales the whole table uniformly, without
// changing its layout inputs. The panel never writes to a game or a record.
export function wallPanel({signal,board=false,layout,playback,onClose,panel}) {
  const dialog = document.createElement('dialog')
  dialog.className='bm-wall'
  dialog.setAttribute('aria-label',t('牌山'))
  const button = (key,label) => `<button type="button" data-w="${key}">${html(label)}</button>`
  dialog.innerHTML=`<header><h2>${html('牌山')}</h2><strong></strong>
      ${board?button('split','卓と並べる'):''}${button('close','閉じる')}</header>
    <div class="bm-wall-nav">${button('sequence','ツモ順')}${button('counts','残り枚数')}
      ${playback?`<select aria-label="${html('牌山の視点')}" data-w="seat"></select>`:''}
      <select data-w="mode" aria-label="${html('ツモの割り当て')}"><option>${html('鳴きなしの予想')}</option>${playback?`<option>${html('牌譜の実際のツモ')}</option>`:''}</select>
    </div>
    ${playback?`<div class="bm-wall-seek">${button('prev','前へ')}${button('play','再生')}${button('next','次へ')}
       <input aria-label="${html('牌山の手順')}" data-w="seek" type="range" min="0" step="1"></div>`:''}
    <div class="bm-wall-content"><div class="bm-wall-note"></div><div class="bm-wall-tiles"></div></div>`
  // Keep the same extension nodes alive and visible while the inspector
  // is the topmost modal. Closing restores the panel to its original slot.
  const anchor = panel && document.createComment('replay.panel')
  if (panel) {
    panel.before(anchor)
    dialog.querySelector('.bm-wall-content').append(panel)
  }
  document.body.append(dialog)
  const find = key => dialog.querySelector('[data-w='+key+']')
  let current, marked, stock=false
  const mode=find('mode')
  const split=find('split')
  function arrange(on) {
    dialog.toggleAttribute('data-split',on)
    if (split) pressed(split,on)
  }
  arrange(board && layout==='split')
  const layer = board && document.querySelector('#table .tiles-wall')
  const pairs = layer ? wallPairs(layer, game.table?.wallOptions).pairs : []
  const mark = stack => {
    marked?.removeAttribute('data-inspecting')
    marked = pairs[stack]
    marked?.setAttribute('data-inspecting','')
  }
  function paint() {
    const {snapshot,table,text} = current
    mark(null)
    pressed(find('sequence'),!stock)
    pressed(find('counts'),stock)
    mode.hidden = stock || !playback || !!table.result
    dialog.querySelector('header strong').textContent=t('残り {n} 枚',{n:snapshot.remaining})
    const unknown = ['live','dora','ura','rinshan','reserve'].some(k=>snapshot[k].some(v=>v.tile==null))
    const note = !stock && !table.result ? t(mode.selectedIndex
      ? '以降のツモ先は記録のある分だけ表示します。' : table.players.length===3
        ? 'ここから鳴き・槓・北抜きがない場合の順番です。' : 'ここから鳴き・槓がない場合の順番です。') : ''
    dialog.querySelector('.bm-wall-note').textContent=[text,note,unknown?t('「?」は記録にない牌です。'):''].filter(Boolean).join('　')
    dialog.querySelector('.bm-wall-tiles').innerHTML=stock?counts(snapshot,table):sequence(snapshot,table,mode.selectedIndex===1)
  }
  function update(view) {
    const previous=current
    current=view
    if (playback) {
      const seat=find('seat')
      seat.replaceChildren(...view.table.players.map(p=>new Option(seatLabel(p.wind)+'　'+(view.names?.[p.id] ?? playerName(p)),p.id)))
      seat.value=view.snapshot.seat
      find('seek').max=view.max
      find('seek').value=view.index
      find('play').textContent=t(view.playing?'停止':'再生')
      find('prev').disabled=!view.prev
      find('next').disabled=!view.next
    }
    paint()
    if (!dialog.open) dialog.showModal()
    // Keep the active draw in sight on small screens when seeking. Do
    // not pull the user away from the dead wall at every playback tick.
    if (!stock && (!previous || !view.playing || previous.index!==view.index && !previous.playing)) {
      const target=dialog.querySelector('.bm-line [data-next]')
      if (target) target.scrollIntoView({block:'nearest'})
    }
  }
  function close() {
    signal.removeEventListener('abort',close)
    mark(null)
    if (panel) anchor.replaceWith(panel)
    dialog.close()
    dialog.remove()
    if (!signal.aborted) onClose?.()
  }
  signal.addEventListener('abort',close,{once:true})
  dialog.oncancel=e=>{ e.preventDefault();close() }
  dialog.onclick=e=>{
    if (panel?.contains(e.target)) return
    const cmd=e.target.closest('button')?.dataset.w
    if (!cmd) return
    if (cmd==='close') return close()
    if (cmd==='split') return arrange(!dialog.hasAttribute('data-split'))
    if (cmd==='sequence' || cmd==='counts') { stock=cmd==='counts';paint();return }
    if (['prev','play','next'].includes(cmd)) playback?.(cmd)
  }
  dialog.oninput=e=>{
    if (e.target===find('seek')) playback('seek',+e.target.value)
  }
  dialog.onchange=e=>{
    if (e.target===mode) paint()
    if (e.target===find('seat')) playback('seat',+e.target.value)
  }
  if (board) {
    const highlight=e=>mark(e.target.closest('.bm-slot')?.dataset.stack)
    dialog.onpointerover=highlight
    dialog.onpointerdown=highlight
    dialog.onpointerleave=e=>{ if (e.pointerType==='mouse') mark(null) }
  }
  return {update}
}

export function practicePanel(round,estimated,table,signal,layout) {
  const snapshot=inspectWall({round,estimated,table})
  const view=wallPanel({signal,board:true,layout})
  view.update({table,snapshot,text:t('練習')+'　'+seatLabel(wind(table,0))})
}
