// The preview remains part of the rack. Works choose semantic anchors and
// clearance groups in logical table coordinates, never CSS selectors.
const anchors = ['discard', 'center', 'left', 'right'];
const groups = {
  portraits: '.nameplate',
  hub: '.compass',
  dora: '.dora, .dora-inspect',
  opponents: '.opponent-hand .tile-solid, .nuki-row .mj-tile',
  rivers: '.river-anchor .mj-tile',
};

export function validateWaitPanel(value, fields, fail) {
  const flags = ['markers', 'preview', 'current', 'remaining', 'scores', 'defaultScores'];
  const check = (entry, key, root = false) => {
    fields(entry, key, ['anchors', 'gap', 'avoid', 'compact', ...(root ? ['portrait', 'landscape', 'when', ...flags] : [])]);
    for (const [field, allowed] of [['anchors', anchors], ['avoid', Object.keys(groups)]]) {
      if (!(field in entry)) continue;
      const list = entry[field];
      if (!Array.isArray(list) || (field === 'anchors' && !list.length)
          || new Set(list).size !== list.length || list.some(name => !allowed.includes(name))) fail(key + '.' + field);
    }
    if ('compact' in entry && typeof entry.compact !== 'boolean') fail(key + '.compact');
    if ('gap' in entry && (!Number.isInteger(entry.gap) || entry.gap < 0 || entry.gap > 48)) fail(key + '.gap');
  };
  check(value, 'table.waitPanel', true);
  if ('when' in value && !['always', 'riichi', 'off'].includes(value.when)) fail('table.waitPanel.when');
  for (const flag of flags) {
    if (flag in value && typeof value[flag] !== 'boolean') fail('table.waitPanel.' + flag);
  }
  for (const name of ['landscape', 'portrait']) {
    if (name in value) check(value[name], 'table.waitPanel.' + name);
  }
}

// Orientation changes placement, never the information available to a player.
export function waitPolicy(panel = {}, {showHints, showWaitScores}, riichi) {
  const enabled = !!showHints && panel.when !== 'off' && (panel.when !== 'riichi' || !!riichi);
  return {
    markers: enabled && panel.markers !== false,
    preview: enabled && panel.preview !== false,
    current: enabled && panel.current !== false,
    remaining: enabled && panel.remaining !== false,
    scores: enabled && panel.scores !== false && (showWaitScores ?? panel.defaultScores ?? true),
  };
}

// Settings and help describe what a work offers, independent of saved preferences.
export function waitOptions(panel) {
  const options = waitPolicy(panel, { showHints: true, showWaitScores: true }, true);
  const details = options.preview || options.current;
  return {
    ...options, details, scores: details && options.scores,
    condition: panel?.when === 'riichi' ? 'リーチ選択中と立直後のみ。' : '',
  };
}

// Only the active discard or the current wait is public. In particular,
// never pass the hand, other candidates or the alternate scoring branch.
export function waitData(hint, {code, riichi, self, showScores, showRemaining = true}) {
  const declaring = !!(riichi && hint.riichiScores);
  const row = ({tile, remaining}) => showRemaining ? {tile, remaining} : {tile};
  const waits = hint.waits.map(w => Object.freeze({...row(w), ronYaku: declaring || w.ronYaku}));
  const data = {
    discard: code ?? null, declaring, dealer: self.wind === '東',
    riichi: declaring || self.riichi ? hint.riichiLevel || 1 : 0,
    furiten: !!hint.furiten, waits: Object.freeze(waits),
  };
  if (showScores) {
    const scores = declaring ? hint.riichiScores : hint.scores;
    data.scores = Object.freeze(scores.map(s => Object.freeze({
      ...row(s), ron: hint.furiten ? null : s.ron, tsumo: s.tsumo,
      payments: s.payments ? Object.freeze([...s.payments]) : null,
    })));
  }
  return Object.freeze(data);
}

