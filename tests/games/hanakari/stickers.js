// Reactions are local to this match. No network or game action is involved.
export default function stickers({ layer, signal }) {
  const toggle = document.createElement('button')
  const menu = document.createElement('aside')
  const message = document.createElement('aside')
  message.setAttribute('role', 'status')
  message.style.pointerEvents = 'none'
  toggle.textContent = '挨拶'
  let timer
  function show(open) {
    menu.hidden = !open
    message.hidden = true
    toggle.setAttribute('aria-expanded', String(open))
  }
  for (const text of ['🌸 よろしく', '👏 お見事', '🍵 ひと息']) {
    const stamp = document.createElement('button')
    stamp.textContent = text
    stamp.onclick = () => {
      show(false)
      message.textContent = text
      message.hidden = false
      clearTimeout(timer)
      timer = setTimeout(() => { message.hidden = true }, 1600)
      toggle.focus({ preventScroll: true })
    }
    menu.append(stamp)
  }
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  toggle.onclick = () => show(menu.hidden)
  layer.append(toggle, menu, message)
  show(false)
}
