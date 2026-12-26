import { policies } from './policy-registry.js'

// One worker per opponent. The caller sends a fresh public snapshot and accepts
// only an ID in this decision's legal action list.
self.onmessage = async ({ data: { gameId, engine, serial, context } }) => {
  try {
    const entries = Object.hasOwn(policies, gameId) && policies[gameId]
    if (!entries || !Object.hasOwn(entries, engine)) throw Error('Unknown CPU policy')
    const policy = await entries[engine]()
    const decide = policy.decide ?? policy.default
    const choice = await decide(context)
    self.postMessage({ serial, id: typeof choice === 'string' ? choice : choice?.id })
  }
  catch {
    self.postMessage({ serial, failed: true })
  }
}
