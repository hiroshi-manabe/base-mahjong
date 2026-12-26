export default function scores({ layer, subscribe }) {
  const button = document.createElement('button')
  const panel = document.createElement('aside')
  button.textContent = '点差'
  panel.hidden = true
  button.setAttribute('aria-expanded', 'false')
  button.onclick = () => {
    panel.hidden = !panel.hidden
    button.setAttribute('aria-expanded', String(!panel.hidden))
  }
  layer.append(button, panel)
  subscribe(seats => {
    panel.textContent = seats.map(({ wind, name, score }) => {
      const diff = score - seats[0].score
      return wind + '　' + name + '　' + (diff > 0 ? '+' : '') + diff.toLocaleString('ja-JP')
    }).join('\n')
  })
}
