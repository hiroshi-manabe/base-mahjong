// Shared transport for both referees. A policy sees only the acting seat's
// packet. Treat replies as an index into the referee's own legal moves.
function startWorker() {
  return new Worker(new URL('./policy-worker.js', import.meta.url), { type: 'module' })
}

export function policyIdentity(profile, strength) {
  if (profile.characterStyles === false) return { characterId: null, strength, style: null }
  return {
    characterId: profile.id, strength,
    style: { stats: profile.stats?.slice() ?? [], tactic: profile.tactic },
  }
}

export function policyFallback(actions, fallback, standard) {
  if (fallback === 'tsumogiri') return actions.find(a => a.type === 'discard' && a.drawn)
    ?? actions.find(a => a.type === 'pass') ?? standard
  return standard
}

// A failed worker changes the current table, not the saved policy. On
// resume, replay accepted choices and retry the author's registered module.
export function policyStatus(cpu, sanma = false) {
  let active = cpu
  return {
    get active() { return active },
    fail(index, fallback, styled = false) {
      active = active.map((seat, i) => i === index ? {
        ...seat, engine: sanma ? 'sanma-default' : 'default', fallback,
        characterStyles: !sanma && fallback === 'default' && styled,
      } : seat)
    },
  }
}

export function createPolicyClient({ gameId, engine, workerFactory = startWorker, onFailure }) {
  let worker, timer, serial = 0, stopped = false

  // A failed or stalled policy costs at most one timeout per seat and match.
  function dispose() {
    stopped = true
    clearTimeout(timer)
    worker?.terminate()
    worker = null
  }

  function ask(snapshot, decide) {
    if (stopped) return decide(-1)
    const request = serial
    const context = snapshot(serial)
    const reply = data => {
      if (stopped || serial !== request) return
      clearTimeout(timer)
      if (data?.failed) {
        dispose()
        onFailure?.()
      }
      const index = context.legalActions.findIndex(a => a.id === data?.id)
      serial++
      decide(index)
    }
    const failure = () => reply({ failed: true })
    try {
      worker ??= workerFactory()
      worker.onerror = event => { event.preventDefault(); failure() }
      worker.onmessageerror = failure
      worker.onmessage = ({ data }) => { if (data?.serial === request) reply(data) }
      timer = setTimeout(failure, 1000)
      worker.postMessage({ gameId, engine, serial: request, context })
    }
    catch { failure() }
  }

  return { ask, dispose }
}
