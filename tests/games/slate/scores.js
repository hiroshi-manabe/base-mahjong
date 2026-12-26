import './signals.css'

// Scores use the same live snapshot as the table. Never infer settlement
// or resolve ties: compare each player's current balance with the viewer's.
export default function scores({ layer, subscribe }) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = '点差'
  const panel = document.createElement('aside')
  panel.id = 'slate-score-differences'
  button.setAttribute('aria-controls', panel.id)
  const header = document.createElement('strong')
  header.textContent = 'あなたとの点差'
  const rows = Array.from({ length: 4 }, () => {
    const row = document.createElement('div')
    const seat = document.createElement('span')
    seat.dataset.font = 'name'
    const score = document.createElement('span')
    const difference = document.createElement('b')
    row.append(seat, score, difference)
    return { row, seat, score, difference }
  })
  panel.append(header, ...rows.map(r => r.row))
  layer.append(button, panel)
  function toggle(open) {
    panel.hidden = !open
    button.setAttribute('aria-expanded', String(open))
  }
  toggle(false)
  // WebKit can focus the table on mousedown, closing the open panel
  // before the second click toggles it. Leave focus to the click below.
  button.onmousedown = event => event.preventDefault()
  button.onclick = () => {
    button.focus({ preventScroll: true })
    toggle(panel.hidden)
  }
  button.onkeydown = event => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.stopPropagation()
      toggle(false)
    }
  }
  button.onblur = () => toggle(false)
  const signed = new Intl.NumberFormat('ja-JP', { signDisplay: 'exceptZero' })
  subscribe(players => {
    const self = players.find(p => p.id === 0)
    for (const { id, name, wind, score } of players) {
      const entry = rows[id]
      entry.seat.textContent = wind + '　' + name
      entry.score.textContent = score.toLocaleString('ja-JP')
      entry.difference.textContent = id ? signed.format(score - self.score) : '—'
      entry.difference.style.color = score > self.score ? '#ffcf84' : '#90e3d6'
    }
  })
}
