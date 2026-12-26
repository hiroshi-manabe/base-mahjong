import './pulse.css'

// The host supplies a projected rectangle for this seat's hand only.
// Rotate a single horizontal strip into the owner's reading direction.
function reveal(layer, { player, kind, target }, animate) {
  const { x, y, width, height } = target
  const side = player % 2 === 1
  const length = side ? height : width
  const depth = side ? width : height
  const room = [layer.clientHeight-y, layer.clientWidth-x, y, x][player] - depth/2
  const row = document.createElement('div')
  row.className = 'voltage-reveal'
  row.dataset.kind = kind
  Object.assign(row.style, {
    left: x+'px', top: y+'px', width: length+'px', height: depth+'px',
    transform: 'translate(-50%, -50%) rotate('+(-90*player)+'deg)',
  })
  // Prefer the outer edge, keeping the rail outside the tile faces even
  // on a player rack that extends to the bottom of a short viewport.
  const track = document.createElement('div')
  track.className = 'voltage-track'
  if (room < 12) track.style.bottom = 'calc(100% + 6px)'
  else track.style.top = 'calc(100% + 6px)'
  const line = document.createElement('i'), head = document.createElement('b')
  track.append(line, head)
  row.append(track)
  layer.append(row)
  animate(track, [{ opacity: 0 }, { opacity: 1, offset: .12 },
    { opacity: 1, offset: .76 }, { opacity: 0 }])
  const advance = (node, start, end) =>
    animate(node, [{ transform: start }, { transform: end, offset: .82 }, { transform: end }])
  advance(line, 'scaleX(0)', 'scaleX(1)')
  advance(head, 'translateX(0)', 'translateX('+length+'px)')
}

export default function pulse({ layer, data, durationMs, signal }) {
  if (signal.aborted || !(durationMs > 0)) return
  const animations = []
  const animate = (node, frames) => animations.push(node.animate(frames, { duration: durationMs, fill: 'both' }))
  signal.addEventListener('abort', () => animations.forEach(a => a.cancel()), { once:true })
  const cursor = document.createElement('i')
  const { seat, phase, kind, target } = data
  if (phase === 'reveal' && target) reveal(layer, data, animate)
  cursor.style.position = 'absolute'
  const color = kind === 'noten' ? '#cdb9e1' : phase === 'contact' ? '#fff484' : '#4efffd'
  if (phase === 'result') {
    cursor.style.cssText = 'position:absolute;inset:0 0 auto;height:4px;background:' + color
    animate(cursor, [{ scale: '0 1' }, { scale: '1 1' }, { opacity: 0 }])
  } else if (seat) {
    Object.assign(cursor.style, {
      left: seat.x + 'px', top: seat.y + 'px', translate: '-50% -50%',
      width: seat.width + 'px', height: seat.height + 'px',
      borderRadius: '5px', outline: '2px solid ' + color,
      boxShadow: '0 0 10px ' + color,
    })
    animate(cursor, [{ scale: 1.15, opacity: .25 }, { scale: 1, opacity: 1, offset: .35 },
      { opacity: 0 }])
  }
  layer.append(cursor)
}
