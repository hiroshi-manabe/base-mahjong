const $ = q => document.querySelector(q)
const {items,titles} = JSON.parse($('#data').textContent)
const names = {tenhou:'天鳳',mj:'セガNET麻雀 MJ',slate:'碧岸麻雀',voltage:'雷閃麻雀'}
const labels = {hub:'中央表示',tile:'手牌 1 枚',discard:'捨て牌 1 枚',own:'手前の手牌',far:'対面の手牌',left:'上家の手牌',right:'下家の手牌',rail:'操作帯',dora:'ドラ表示欄',indicator:'山の表示牌',result:'結果全体',points:'点棒移動',rank:'順位・四席',actions:'選択肢',effect:'主表示',target:'対象',meld:'副露',waits:'待ち表示',yaku:'役表示',controls:'再生操作',marker:'強調',portrait:'人物',band:'演出帯',winningHand:'和了形',banner:'役満の文字',effectFar:'対面の表示',targetFar:'対面の対象'}
for (const [k,v] of Object.entries({river:'河',wall:'山',meld:'副露',rank:'精算',name:'席札'})) {
  ;['手前','下家','対面','上家'].forEach((s,i)=>labels[k+i]=s+'の'+v)
}
const decisions = {
  table:['卓の配分','手牌と中央の寸法を指定し、河は27枚分を確保した上で割り当てる。','投影、表示方向、論理寸法、操作帯、点数の向き、山の配置。牌の形、光沢、自家の手牌の傾き、河の並べ方、打牌の高さと時間。','卓上の実況と点差照会。飛行中の速度曲線と牌に追随する追加描画。','手牌と操作欄に使う高さ、中央表示と河の配分。自家の手牌と副露は操作欄の幅を保つため別の視点を使う。','視点を自由に動かせる卓全体の3D描画。'],
  riichi:['発声と操作','立直の選択中と宣言後は別の場面。宣言表示の変更は操作の選択中には適用しない。','候補の並び、発声の基準位置と時間。','宣言者側の領域に作品の文字・帯を描く。','宣言前の先行表示と待ちの配置。','独自の入力手順や対局時間。'],
  pon:['発声者と副露','縮小率と持続時間を指定できる。発声者が異なるため、文字の画面座標は直接比較しない。','鳴き候補の優先順、発声者を基準にした位置、縮小と表示時間。','発声中の座席や対象牌を使った効果。','効果の間に副露を確定する時点。','捨て牌から手牌までの物理操作。'],
  kan:['選択から確定まで','四槓時の山の残数、表示牌5枚と四つの面子を同じ対局処理から確認できる。','槓候補、成立時の文字、山牌、表示牌。','槓宣言の効果と公開状態の購読。','槍槓や嶺上牌だけに対応する演出。','開門位置を含む物理的な牌山。'],
  ron:['和了牌と発声','卓上にロンを表示しながら対象牌を強調する。複数ロンの和了順と支払いは共通処理が決める。','宣言と効果の持続時間。','対象牌に合わせた発光と結果への遷移。','個別の強調時間と発声時間をずらす設定。','独自の勝敗判定や精算ルール。'],
  win:['手牌が動く時点','ツモの字が出る時点と、ツモ牌が強調される時点を揃えた。卓上への手牌の移動は行わない。','和了宣言の位置と長さ。','自家のツモ牌に合わせた一時的な描画。','和了時に拡大列から卓上へ手牌を移す処理。','指と牌の接触を伴う専用描画。'],
  yakuman:['導入と内訳','冒頭の強調と精算の構成は別に扱う。役の読み上げ終了後は確定した和了形や収支を渡す。','音声・画像、点数の配置。','役満の追加演出と和了明細の置換。','役の読み上げ中の配置変更。','専用の映像制作・人物アニメーション。'],
  draw:['倒牌の単位','対面の倒牌は一端から順に切り替わる資料と、一列を同時に倒す試作を比較する。','音声・牌の見た目。','各家の開示時に公開された席と対象範囲を通知。','1枚ごとに時間差を付ける倒牌。','対局中から手牌を公開する独自ルール。'],
  settlement:['増減の読み方','振込、包、供託と最終残高を分けて渡す。席順を保った点棒移動の外接枠には中央の余白も含む。','一覧または座席配置。','公開された収支・理由から各家の精算を描く。','精算の内訳ごとの時間配分。','通貨や大会独自の集計。'],
  score:['和了の内訳','役読み終了後の和了形、役、収支に作品固有の表示を適用した。','支払いの配置と背景。','和了明細の置換と共通の部品の再利用。','役読み途中のセル単位の入れ替え。','対局の意味を変える独自ルール。'],
  final:['順位と席順','碧岸は順位順、雷閃は座席を維持して順位を付ける。対局を終える操作は共通側が扱う。','一覧または座席配置。','確定順位と成績から最終画面を構成。','順位ごとの登場順。','外部ランキングや長期の育成。'],
}
let linkTimer
const state = {ref:'tenhou',scene:'table',n:0,mode:'shots',variant:'framework',focus:null,t:null}
let entry, trial, series, timer, loaded, generation = 0
const text = (q,s)=>$(q).textContent=s
const press = (q,v)=>$(q).querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.value===v))
const range = obj => obj.rangeMs ? obj.rangeMs.join('–')+' ms' : obj.durationMs ? obj.durationMs+' ms' : ''
const matches = () => items.filter(e=>e.ref===state.ref && e.scene===state.scene)
  .sort((a,b)=> Number(b.source.label.includes('COM戦'))-Number(a.source.label.includes('COM戦')))
