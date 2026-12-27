// Clearance is opt-in, per work. Never infer permission from a small screen,
// the number of tiles in a hand, a failed fit, or an unavailable extension.
const policies = ['strict','overflow','custom'];
const priorities = ['balanced','river','rack','center'];
const forbidden = (keys, allowed) => keys.some(key => !allowed.includes(key));
const object = v => v && typeof v === 'object' && !Array.isArray(v);
export function validatePlan(plan, path, fail) {
  if ('policy' in plan && !policies.includes(plan.policy)) fail(path+'.policy');
  if ('priority' in plan && !priorities.includes(plan.priority)) fail(path+'.priority');
  if ('kanLayout' in plan && !['auto','inline','tiered'].includes(plan.kanLayout)) fail(path+'.kanLayout');
  if ('continuation' in plan && !['auto','block','rows','long'].includes(plan.continuation)) fail(path+'.continuation');
  if (plan.policy !== 'overflow') {
    if ('overflow' in plan) fail(path+'.overflow');
    return;
  }
  const o = plan.overflow;
  const bad = field => fail(path+'.overflow'+(field ? '.'+field : ''));
  if (!object(o) || forbidden(Object.keys(o), ['discards','kans','against','kanAgainst','front'])) return bad();
  if ('front' in o && !['river','rack','depth'].includes(o.front)) bad('front');
  for (const [count, field, min, max, pairs] of [
    ['discards','against',18,27,['rack','wall']],
    ['kans','kanAgainst',1,4,['river','wall']],
  ]) {
    if (count in o && (!Number.isInteger(o[count]) || o[count]<min || o[count]>max)) bad(count);
    const list = o[field];
    if (o[count] < max) {
      if (!Array.isArray(list) || !list.length || forbidden(list,pairs) || new Set(list).size!==list.length) bad(field);
    } else if (field in o) bad(field);
  }
  if (!(o.discards<27 || o.kans<4)) bad();
}

export function clearance(request) {
  if (request?.policy !== 'overflow') return;
  const {discards=27,kans=4,against=[],kanAgainst=[],front='depth'} = request.overflow;
  return Object.freeze({discards,kans,front,against:Object.freeze([...against]),kanAgainst:Object.freeze([...kanAgainst])});
}

// A stack is always behind the first full kan. If two inline kans are
// guaranteed, the third full group goes there, even with intervening pons.
// Reserve the longer of four full groups with one stacked, and a rack
// immediately before the exception (remaining groups are ordinary calls).
export function rackPlan(width, room, sideLane, request = {}, aspect = 1.34) {
  // Keep room for both the CSS fallback and the authored physical tile.
  // A shorter long edge increases the inward reach of a stacked pon.
  const css = Math.round(1.34 * width);
  const long = aspect > 1.34 ? Math.max(css,Math.ceil(aspect*width)) : css;
  const short = aspect < 1.34 ? Math.min(css,aspect*width) : css;
  const draw = Math.round(.23 * width);
  const seam = Math.max(1, Math.round(.12 * width));
  const first = sideLane ? Math.ceil(.55 * long) : 1;
  const hand = 2 * width + 1 + draw;
  const full = 3 * width + long;
  const inline = hand + 4 * full + first + 3;
  const pair = request.kanLayout === 'tiered' || inline > room;
  if (pair && request.kanLayout === 'inline') return;
  const upperAt = pair && request.policy === 'overflow' && request.overflow.kans<4 ? request.overflow.kans+1 : 2;
  const base = hand + 4 * full - (pair ? (5 - upperAt) * width : 0);
  const gap = Math.min(seam, Math.floor((room - base - first) / 3));
  if (gap < 1 || 14 * width + 13 + draw > room) return;
  const start = Math.min(Math.floor(room) - base - 3 * gap, Math.round(width * (sideLane ? .85 : .5)));
  const depth = pair ? 2 * long + 2 : 2 * width;
  const length = Math.max(base + start + 3 * gap, 14 * width + 13 + draw);
  return { pair, gap, start, length, reach: depth - (pair ? long : short) / 2, ...(upperAt>2 ? {upperAt} : {}) };
}

export function fitCost(request, riverPitch, rackPitch, hubY) {
  const loss = (target, actual) => target ? Math.max(0, 1 - actual/target) : 0;
  const weight = field => request.priority === field ? 4 : 1;
  return weight('rack')*loss(request.rackPitch,rackPitch) +
    weight('river')*loss(request.riverPitch,riverPitch) +
    weight('center')*Math.max(0,Math.abs((request.hubY ?? hubY)-hubY)-(request.hubDrift ?? 0)) /
      (5*(request.riverPitch || 36));
}
