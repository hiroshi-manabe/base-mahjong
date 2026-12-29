import { builtIns } from '../cpu-options.js'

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
export function policyStatus(cpu, sanma, inspectCPU) {
  let active = cpu
  // An invocation count can reveal that a seat had a choice. Only the
  // author checker requests these counters. Never persist them on a save.
  let diagnostics = inspectCPU && cpu && cpu.flatMap(({ engine }, i) => builtIns.includes(engine) ? []
    : [{ player: i + 1, engine, calls: 0, invalid: 0, failure: null }])
  return {
    view() {
      return { ...(cpu && { cpu: active }), ...(diagnostics?.length && { cpuDiagnostics: diagnostics }) }
    },
    record(index, { valid, failure }, fallback, styled = false) {
      if (diagnostics) diagnostics = diagnostics.map(row => row.player === index + 1 ? {
        ...row, calls: row.calls + 1, invalid: row.invalid + Number(!failure && !valid), failure,
      } : row)
      if (!failure) return
      active = active.map((seat, i) => i === index ? {
        ...seat, engine: sanma ? 'sanma-default' : 'default', fallback,
        characterStyles: !sanma && fallback === 'default' && styled,
      } : seat)
    },
  }
}

export function createPolicyClient({ gameId, engine, workerFactory = startWorker, onResult }) {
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
    const reply = (id, failure = null) => {
      if (stopped || serial !== request) return
      clearTimeout(timer)
      if (failure) dispose()
      const index = failure ? -1 : context.legalActions.findIndex(a => a.id === id)
      onResult?.({ valid: index >= 0, failure })
      serial++
      decide(index)
    }
    const failure = () => reply(null, 'worker')
    try {
      worker ??= workerFactory()
      worker.onerror = event => { event.preventDefault(); failure() }
      worker.onmessageerror = failure
      worker.onmessage = ({ data }) => {
        if (data?.serial !== request) return
        if (data.failure == null) reply(data.id)
        else reply(null, ['load', 'export', 'exception'].includes(data.failure) ? data.failure : 'worker')
      }
      timer = setTimeout(() => reply(null, 'timeout'), 1000)
      worker.postMessage({ gameId, engine, serial: request, context })
    }
    catch { failure() }
  }

  return { ask, dispose }
}
