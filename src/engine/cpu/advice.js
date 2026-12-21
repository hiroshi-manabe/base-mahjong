import weights from './weights.json' with { type: 'json' }
import { callFactors, declarationFactors } from './features.js'

// Local calibration against simulated decisions. The coefficients only
// help rank legal options. They never change the set of allowed moves.
function logOdds(input, coefficients) {
  let score = coefficients[input.length]
  for (let i = 0; i < input.length; i++) score += input[i] * coefficients[i]
  return score
}

export function callAdvice(pos, pass, row, meld, tile) {
  return logOdds(callFactors(pos, pass, row, meld, tile), weights.calls)
}

export function riichiAdvice(pos, hand, outs, dama, reach) {
  return logOdds(declarationFactors(pos, hand, outs, dama, reach), weights.riichi)
}

// The same small network evaluates every candidate. The second layer
// compares a tile's features with the maxima over all legal discards,
// including safer retreats in shanten. See scripts/cpu-lab/train.py.
export function discardAdvice(inputs) {
  const {
    hidden,
    discards: [local, bias, shared, intercept, output],
  } = weights
  const max = new Float64Array(hidden)
  const channels = inputs.map(input => {
    const first = new Float64Array(hidden)
    let k = 0
    for (let i = 0; i < hidden; i++) {
      let sum = bias[i]
      for (let j = 0; j < input.length; j++) sum += local[k++] * input[j]
      if (sum > 0) first[i] = sum
      if (sum > max[i]) max[i] = sum
    }
    return first
  })
  // Each row of the second matrix contains two halves. Accumulate
  // the global half once, then apply the local half to each candidate.
  const common = intercept.slice()
  for (let i = 0; i < common.length; i++) {
    let k = (2 * i + 1) * hidden
    for (let j = 0; j < hidden; j++) common[i] += shared[k++] * max[j]
  }
  return channels.map(f => {
    let score = 0
    for (let i = 0; i < common.length; i++) {
      let k = 2 * i * hidden,
        sum = common[i]
      for (let j = 0; j < hidden; j++) sum += shared[k++] * f[j]
      if (sum > 0) score += sum * output[i]
    }
    return score
  })
}
