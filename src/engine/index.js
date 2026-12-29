export { DEFAULT_RULES, rulesForMatch } from './rules.js'

// All rule adjudication and AI search run off the rendering thread. The view receives
// the public board, the human hand and any explicitly granted scenario view.
// Checkpoints are separate local save data.
export function createMatch(options, onState, onCheckpoint = () => {}, onError = console.error, onReady = () => {}, onReplay = () => {}) {
  let worker = null
  let ids = new Set()
  let awaitingSeq = null
  let disposed = false
  const requests = []
  function cancelRequests() {
    for (const done of requests.splice(0)) done(null)
  }
  let suspension = null
  let onSuspended = null

  function fail(error) {
    if (disposed) return
    disposed = true
    ids.clear()
    worker?.terminate()
    worker = null
    cancelRequests()
    onSuspended?.()
    onError(error instanceof Error ? error : new Error(String(error)))
  }

  return {
    start() {
      if (worker || disposed) return
      try {
        worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
        worker.onerror = event => {
          event.preventDefault()
          fail(new Error(event.message || 'Could not load the mahjong worker'))
        }
        worker.onmessageerror = () => fail(new Error('Could not read the mahjong worker response'))
        worker.onmessage = ({ data }) => {
          if (disposed) return
          if ('snapshot' in data) return requests.shift()?.(data.snapshot)
          if (data.replay) return onReplay(data.replay, {id:data.id,date:data.date})
          if (data.ready) return onReady()
          if (data.suspended) return onSuspended?.()
          if ('checkpoint' in data) return onCheckpoint(data.checkpoint)
          awaitingSeq = data.state.awaitingPresentation ? data.state.event.seq : null
          ids = new Set(data.state.actions.map(action => action.id))
          onState(data.state)
          // Persist the final standings before dropping the previous recoverable hand.
          if (data.state.phase === 'finished') onCheckpoint(null)
        }
        worker.postMessage({ method: 'start', options })
      } catch (error) {
        fail(error)
      }
    },
    presented(seq) {
      // This match owns one worker. A late animation must never release a
      // different event or a replacement worker with the same sequence number.
      if (disposed || suspension || awaitingSeq === null || awaitingSeq !== seq) return false
      awaitingSeq = null
      worker.postMessage({ method: 'presented', seq })
      return true
    },
    act(id) {
      if (!ids.has(id) || disposed || suspension || awaitingSeq !== null) return false
      ids.clear()
      worker.postMessage({ method: 'act', id })
      return true
    },
    setSpeed(ms) { worker?.postMessage({ method: 'setSpeed', ms }) },
    snapshot() {
      if (!worker || disposed || suspension || !options.recordReplay) return Promise.resolve(null)
      return new Promise(resolve => {
        requests.push(resolve)
        worker.postMessage({method:'snapshot'})
      })
    },
    suspend() {
      if (!worker || disposed) return Promise.resolve()
      return suspension ??= new Promise(resolve => {
        onSuspended = resolve
        worker.postMessage({ method: 'suspend' })
      })
    },
    dispose() {
      cancelRequests()
      onSuspended?.()
      disposed = true
      ids.clear()
      worker?.terminate()
      worker = null
    },
  }
}
