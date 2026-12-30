import { game } from '../games/catalog.js'
import { notation } from '../games/current-notation.js'
import { validSeats, drawSeats } from '../games/content.js'
import { escape, lengths, meldHTML } from '../table.js'
import { tile, tileName } from '../tiles.js'
import { bonusTiles } from '../dora.js'

export const caption = record =>
  record.scenario?.title || (record.rules.sanma?'三人打ち':'四人打ち')+'　'+lengths[record.rules.length]
export const roundTitle = ({round:r}) => '東南西北'[r.zhuangfeng]+'一二三四'[r.jushu]+'局　'+r.changbang+'本場'
const names = {deal:'配牌',draw:'ツモ',discard:'打牌',riichi:'立直',pon:'ポン',chi:'チー',
  kan:'カン',dora:'ドラ表示',nuki:'北抜き',drawGame:'流局',tsumo:'ツモ和了',ron:'ロン'}
function eventCaption({table:t,racks},seat,all) {
  const {type,player,tile} = t.event
  const who = t.players[player]
  const code = type==='draw' ? (all || player===seat) && racks[player].drawn : tile
  const direct = type==='discard' && who.discards.at(-1)?.tsumogiri
  return (who ? who.wind+'家　':'')+(direct?'ツモ切り':t.result?.title || names[type] || '対局')+(code?' '+tileName(code):'')
}
export const eventTitle = (frame,seat,all) => notation.text(eventCaption(frame,seat,all))

const faces = (codes,bonuses) => codes.map(c=>tile(c,{size:'mini',bonuses})).join('')
const points = n => (n>0?'+':'')+n.toLocaleString('ja-JP')
export function studyHTML(frame,seat,all) {
  const {table:t,racks} = frame
  const bonuses = bonusTiles(t)
  const seatHTML = p => {
    const rack = racks[p.id]
    const visible = all || p.id===seat
    const latest = ['discard','riichi'].includes(t.event.type) && t.event.player===p.id
    const river = p.discards.map((d,i)=>tile(d.tile,{size:'mini',bonuses,called:d.called,
      sideways:d.riichi,classes:latest && i===p.discards.length-1 ? 'bm-now' : ''})).join('')
    const melds = p.melds.map(m=>meldHTML(m,p.id,'mini',{bonuses})).join('')
    const score = t.result?.deltas[p.id]
    const called = p.melds.reduce((a,m)=>a+m.tiles.length,0)
    const width = Math.max(15,rack.tiles.length+1+called+p.melds.length*.9)
    return `<article class="bm-seat" data-player="${p.id}"${t.event.player===p.id?' data-active':''}>
      <div class="bm-score"><button data-seat-view="${p.id}" aria-pressed="${seat===p.id}"><b>${p.wind}</b> ${escape(p.name)}</button>
      ${p.riichi?'<strong>'+escape(notation.yaku('立直'))+'</strong>':''}${p.north?'<strong>北 × '+p.north+'</strong>':''}
      <span>${p.score.toLocaleString('ja-JP')}</span>${score?'<em>'+points(score)+'</em>':''}</div>
      <div class="bm-hand" style="--across:${width}">${faces(rack.tiles.map(v=>visible?v:'_'), bonuses)}
      ${rack.drawn?'<span class="bm-draw">'+faces([visible?rack.drawn:'_'], bonuses)+'</span>':''}${melds}</div>
      <div class="bm-river">${river || '<small>捨て牌なし</small>'}</div></article>`
  }
  const ordered = [...t.players.slice(seat),...t.players.slice(0,seat)]
  const result = t.result
  const details = !result ? '' : result.kind==='draw' ?
    `<div class="bm-outcome">${escape(notation.text(result.title))}　${result.revealed.map(p=>t.players[p.id].wind+'家').join('・')}${result.title==='流局' && result.revealed.length?' テンパイ':''}</div>` :
    `<div class="bm-outcome"><b>${t.players[result.winner].wind}家　${result.title}　${result.points.toLocaleString('ja-JP')}点</b>
     ${result.yaku.map(y=>escape(notation.yaku(y.name))+(y.liable!=null?'（包 '+t.players[y.liable].wind+'家）':'')).join('・')}
     <div>${faces(result.hand,bonuses)}${result.melds.map(m=>meldHTML(m,result.winner)).join('')}</div></div>`
  return `<div class="bm-facts"><span>残り <b>${t.remaining}</b> 枚</span>供託 ${t.riichiSticks}本
    <span>表示牌　${faces(t.dora)}</span>${result?.uraDora?.length?'<span>裏　'+faces(result.uraDora)+'</span>':''}</div>
    ${details}<div class="bm-seats-grid">${ordered.map(seatHTML).join('')}</div>`
}

// The recorded player is not necessarily an eligible CPU (a personal avatar,
// a locked character, or from another work). Resolve roles in the current game.
export function localCast(record, seat) {
  const n = record.names.length
  const original = record.gameId===game.id && record.lineup
  const rotated = Array.from({length:n},(_,i)=>original?.[(seat+i)%n] ?? null)
  return drawSeats(validSeats(rotated,n),()=>0)
}

export function projectedFrame(frame,seat,lineup,all) {
  const {table:t,racks} = frame
  const count = racks.length
  const rotate = id => id==null ? id : (id+count-seat)%count
  const players = t.players.map((_,id)=>{
    const p = t.players[(id+seat)%count]
    return {...p,id,characterId:lineup[id],melds:p.melds.map(m=>({...m,from:rotate(m.from)}))}
  })
  const hand = racks[seat]
  const event = {...t.event,player:rotate(t.event.player)}
  if (event.type==='draw') event.tile=hand.drawn
  const view = {...t,players,event,turn:rotate(t.turn),hand:hand.tiles,drawn:hand.drawn,
    pending:t.pending && {...t.pending,player:rotate(t.pending.player)},actions:[],result:null,
    legacyCPU:true,furiten:false,waits:[],waitPreview:null,shanten:0,presenting:eventCaption(frame,seat,all)}
  const open = all && players.map(({id})=>{
    const {tiles,drawn} = racks[(id+seat)%count]
    return {hand:drawn?[...tiles,drawn]:tiles}
  })
  return [view,['discard','riichi'].includes(event.type)?event:null,open]
}

export function authorForm({table,author}) {
  if (!author) return '<p>ツモ・打牌・鳴きの手順を選んでください。</p>'
  const options = author.actors.map(({id,actions},i)=>{
    const moves = actions.map((a,j)=>{
      const label = notation.text(a.label)+(a.tile?' '+tileName(a.tile):'')+(a.drawn?'（ツモ牌）':'')+
        (a.tiles?' '+a.tiles.map(tileName).join(''):'')
      return `<option value="${j}" ${a.type==='pass'?'selected':''}>${escape(label)}</option>`
    }).join('')
    return `<label>${table.players[id].wind}家 <select data-reply="${i}">${moves}</select></label>`
  }).join('')
  return `<p>ここから先を新しい手順に置き換えます。元の保存データは変わりません。</p>
    ${options || '全員見送り'} <button data-r="add">一手進める</button>`
}