const url = () => [state.ref,state.scene,state.n,state.mode,state.variant].join('/')
function stop() {
  generation++
  clearTimeout(timer)
  timer = undefined
  text('#play','▶ 同期再生')
}
function select() {
  stop()
  const choices = matches()
  if (!choices[state.n]) state.n=0
  entry=choices[state.n]
  const {source,scene,game,ref} = entry
  trial=entry.trial && state.variant==='trial' ? entry.trial : entry.framework
  series=source.frames && trial.frames ? source.frames : null
  state.focus=null
  state.t=null
  $('#sample').replaceChildren(...choices.map((e,i)=>new Option(e.source.label,i)))
  $('#sample').value=state.n
  $('#sampleLabel').hidden=choices.length<2
  $('#variant').hidden=!entry.trial
  $('#playLink').hidden=!trial.framework
  $('#playLink').href='http://127.0.0.1:5184/'+trial.path.replace('&manual=1','')
  $('#demo').href='http://127.0.0.1:5184/tests/level2-fixed.html?mode=fixed&orientation=landscape&game='+game
  $('#motionStudy').hidden=scene!=='table' || !trial.framework
  if(scene==='table' && trial.framework){
    text('#motionNote',game==='slate'
      ? '碧岸は通常の捨て牌をわずかに傾け、山の手前で打牌の経路を短くする。'
      : '雷閃は整列を指定し、打牌の軌道に沿って二つの円弧を描く。')
    $('#motionLink').href='http://127.0.0.1:5184/tests/level2.html?game='+game+'&scene=discard'
  }
  $('#link').href=source.url
  text('#counter',titles[scene]+'　/　資料 '+(state.n+1)+'・全'+choices.length+'件')
  text('#heading',source.label)
  text('#reference',names[ref])
  text('#trial',names[game])
  text('#srcSize',source.width+' × '+source.height)
  text('#dstSize',trial.width+' × '+trial.height)
  text('#detailA',(source.time ? source.time+'　':'')+(source.width<400 ? '低解像度のプレビュー' : source.platform.split(/[。・]/)[0]))
  text('#noteA',source.platform+'。'+source.note)
  text('#noteB',trial.note+' '+(trial.framework ? '拡張後の試作。資料に合わせた論理寸法で実行。' : '拡張前に保存した試作。対応範囲は拡張後を示す。'))
  const [point,info,...levels]=decisions[scene]
  text('#point',point)
  const width = (record,key) => Math.round(record.boxes[key][2])
  if(entry.kind==='table' && entry.trial) {
    const metric=key=>width(entry.trial,key)+' → '+width(entry.framework,key)+' px'
    text('#finding','自家の手牌は '+metric('tile')+'、河は '+metric('discard')+'。四席とも27枚分を先に確保する。')
  } else text('#finding',info)
  $('#levels').replaceChildren(...levels.map((value,i)=>{
    const d=document.createElement('div'),b=document.createElement('b')
    b.textContent=['レベル1','レベル2','残る課題','作品側で開発'][i]
    d.append(b,value)
    return d
  }))
  $('#transport').hidden=!series
  $('#contact').hidden = trial.atContact == null || !trial.frames?.some(f=>f.at<0) || trial.framework
  if(series) {
    $('#time').max=series.length-1
    $('#time').value=0
    text('#anchor',(scene==='draw'?'対面が倒れ始めた瞬間':'発声の文字が出た瞬間')+'を 0 ms とした。資料 '+range(source)+' ／ 試作の観測幅 約 '+range(trial)+(scene==='draw'?'（設定 265 ms）':'')+'。標本間の補間なし。左右の時刻は実測値。')
  }
  for (const q of ['#a','#b']) $(q).style.aspectRatio=source.width+'/'+source.height
  for(const [q,v] of Object.entries({'#games':ref,'#variant':state.variant,'#scenes':scene})) press(q,v)
  const nav=$('#scenes'), active=nav.querySelector('[aria-pressed=true]')
  if(active.offsetLeft+active.offsetWidth-nav.scrollLeft > nav.offsetLeft+nav.clientWidth ||
    active.offsetLeft-nav.scrollLeft < nav.offsetLeft) nav.scrollLeft=active.offsetLeft-nav.offsetLeft-14
  show()
  const preload = (series||[]).flatMap(f=>[f.image?.path,nearest(f.at).file]).filter(Boolean)
  loaded=Promise.all(preload.map(file=>{const img=new Image();img.src=file;return img.decode().catch(()=>{})}))
}
function nearest(at) {
  const candidates=trial.frames.filter(f=>f.at>=0)
  return candidates.reduce((a,b)=>Math.abs(a.at-at)<=Math.abs(b.at-at)?a:b)
}
const colors = {hub:'#e0bd70',own:'#e8edef',tile:'#fadb8b',discard:'#fadb8b',dora:'#87c8ab',result:'#284456',points:'#ab9be0',effect:'#ef9666',target:'#e9617f',rank:'#ab9be0',far:'#aebdce',left:'#aebdce',right:'#aebdce',rail:'#354958',controls:'#354958'}
function diagram(data, tone, outline, active) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 '+data.width+' '+data.height)
  const entries = Object.entries(data.boxes).sort(([,a],[,b])=>b[2]*b[3]-a[2]*a[3])
  for (const [k,box] of entries) {
    if(active && active!==k && outline) continue
    const rect = document.createElementNS(svg.namespaceURI,'rect')
    for(const [i,attr] of ['x','y','width','height'].entries()) rect.setAttribute(attr,box[i])
    const color=colors[k] || (k.startsWith('river') ? '#62c6c0' : k.startsWith('wall') ? '#ac8655' : '#718399')
    const selected=active===k
    rect.setAttribute('fill',outline?'none':color)
    rect.setAttribute('fill-opacity',active && !selected ? '.18' : '.82')
    rect.setAttribute('stroke',outline ? tone : selected?'white':'#0c1820')
    rect.setAttribute('stroke-width',selected?2.5:outline?1.3:.8)
    rect.setAttribute('vector-effect','non-scaling-stroke')
    if(outline && tone==='#ffc484')rect.setAttribute('stroke-dasharray','5 2')
    svg.append(rect)
  }
  return svg
}
function picture(q,data,ref,tone) {
  const pane=$(q)
  const pic=data.image?.path || data.file
  const renderPic=state.mode==='shots' && pic
  if(renderPic){
    const img=pane.querySelector('img') || new Image()
    img.style.width='100%'
    img.style.left=img.style.top='0'
    img.alt=ref?'参照した資料':'ブラウザで撮影した試作'
    img.onload=()=>{
      img.style.width=img.naturalWidth/data.width*100+'%'
      img.style.left=-(data.image?.x||0)/data.width*100+'%'
      img.style.top=-(data.image?.y||0)/data.height*100+'%'
    }
    img.onerror=()=>pane.replaceChildren(diagram(data,tone,false,state.focus))
    if(img.getAttribute('src')!==pic)img.src=pic
    else if(img.complete)img.onload()
    pane.replaceChildren(img)
    if(state.focus)pane.append(diagram(data,tone,true,state.focus))
  }else pane.replaceChildren(diagram(data,tone,false,state.focus))
}
const fmt = n => Math.round(n)
const signed = n => (fmt(n)>0?'+':'')+fmt(n)
function matrix(a,b) {
  const sx=a.width/b.width,sy=a.height/b.height
  const wh=(box,x=1,y=1)=>box?fmt(box[2]*x)+' × '+fmt(box[3]*y):'—'
  const rows = Object.keys(labels).filter(k=>a.boxes[k]||b.boxes[k]).map(k=>{
    const r=a.boxes[k],t=b.boxes[k]
    const delta = r && t && !['tile','discard'].includes(k) ? signed((t[0]+t[2]/2)*sx-r[0]-r[2]/2)+' / '+signed((t[1]+t[3]/2)*sy-r[1]-r[3]/2) : '—'
    const row = document.createElement('tr')
    row.dataset.part=k
    const btn=document.createElement('button')
    btn.textContent=labels[k]
    row.insertCell().append(btn)
    for(const cell of [wh(r),wh(t,sx,sy),delta]) row.insertCell().textContent=cell
    row.onclick=()=>{
      stop()
      state.focus=state.focus===k?null:k
      show()
      if(state.focus) $('.pair').scrollIntoView({block:'center'})
    }
    row.classList.toggle('focus',state.focus===k)
    return row
  })
  $('tbody').replaceChildren(...rows)
}
function show() {
  const {mode,t}=state
  const still=t==null
  const contact=t===-1
  const frame=still || contact ? null : series[t]
  const shot=still ? trial : contact ? trial.frames.filter(f=>f.at<0).reduce((a,b)=>Math.abs(a.at-trial.atContact/2)<Math.abs(b.at-trial.atContact/2)?a:b) : nearest(frame.at)
  const a=frame ? {...entry.source,...frame} : entry.source

  const b={...trial,...shot}
  text('#timeA',!frame ? (a.image?'資料':'計測図') : '+'+frame.at+' ms')
  text('#timeB',still ? (b.at!=null && entry.scene!=='draw'?'+'+b.at+' ms':'試作') : signed(shot.at)+' ms')
  if(frame){ $('#time').value=t; text('output',frame.at+' ms') }
  else {$('#time').value=0; text('output',contact?'和了牌':'静止画')}
  press('#mode',mode)
  picture('#a',a,true,'#7ce8cc')
  if(mode==='stack') $('#b').replaceChildren(diagram(a,'#7ce8cc',true,state.focus),diagram(b,'#ffc484',true,state.focus))
  else picture('#b',b,false,'#ffc484')
  if(mode==='stack')text('#detailB','実線は資料 ／ 破線は試作')
  else text('#detailB',contact ? '和了表示前の試作のみ。左は静止画' : trial.framework ? '拡張後　/　共通の作品設定・拡張 API' : '拡張前　/　試験用の描画処理')
  $('#focusBar').hidden=!state.focus
  if(state.focus)text('#return',labels[state.focus]+'　／　計測表に戻る ↓')
  matrix(a,b)
  // Coalesce rapid scene changes. WebKit limits history writes.
  clearTimeout(linkTimer)
  if(location.protocol!=='file:' && location.hash!=='#'+url())
    linkTimer = setTimeout(() => history.replaceState(null,'','#'+url()), 120)
}
for(const [scene,label] of Object.entries(titles)){
  const b=document.createElement('button')
  b.textContent=label
  b.value=scene
  $('#scenes').append(b)
}
function jump(patch) {
  Object.assign(state,{n:0},patch)
  select()
}
function buttons(q,fn) {
  $(q).onclick=e=>{if(e.target.matches('button'))fn(e.target.value)}
}
buttons('#games',ref=>jump({ref}))
buttons('#scenes',scene=>jump({scene}))
buttons('#variant',variant=>jump({variant,n:state.n}))
buttons('#mode',mode=>{state.mode=mode;show()})
$('#sample').onchange=e=>jump({n:Number(e.target.value)})
$('#return').onclick=()=>$('tr.focus')?.scrollIntoView({block:'center'})
$('#contact').onclick=()=>{stop();state.t=-1;state.focus=null;show()}
$('#clear').onclick=()=>{state.focus=null;show()}
function seek(index) {
  stop()
  state.t=index==null ? null : Math.max(0,Math.min(series.length-1,index))
  show()
}
$('#time').oninput=e=>seek(Number(e.target.value))
$('#prev').onclick=()=>seek((state.t??1)-1)
$('#next').onclick=()=>seek((state.t??-1)+1)
$('#reset').onclick=()=>seek(null)
$('#play').onclick=async()=>{
  if(timer)return stop()
  const current=entry
  const token=++generation
  await loaded
  if(entry!==current || token!==generation)return
  text('#play','Ⅱ 一時停止')
  if(state.t==null || state.t<0 || state.t===series.length-1)state.t=0
  const tick=()=>{
    show()
    if(state.t===series.length-1)return stop()
    const i=state.t
    timer=setTimeout(()=>{state.t++;tick()},(series[i+1].at-series[i].at)/Number($('#speed').value))
  }
  tick()
}
const [ref,scene,n,mode,variant]=location.hash.slice(1).split('/')
if(Object.hasOwn(names,ref) && items.some(e=>e.ref===ref && e.scene===scene)){
  Object.assign(state,{ref,scene,n:Number(n)||0})
  if(['shots','blocks','stack'].includes(mode))state.mode=mode
  if(variant==='trial')state.variant=variant
}
select()
