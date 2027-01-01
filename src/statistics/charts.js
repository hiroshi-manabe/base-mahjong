import { t } from '../i18n/index.js'
import { escape } from '../html.js'

const xy = (i, scale) => {
  const a = i * Math.PI * .4
  return [140 + Math.sin(a) * scale, 112 - Math.cos(a) * scale]
}

export function styleChart(s, label = name => name) {
  if (!s.wins.length) return '<p>'+label('初和了後に打ち筋を表示します。')+'</p>'
  const axes = [
    ['打点', s.avgWin / 12000], ['速度', (20-s.avgTurn)/16],
    ['守備', 1-s.lossRate/.3], ['和了', s.winRate/.4], ['門前', 1-s.calls.length/s.hands.length],
  ]
  const polygon = value => axes.map(([,v],i) => xy(i,80*(value ?? Math.max(0,Math.min(v,1))))).join(' ')
  return `<svg class="style-chart" role="img" aria-label="${label('打点・速度・守備・和了・門前の傾向')}" viewBox="0 0 280 217">
    ${[.25,.5,.75,1].map(v=>`<polygon points="${polygon(v)}"/>`).join('')}
    ${axes.map(([name],i)=>{
      const [x,y] = xy(i,80), [a,b] = xy(i,104)
      return `<path d="M140 112 L${x} ${y}"/><text x="${a}" y="${b+6}">${label(name)}</text>`
    }).join('')}
    <polygon class="shape" points="${polygon()}"/>
    ${axes.map(([,v],i)=>{
      const [x,y] = xy(i,80*Math.max(0,Math.min(v,1)))
      return `<circle cx="${x}" cy="${y}" r="3.5"/>`
    }).join('')}</svg>`
}

export function trend(values, ranks, players = 4) {
  const extent = values.reduce(([a,b],v)=>[Math.min(a,v),Math.max(b,v)],[0,0])
  const [low,high] = ranks ? [1,players] : extent[0]===extent[1] ? [-1,1] : extent
  const ticks = ranks ? Array.from({length:players},(_,i)=>i+1) : [...new Set([low,0,high])]
  const y = v => 14 + 108*(ranks ? v-low : high-v)/(high-low)
  const points = values.map((v,i)=>[66 + 438*i/Math.max(1,values.length-1),y(v)])
  return `<svg class="trend" viewBox="0 0 520 156" role="img" aria-label="${escape(t(ranks?'順位の推移　{n}戦':'累計成績の推移　{n}戦',{n:values.length}))}">
    ${ticks.map(v=>`<path d="M64 ${y(v)}H506"/><text x="29" y="${y(v)+5}">${ranks?escape(t('{n}位',{n:v})):v}</text>`).join('')}
    <polyline points="${points.join(' ')}"/>
    ${points.map(([a,b],i)=>values.length>100 && i<values.length-1?'':`<circle cx="${a}" cy="${b}" r="${values.length>40?2:4}"><title>${escape(t('{n}戦目',{n:i+1}))}　${values[i]}</title></circle>`).join('')}
    <text x="78" y="149">${escape(t('{n}戦目',{n:1}))}</text>${values.length>1?`<text x="482" y="149">${escape(t('{n}戦目',{n:values.length}))}</text>`:''}
    </svg>`
}
