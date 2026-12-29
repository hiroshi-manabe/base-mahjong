// The turn clock runs alongside the animation. Standard play waits for
// impact, even when the normal 195 ms wait for a reply has already expired.
// Fast play and an explicitly shorter preview still have a hard deadline.
export const standardDwell = 195;
export const throwMs = 300;
export function discardDuration(dwell, duration = throwMs) {
  return dwell < standardDwell ? Math.min(duration, dwell) : duration;
}

// D, in the 165 ms reference clock. Carry and descent are integrals of
// smoothstep velocity ramps, with continuous acceleration at both joins.
function ramp(t, start, end) {
  if (t <= start) return 0;
  if (t >= end) return t - (start + end) / 2;
  const u = (t - start) / (end - start);
  return (end - start) * u**3 * (1 - u/2);
}
export function smoothStep(t) {
  return t <= 0 ? 0 : t >= 1 ? 1 : t**3 * (10 + t * (6*t - 15));
}

const align = .875;
const carry = t => ramp(t, .162, .484) - ramp(t, .745, align);
const lower = t => ramp(t, .775, .9) - ramp(t, .9625, 1);
const run = carry(align), fall = lower(1);
// Vertical travel including the lead-in, in multiples of tile thickness.
export const dropHeights = fall / (fall - lower(align));

// Half speed until 260.625 ms, then smoothly regain the reference speed
// at 279.375 ms. The final tile thickness takes exactly 20.625 ms.
export const liftAt = .1782;
export const rackSwapAt = .242;
export const alignAt = 279.375 / throwMs;
export function discardMotion(t) {
  const ms = t * throwMs;
  const u = (ms + ramp(ms, 260.625, 279.375)) / 330;
  return {
    lift: smoothStep(u / .246),
    carry: t >= alignAt ? 1 : carry(u) / run,
    tip: smoothStep((u - .06) / .56),
    lower: t >= 1 ? 1 : lower(u) / fall,
  };
}
