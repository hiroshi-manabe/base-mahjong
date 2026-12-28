import {palette,state} from './model.mjs';
import {diagram,dimensions,escapeHtml as esc} from './diagram.mjs';

const $=id=>document.getElementById(id);
const {games,namedSubjects,sources,scenes,clips}=JSON.parse($('data').textContent);
const unique=values=>[...new Set(values)];
const group=code=>scenes.filter(s=>s.game===code);
const findGame=id=>games.find(g=>g.id===id);
const scenesFor=id=>scenes.filter(s=>s.source===id || s.mediaSource===id);
const order=(code,label=findGame(code).label)=>`<a href="#game-${code.toLowerCase()}">${esc(label)}</a>`;
const sourceLink=id=>`<a href="#${id.toLowerCase()}">${id}</a>`;
const noteLinks=list=>`<div class="links">${list.map(([name,url])=>`<a href="${esc(url)}">${esc(name)}</a>`).join('')}</div>`;
const sceneLinks=list=>list.length ? `<div class="links">${list.map(s=>`<a href="#${s.key}">${s.rate?'▶ ':''}${esc(s.label)}</a>`).join('')}</div>` : '';
const titles={games:'作品と特徴',sources:'資料と参照箇所',diagrams:'計測図'};
const motionHint='同じ役割をまとめて表示。図形数は牌の枚数と一致しない場合があります。';
let scene,mode='labels',frame=-1,run=0,selected=-1,view,tab,lastLegend;
let events,stepTimes,endTime;
const forFrame=i=>state(scene,i,clips);

function highlight(index) {
  selected=index;
  for (const b of $('legend').children) b.setAttribute('aria-pressed',b.value==index);
  $('graphic').innerHTML=diagram(scene,view,mode,selected);
}

function draw(i,force=false) {
  if (frame===i && !force) return;
  const data=scene.rate&&clips[scene.source];
  const unchanged=!force && data && data.keys[i]===data.keys[frame];
  frame=i;
  if (stepTimes) {
    $('position').value=Math.max(0,i);
    $('back').disabled=i<=0;
    $('step').disabled=i===stepTimes.length-1;
    $('clock').textContent=i<0?'比較用の静止画':scene.rate?
      'F'+(scene.first+i)+'　'+((i+scene.first)*scene.rate[1]/scene.rate[0]).toFixed(3)+' 秒':
      '+'+stepTimes[i]+' ms';
    for (const b of $('events').children) b.classList.toggle('on',Number(b.value)===i);
  }
  if (unchanged) return;
  const prev=selected>=0&&view?.labels[selected]?.text;
  view=forFrame(i);
  selected=prev ? view.labels.findIndex(s=>s.text===prev) : -1;
  $('graphic').innerHTML=diagram(scene,view,mode,selected);
  if (mode==='plain') return;
  const legend=view.labels.map(({role,text,box,count},idx)=>{
    const measure = mode==='outline'? `<span class="measure">${dimensions(box)}</span>` : '';
    return `<button value="${idx}" aria-pressed="${selected===idx}"><b style="--color:${palette[role][1]}">${idx+1}</b>`+
      `<span>${esc(text)}${measure}</span>${count?`<small>×${count}</small>`:''}</button>`;
  }).join('') || '<p>この標本に対象領域はありません。</p>';
  if (legend!==lastLegend) {
    $('legend').innerHTML=legend;
    lastLegend=legend;
  }
}

function stop() {
  cancelAnimationFrame(run);
  run=0;
  $('play').textContent='再生';
}

function play() {
  if (run) return stop();
  if (frame<0 || frame===stepTimes.length-1) draw(0);
  const speed=Number($('speed').value);
  const base=performance.now()-stepTimes[frame]/speed;
  function tick(now) {
    const t=(now-base)*speed;
    let next=frame;
    while (next+1<stepTimes.length && t>=stepTimes[next+1]) next++;
    draw(next);
    if (t>=endTime) return stop();
    run=requestAnimationFrame(tick);
  }
  $('play').textContent='停止';
  run=requestAnimationFrame(tick);
}

function setMode(next) {
  mode=next;
  for (const item of $('modes').children) item.setAttribute('aria-pressed',item.dataset.mode===mode);
  $('annotation').hidden=mode==='plain';
  $('units').textContent = mode==='outline' ? '左端 · 上端 · 幅 · 高さ（px）。同種の図形は最大の外接矩形を表示。' :
    scene.rate ? motionHint : '項目を選ぶと該当する範囲を強調します。';
  if (mode==='plain') selected=-1;
  draw(frame,true);
}

