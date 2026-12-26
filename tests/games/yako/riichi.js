export default function riichi({ layer, data, settings }) {
  const band = document.createElement('div')
  const label = document.createElement('b')
  const title = document.createElement('strong')
  const accent = settings.accent || '#fff'
  layer.style.cssText = 'display:grid;align-items:center;container-type:size'
  band.style.cssText = 'background:linear-gradient(120deg,#111531,#262849,#12142d);color:white;' +
    'border-block:2px solid ' + accent + ';text-align:center;line-height:1.05;padding:8cqh 0'
  label.textContent = data.wind + '家　' + data.name
  label.style.cssText = 'display:block;font-size:clamp(10px,12cqh,18px)'
  title.textContent = '立直'
  title.style.cssText = 'font:normal min(31cqw,46cqh)/1.15 var(--score-ink);color:' + accent
  band.append(label, title)
  layer.append(band)
}
