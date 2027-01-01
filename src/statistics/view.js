import { t, locale, number } from '../i18n/index.js'
import { displayNames, label, seatLabel } from '../replay/labels.js'
import './view.css'
import { roster, cast, availability, refreshRoster } from '../games/content.js'
import { game, gameId } from '../games/catalog.js'
import { notation } from '../games/current-notation.js'
import { startStatsExtension } from '../games/extensions.js'
import { LEVELS } from '../engine/scoring.js'
import { cpuFor, formatsFor } from '../games/formats.js'
import { escape, lengths, roundName } from '../table.js'
import { tile } from '../tiles.js'
import { yakuNamesFor } from '../guide.js'
import { select, summarize, me, mean, rate, win, lost, level, mangan } from './summary.js'
import { styleChart, trend } from './charts.js'
import { archive, parseBackup, serializeBackup, publicModeRecord } from './storage.js'

export const records = archive(gameId)
const archives = new Map()

export function recordsFor(modeId) {
  if (modeId === undefined) return records
  if (!game.modes?.some(mode=>mode.id === modeId)) throw Error('Unknown statistics mode')
  if (!archives.has(modeId)) archives.set(modeId,archive(gameId,modeId))
  return archives.get(modeId)
}

// Bind the destination before handing this API to a mode. A backup never
// selects its own destination, and modes cannot write live match records.
export function modeStatistics(modeId, signal) {
  if (modeId === undefined) throw Error('Missing statistics mode')
  const store = recordsFor(modeId)
  return Object.freeze({
    async read() {
      if (signal?.aborted) return false
      const {matches,temporary} = await store.read()
      return {matches:matches.map(m=>publicModeRecord(m,modeId)),temporary}
    },
    async exportBackup() {
      if (signal?.aborted) return false
      return serializeBackup((await store.read()).matches,gameId,modeId)
    },
    async importBackup(raw) {
      if (signal?.aborted) return false
      return store.merge(parseBackup(raw,gameId,roster,modeId),signal)
    },
  })
}