function showScene(current) {
  scene=current;
  selected=-1;
  const game=findGame(scene.game);
  const siblings=group(scene.game);
  $('switches').innerHTML=unique(scenes.map(s=>s.game)).map(code=>
    `<a class="chip" href="#${group(code)[0].key}" ${code===scene.game?'aria-current="page"':''}>${esc(findGame(code).label)}</a>`).join('');
  $('title').textContent=scene.label;
  $('select').innerHTML=siblings.map((s,i)=>
    `<option value="${s.key}" ${s===scene?'selected':''}>${i+1} / ${siblings.length}　${esc(s.label)}</option>`).join('');
  $('meta').innerHTML=[order(scene.game),esc(game.kind),sourceLink(scene.source),scene.mediaSource && sourceLink(scene.mediaSource),
    scene.time && esc(scene.time), scene.rate ? scene.length.toLocaleString('ja-JP')+' コマ':scene.frames?scene.frames.length+' 標本':'静止画']
    .filter(Boolean).map(s=>' <span>'+s+'</span>').join('');
  $('size').textContent=scene.size.join(' × ');
  $('note').textContent=scene.note;
  $('condition').textContent=[scene.platform,scene.rate && (scene.rate[0]/scene.rate[1]).toFixed(3)+' fps',
    scene.frames && '計測した時点で図を切り替えます。経過時間は各区間の開始からの相対値です。',
    !scene.rate && !scene.frames && 'この図は静止状態の記録です。'].filter(Boolean).join('　·　');
  $('related').innerHTML=`<h2>${order(game.id)}で調べたこと</h2><p>${esc(game.summary)}</p>`+noteLinks(game.links);
  stepTimes=null;
  if (scene.rate) {
    stepTimes=Array.from({length:scene.length},(_,i)=>i*1000*scene.rate[1]/scene.rate[0]);
    endTime=scene.length*1000*scene.rate[1]/scene.rate[0];
    events=scene.steps.map(([f,label])=>[f-scene.first,label]);
  } else if (scene.frames) {
    stepTimes=scene.frames.map(f=>f.at);
    endTime=stepTimes.at(-1);
    events=[[-1,'静止画'], ...stepTimes.map((t,i)=>[i,'+'+t+' ms'])];
  }
  $('transport').hidden=!stepTimes;
  if (stepTimes) {
    $('position').max=stepTimes.length-1;
    $('events').innerHTML=events.map(([i,label])=>`<button value="${i}">${esc(label)}</button>`).join('');
  }
  frame=scene.rate ? 0 : -1;
  $('legend').scrollTop=0;
  setMode(mode);
}

function gameCard(g,full=false) {
  const resources=sources.filter(r=>r.games.includes(g.id));
  const plates=group(g.id);
  let text=`<h3><a class="badge" href="#game-${g.id.toLowerCase()}">${esc(g.label)}</a>${esc(g.kind)}</h3><p>${esc(g.summary)}</p>`;
  if (full) {
    const links=[...g.links];
    if (g.original) links.unshift(['公式リポジトリ ↗',g.original]);
    if (g.turns) links.push(['関連する対話 '+g.turns+'件','../conversations/index.html#game-'+g.id.toLowerCase()]);
    text+=noteLinks(links);
    if (plates.length) text+='<section><h3>計測図</h3>'+sceneLinks(plates)+'</section>';
    const moreNotes=new Map();
    for (const r of resources) for (const [label,url] of r.links) {
      if (url.startsWith('notes/') && !links.some(([,slug])=>slug===url)) moreNotes.set(url,label);
    }
    if (moreNotes.size) text+='<section><h3>この作品を参照した他の調査</h3>'+
      noteLinks([...moreNotes].map(([url,label])=>[label,url]))+'</section>';
    if (resources.length) text+=`<section><h3>資料　${resources.length} 件</h3><div class="tags">`+
      resources.map(r=>`<a href="#${r.id.toLowerCase()}">${r.id}　${esc(r.label)}</a>`).join('')+'</div></section>';
  } else {
    text+=`<div class="links">${order(g.id,'調査と対話 →')}`+
      (plates.length?`<a href="#${plates[0].key}">計測図 ${plates.length}件</a>`:'')+
      (resources.length?`<span>資料 ${resources.length}件</span>`:'')+'</div>';
  }
  return '<article>'+text+'</article>';
}
function sourceCard(r,full=false) {
  const subject=r.games.map(g=>order(g)).join('・') || '共通';
  const plates=scenesFor(r.id);
  const links=r.links.filter(([name])=>name!=='計測図');
  if (r.original) links.unshift(['原資料を開く ↗',r.original]);
  return `<article><h3><a class="badge" href="#${r.id.toLowerCase()}">${r.id}</a>${esc(r.label)}</h3>${subject}`+
    (full ? sceneLinks(plates)+noteLinks(links) : `<div class="links">${plates.length ? `<a href="#${plates[0].key}">計測図</a>` : ''}`+
      `<a href="#${r.id.toLowerCase()}">参照箇所を見る →</a></div>`)+'</article>';
}

