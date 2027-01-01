import { t, locale } from '../i18n/index.js'
import { label, seatLabel, displayNames } from './labels.js'
import { cpuFor } from '../games/formats.js'
import { game } from '../games/catalog.js'
import { notation } from '../games/current-notation.js'
import { settings, region, registrations } from '../games/extensions.js'
import { snapshots, runExtension } from '../games/extension-host.js'
import { escape } from '../table.js'
import { mountEditor, goalYaku } from './editor.js'
import { wallPanel, practicePanel } from './wall-panel.js'
import { inspectWall, replacementCount } from './wall.js'
import { example } from './example.js'
import { checkpoint, composeMove, exportReplay, frames, goalText, importReplay, maxBytes, verdict } from './records.js'
import { authorForm, caption, eventTitle, localCast, projectedFrame, roundTitle, studyHTML } from './view.js'
import './room.css'

const opt = game.replay
const speeds = opt.speeds || [.5,1,2,4]
const button = (cmd,text,style='') => `<button data-r="${cmd}" class="${style}">${label(text)}</button>`
const header = (title,back='') => `<header class="bm-heading">${back}<h2>${escape(title)}</h2>${button('close','閉じる')}</header>`
const options = (list,value) => list.map((item,i)=>
  `<option value="${i}"${i===value?' selected':''}>${escape(item)}</option>`).join('')
const status = '<div role="status" class="bm-message"></div>'
const dateFormat = new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'})

