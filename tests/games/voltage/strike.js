// Aim at the edge of the face so the ink remains visible. For the local
// player and other off-stage winners, send a bolt down from the sky.
function arc(length, spread, seed) {
  const count = Math.max(8, Math.round(length / 15))
  let line = 'M0 0', forks = ''
  for (let i = 1; i < count; i++) {
    const t = i / count
    const x = length * t + Math.sin(i * 4.7) * 5
    const y = Math.sin(Math.PI * t) * spread * (Math.sin(i * 2.3 + seed) + .42 * Math.sin(i * .8))
    line += ' L' + x + ' ' + y
    if (i % 5 === 2 && t < .8) {
      const d = Math.sign(y) * spread
      forks += ' M' + x + ' ' + y + ' l12 ' + d + ' -3 ' + d * .4 + ' 21 ' + d * .7
    }
  }
  return { line: line + ' L' + length + ' 0', forks }
}

export function strike(layer, source, winner, win) {
  const { x, y, width, height } = source
  const { tier, durationMs } = win
  const radius = Math.hypot(width, height) * .54
  const side = x > layer.clientWidth / 2 ? 1 : -1
  const start = winner || { x: x + side * Math.min(y * .55, layer.clientWidth * .13), y: -6 }
  const angle = Math.atan2(y - start.y, x - start.x)
  const length = Math.max(62, Math.hypot(y - start.y, x - start.x) - radius)
  const { line, forks } = arc(length, Math.min(26, length * .1), tier)
  const second = arc(length, Math.min(39, length * .15), tier + 1.4)
  const glow = ['#27eaff', '#ff4582', '#ffc339'][tier]
  const rays = Array.from({ length: 16 + 6 * tier }, (_, i) => {
    const size = 12 + (i * 17 % 37) * (1 + tier * .35)
    return '<path transform="rotate(' + i * 137.5 + ')" d="M' + radius + ' -1.5l' + size + ' 1.5-' + size + ' 1.5Z"/>'
  }).join('')

  // All coordinates and colours come from the geometry above. No player
  // labels, tile strings or other match text are interpolated into markup.
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.classList.add('voltage-strike')
  svg.setAttribute('width', '100%')
  svg.setAttribute('height', '100%')
  svg.dataset.x = x
  svg.dataset.y = y
  svg.style.setProperty('--glow', glow)
  svg.style.setProperty('--strike-time', durationMs + 'ms')
  svg.innerHTML = `<g transform="translate(${x} ${y})">
    <g transform="rotate(${angle * 180 / Math.PI}) translate(${-length - radius})"
       fill="none" stroke="${glow}" stroke-linejoin="bevel">
      <path opacity=".32" stroke-width="17" d="${line}"/>
      <path class="voltage-forks" stroke="#fff896" stroke-width="1.8" d="${second.line} ${forks}"/>
      <path stroke-width="9" d="${line}"/>
      <path stroke-width="4" stroke="white" d="${line}"/>
    </g>
    <g class="voltage-burst" fill="#fff7a8">
      <circle fill="none" stroke="white" stroke-width="2" r="${radius}" stroke-dasharray="24 8 4 6"/>
      ${rays}
    </g>
    <circle fill="none" stroke="${glow}" stroke-width="5" r="${radius}"/>
    <circle fill="none" stroke="white" stroke-width="2" r="${radius}"/>
  </g>`
  layer.append(svg)
  return svg
}