function renderList(limit=24) {
  const normalize=s=>s.normalize('NFKC').toLowerCase();
  const q=normalize($('search').value.trim());
  const code=q.match(/^(?:(?:ゲーム|game)\s*)?([a-z]{1,2})$/)?.[1];
  const listing=tab==='games'?games:sources;
  const matches=listing.filter(item=>{
    if (!q) return true;
    const subjects=item.games||[item.id];
    if (code) return subjects.includes(code.toUpperCase());
    if (subjects.some(id=>namedSubjects[id]?.some(label=>normalize(label).includes(q)))) return true;
    return normalize([item.id,item.label,item.kind,item.summary,...item.links.map(([title])=>title)].join(' ')).includes(q);
  });
  $('list').innerHTML=matches.slice(0,limit).map(item=>tab==='games'?gameCard(item):sourceCard(item)).join('');
  $('amount').textContent=`${matches.length} 件 / ${listing.length} 件`;
  if (!matches.length) $('list').textContent='一致する記録がありません。';
  if (limit<matches.length) {
    const button=document.createElement('button');
    button.textContent='さらに表示';
    button.id='more';
    button.onclick=()=>renderList(limit+48);
    $('list').append(button);
  }
}

function route() {
  stop();
  const key=location.hash.slice(1).toLowerCase();
  const game=games.find(g=>'game-'+g.id.toLowerCase()===key);
  const source=sources.find(r=>r.id.toLowerCase()===key);
  tab=game||key==='games'?'games':source||key==='sources'?'sources':'diagrams';
  const active=scenes.find(s=>s.key===key) || scenes.find(s=>s.source==='S444');
  for (const a of document.querySelectorAll('nav a:not(.brand)')) {
    if (a.hash==='#'+tab) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  $('directory').hidden=tab==='diagrams';
  $('atlas').hidden=tab!=='diagrams';
  if (tab==='diagrams') showScene(active);
  else {
    $('detail').innerHTML=game?gameCard(game,true):source?sourceCard(source,true):'';
    $('search').value='';
    $('listTitle').textContent=titles[tab];
    renderList();
  }
  document.title=(game?game.label:source?source.id:tab==='diagrams'?active.label:titles[tab])+' · ベース麻雀 比較資料室';
  window.scrollTo(0,0);
}

function go(delta) {
  const list=group(scene.game);
  location.hash=list[(list.indexOf(scene)+delta+list.length)%list.length].key;
}
function seek(index) { stop(); draw(Math.max(scene.rate?0:-1,Math.min(stepTimes.length-1,index))); }
$('select').onchange=e=>{location.hash=e.target.value;};
$('before').onclick=()=>go(-1);
$('after').onclick=()=>go(1);
$('modes').onclick=e=>{if (e.target.dataset.mode) setMode(e.target.dataset.mode);};
$('legend').onclick=e=>{
  const button=e.target.closest('button');
  if (!button) return;
  stop();
  highlight(+button.value===selected?-1:+button.value);
};
$('search').oninput=()=>renderList();
$('play').onclick=play;
$('events').onclick=e=>{if(e.target.tagName==='BUTTON') seek(+e.target.value);};
$('speed').onchange=()=>{if(run){stop(); play();}};
$('position').oninput=e=>seek(+e.target.value);
$('back').onclick=()=>seek(frame-1);
$('step').onclick=()=>seek(frame+1);
document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
window.addEventListener('hashchange',route);
route();
