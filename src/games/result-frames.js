// Rectangles use the logical screen, including the empty space around a
// narrow dialog. A skin can opt in one phase at a time.
const parts = {
  reading: ['hand','panel','portrait','next'],
  settlement: ['seats','notes','details','replay','next'],
  final: ['banner','list','title','next'],
};
const optional = {reading:['slant','content'], settlement:['portraits'], final:['mode','cards','portraits','leader','heading','contours']};
const buttons = ['next','replay','details','title','mode'];
const overlaps = ([x,y,w,h], [a,b,c,d]) => x < a+c && a < x+w && y < b+d && b < y+h;
const object = value => value && typeof value === 'object' && !Array.isArray(value);

export function validateResultFrames(frames, fail) {
  if (!Array.isArray(frames)) return validateSet(frames,fail);
  if (!frames.length || frames.length > 8) return fail('scoreArt.frames');
  for (const value of frames) validateSet(value,fail);
}

function validateSet(frames, fail) {
  const reject = at => fail('scoreArt.frames' + at);
  if (!object(frames) || !Array.isArray(frames.canvas) || frames.canvas.length !== 2 ||
      !frames.canvas.every(n => Number.isInteger(n) && n > 0 && n <= 16384)) return reject('.canvas');
  if (!Object.keys(parts).some(key => key in frames)) return reject('');
  const [width,height] = frames.canvas;
  for (const [phase, spec] of Object.entries(frames)) {
    if (phase === 'canvas') continue;
    if (!Object.hasOwn(parts,phase) || !object(spec)) return reject('.' + phase);
    const invalid = key => reject('.' + phase + '.' + key);
    const occupied = [];
    function rect(value,key,background = false) {
      if (!Array.isArray(value) || value.length !== 4 || !value.every(Number.isFinite)) return invalid(key);
      const [x,y,w,h] = value;
      if (x < 0 || y < 0 || w <= 0 || h <= 0 || x+w > width || y+h > height) return invalid(key);
      if (background) return;
      if (occupied.some(other => overlaps(other,value)) ||
          buttons.includes(key) && (overlaps(value,[width-50,0,50,50]) || h < 32 || w < 68)) return invalid(key);
      occupied.push(value);
    }
    const cards = phase === 'final' && 'cards' in spec;
    const required = cards ? ['cards','title','next'] : parts[phase];
    for (const key of required) if (!(key in spec)) return invalid(key);
    if (phase === 'final' && (cards && ('list' in spec || 'banner' in spec) ||
        !cards && ['portraits','leader','heading','contours'].some(k => k in spec) ||
        'portraits' in spec && 'leader' in spec)) return invalid('cards');
    for (const [key,value] of Object.entries(spec)) {
      if (!parts[phase].includes(key) && !optional[phase].includes(key)) return invalid(key);
      if (key === 'slant') {
        if (!Number.isFinite(value) || value < 0 || value > spec.panel?.[2] * .25) return invalid(key);
      } else if (key === 'content') {
        const labels = ['name','dora','ura','yaku','points'];
        if (!object(value) || Object.keys(value).length !== labels.length ||
            !Array.isArray(spec.panel)) return invalid(key);
        const [x,y,w,h] = spec.panel;
        for (const label of labels) {
          const box = value[label];
          rect(box,key + '.' + label,true);
          const [left,top,width,height] = box;
          if (left < x || top < y || left+width > x+w || top+height > y+h ||
              labels.some(other => label !== other && Array.isArray(value[other]) && overlaps(box,value[other])))
            return invalid(key + '.' + label);
        }
      } else if (key === 'contours') {
        // Clockwise corners in percent. Preserve a central safe area for
        // scores and names even in the most strongly sloped card.
        if (!Array.isArray(value) || value.length !== spec.cards?.length) return invalid(key);
        for (const points of value) {
          if (!Array.isArray(points) || ![8,16].includes(points.length) ||
              points.some(x => !Number.isFinite(x) || x < 0 || x > 100)) return invalid(key);
          const n = points.length / 2;
          if (points[0] > 18 || points[n-2] < 82 || points[n] < 82 || points.at(-2) > 18) return invalid(key);
          for (let i = 0; i < n; i += 2)
            if (points[i+1] > 34 || points[n+i+1] < 66 || i &&
                (points[i] < points[i-2] || points[n+i] > points[n+i-2])) return invalid(key);
        }
      } else if (key === 'seats' || key === 'cards' || key === 'portraits') {
        if (!Array.isArray(value) || ![3,4].includes(value.length) ||
            key === 'portraits' && value.length !== (spec.seats ?? spec.cards)?.length) return invalid(key);
        value.forEach((item,i) => rect(item,key + '[' + i + ']',key === 'portraits'));
      } else rect(value,key,key === 'portrait' || key === 'leader');
    }
  }
}

// Fall back to the ordinary scrollable sheet on a different screen or
// when a custom mode adds a control for which there is no authored slot.
export function frameFits(frames, phase, width, height, count, modes) {
  const spec = frames[phase];
  if (!spec || phase === 'settlement' && spec.seats.length !== count ||
      phase === 'final' && (modes > Number(!!spec.mode) || spec.cards && spec.cards.length !== count)) return false;
  const sx = width / frames.canvas[0], sy = height / frames.canvas[1];
  return Math.abs(sx / sy - 1) <= .02 && buttons.every(k =>
    !spec[k] || spec[k][2]*sx >= 68 && spec[k][3]*sy >= 32);
}

