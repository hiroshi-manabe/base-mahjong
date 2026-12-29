// Stacks before the deal, live draws after the deal, and the first
// indicator's zero-based offset from the break. Sanma reserves eight
// replacement tiles (Norths and kans) before the first pair of indicators.
const sanma = { stacks: 54, draws: 55, firstIndicator: 4 }
const yonma = { stacks: 68, draws: 70, firstIndicator: 2 }
export const wallSpec = seats => seats === 3 ? sanma : yonma

export function wallStacks(remaining, dora, replacements = 0, seats = 4) {
  const end = replacements + 14 + remaining
  const { firstIndicator } = wallSpec(seats)
  return Array.from({ length: 68 }, (_, i) => {
    const count = Math.max(0, Math.min(end, 2 * i + 2) - Math.max(replacements, 2 * i))
    return {
      count,
      indicator: dora[i - firstIndicator],
      next: remaining > 0 && i === Math.floor((end - 1) / 2),
      dead: count > 0 && 2 * i < replacements + 14,
    }
  })
}

function stack() {
  const pair = document.createElement('div')
  const lower = document.createElement('i')
  const upper = document.createElement('i')
  // A newly mounted table has no public wall until the first engine snapshot.
  lower.hidden = upper.hidden = true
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

export function wallPairs(layer, options) {
  const [near, right, far, left] = [...layer.querySelectorAll('[data-run]')].map(run => [...run.children])
  // Paint each side from the far end to the near end, independent of draw order.
  const layout = [...near, ...right.reverse(), ...far.reverse(), ...left]
  return { layout, pairs: wallOrder(options).map(i => layout[i]) }
}

export function wallPainter(layer, options) {
  const { layout, pairs } = wallPairs(layer, options)
  let last
  return ({ remaining, dora, replacements, players, built, parallel = false }) => {
    const seats = players?.length ?? 4
    const { stacks } = wallSpec(seats)
    const signature = [seats, remaining, replacements, built, parallel, ...dora].join('/')
    if (signature === last) return
    last = signature
    // Build in physical order, skipping the 14 empty slots in sanma.
    if (built != null && built < (parallel ? 68 : stacks)) {
      const occupied = new Set(pairs.slice(0, stacks))
      let index = 0
      layout.forEach((pair, i) => {
        // In parallel mode the four runs advance together, including
        // the empty positions in sanma. Only occupied stacks appear.
        pair.firstChild.hidden = pair.lastChild.hidden = !occupied.has(pair) ||
          (parallel ? (i % 17) * 4 : index++) >= built
        pair.removeAttribute('data-next')
        pair.removeAttribute('data-dead')
        if (pair.lastChild.dataset.indicator) indicator(pair.lastChild)
      })
      return
    }
    wallStacks(remaining, dora, replacements, seats).forEach(({ count, indicator: face, next, dead }, i) => {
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
