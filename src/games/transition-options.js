import { isImage } from './screens.js';

// A route changes the presentation of a real command. It cannot add a
// command, select another destination or give an extension a continuation.
const incoming = ['title','next','menu','win','draw','final'];
const outgoing = ['advance'];
const between = ['setup','start','resume','back','reselect'];
const bounds = {
  winIntroMs:[320,3000], limitIntroMs:[320,3000], yakumanIntroMs:[320,3000], yakuMs:[320,3000],
  winTotalMs:[0,3000], drawIntroMs:[0,2500], drawSeatMs:[350,2500], drawHoldMs:[0,2500], transferMs:[200,2500],
};
export function validateTransitions(value, fields, fail) {
  const duration = (v, key, min, max) => {
    if (!Number.isInteger(v) || v < min || v > max) fail(key);
  };
  function paint(spec, key) {
    if ('color' in spec && (typeof spec.color !== 'string' || !/^#[a-f\d]{6}$/i.test(spec.color))) fail(key+'.color');
    if ('image' in spec && (!isImage(spec.image) || !spec.image.startsWith('./'))) fail(key+'.image');
  }
  fields(value,'transitions',['routes','opening','timing']);
  if ('routes' in value) {
    fields(value.routes,'transitions.routes',[...incoming,...outgoing,...between]);
    for (const [name,spec] of Object.entries(value.routes)) {
      const key = 'transitions.routes.' + name;
      const times = incoming.includes(name) ? ['inMs'] : outgoing.includes(name) ? ['outMs'] : ['inMs','outMs'];
      fields(spec,key,[...times,'motion','color','image']);
      if (!times.some(t => t in spec)) fail(key);
      for (const time of times) if (time in spec) duration(spec[time],key+'.'+time,0,1500);
      if ('motion' in spec && !['fade','wipe','split'].includes(spec.motion)) fail(key+'.motion');
      paint(spec,key);
    }
  }
  if ('opening' in value) {
    const o = value.opening;
    const key = 'transitions.opening';
    fields(o,key,['seats','seatsMs','continueButton','round','roundMs','buildWall','dealMs','order','color','image']);
    if ('seats' in o && !['compass','lineup'].includes(o.seats)) fail(key+'.seats');
    if ('round' in o && !['badge','banner','table'].includes(o.round)) fail(key+'.round');
    if ('continueButton' in o && typeof o.continueButton !== 'boolean') fail(key+'.continueButton');
    if ('buildWall' in o && ![true,false,'parallel'].includes(o.buildWall)) fail(key+'.buildWall');
    if (o.buildWall === 'parallel' && o.roundMs === 0) fail(key+'.roundMs');
    if ('order' in o && !['together','turns'].includes(o.order)) fail(key+'.order');
    if (o.buildWall && !o.dealMs) fail(key+'.dealMs');
    for (const time of ['seatsMs','roundMs','dealMs']) if (time in o)
      duration(o[time],key+'.'+time,0,4000);
    paint(o,key);
  }
  if ('timing' in value) {
    fields(value.timing,'transitions.timing',Object.keys(bounds));
    for (const [k,v] of Object.entries(value.timing)) {
      if (k === 'transferMs' && v === 0) continue; // Directly show the settled balances.
      duration(v,'transitions.timing.'+k,...bounds[k]);
    }
  }
}

// Always use the final sorted slots. These are visibility counts, never
// an alternative allocation of tiles or a reconstruction of a hidden draw.
export function dealSteps(dealer, order, count = 4) {
  const dealt = Array(count).fill(0), steps = [];
  for (const n of [4,8,12,13]) {
    for (let turn = 0; turn < count; turn++) {
      dealt[(dealer + turn) % count] = n;
      if (order === 'turns' || turn === count - 1) steps.push(dealt.slice());
    }
  }
  return steps;
}