function download(record, anonymous, paipu) {
  const blob = new Blob([exportReplay(record,{anonymous,paipu})],{type:'application/json'})
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = (paipu?'paipu':'base-mahjong')+'-'+Date.now()+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

// Each view owns playback, extension layers, listeners and any pending reads.
export function openRoom(config) {
  const {library,id,counts,onPlay,onTable,initial} = config
  const room = document.createElement('dialog')
  room.className='bm-room'
  room.dataset.density=opt.density || 'normal'
  room.setAttribute('aria-label',t('牌譜と局面'))
  document.body.append(room)
  const find = s => room.querySelector(s)
  let owner
  function reset() {
    owner?.abort()
    owner = new AbortController()
    room.replaceChildren()
    room.scrollTop=0
    return owner.signal
  }
  function close() {
    owner?.abort()
    room.close()
    room.remove()
  }
  room.oncancel = e => { e.preventDefault(); close() }
  function mount(html) {
    room.innerHTML=html
    if (!room.open) room.showModal()
    room.focus({preventScroll:true})
  }
  function message(text) {
    const node=find('.bm-message')
    if (node) node.textContent=t(text)
  }
  function edit(record,handIndex=0) {
    const signal = reset()
    mount('<div class="bm-workshop"></div>')
    const dispose = mountEditor(find('.bm-workshop'),{record,handIndex,counts,
      onOpen:next=>study({...next,gameId:game.id},{hand:0,event:1,seat:(next.firstDealer+next.hands[0].round.jushu)%next.names.length}),
      onBack:()=>record?study(record):list()})
    if (typeof dispose==='function') signal.addEventListener('abort',dispose)
  }

  async function list(target) {
    const signal=reset()
    mount(header(t('牌譜と局面'))+status+`<p>${label('読み込み中…')}</p>`)
    const {rows,temporary} = await library.read()
    if (signal.aborted) return
    const selected=target && rows.find(r=>r.id===target)
    if (selected) return study(selected.record)
    const saved = rows.map(({date,auto,record:r},i)=>`<li data-index="${i}">
      <button data-r="open"><small>${dateFormat.format(date)}　${label(auto?r.scenario?'練習':'対局':'保存')}${r.estimated?label('・推定あり'):''}</small>
      <b>${escape(caption(r))}</b>
      <span>${r.focus?escape(roundTitle(r.hands[r.focus.hand]))+' ・ '+label('{n}手順目',{n:r.focus.event}):label('{n}局',{n:r.hands.length})}　${displayNames(r).map(escape).join(' ／ ')}</span></button>
      ${button('remove','削除')}</li>`).join('')
    mount(header(t('牌譜と局面'))+`<div class="bm-library">
      <div class="bm-actions">${opt.editor!==false?button('new','局面を作る','bm-main'):''}
      ${opt.exchange!==false?button('import','ファイルを開く')+'<input type="file" accept=".json,application/json" hidden>':''}</div>
      ${status}
      <section class="bm-sample"><div><small>${label('練習問題')}</small><h3>${label('東単騎への一手')}</h3>
      <p>${label('一手ずつ進めたり、好きな席から打ち直したりできます。')}</p></div>
      ${counts.map(n=>`<button data-r="example" data-count="${n}">${label(n===3?'三人打ち':'四人打ち')}</button>`).join('')}</section>
      <h3>${label('この端末の記録')}</h3><p>${label('終了した対局と練習を各{limit}件まで自動保存します。自分で保存した局面は削除するまで残ります。',{limit:opt.limit??30})}</p>
      ${temporary?`<p>${label('端末に保存できない記録は、このページを閉じると消えます。')}</p>`:''}
      <ul>${saved || `<li>${label('まだ記録がありません。対局中のメニューからも局面を保存できます。')}</li>`}</ul>
      ${opt.exchange!==false?`<p>${label('ベース麻雀の牌譜と、電脳麻将の対応する四人打ち牌譜を読み込めます。JSON 形式で 2 MiB 以内、1ファイルに1対局です。')}</p>`:''}</div>`)
    if (target) message('指定の牌譜が見つかりませんでした。')
    const input=find('input[type=file]')
    if (input) input.onchange=async()=>{
      const file=input.files[0]
      if (!file) return
      input.value=''
      try {
        if (file.size>maxBytes) throw Error()
        const record=importReplay(await file.text(),counts)
        if (!signal.aborted) study(record)
      } catch {
        if (!signal.aborted) message('読み込めません。形式・容量・対局人数・ルール・手順を確認してください。')
      }
    }
    room.addEventListener('click',async e=>{
      const b=e.target.closest('[data-r]')
      if (!b) return
      const row=rows[b.closest('li')?.dataset.index]
      switch(b.dataset.r) {
        case 'close':return close()
        case 'new':return edit()
        case 'import':return input.click()
        case 'example':return study(example(+b.dataset.count))
        case 'open':return study(row.record)
        case 'remove':
          if (!window.confirm(t('この記録を削除しますか？'))) return
          if (!await library.remove(row.id)) return message('削除できませんでした。')
          if (!signal.aborted) list()
      }
    },{signal})
  }

  function study(record,focus=record.focus,writing=false) {
    const signal=reset()
    let hand=focus?.hand??0, seat=focus?.seat??0, steps=frames(record,hand)
    let index=focus?.event??0
    let speed=speeds.includes(1)?1:speeds[0], all=opt.reveal!==false && opt.defaultView==='all'
    let timer, board, inspector
    const frame=()=>steps[index]
    const bookmark=()=>({...record,focus:{hand,event:index,seat}})
    const cpu=cpuFor(game,!!record.rules.sanma)
    const spec=record.scenario || {title:t('練習局'),goal:'practice',points:8000,yaku:'立直'}
    const names = displayNames(record)
    const nextChoice=dir=>{
      for(let i=index+dir;steps[i];i+=dir) if (steps[i].choices[seat]) return i
    }
    const wallButton=opt.wall?button('wall','牌山'):''
    const tools=`<div class="bm-tools">
      <div class="bm-actions">
        <select data-hand aria-label="${label('局')}">${options(record.hands.map(roundTitle),hand)}</select>
        <select data-seat aria-label="${label('視点')}"></select>
        ${opt.reveal!==false?button('reveal','全員の手牌'):''}
        ${wallButton}${button('board','卓で見る')}
      </div>
      <div class="bm-play">
        ${button('prev','前へ')}${button('play','再生','bm-main')}${button('next','次へ')}
        <select aria-label="${label('再生速度')}" data-speed>${options(speeds.map(speed=>t('{speed}倍',{speed})),speeds.indexOf(speed))}</select>
        <input type="range" aria-label="${label('手順')}" data-step min="0" step="1">
        <select aria-label="${label('手順を選択')}" data-event></select>
      </div></div>`
    mount(header(caption(record),button('list','一覧'))+status+
      (record.estimated?`<p class="bm-warning">${label('推定あり　未公開の山・見送り・ルールを補っています。打ち直した先のツモは一例です。')}</p>`:'')+
      (opt.position==='bottom'?'':tools)+'<div class="bm-position"></div><div class="bm-panel"></div>'+
      (opt.position==='bottom'?tools:'')+`
      <div class="bm-practice">
        ${opt.takeover!==false?`<div class="bm-actions">
        <strong>${escape(goalText(record.scenario,notation))}</strong>
        ${button('before','前の選択')}${button('after','次の選択')}
        ${cpu.strengthSelection?`<label>CPU <select data-strength>${options(['入門','標準','強い'].map(key=>t(key)),['easy','normal','strong'].indexOf(record.rules.level ?? cpu.strength))}</select></label>`:''}
        ${button('branch','この席で打つ','bm-main')}</div><p class="bm-tip"></p>`:''}
        <div class="bm-actions">${button('save','この局面を保存')}
        ${opt.editor!==false?button('edit','配牌を編集'):''}
        </div>
      </div>
      ${opt.editor!==false?`<details ${writing?'open':''}><summary>${label('手順を編集')}</summary><div class="bm-write"></div></details>`:''}
      ${opt.editor!==false && opt.takeover!==false?`<details><summary>${label('この局面から練習問題を作る')}</summary>
      <p>${label('この局と選択中の手順・視点をコピーします。元の記録は変更しません。')}</p>
      <form class="bm-actions bm-task">
        <label>${label('問題名')} <input name="title" required maxlength="40" size="14" value="${escape(spec.title)}"></label>
        <select aria-label="${label('目標')}" name="goal">${options([t('自由練習'),notation.term('和了'),t('打点'),t('役')],['practice','win','points','yaku'].indexOf(spec.goal))}</select>
        <label data-target-points>${label('最低点')} <input type="number" name="points" step="100" min="100" max="999900" value="${spec.points}"></label>
        <select name="yaku" aria-label="${label('目標の役')}"></select><button type="submit">${label('問題を開く')}</button>
      </form></details>`:''}
      ${opt.exchange!==false?`<details><summary>${label('書き出し・共有')}</summary>
      <p>${label('全員の手牌と牌山を含みます。問題名などに個人情報がないか確認してください。')}</p>
      <div class="bm-actions"><label><input type="checkbox" checked data-private> ${label('名前を伏せる')}</label>
      ${button('download','牌譜を保存（JSON）')}${!record.rules.sanma?button('paipu','電脳麻将形式'):''}</div></details>`:''}`)
    const task=find('.bm-task')
    if (task) {
      const {goal,points,yaku}=task.elements
      for (const title of goalYaku(!!record.rules.sanma,spec.yaku)) yaku.add(new Option(notation.yaku(title),title,false,title===spec.yaku))
      goal.onchange=()=>{
        points.disabled=points.closest('label').hidden=goal.value!=='2'
        points.required=!points.disabled
        yaku.hidden=goal.value!=='3'
      }
      goal.onchange()
      task.onsubmit=e=>{
        e.preventDefault()
        const scenario={title:task.elements.namedItem('title').value.trim() || t('練習局'),
          goal:['practice','win','points','yaku'][+goal.value],points:points.disabled?8000:points.valueAsNumber,yaku:yaku.value}
        study({...record,scenario,hands:[record.hands[hand]],focus:{hand:0,event:index,seat}})
      }
    }
    const bar=document.createElement('div')
    bar.className='bm-review-bar'
    bar.tabIndex=-1
    bar.innerHTML=button('study','一覧表示')+'<small></small>'+button('prev','前へ')+button('play','再生')+button('next','次へ')+(opt.reveal!==false?button('reveal','全員'):'')+wallButton

    const feed=snapshots()
    function draw(controlsOnly=false) {
      const f=frame()
      const text=index+' / '+(steps.length-1)+'　'+eventTitle(f,seat,all)
      find('[data-step]').max=steps.length-1
      find('[data-step]').value=index
      find('[data-event]').value=index
      if (!controlsOnly) find('.bm-position').innerHTML=studyHTML(f,seat,all,names)
      for (const parent of [room,bar]) {
        parent.querySelector('[data-r=prev]').disabled=!index && !hand
        parent.querySelector('[data-r=next]').disabled=index===steps.length-1 && hand===record.hands.length-1
        parent.querySelector('[data-r=play]').textContent=t(timer?'停止':'再生')
        parent.querySelector('[data-r=reveal]')?.setAttribute('aria-pressed',String(all))
      }
      if (opt.takeover!==false) {
        find('[data-r=before]').disabled=nextChoice(-1)==null
        find('[data-r=after]').disabled=nextChoice(1)==null
        find('[data-r=branch]').disabled=!f.choices[seat]
        find('.bm-tip').textContent=t(f.choices[seat]?'この局だけを練習します。中断中の対局や成績には影響しません。':'視点を切り替えるか、この席の選択がある手順に移動してください。')
      }
      if (!controlsOnly && opt.editor!==false) find('.bm-write').innerHTML=authorForm(f)
      if (board) {
        bar.querySelector('small').textContent=text
        if (!controlsOnly) {
          const [view,last,open]=projectedFrame(f,seat,localCast(record,seat),all,names)
          view.replacements=replacementCount(steps,index)
          board.draw(view,last,open)
        }
      }
      const round=roundTitle(record.hands[hand])
      const wall=inspector && inspectWall({round:record.hands[hand].round,table:f.table,seat,steps,index,estimated:record.estimated})
      inspector?.update({snapshot:wall,table:f.table,names,text:round+'　'+text,index,max:steps.length-1,
        prev:!!(hand || index),next:index<steps.length-1 || hand<record.hands.length-1,playing:!!timer})
      feed.update(Object.freeze({hand,event:index,seat,all,title:text,round,...(wall && {wall}),
        scores:Object.freeze(f.table.players.map(p=>p.score)),hands:Object.freeze(f.racks.map(({tiles,drawn},i)=>
          all || i===seat ? Object.freeze(drawn?[...tiles,drawn]:[...tiles]) : null))}))
    }
    function menus() {
      find('[data-seat]').innerHTML=options(frame().table.players.map(p=>seatLabel(p.wind)+'　'+names[p.id]),seat)
      find('[data-event]').innerHTML=options(steps.map((f,i)=>i+'　'+eventTitle(f,seat,all)),index)
      find('[data-hand]').value=hand
    }
    function stop() {
      clearTimeout(timer)
      timer=null
    }
    function seek(h,i,playing=false) {
      if (!Number.isInteger(h) || !record.hands[h] || !Number.isInteger(i)) return
      const list=h===hand?steps:frames(record,h)
      if (!list[i]) return
      if (!playing) stop()
      const changed=h!==hand
      hand=h; steps=list; index=i
      if (changed) menus()
      draw()
    }
    function move(dir,playing=false) {
      if (steps[index+dir]) seek(hand,index+dir,playing)
      else if (record.hands[hand+dir]) seek(hand+dir,dir>0?0:frames(record,hand-1).length-1,playing)
      else {stop();draw()}
    }
    function play() {
      stop()
      if (!steps[index+1] && !record.hands[hand+1]) seek(0,0)
      const tick=()=>{
        timer=setTimeout(()=>{
          move(1,true)
          if (timer && (steps[index+1] || record.hands[hand+1])) tick()
          else if (timer) {stop();draw()}
        },(frame().table.result?1800:800)/speed)
      }
      tick()
      draw()
    }
    function boardMode() {
      room.close()
      board=onTable(bar)
    }
    function studyMode() {
      board?.stop()
      board=null
      if (!room.open) room.showModal()
      draw()
    }
    function inspect() {
      if (!opt.wall || inspector) return
      inspector=wallPanel({signal,board:!!board,layout:opt.wallLayout,panel:find('.bm-panel'),
        onClose() {
          inspector=null
          stop()
          draw(true)
        },
        playback(cmd,value) {
          if (cmd==='play' && !timer) return play()
          stop()
          if (cmd==='seek') return seek(hand,value)
          if (cmd==='prev' || cmd==='next') return move(cmd==='prev'?-1:1)
          if (cmd==='seat') { seat=value;menus() }
          draw()
        }})
      draw(true)
    }
    function branch() {
      if (opt.takeover===false || !frame().choices[seat]) return
      const resume=checkpoint(record,hand,frame(),seat)
      resume.lineup=localCast(record,seat)
      resume.gameId=game.id
      // Replay CPU commands up to the decision, then use the local work's
      // roster and policy registrations. A file cannot select a module.
      const strength=find('[data-strength]')
      if (strength) resume.rules.level=['easy','normal','strong'][+strength.value]
      resume.cpu=resume.lineup.slice(1).map(()=>strength?{strength:resume.rules.level}:null)
      const back=bookmark()
      close()
      onPlay(resume,{scenario:record.scenario??{title:t('打ち直し'),goal:'practice',points:8000,yaku:'立直'},
        inspect:opt.practiceWall ? (table,signal)=>practicePanel(resume.round,record.estimated,table,signal,opt.wallLayout) : null,
        estimated:record.estimated,verdict:r=>verdict(record.scenario,r,notation),back:()=>openRoom({...config,initial:back})})
    }
    async function click(e) {
      const b=e.target.closest('[data-r],[data-seat-view]')
      if (!b || b.disabled) return
      const playing=!!timer
      stop()
      if (b.hasAttribute('data-seat-view')) seat=+b.dataset.seatView
      switch(b.dataset.r) {
        case 'close':return close()
        case 'list':return list()
        case 'edit':return edit(bookmark(),hand)
        case 'play':return playing?draw():play()
        case 'prev':return move(-1)
        case 'next':return move(1)
        case 'before':return seek(hand,nextChoice(-1))
        case 'after':return seek(hand,nextChoice(1))
        case 'wall':return inspect()
        case 'board':boardMode();break
        case 'study':return studyMode()
        case 'reveal':all=!all;break
        case 'branch':return branch()
        case 'save':{
          const ok=await library.save(bookmark())
          if (signal.aborted) return
          message(ok?'局面を保存しました。':'このページを閉じるまでの一時保存です。')
          break
        }
        case 'download':case 'paipu':
          try { download(bookmark(),find('[data-private]').checked,b.dataset.r==='paipu') }
          catch { message('電脳麻将形式に書き出せるのは、すべての局が終了した四人打ちの牌譜です。') }
          break
        case 'add':{
          const next=composeMove(record,hand,frame(),[...room.querySelectorAll('[data-reply]')].map(s=>+s.value))
          return study(next,{hand:0,event:frames(next,0).length-1,seat},true)
        }
      }
      menus()
      draw()
    }
    signal.addEventListener('abort',()=>{stop();board?.stop()})
    for (const el of [room,bar]) el.addEventListener('click',click,{signal})
    room.addEventListener('input',e=>{
      if (e.target.matches('[data-step]')) seek(hand,+e.target.value)
    },{signal})
    room.addEventListener('change',e=>{
      const t=e.target
      if (t.matches('[data-seat]')) { stop();seat=+t.value;menus();draw() }
      if (t.matches('[data-hand]')) seek(+t.value,0)
      if (t.matches('[data-event]')) seek(hand,+t.value)
      if (t.matches('[data-speed]')) {speed=speeds[+t.value];if(timer) play()}
    },{signal})
    document.addEventListener('keydown',e=>{
      if (inspector) return
      if (board && e.key==='Escape') {e.preventDefault();stop();return studyMode()}
      if (e.target.closest('input,select,button,summary,[contenteditable]')) return
      if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
        e.preventDefault()
        move(e.key==='ArrowLeft'?-1:1)
      }
    },{signal})
    menus()
    if (opt.screen==='table' && !writing) boardMode()
    draw()
    for (const entry of registrations('replay.panel')) runExtension(entry,signal,(local,fail)=>{
      const layer=region(entry,local,true)
      find('.bm-panel').append(layer)
      return {context:{layer,settings:settings(),subscribe:feed.connect(local,fail),
        seek:(h,i)=>{if(!local.aborted && (h!==hand || i!==index)) seek(h,i)},
        play:s=>{if (!local.aborted && !timer && speeds.includes(s)) {
          speed=s;find('[data-speed]').value=speeds.indexOf(s);play()
        }},
        pause:()=>{if(!local.aborted && timer){stop();draw()}}}}
    })
  }
  if (initial) study(initial)
  else list(id)
}
