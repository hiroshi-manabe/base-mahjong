import { t as translate, locale, number } from '../i18n/index.js'
import { label, seatLabel } from './labels.js'
import { game } from '../games/catalog.js'
import { notation } from '../games/current-notation.js'
import { validSeats, drawSeats } from '../games/content.js'
import { escape, lengths, roundName, meldHTML } from '../table.js'
import { tile, tileName } from '../tiles.js'
import { bonusTiles } from '../dora.js'

export const caption = record =>
  record.scenario?.title || translate(record.rules.sanma?'三人打ち':'四人打ち')+'　'+lengths[record.rules.length]
export const roundTitle = ({round:r}) => roundName({roundWind:'東南西北'[r.zhuangfeng],handNumber:r.jushu+1})+'　'+translate('{n}本場',{n:r.changbang})
const names = {deal:'配牌',draw:'ツモ',discard:'打牌',riichi:'立直',pon:'ポン',chi:'チー',
  kan:'カン',dora:'ドラ表示',nuki:'北抜き',drawGame:'流局',tsumo:'ツモ和了',ron:'ロン'}
function eventCaption({table:t,racks},seat,all) {
  const {type,player,tile} = t.event
  const who = t.players[player]
  const code = type==='draw' ? (all || player===seat) && racks[player].drawn : tile
  const direct = type==='discard' && who.discards.at(-1)?.tsumogiri
  const title = type==='draw' && locale!=='ja' ? 'ツモ牌を引く' : direct ? 'ツモ切り' : t.result?.title || names[type] || '対局'
  return (who ? seatLabel(who.wind)+'　':'')+notation.text(title)+(code?' '+tileName(code):'')
}
export const eventTitle = eventCaption

const faces = (codes,bonuses) => codes.map(c=>tile(c,{size:'mini',bonuses})).join('')
const points = n => (n>0?'+':'')+number(n)
export function studyHTML(frame,seat,all,displayNames) {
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
      <div class="bm-score"><button data-seat-view="${p.id}" aria-pressed="${seat===p.id}"><b>${label(p.wind)}</b> ${escape(displayNames[p.id])}</button>
      ${p.riichi?'<strong>'+escape(notation.yaku('立直'))+'</strong>':''}${p.north?'<strong>'+label('北')+' × '+p.north+'</strong>':''}
      <span>${number(p.score)}</span>${score?'<em>'+points(score)+'</em>':''}</div>
      <div class="bm-hand" style="--across:${width}">${faces(rack.tiles.map(v=>visible?v:'_'), bonuses)}
      ${rack.drawn?'<span class="bm-draw">'+faces([visible?rack.drawn:'_'], bonuses)+'</span>':''}${melds}</div>
      <div class="bm-river">${river || '<small>'+label('捨て牌なし')+'</small>'}</div></article>`
  }
  const ordered = [...t.players.slice(seat),...t.players.slice(0,seat)]
  const result = t.result
  const details = !result ? '' : result.kind==='draw' ?
    `<div class="bm-outcome">${escape(notation.text(result.title))}　${result.revealed.map(p=>escape(seatLabel(t.players[p.id].wind))).join('・')}${result.title==='流局' && result.revealed.length?' '+escape(notation.term('テンパイ')):''}</div>` :
    `<div class="bm-outcome"><b>${escape(seatLabel(t.players[result.winner].wind))}　${label(result.title)}　${label('{n}点',{n:number(result.points)})}</b>
     ${result.yaku.map(y=>escape(notation.yaku(y.name))+(y.liable!=null?label('（包 {seat}）',{seat:seatLabel(t.players[y.liable].wind)}):'')).join('・')}
     <div>${faces(result.hand,bonuses)}${result.melds.map(m=>meldHTML(m,result.winner)).join('')}</div></div>`
  return `<div class="bm-facts"><span>${label('残り')} <b>${t.remaining}</b> ${label('枚')}</span>${label('供託 {n}本',{n:t.riichiSticks})}
    <span>${label('表示牌')}　${faces(t.dora)}</span>${result?.uraDora?.length?'<span>'+label('裏')+'　'+faces(result.uraDora)+'</span>':''}</div>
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

export function projectedFrame(frame,seat,lineup,all,names) {
  const {table:t,racks} = frame
  const count = racks.length
  const rotate = id => id==null ? id : (id+count-seat)%count
  const players = t.players.map((_,id)=>{
    const p = t.players[(id+seat)%count]
    // The camera seat takes ID zero here. Resolve each player's label
    // against the original roster before assigning the camera-relative ID.
    return {...p,id,name:names[p.id],characterId:lineup[id],melds:p.melds.map(m=>({...m,from:rotate(m.from)}))}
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
  if (!author) return '<p>'+label('ツモ・打牌・鳴きの手順を選んでください。')+'</p>'
  const options = author.actors.map(({id,actions},i)=>{
    const moves = actions.map((a,j)=>{
      const label = notation.text(a.label)+(a.tile?' '+tileName(a.tile):'')+(a.drawn?translate('（ツモ牌）'):'')+
        (a.tiles?' '+a.tiles.map(tileName).join(''):'')
      return `<option value="${j}" ${a.type==='pass'?'selected':''}>${escape(label)}</option>`
    }).join('')
    return `<label>${escape(seatLabel(table.players[id].wind))} <select data-reply="${i}">${moves}</select></label>`
  }).join('')
  return `<p>${label('ここから先を新しい手順に置き換えます。元の保存データは変わりません。')}</p>
    ${options || label('全員見送り')} <button data-r="add">${label('一手進める')}</button>`
}
