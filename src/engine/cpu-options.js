// Data only. A save or a mode can name a registered policy, never a module path.
import { LEVELS } from './scoring.js'

export const builtIns = ['default', 'stock']

// The match worker needs registration IDs and local fallback behavior only.
// Author modules stay in the isolated policy worker.
export function policyFallbacks({ cpuPolicies = [] }) {
  return Object.fromEntries(cpuPolicies.map(({ id, fallback = 'default' }) => [id, fallback]))
}

export function validCPU(config, registered) {
  return config != null && Object.getPrototypeOf(config) === Object.prototype &&
    Object.keys(config).length > 0 && Object.keys(config).every(k => k === 'engine' || k === 'strength') &&
    (!('engine' in config) || builtIns.includes(config.engine) || registered.includes(config.engine)) &&
    (!('strength' in config) || typeof config.strength === 'string' && Object.hasOwn(LEVELS, config.strength))
}

export function seatPolicies(roster, level, registered, overrides) {
  if (overrides !== undefined && (!Array.isArray(overrides) || overrides.length !== 3 ||
      ![...overrides].every(v => v === null || validCPU(v, registered)))) throw Error('Invalid seat policies')
  if (!overrides && !roster.some(p => p?.cpu)) return
  return roster.map((profile, i) => ({
    engine: overrides?.[i]?.engine ?? profile?.cpu?.engine ?? 'default',
    strength: overrides?.[i]?.strength ?? profile?.cpu?.strength ?? level,
  }))
}
