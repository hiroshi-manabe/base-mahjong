// Count pairs backwards from a symbolic break two stacks into the left
// wall. The 52 dealt tiles leave 6 + 17 + 17 + 2 occupied stacks. A draw
// works from the live end, a replacement draw works from the other end.
export function wallStacks(remaining, dora, replacements = 0) {
  const end = replacements + 14 + remaining
  return Array.from({ length: 68 }, (_, i) => {
    const count = Math.max(0, Math.min(end, 2 * i + 2) - Math.max(replacements, 2 * i))
    return {
      count,
      indicator: dora[i - 2],
      next: remaining > 0 && i === Math.floor((end - 1) / 2),
      dead: count > 0 && 2 * i < replacements + 14,
    }
  })
}

function stack() {
  const pair = document.createElement('div')
  const lower = document.createElement('i')
  const upper = document.createElement('i')
  pair.append(lower, upper)
  return pair
}

export function indicator(upper, code) {
  const projected = upper.querySelector('.wall-cap')
  if (!code) {
    delete upper.dataset.indicator
    if (projected) upper.querySelector('use').removeAttribute('href')
    else upper.replaceChildren()
    return
  }
  upper.dataset.indicator = code
  if (projected) {
    upper.querySelector('use').setAttribute('href', '#' + code)
    return
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const ink = document.createElementNS(svg.namespaceURI, 'use')
  svg.setAttribute('viewBox', '0 0 120 160')
  ink.setAttribute('href', '#' + code)
  svg.append(ink)
  upper.replaceChildren(svg)
}

// Physical indices start at the near left and follow the bottom edge to
// the right. Traversal changes consumption order, never DOM paint order.
export function wallOrder({ start = 66, direction = 'counterclockwise' } = {}) {
  return Array.from({length:68}, (_, i) => (start + (direction === 'clockwise' ? -i : i) + 68) % 68)
}

export function mountWall(surface, options, signal) {
  const layer = document.createElement('div')
  layer.className = 'tiles-wall'
  layer.inert = true
  layer.setAttribute('aria-hidden','true')
  surface.append(layer)
  signal.addEventListener('abort', () => layer.remove(), { once: true })
  for (let seat = 0; seat < 4; seat++) {
    const rail = document.createElement('div')
    rail.dataset.run = seat
    const pairs = Array.from({ length: 17 }, stack)
    rail.append(...pairs)
    layer.append(rail)
  }
  return wallPainter(layer, options)
}

export function wallPainter(layer, options) {
  const [near, right, far, left] = [...layer.querySelectorAll('[data-run]')].map(run => [...run.children])
  // Paint each side from the far end to the near end, independent of draw order.
  const layout = [...near, ...right.reverse(), ...far.reverse(), ...left]
  const pairs = wallOrder(options).map(i => layout[i])
  let last
  return ({ remaining, dora, replacements, built = 68 }) => {
    const signature = [remaining, replacements, built, ...dora].join('/')
    if (signature === last) return
    last = signature
    // During the optional introduction the four runs appear around the
    // table, independently of where consumption will begin.
    if (built < 68) {
      layout.forEach((pair, index) => {
        pair.firstChild.hidden = pair.lastChild.hidden = index >= built
        pair.removeAttribute('data-next')
        if (pair.lastChild.dataset.indicator) indicator(pair.lastChild)
      })
      return
    }
    wallStacks(remaining, dora, replacements).forEach(({ count, indicator: face, next, dead }, i) => {
      const pair = pairs[i]
      const upper = pair.lastChild
      pair.toggleAttribute('data-next', next)
      pair.toggleAttribute('data-dead', dead)
      pair.firstChild.hidden = !count
      upper.hidden = count < 2
      if (face !== upper.dataset.indicator) indicator(upper, face)
    })
  }
}
