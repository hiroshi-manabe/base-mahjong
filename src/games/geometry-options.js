import { validatePlan } from './geometry-policy.js';
// Logical pixels in the playable felt, before scaling a fixed resolution.
// A request can be clipped by a wall, a kan lane or any of the 27 slots.
const limits = {
  hubY: [0, 4096], riverPitch: [8, 120], rackPitch: [8, 120],
  sideInset: [0, 2048], sideMin: [0, 2048], sideCenter: [0, 4096], farAxis: [0, 1024],
  rackSpan: [160, 4096], farSpan: [160, 4096], farHandOffset: [-512, 512], nearRoom: [4, 512],
  farRoom: [4, 512], edgeGap: [0, 128],
  aboveHub: [0, 128], hubDrift: [0, 512], sideAngle: [0, 24],
};

export function validateGeometry(value, fail) {
  function validate(input, path, nested) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return fail(path);
    validatePlan(input, path, fail);
    for (const [key, v] of Object.entries(input)) {
      const field = path + '.' + key;
      if (['policy','priority','kanLayout','continuation','overflow'].includes(key)) continue;
      if (!nested && ['landscape','portrait','sanma','yonma'].includes(key)) {
        validate(v, field, true);
      } else if (key === 'riverOffsets') {
        if (!v || typeof v !== 'object' || Array.isArray(v)) return fail(field);
        for (const [seat, offset] of Object.entries(v)) {
          if (!['self','right','far','left'].includes(seat) || !Array.isArray(offset) ||
              offset.length !== 2 || ![offset[0],offset[1]].every(n=>Number.isFinite(n) && Math.abs(n)<=512))
            fail(field+'.'+seat);
        }
      } else if (!Object.hasOwn(limits, key) || !Number.isFinite(v) ||
          v < limits[key][0] || v > limits[key][1]) fail(field);
    }
  }
  validate(value, 'table.geometry', false);
}

export function geometryFor(value = {}, landscape, three = false) {
  const { portrait, landscape: wide, sanma, yonma, ...base } = value;
  const result = { ...base, ...(landscape ? wide : portrait), ...(three ? sanma : yonma) };
  if (result.policy !== 'overflow') delete result.overflow;
  if (result.riverOffsets) result.riverOffsets = Object.freeze(Object.fromEntries(
    Object.entries(result.riverOffsets).map(([seat, pair])=>[seat,Object.freeze([...pair])])));
  return result;
}

// Estimate the short edge in table space before deciding whether two
// kans will fit in the same row. rackFrame then inverts the solved camera
// at the actual far line and clips against both ends of all three lanes.
export function rackLimit(request, width, height, camera) {
  const pitch = camera.pitch * Math.PI / 180;
  const center = request.hubY ?? .545 * height;
  const line = request.farAxis ?? request.rackPitch * 1.25;
  const f = (2050/1440) * width * camera.focal;
  const loss = (center - line) * Math.tan(pitch) / (camera.verticalScale * f);
  return Math.ceil(request.rackPitch / Math.max(.7, 1 - Math.max(0, loss)));
}

// Only the unopened row can borrow from the unused kan reserve. Leave
// room for the draw and use the tighter of both renderers before dealing.
export function fitFarHandOffset(target, rack, cssLength, cssScale, frame) {
  if (!target || rack.sanma) return 0;
  const closed = 14 * rack.tile + 13 + Math.round(.23 * rack.tile);
  const spare = (cssLength - closed) * cssScale;
  const projected = frame ? (2 * frame.halfAcross - 14.23) * frame.rackPitch : spare;
  const limit = Math.max(0, Math.floor(Math.min(spare, projected) / 2) - 1);
  return limit ? Math.max(-limit, Math.min(limit, Math.round(target))) : 0;
}

// The host keeps its private camera and hit targets. Publish only the
// dimensions of an empty table, independent of the current hand.
const solved = new WeakMap();

export function publishGeometry(felt, metrics) {
  solved.set(felt, Object.freeze(metrics));
}

export function tableGeometry(felt) {
  return solved.get(felt) ?? null;
}

// The hook runs once per layout, before the deal, with public dimensions
// only. A broken, missing or asynchronous planner always falls back to strict.
export function authorPlan(input, context, plan) {
  if (input.policy !== 'custom') return input;
  const base = { ...input, policy:'strict' };
  try {
    const patch = plan?.(Object.freeze({...context, defaults:Object.freeze({...base})}));
    if (patch?.then) {
      Promise.resolve(patch).catch(()=>{});
      throw Error();
    }
    if (!patch || typeof patch !== 'object' || Array.isArray(patch) ||
        ['portrait','landscape','sanma','yonma'].some(k=>k in patch)) throw Error();
    const result = structuredClone({...base,...patch});
    validateGeometry(result,()=>{throw Error();});
    if (result.policy !== 'custom') return result;
  } catch { /* isolate the author module */ }
  return { ...base, plannerFailed:true };
}
