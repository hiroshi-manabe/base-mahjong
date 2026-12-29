import { policies } from './policy-registry.js'

// One worker per opponent. The caller sends a fresh public snapshot and accepts
// only an ID in this decision's legal action list.
self.onmessage = async ({ data: { gameId, engine, serial, context } }) => {
  let failure = 'load'
  try {
    const entries = Object.hasOwn(policies, gameId) && policies[gameId]
    if (!entries || !Object.hasOwn(entries, engine)) throw Error('Unknown CPU policy')
    const policy = await entries[engine]()
    failure = 'export'
    const decide = policy.decide ?? policy.default
    if (typeof decide !== 'function') throw Error('Missing CPU policy function')
    failure = 'exception'
    const choice = await decide(context)
    const id = typeof choice === 'string' ? choice : choice?.id
    self.postMessage({ serial, id: typeof id === 'string' ? id : null })
  }
  catch {
    // Never forward exception text, a module path or private input.
    self.postMessage({ serial, failure })
  }
}
