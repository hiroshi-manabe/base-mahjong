// All distances are in the logical table's CSS pixels, before viewport scaling.
const choices = {
  turn: ['seat', 'edge'], winds: ['score', 'corners'], dealer: ['wind', 'pin'],
  hubFrame: ['default', 'recessed'], doraBack: ['slot', 'tile'],
  hubProjection: ['screen', 'table'], rails: ['wood', 'off'],
  doraAt: ['rail', 'aboveHub', 'farRight'], counters: ['dora', 'hub'],
  portraits: ['always', 'event', 'turn'], safeMark: ['wind', 'triangle'],
  resultActions: ['default','nextFirst'],
  badgeMeter: ['none', 'score', 'power'],
};
const flags = ['remaining', 'ranks', 'dice'];
const isInt = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const pair = (a, x, y) => Array.isArray(a) && a.length === 2 && isInt(a[0], ...x) && isInt(a[1], ...y);

export function validateDisplay(display, fields, fail) {
  const names = [...Object.keys(choices), ...flags, 'stickInset', 'hub', 'badges', 'header', 'footer', 'notice', 'formatBadge'];
  function check(value, key, root = false) {
    fields(value, key, root ? [...names, 'portrait', 'landscape'] : names);
    for (const [name, options] of Object.entries(choices))
      if (name in value && !options.includes(value[name])) fail(key + '.' + name);
    for (const name of flags)
      if (name in value && typeof value[name] !== 'boolean') fail(key + '.' + name);
    for (const field of ['notice','formatBadge']) {
      if (!(field in value)) continue;
      const box = value[field];
      if (!Array.isArray(box) || box.length !== 4 || !pair(box.slice(0,2), [0,4096], [0,4096]) ||
          !pair(box.slice(2), [30,480], [18,360])) fail(key + '.' + field);
    }
    for (const band of ['header','footer'])
      if (band in value && !isInt(value[band],0,96)) fail(key + '.' + band);
    if ('stickInset' in value && !isInt(value.stickInset, 0, 18)) fail(key + '.stickInset');
    if ('hub' in value && !pair(value.hub, [100, 540], [44, 300])) fail(key + '.hub');
    if (!root && 'badgeMeter' in value) fail(key + '.badgeMeter');
    if ('badges' in value) {
      fields(value.badges, key + '.badges', ['self', 'right', 'far', 'left']);
      for (const [seat, data] of Object.entries(value.badges)) {
        const path = key + '.badges.' + seat;
        fields(data, path, ['at', 'size', 'angle', 'fallback', 'projection']);
        if ('projection' in data && !choices.hubProjection.includes(data.projection)) fail(path + '.projection');
        for (const field of ['at', 'fallback']) {
          if (field === 'at' || field in data) {
            if (!pair(data[field], [0,4096], [0,4096])) fail(path + '.' + field);
          }
        }
        if (!pair(data.size, [32, 440], [28, 330])) fail(path + '.size');
        if ('angle' in data && !isInt(data.angle,-180,180)) fail(path + '.angle');
      }
    }
  }
  check(display, 'table.display', true);
  for (const direction of ['portrait','landscape'])
    if (direction in display) check(display[direction], 'table.display.' + direction);
}

export function displayFor(display, portrait) {
  if (!display) return {};
  const { portrait: tall, landscape: wide, ...shared } = display;
  return { ...shared, ...(portrait ? tall : wide) };
}

// Intersect the camera's rays with the table plane. For a point (x,y)
// relative to the panel centre the denominator is 1 - y/depth. This
// keeps horizontal edges level and every depth edge aimed at the same
// vanishing point. Normalise the local scale at the authored anchor.
export function badgePlane({size:[w,h], angle = 0, projection}, [x,y], vanishing) {
  const radians = angle * Math.PI / 180;
  const c = Math.cos(radians), s = Math.sin(radians);
  const project = projection === 'table' && vanishing;
  const depth = project ? y - vanishing[1] : Infinity;
  const slope = project ? (x - vanishing[0]) / depth : 0;
  if (depth <= (Math.abs(w*s) + Math.abs(h*c))/2) return null;
  const corners = [];
  for (const [u,v] of [[-w,-h],[w,-h],[w,h],[-w,h]]) {
    const dx = (c*u-s*v)/2, dy = (s*u+c*v)/2;
    const k = 1/(1-dy/depth);
    corners.push([x+(dx+slope*dy)*k, y+dy*k]);
  }
  return {corners, transform: project
    ? `matrix3d(1,0,0,0,${slope},1,0,${-1/depth},0,0,1,0,0,0,0,1) rotate(${angle}deg)`
    : null};
}

// Fit the central plate exactly between the two reserved river edges.
// Its width at the midline is w. The ends widen/narrow by w*h/(2*d).
export function hubPlane(distance, height) {
  const half = height/2;
  const scale = 1 - (half/distance)**2;
  return `matrix3d(${scale},0,0,0,0,1,0,${-1/distance},0,0,1,0,0,${-half*half/distance},0,1)`;
}

// Reproject at the fallback point. Its lean may be completely different.
export function badgePosition(spec, width, height, blockers, vanishing) {
  const {at, fallback} = spec;
  for (const point of [at, fallback]) {
    if (!point) continue;
    const panel = badgePlane(spec, point, vanishing);
    if (!panel) continue;
    const xs = panel.corners.map(p=>p[0]), ys = panel.corners.map(p=>p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    if (left < 0 || right > width || top < 0 || bottom > height) continue;
    if (blockers.every(b => right + 2 <= b.left || left - 2 >= b.right ||
        bottom + 2 <= b.top || top - 2 >= b.bottom)) return point;
  }
  return null;
}