const tabs = ['総合成績','詳細成績','成績推移','役別記録','対局履歴']
const levels = {...LEVELS, legacy:'旧版'}
const n = v => v == null ? '—' : number(v)
const decimal = (v,p=1) => v == null ? '—' : v.toFixed(p)
const percent = v => v == null ? '—' : (v*100).toFixed(1)+'%'
const ratio = (list,fn) => percent(rate(list,fn))
const signed = v => (v>0?'+':'')+n(v)
const date = m => new Date(m.date).toLocaleString(locale,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
const text = (value, args) => escape(locale==='ja' ? notation.text(t(value,args)) : t(value,args))
// Old game records carry the canonical Japanese round, including imported
// backups. Translate a recognized round for display without touching the data.
function handTitle(hand) {
  const match = /^([東南西北])([一二三四])局$/.exec(hand.round)
  const round = match ? roundName({roundWind:match[1],handNumber:'一二三四'.indexOf(match[2])+1}) : hand.round
  return escape(round)+' '+label('{n}本場',{n:hand.honba})
}
const yaku = name => escape(notation.yaku(name))
const panel = (name,body,args) => `<section><h3>${text(name,args)}</h3>${body}</section>`
const rows = (data,label = text) => `<dl>${Object.entries(data).map(([name,value])=>`<div><dt>${label(name)}</dt><dd>${value}</dd></div>`).join('')}</dl>`
const highest = (items,fn) => items.reduce((best,item)=>Math.max(best,fn(item)), -Infinity)

function overview(s) {
  const bars = s.ranks.map((count,i)=>{
    const fraction = s.results.length ? count/s.results.length : null
    return `<div class="rank-bar"><b>${label('{n}位',{n:i+1})}</b><i><em style="width:${fraction*100}%"></em></i><span>${percent(fraction)}</span><small>${label('{n}戦',{n:count})}</small></div>`
  }).join('')
  return `<div class="stat-hero">${rows({'平均順位':decimal(s.avgRank,2),'平均得点':decimal(s.avgScore),'累計得点':signed(s.cumulative.at(-1))})}</div>
    <div class="stat-pair">${panel('順位分布',bars+rows({'連対率':ratio(s.results,p=>p.rank<=2),'ラス回避率':ratio(s.results,p=>p.rank<s.players),'飛び率':ratio(s.results,p=>p.score<0)}))}
    ${panel('打ち筋',styleChart(s,text))}</div>
    <div class="stat-four">${rows({'和了率':percent(s.winRate),'放銃率':percent(s.lossRate),'副露率':ratio(s.hands,h=>h.open),'立直率':ratio(s.hands,h=>h.riichi)})}</div>`
}

function details(s) {
  const {hands,wins,deals,ready,calls,draws,normal} = s
  const decision = list => ({'和了率':ratio(list,win),'放銃率':ratio(list,lost)})
  return `<div class="stat-pair">` + [
    panel('和了　{n}回',rows({'平均和了点':s.avgWin===null?'—':n(Math.round(s.avgWin)),'ツモ率':ratio(wins,w=>w.loser===null),'ロン率':ratio(wins,w=>w.loser!==null),'平均和了巡目':decimal(s.avgTurn),'満貫以上率':ratio(hands.filter(win),h=>mangan(h,s.players))}),{n:wins.length}),
    panel('収支・放銃',rows({'平均局収支':signed(Math.round(mean(hands,h=>h.delta))),'平均持ち点':n(Math.round(mean(s.results,p=>p.score))),'放銃回数':deals.length,'平均放銃点':s.avgLoss===null?'—':n(Math.round(s.avgLoss)),'責任払い':label('{n}回',{n:hands.filter(h=>h.wins.some(w=>w.yaku.some(y=>y.liable===0))).length})})),
    panel('立直　{n}局',rows({...decision(ready),'平均立直巡目':decimal(mean(ready,h=>h.riichi))}),{n:ready.length}),
    panel('副露　{n}局',rows({...decision(calls),'門前和了率':ratio(hands.filter(h=>!h.open),win)}),{n:calls.length}),
    panel('流局',rows({'荒牌流局率':ratio(hands,h=>h.draw==='流局'),'流局時聴牌率':ratio(draws,h=>h.tenpai),'途中流局':label('{n}局',{n:hands.filter(h=>h.draw && !['流局','流し満貫'].includes(h.draw)).length})})),
    panel('打点',rows({'平均翻数':decimal(mean(normal,w=>w.han),2),'平均ドラ枚数':decimal(s.avgDora,2),
      ...(s.players===3 && {'抜きドラのある和了':label('{n}回',{n:s.counts.get('抜きドラ')||0})}),'役満・数え役満':label('{n}回',{n:wins.filter(w=>w.yakuman||w.han>=13).length})}))
  ].join('')+'</div>'
}

function handTiles(code) {
  const parts = code.split(',').map(part=>Array.from(part.matchAll(/([mpsz])(\d[\d+=-]*)/g))
    .flatMap(([,suit,ranks])=>[...ranks.replace(/\D/g,'')].map(d=>suit+d)))
  const drawn = parts[0].pop()
  return `<div class="stat-tiles">${[...parts,[drawn]].map(group=>`<span>${group.filter(Boolean).map(t=>tile(t,{size:'mini'})).join('')}</span>`).join('')}</div>`
}

function trophy(m,h) {
  const w = win(h)
  return `<div class="trophy"><small>${date(m)}　${handTitle(h)}</small>
    <b>${label(w.loser===null?'ツモ':'ロン')}　${label('{n}点',{n:n(w.points)})}</b>${handTiles(w.code)}
    ${w.yaku.map(y=>yaku(y.name)).join('・')}</div>`
}

function collection(matches,s) {
  const available = yakuNamesFor(s.players===3)
  const won = matches.flatMap(m=>m.hands.filter(win).map(h=>[m,h])).reverse()
  const best = won.reduce((a,b)=>!a || win(b[1]).points>win(a[1]).points?b:a,null)
  const yaks = won.filter(([,h])=>win(h).yakuman || win(h).han>=13)
  return panel('自己記録',rows({'最高持ち点':s.results.length?n(highest(s.results,p=>p.score)):'—','連続トップ':label('{n}戦',{n:s.firstRun}),'連続連対':label('{n}戦',{n:s.pairRun})})+(best?'<h4>'+text('最高和了点')+'</h4>'+trophy(...best):''))+
    panel('役満の記録　{n}回',yaks.map(pair=>trophy(...pair)).join('')||'<small>'+text('役満・数え役満で和了すると、ここに牌姿が残ります。')+'</small>',{n:yaks.length})+
    panel('達成した役　{won} / {total}',
      '<div class="yaku-book">'+available.map(name=>{
        const count=s.counts.get(name)||0
        return `<div class="${count?'earned':''}">${yaku(name)}<b>${label('{n}回',{n:count})}</b><small>${name==='流し満貫'?'':percent(s.wins.length?count/s.wins.length:null)}</small></div>`
      }).join('')+'</div>',{won:available.filter(name=>s.counts.get(name)).length,total:available.length})
}

function historyRules(r) {
  if (r.sanma) return label('35,000点持ち 40,000点返し　ウマ +20・0・−20')+'<br>'+label('北抜きあり・ツモ損あり')
  return `${label('持ち／返し {pair} 千点　ウマ {uma}　延長基準 {target}点',{pair:r.points,uma:r.uma==='none'?t('なし'):r.uma,target:r.target})}<br>
      ${[['redFives','赤'],['openTanyao','喰いタン'],['ippatsu','一発'],['uraDora','裏ドラ'],['doubleRon','ダブロン'],['kiriage','切り上げ'],['bustEnd','飛び'],['agariYame','アガリ止め'],['tenpaiRenchan','聴牌連荘'],['extension','延長']].map(([key,label])=>text(label)+(r[key]?'○':'×')).join('　')}`
}

function history(matches,limit) {
  return matches.slice(-limit).reverse().map(m=>{
    const r=m.rules, p=me(m), names=displayNames(m)
    const parts = [lengths[r.length],r.sanma && t('三人打ち'),cpuFor(game,r.sanma).strengthSelection && t(levels[level(m)])]
    return `<details class="match-row"><summary><span>${date(m)}<small>${escape(parts.filter(Boolean).join('　'))}</small></span>
      <b>${label('{n}位',{n:p.rank})}</b><span>${label('{n}点',{n:n(p.score)})}</span><strong>${signed(p.points)}</strong></summary>
      <p>${historyRules(r)}</p>
      ${rows(Object.fromEntries(m.standings.map(q=>[t('{n}位',{n:q.rank})+'　'+names[q.id],label('{n}点',{n:n(q.score)})+'　'+signed(q.points)])),escape)}
      <h4>${text('局ごとの記録　／　あなたの増減')}</h4>
      ${m.hands.map(h=>`<div class="hand-log"><small>${handTitle(h)}　${escape(seatLabel(h.wind))} ${h.riichi?yaku('立直'):h.open?text('副露'):''}</small><b>${signed(h.delta)}</b>
      <div>${text(h.draw)}${h.tenpai?text('・聴牌'):''}${h.wins.map(w=>escape(names[w.winner])+' '+(w.loser===null?text('ツモ'):label('ロン（放銃 {name}）',{name:names[w.loser]}))+' '+label('{n}点',{n:n(w.points)})+'<br>'+w.yaku.map(y=>yaku(y.name)+(y.liable!=null?label('（包 {seat}）',{seat:names[y.liable]}):'')).join('・')).join('<br>')}</div>
      ${win(h)?handTiles(win(h).code):''}</div>`).join('')}</details>`
  }).join('')+(matches.length>limit?'<button data-more>'+text('さらに20戦を表示')+'</button>':'')
}

function filter(key,values) {
  return `<select data-filter="${key}" aria-label="${text(({players:'対局人数',format:'対局形式',strength:'強さ',opponent:'対戦相手',recent:'期間'})[key])}">${(Array.isArray(values)?values:Object.entries(values)).map(([k,v])=>`<option value="${escape(k)}">${escape(key==='opponent' && k ? v : t(v))}</option>`).join('')}</select>`
}

const help = `<details class="stat-help"><summary>${text('集計方法と指標の見方')}</summary>
<p>${text('終局した対局のみ。標準は東風戦＋半荘戦です。絞り込んだ後に直近の対局を選びます。対戦相手はその人と同卓したときのあなたの成績です。得点は各卓のオカ・ウマ込み。連対は2位以内、飛びは終了時に持ち点がマイナスの対局です。')}</p>
<p>${text('和了・放銃・副露・立直・荒牌流局率は途中流局を含む全配牌が分母。暗槓のみは門前。立直は成立時に数えます。ダブロンの放銃は1回、金額は本場を含めて合算。包だけの支払いは放銃に含めません。局収支は立直棒の出入りを含み、終局後の残供託は除きます。')}</p>
<p>${text('ツモ・ロン・満貫以上・各役の割合は自分の和了が分母。和了点は本場・供託を除きます。翻数とドラ枚数は役満を除外。順目は自分の打牌回数を基準に数えます。流局時聴牌は荒牌流局のみ。役牌は複数あっても1回、特殊待ちの役満は基本の役に含めます。流し満貫は流局扱いで別集計。牌姿は副露を含め右端に和了牌を表示します。')}</p>
<p>${text('打ち筋は目安です。外側ほど平均打点が高い（12,000点）、和了が早い（20→4巡）、放銃が少ない（30→0%）、和了が多い（40%）、門前が多い（100%）ことを示します。分母が0の項目は「—」です。')}</p></details>`

export async function mountStats(container, opponent, last, modeId, sanma) {
  const formats = formatsFor(game,modeId)
  const canChoose = formats.length > 1
  const defaultCount = formats.includes('yonma') ? '4' : '3'
  const store = recordsFor(modeId)
  const mode = game.modes?.find(m=>m.id === modeId)
  const scope = mode?.label ?? (game.modes?.length ? t('フリー対局') : '')
  const title = scope ? game.title + '　' + scope : game.title
  const source = t(mode ? '作品・モード' : scope ? '作品のフリー対局' : '作品')
  const host = document.createElement('div')
  container.replaceChildren(host)
  host.innerHTML = '<p>'+text('成績を読み込んでいます…')+'</p>'
  let data = await store.read()
  if (!host.isConnected || host.closest('dialog')?.open === false) return
  refreshRoster()
  const visible = cast.filter(p=>availability(p.id).visibility === 'visible')
  let tab=0, limit=20
  host.innerHTML = `<div class="stat-head"><b>${escape(title)}</b>${last?'<button data-cmd="last-result">'+text('前回の成績')+' ›</button>':''}</div>
    <nav>${tabs.map((name,i)=>`<button data-stat="${i}">${text(name)}</button>`).join('')}</nav>
    <div class="stat-filters">${canChoose ? filter('players',[['4','四人打ち'],['3','三人打ち']]) : ''}
    ${filter('format',{regular:'東風＋半荘',...lengths,'':'全形式'})}
    ${filter('strength',{'':'全レベル',...levels})}
    ${filter('opponent',[['','全対戦相手'],...visible.map(p=>[p.id,p.name])])}
    ${filter('recent',{0:'通算',10:t('直近{n}戦',{n:10}),50:t('直近{n}戦',{n:50}),100:t('直近{n}戦',{n:100})})}</div>
    <div class="stat-body"></div>
    ${formats.includes('sanma') ? '<p data-sanma-note hidden>'+text('三人打ちでは北抜きを副露に数えません。抜きドラは平均ドラ枚数に含めます。ツモの満貫は親8,000点・子6,000点です。')+'</p>' : ''}
    ${help}
    <details class="stat-help"><summary>${text('成績の保存・復元')}</summary>
    <p>${label('このブラウザに保存します。書き出しは絞り込みにかかわらず、この{source}の全対局が対象です。同じ{source}のファイルから未登録の対局だけを追加できます。',{source})}</p>
    <button data-export>${text('書き出す')}</button> <button data-import>${text('読み込む')}</button><input type="file" accept=".json" hidden>
    <div role="status"></div></details>`
  const find = q=>host.querySelector(q)
  const filters = [...host.querySelectorAll('select')]
  find('[data-filter=opponent]').value = opponent || ''
  const playerFilter = find('[data-filter=players]')
  const formatFilter = find('[data-filter=format]')
  function defaults() {
    if (playerFilter) {
      const latest = data.matches.reduce((a,m)=>!a || m.date>a.date ? m : a,null)
      playerFilter.value = (sanma ?? latest?.rules.sanma) ? '3' : '4'
    }
    if (opponent || !select(data.matches,{players:playerFilter?.value ?? defaultCount}).length) formatFilter.value = ''
  }
  defaults()
  const publish = startStatsExtension(host, {
    setFilter(key, value) {
      const input = filters.find(f => f.dataset.filter === key)
      if (!input || ![...input.options].some(o => o.value === value)) return false
      input.value = value
      input.onchange()
      return true
    },
    showTab(index) {
      if (!Number.isInteger(index) || !tabs[index]) return false
      tab = index
      render()
      return true
    },
    exportBackup() { find('[data-export]').click() },
  })
  function render() {
    const criteria=Object.fromEntries(filters.map(f=>[f.dataset.filter,f.value]))
    criteria.players ??= defaultCount
    const players=Number(criteria.players)
    const showStrength = cpuFor(game,players===3).strengthSelection
    find('[data-filter=strength]').hidden = !showStrength
    if (!showStrength) criteria.strength = ''
    const matches=select(data.matches,{...criteria,strengthSelection:showStrength})
    const s=summarize(matches,players)
    const total = data.matches.filter(m=>(m.rules.sanma===true)===(players===3)).length
    if (formats.includes('sanma')) find('[data-sanma-note]').hidden=players!==3
    host.querySelectorAll('[data-stat]').forEach((b,i)=>b.setAttribute('aria-pressed',i===tab))
    const note = data.temporary ? '<p>'+text('端末に保存できません。成績を書き出してください。')+'</p>' : ''
    const partial = matches.some(m=>m.partial)?'<p>'+text('旧版からの再開分は記録のある局だけを集計しています。')+'</p>':''
    const views=[()=>overview(s),()=>details(s),()=>panel('順位推移',trend(s.results.map(p=>p.rank),true,players))+panel('累計得点',trend(s.cumulative,false)),()=>collection(matches,s),()=>history(matches,limit)]
    find('.stat-body').innerHTML = note+`<p>${label('{matches}戦　{hands}局　／　全{total}戦',{matches:matches.length,hands:s.hands.length,total})}</p>`+partial+
      (matches.length ? views[tab]() : panel(tabs[tab],text(data.matches.length?'この条件の対局はありません。':'まだ記録がありません。対局を最後まで終えると、ここに成績が残ります。'))+(tab===0||tab===3?views[tab]() : ''))
    // Keep individual game records and the unfiltered backup private to the
    // shared controls. An extension receives only the selected aggregates.
    publish?.(Object.freeze({
      tab, title: tabs[tab], filters: Object.freeze(criteria),
      matches: matches.length, hands: s.hands.length, ranks: Object.freeze([...s.ranks]),
      avgRank: s.avgRank, avgScore: s.avgScore, winRate: s.winRate, lossRate: s.lossRate,
    }))
  }
  render()
  for (const f of filters) f.onchange=()=>{
    if (f===playerFilter) find('[data-filter=strength]').value=''
    if (f===playerFilter && formatFilter.value==='regular' &&
        !select(data.matches,{players:f.value}).length) formatFilter.value=''
    limit=20
    render()
  }
  host.onclick = e=>{
    const b=e.target.closest('button')
    if (!b) return
    if (b.hasAttribute('data-stat')) { tab=+b.dataset.stat; render() }
    if (b.hasAttribute('data-more')) { limit+=20; render() }
    if (b.hasAttribute('data-export')) {
      const blob=new Blob([serializeBackup(data.matches,gameId,modeId)],{type:'application/json'})
      const a=document.createElement('a')
      a.href=URL.createObjectURL(blob)
      a.download=gameId+(mode?'-'+mode.id:'')+'-stats-'+new Date().toISOString().slice(0,10)+'.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }
    if (b.hasAttribute('data-import')) find('input').click()
  }
  find('input').onchange=async e=>{
    const file=e.target.files[0]
    if (!file) return
    try {
      const matches=parseBackup(await file.text(),gameId,roster,modeId)
      const added=await store.merge(matches)
      const firstImport=!data.matches.length
      data=await store.read()
      if (firstImport) defaults()
      render()
      find('[role=status]').textContent=t('{n}戦を追加しました。',{n:added})
    } catch { find('[role=status]').textContent=t('読み込めません。この{source}の成績ファイルと空き容量を確認してください。',{source}) }
    e.target.value=''
  }
}
