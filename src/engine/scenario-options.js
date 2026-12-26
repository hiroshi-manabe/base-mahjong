// Build-time checks and the mode launcher can validate a plan without loading
// the referee or consuming random numbers from a real deal.
const fields = ['hands', 'draws', 'indicator', 'wall', 'reveal', 'favor', 'ippatsu', 'exchange', 'redeal']
const bounded = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi
function invalid(path) {
  throw Error('Invalid scenario' + (path ? '.' + path : ''))
}

function record(obj, names, path) {
  if (!obj || Object.getPrototypeOf(obj) !== Object.prototype || !Object.keys(obj).length) invalid(path)
  for (const key of Object.keys(obj)) if (!names.includes(key)) invalid(path ? path + '.' + key : key)
}

function list(values, max, path) {
  if (!Array.isArray(values) || !bounded(values.length, 1, max)) invalid(path)
  return values
}

function players(values, path, first) {
  list(values, 4 - first, path)
  if (new Set(values).size !== values.length || ![...values].every(id => bounded(id, first, 3))) invalid(path)
}

export function validateScenario(spec, rules = {}) {
  record(spec, fields, '')
  const red = rules.redFives !== false
  const used = new Map()
  function tile(code, path, reserve = true) {
    if (typeof code !== 'string' || !/^(?:[mps][0-9]|z[1-7])$/.test(code)) invalid(path)
    const count = code[1] === '0' ? Number(red) : red && /^[mps]5$/.test(code) ? 3 : 4
    const next = reserve ? (used.get(code) ?? 0) + 1 : 1
    if (next > count) invalid(path + ' (' + code + ')')
    if (reserve) used.set(code, next)
  }
  if ('wall' in spec) {
    if (['hands','draws','indicator','favor','ippatsu'].some(k => k in spec) ||
        !Array.isArray(spec.wall) || spec.wall.length !== 136) invalid('wall')
    for (const code of spec.wall) tile(code, 'wall')
  }
  if ('hands' in spec) {
    record(spec.hands, ['0','1','2','3'], 'hands')
    for (const [id, hand] of Object.entries(spec.hands)) {
      const path = 'hands.' + id
      for (const code of list(hand, 13, path)) tile(code, path)
    }
  }
  if ('draws' in spec) for (const code of list(spec.draws, 70, 'draws')) tile(code, 'draws')
  if ('indicator' in spec) tile(spec.indicator, 'indicator')
  if ('reveal' in spec) {
    const r = spec.reveal
    record(r, ['hands','waits','next'], 'reveal')
    for (const key of ['hands','waits']) if (key in r) players(r[key], 'reveal.' + key, 1)
    if ('next' in r && !bounded(r.next, 1, 3)) invalid('reveal.next')
  }
  if ('favor' in spec) {
    const f = spec.favor
    record(f, ['player','tiles','uses','chance'], 'favor')
    if (!bounded(f.player, 0, 3)) invalid('favor.player')
    if (!bounded(f.uses, 1, 18)) invalid('favor.uses')
    if ('chance' in f && !(Number.isFinite(f.chance) && f.chance > 0 && f.chance <= 1)) invalid('favor.chance')
    for (const code of list(f.tiles, 37, 'favor.tiles')) tile(code, 'favor.tiles', false)
    if (new Set(f.tiles).size !== f.tiles.length) invalid('favor.tiles')
  }
  if ('ippatsu' in spec) {
    if (rules.ippatsu === false) invalid('ippatsu')
    players(spec.ippatsu, 'ippatsu', 0)
  }
  if ('exchange' in spec && !bounded(spec.exchange, 1, 3)) invalid('exchange')
  if ('redeal' in spec && spec.redeal !== 1) invalid('redeal')
  return spec
}
