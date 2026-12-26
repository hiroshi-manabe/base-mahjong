// The host owns lifetime and detaches the layer even if the animation stalls.
export default async function halo({ layer, signal, durationMs }) {
  if (signal.aborted || durationMs === 0) return
  const light = layer.animate(
    [{ boxShadow: 'inset 0 0 0 transparent' },
     { boxShadow: 'inset 0 0 48px #ffd87988' },
     { boxShadow: 'inset 0 0 0 transparent' }],
    { duration: durationMs }
  )
  signal.addEventListener('abort', () => light.cancel(), { once: true })
  try {
    await light.finished
  } catch (error) {
    if (!signal.aborted) throw error
  }
}