export function mountResultFrames(dialog, scene, frames, count, signal, detailsLabel) {
  const sets = Array.isArray(frames) ? frames : [frames];
  let width, height;
  const query = selector => scene.querySelector(selector);
  const final = scene.classList.contains('score-final');
  const win = scene.classList.contains('score-win');
  const controls = query('.score-controls');
  const rows = [...scene.querySelectorAll('.standing')];
  let details, detailed = false;
  if (win && sets.some(set => set.settlement)) {
    // Keep a route back to the full original sheet, including earlier wins.
    details = document.createElement('button');
    details.type = 'button';
    details.hidden = true;
    details.dataset.score = 'details';
    controls.prepend(details);
    details.addEventListener('click', () => {
      detailed = !detailed;
      update();
    }, {signal});
  }
  function place(selector, [x,y,w,h]) {
    const el = typeof selector === 'string' ? query(selector) : selector;
    if (!el) return;
    el.setAttribute('data-frame-slot','');
    el.style.setProperty('--fx', x / width * 100 + 'cqw');
    el.style.setProperty('--fy', y / height * 100 + 'cqh');
    el.style.setProperty('--fw', w / width * 100 + 'cqw');
    el.style.setProperty('--fh', h / height * 100 + 'cqh');
  }

  if (win) {
    const pay = query('.score-pay');
    const notes = document.createElement('div');
    notes.className = 'score-notes';
    notes.append(...pay.querySelectorAll('.score-pay-title,.payment-route'));
    pay.append(notes);
  }
  if ((win || final) && sets.some(set => (win ? set.settlement : set.final)?.portraits)) {
    for (let i = 0; i < count; i++) {
      const item = win ? query('.delta[data-seat="' + i + '"]') : rows[i];
      const face = item?.querySelector('.portrait')?.cloneNode(true);
      if (!face) continue;
      face.dataset.corner = i;
      face.setAttribute('aria-hidden','true');
      scene.prepend(face);
    }
  }
  function update() {
    const phase = final ? 'final' : scene.dataset.show === 'reading' ? 'reading' : 'settlement';
    const modes = controls.querySelectorAll('[data-cmd="mode"]').length;
    const frames = sets.find(set => frameFits(set,phase,innerWidth,innerHeight,count,modes));
    const boardDraw = phase === 'settlement' && dialog.hasAttribute('data-board-draw') && !dialog.hasAttribute('data-draw-details');
    const active = !!frames && (final || win || boardDraw);
    if (phase !== 'settlement') detailed = false;
    if (details) {
      details.hidden = !active || phase !== 'settlement';
      details.textContent = detailed ? '点棒移動' : detailsLabel;
    }
    for (const el of scene.querySelectorAll('[data-frame-slot]')) el.removeAttribute('data-frame-slot');
    delete dialog.dataset.resultFrame;
    if (!active || detailed) return;
    [width,height] = frames.canvas;
    const spec = frames[phase];
    dialog.dataset.resultFrame = phase;
    if (phase === 'reading') {
      const [x,y,w,h] = spec.panel;
      const edge = spec.slant ?? 0;
      const safe = w - edge;
      scene.style.setProperty('--cut', 100*edge/w + '%');
      place('.score-hero',spec.portrait);
      place('.score-scroll > .win-hand',spec.hand);
      place('.score-review',spec.panel);
      const c = spec.content;
      place('.score-nameplate',c?.name ?? [x+.04*safe,y,.43*safe,h*.19]);
      if (c) {
        place('.score-indicators:first-child',c.dora);
        place('.score-indicators:nth-child(2)',c.ura);
        place('.score-yaku',[c.yaku[0]-x,c.yaku[1]-y,...c.yaku.slice(2)]);
      } else place('.score-dora',[x+.48*safe,y,.51*safe,h*.19]);
      place('.score-award',c?.points ?? [x+.04*safe,y+h*.78,.92*safe,h*.22]);
      place('[data-score="skip"]',spec.next);
    } else if (phase === 'settlement') {
      const row = win ? '.delta' : '.draw-account';
      spec.seats.forEach((r,i) => place(row + '[data-seat="' + i + '"]',r));
      if (win) spec.portraits?.forEach((r,i) => place('[data-corner="' + i + '"]',r));
      if (win) place('.score-notes',spec.notes);
      else {
        const [x,y,w,h] = spec.notes;
        place('.draw-context',[x,y,w,h*.32]);
        place('.draw-reason',[x,y+h*.32,w,h*.68]);
        place('[data-score="skip"]',spec.details);
      }
      place(win ? '[data-score="details"]' : '.draw-details-button',spec.details);
      place('[data-score="replay"]',spec.replay);
      place('[data-action]',spec.next);
    } else {
      if (spec.cards) {
        if (spec.leader) place('.score-art',spec.leader);
        if (spec.heading) place('.score-standing-label',spec.heading);
        spec.cards.forEach((r,i) => {
          const row = rows[i];
          place(row,r);
          const points = spec.contours?.[i];
          row.toggleAttribute('data-shaped', !!points);
          if (!points) return;
          const path = points.filter((_,k) => k%2 === 0).map((x,k) => x + '% ' + points[2*k+1] + '%');
          row.style.setProperty('--rank-shape', 'polygon(' + path.join(',') + ')');
        });
        spec.portraits?.forEach((r,i) => place('[data-corner="' + i + '"]',r));
      } else {
        place('.score-final-hero',spec.banner);
        place('.standings',spec.list);
      }
      place('[data-cmd="title"]',spec.title);
      place('[data-cmd="choose"]',spec.next);
      if (spec.mode) place('[data-cmd="mode"]',spec.mode);
    }
  }
  window.addEventListener('resize', update, {signal});
  signal.addEventListener('abort',() => { delete dialog.dataset.resultFrame; },{once:true});
  update();
  return update;
}