// Test named anchors before sliding to the edge of a blocker. Use the
// available strip above the rack, where revealing the hint can't move a tile.
export function waitPosition({width, rackTop, w, h, target, controls, avoid}, {anchors = ['discard','center'], gap = 5}) {
  const min = Math.min(gap, (width - w) / 2);
  const max = width - w - min;
  const y = Math.max(0, rackTop - gap - h);
  const origin = {discard: target, center: width / 2, left: 0, right: width};
  const clamp = x => Math.max(min, Math.min(max, x));
  const fitsRow = r => r.top < y+h+gap && r.bottom > y-gap;
  const required = controls.filter(fitsRow);
  const preferred = avoid.filter(fitsRow);
  const points = anchors.filter(k => origin[k] != null).map(k => clamp(origin[k] - w/2));
  if (!points.length) points.push(clamp((width-w)/2));
  const edges = [...required, ...preferred].flatMap(r => [clamp(r.left-gap-w), clamp(r.right+gap)]);
  edges.sort((a,b) => Math.abs(a-points[0]) - Math.abs(b-points[0]));
  let best = null;
  for (const x of new Set([...points,...edges])) {
    if (required.some(r => r.left < x+w+gap && r.right > x-gap)) continue;
    let area = 0;
    for (const r of preferred) {
      const covered = Math.min(r.right+gap,x+w) - Math.max(r.left-gap,x);
      if (covered > 0) area += covered * (Math.min(r.bottom+gap,y+h) - Math.max(r.top-gap,y));
    }
    if (!best || area < best.area) best = {x,y,area};
    if (!area) break;
  }
  if (best) return best;
  // A wide panel may leave no horizontal space next to the action row.
  // Try the next free line above a control without moving that control.
  const higher = required.map(r => r.top).filter(top => top >= h+gap && top < rackTop);
  if (!higher.length) return null;
  return waitPosition({width, rackTop: Math.max(...higher), w, h, target, controls, avoid}, {anchors, gap});
}

export function mountWaitPanel(table, config, signal) {
  if (!config || signal?.aborted) return;
  const rack = table.querySelector('#rack');
  let observed;
  function update() {
    const panel = rack.querySelector('.wait-preview:not([hidden])');
    if (observed !== panel) {
      if (observed) resize.unobserve(observed);
      observed = panel;
      if (panel) resize.observe(panel);
    }
    if (!panel?.offsetWidth) return;
    const t = table.getBoundingClientRect();
    const r = rack.getBoundingClientRect();
    const options = {...config,...(t.width > t.height ? config.landscape : config.portrait)};
    panel.toggleAttribute('data-compact', !!options.compact);
    const hand = [...rack.querySelectorAll('[data-hand]')].find(e => e.dataset.hand === panel.dataset.waitTarget);
    const target = hand?.getBoundingClientRect();
    const list = selectors => selectors ? [...table.querySelectorAll(selectors)]
      .filter(e => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden')
      .map(e => {
        const b = e.getBoundingClientRect();
        return {left:b.left-t.left,top:b.top-t.top,right:b.right-t.left,bottom:b.bottom-t.top};
      }) : [];
    const {width:w,height:h} = panel.getBoundingClientRect();
    const result = waitPosition({
      width:t.width, rackTop:r.top-t.top, w,h, target:target && target.left-t.left+target.width/2,
      controls:list('.call-btn, #game-rail button, .rack-pieces'),
      avoid:list((options.avoid ?? Object.keys(groups)).map(k => groups[k]).join(',')),
    }, options);
    const style = panel.style;
    if (!result) {
      for (const key of ['left','top','right','bottom','transform']) style.removeProperty(key);
      return;
    }
    style.left = result.x+t.left-r.left-rack.clientLeft+'px';
    style.top = result.y+t.top-r.top-rack.clientTop+'px';
    style.right = style.bottom = 'auto';
    style.transform = 'none';
  }
  const resize = new ResizeObserver(update);
  resize.observe(table);
  resize.observe(rack);
  const changes = new MutationObserver(events => {
    if (events.some(e => e.target === rack || e.target.id === 'wait-preview' ||
      e.attributeName === 'data-badge-placement')) update();
  });
  changes.observe(table, {subtree:true, childList:true, attributeFilter:['data-wait-target','data-badge-placement','hidden']});
  signal?.addEventListener('abort', () => {
    resize.disconnect();
    changes.disconnect();
  }, {once:true});
}
