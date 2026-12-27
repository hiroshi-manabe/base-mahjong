// Geometry describes existing free-play controls only. It never names an
// opponent or overrides availability, the active format, or a table rule.
const setupParts = ['header','back','lengths','options','seats','shuffle','start'];
const pickerParts = ['grid','detail','confirm'];
const integer = (n, max) => Number.isInteger(n) && n > 0 && n <= max;
const overlaps = ([x,y,w,h],[u,v,a,b]) => x < u+a && u < x+w && y < v+b && v < y+h;

export function assertSetupLayouts(game) {
  for (const key of ['setup','book']) {
    const layout = game.screens?.[key]?.layout;
    if (layout === undefined) continue;
    const fail = field => { throw Error(`${game.id}.screens.${key}.layout${field} が正しくありません`); };
    if (!layout || typeof layout !== 'object' || Array.isArray(layout)) fail('');
    const setup = key === 'setup';
    const parts = setup ? [...setupParts] : pickerParts;
    if (setup && 'roster' in layout) parts.push('roster');
    const fields = ['canvas', 'portrait', 'accent', 'tint', 'slant', ...parts];
    if (setup) fields.push('seatColumns','seatGap','verticalLengths','conditions','backPaint');
    if (!setup || 'roster' in layout) fields.push('columns','rows');
    for (const field of Object.keys(layout)) if (!fields.includes(field)) fail('.'+field);
    function checkGeometry(spec, prefix, names=parts) {
      const { canvas } = spec;
      if (!Array.isArray(canvas) || canvas.length !== 2 || !canvas.every(n=>integer(n,8192))) fail(prefix+'.canvas');
      names.forEach((part,i) => {
        const r = spec[part];
        if (!Array.isArray(r) || r.length !== 4 || !r.every(Number.isFinite) ||
          r[0]<0 || r[1]<0 || r[2]<=0 || r[3]<=0 || r[0]+r[2]>canvas[0] || r[1]+r[3]>canvas[1] ||
          (!setup && r[1]<canvas[1]*.083) || names.slice(0,i).some(other=>overlaps(r,spec[other]))) fail(prefix+'.'+part);
      });
    }
    function checkBack(spec, path) {
      if (!('backPaint' in spec)) return;
      const p = spec.backPaint;
      const [x,y,w,h] = spec.back;
      if (!Array.isArray(p) || p.length !== 4 || !p.every(Number.isFinite) ||
        p[0]<x || p[1]<y || p[2]<=0 || p[3]<=0 || p[0]+p[2]>x+w || p[1]+p[3]>y+h) fail(path+'.backPaint');
    }
    function checkPage(page, path) {
      checkGeometry(page,path);
      if (setup) checkBack(page,path);
      if (!('conditions' in layout)) return;
      const c = page.conditions;
      if (!c || typeof c !== 'object' || Array.isArray(c)) fail(path+'.conditions');
      for (const field of Object.keys(c)) if (!['panel','options','create','back','backPaint'].includes(field)) fail(path+'.conditions.'+field);
      if (('back' in layout.conditions) !== ('back' in c)) fail(path+'.conditions.back');
      const coords = { canvas:page.canvas, back:page.back, header:page.header, ...c };
      checkGeometry(coords,path+'.conditions',['header','back','panel','create']);
      checkBack(coords,path+'.conditions');
      checkGeometry(coords,path+'.conditions',['header','back','options','create']);
      const [x,y,w,h] = c.panel;
      const [u,v,a,b] = c.options;
      if (u<x || v<y || u+a>x+w || v+b>y+h) fail(path+'.conditions.options');
    }
    checkPage(layout,'');
    if ('seatGap' in layout && (!Number.isFinite(layout.seatGap) || layout.seatGap < 0 || layout.seatGap > layout.canvas[0]*.1)) fail('.seatGap');
    if ('portrait' in layout) {
      const { portrait } = layout;
      if (!portrait || typeof portrait !== 'object' || Array.isArray(portrait)) fail('.portrait');
      const allowed = ['canvas',...parts];
      if (setup) allowed.push('backPaint');
      if ('conditions' in layout) allowed.push('conditions');
      for (const field of Object.keys(portrait)) if (!allowed.includes(field)) fail('.portrait.'+field);
      checkPage(portrait,'.portrait');
    }
    for (const name of ['accent','tint']) if (name in layout &&
      (typeof layout[name] !== 'string' || !/^#[0-9a-f]{6}$/i.test(layout[name]))) fail('.'+name);
    for (const name of ['slant','verticalLengths']) if (name in layout && typeof layout[name] !== 'boolean') fail('.'+name);
    for (const [name,max] of [['seatColumns',4],['columns',12],['rows',12]])
      if (name in layout && !integer(layout[name],max)) fail('.'+name);
  }
}
