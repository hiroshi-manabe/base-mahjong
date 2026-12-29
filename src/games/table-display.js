import { tableGeometry } from './geometry-options.js';
import { badgePlane, badgePosition, displayFor } from './display-options.js';

const seats = ['self', 'right', 'far', 'left'];
const active = new WeakMap();
const fixed = [
  '.river-anchor .mj-tile', '.rack-anchor .meld-piece', '.rack-anchor .concealed .tile-solid',
  '.nuki-row .mj-tile', '.tiles-wall [data-run] > div', '.hand-tile', '.compass',
  '[data-display-hub-projection="table"] .compass-face',
  '.rail-notice', '.table-type', '.table-summary', '.dora', '.rack-pieces .meld-piece',
].join(',');
const occupied = fixed + ',.call-btn,[data-control]';

function boxes(table, nodes) {
  const area = table.getBoundingClientRect();
  return [...nodes].filter(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden')
    .map(node => {
      const r = node.getBoundingClientRect();
      return {left:r.left-area.left, top:r.top-area.top, right:r.right-area.left, bottom:r.bottom-area.top};
    });
}

// Read the rendered targets, including the separate counter strip on phones.
// A fixed-resolution work is measured inside its own logical viewport.
export function controlObstacles(table) {
  const selectors = fixed + ',.nameplate,.table-counters,.opponent-hand .tile-crown,.rack-anchor .meld-piece > .mj-tile,[data-readout]';
  return boxes(table, table.querySelectorAll(selectors)).filter(r=>r.left<r.right && r.top<r.bottom);
}

// Re-evaluate badges as a group, including the player's header. No badges
// participate in tile planning. Changing their placement cannot shift tiles.
function placeBadges(table, definitions) {
  const current = [...table.querySelectorAll('.nameplate')];
  const planned = current.map(node => {
    const seat = seats.find((_,i) => node.classList.contains('seat-'+i));
    const requested = definitions?.[seat];
    // A free-standing toolbar no longer provides space for the portrait
    // above the far rack. Try the corners, never squeeze it into a stripe.
    if (seat === 'far' && table.hasAttribute('data-control-slots') &&
        node.closest('[data-rack-layout="wide"],[data-rack-layout="side-lanes"]')) {
      delete node.dataset.badgePlacement;
      if (node.offsetHeight < 24 && node.offsetWidth) return [node,requested,true];
    }
    return [node,requested,false];
  });
  const movable = planned.filter(([,spec,small]) => spec || small);
  for (const [node,spec] of planned) if (!spec) {
    delete node.dataset.badgePlacement;
    node.style.removeProperty('--badge-plane');
  }
  if (!movable.length || !table.clientWidth) return;
  const bounds = table.getBoundingClientRect();
  // Badge coordinates are table-relative, while the solved camera is
  // felt-relative. The toolbar and the author's bands can offset both axes.
  const felt = table.querySelector('#felt[data-perspective]');
  const distance = Number(felt?.style.getPropertyValue('--plane-distance'));
  let vanishing;
  if (distance > 0) {
    const rect = felt.getBoundingClientRect();
    vanishing = [rect.left-bounds.left + rect.width/2,
      rect.top-bounds.top + parseFloat(felt.style.getPropertyValue('--camera-y')) - distance];
  }
  const avoid = boxes(table, [...table.querySelectorAll(occupied), ...planned.filter(([,spec,small]) => !spec && !small).map(([n]) => n)]);
  for (const [node,requested,small] of movable) {
    let spec = requested;
    let point = spec && badgePosition(spec, bounds.width, bounds.height, avoid, vanishing);
    if (!point && small) {
      for (const y of [27,80,133]) {
        spec = {size:[166,44], at:[Math.floor(bounds.width)-90,y], fallback:[90,y]};
        point = badgePosition(spec,bounds.width,bounds.height,avoid);
        if (point) break;
      }
    }
    const plane = point && badgePlane(spec,point,vanishing)?.transform;
    if (plane) node.style.setProperty('--badge-plane',plane);
    else node.style.removeProperty('--badge-plane');
    if (!point) {
      if (small) node.dataset.badgePlacement = 'collapsed';
      else delete node.dataset.badgePlacement;
    } else {
      const [w,h] = spec.size;
      node.dataset.badgePlacement = small && spec !== requested ? 'corner' :
        point === spec.at ? 'primary' : 'fallback';
      for (const [key,value] of Object.entries({x:point[0],y:point[1],w,h}))
        node.style.setProperty('--badge-'+key, value + 'px');
      node.style.setProperty('--badge-angle',plane ? 'none' : (spec.angle ?? 0) + 'deg');
    }
    avoid.push(...boxes(table,[node]));
  }
}

// The dora button stays mounted throughout replacement draws. A dock
// without room falls back to the regular panel, keeping all five slots.
function placeDora(table, config) {
  const felt = table.querySelector('#felt');
  const panel = felt?.querySelector('.dora');
  if (!panel) return;
  const hub = felt.querySelector('.compass');
  const far = felt.querySelector('.rack-anchor.seat-2 .concealed');
  const above = config.doraAt === 'aboveHub' && felt.hasAttribute('data-above-hub');
  const side = config.doraAt === 'farRight' && far;
  if ((!above && !side) || !hub) {
    delete panel.dataset.docked;
    return;
  }
  const room = parseFloat(getComputedStyle(felt).getPropertyValue('--reserved-above-hub'));
  const anchor = (above ? hub : far).getBoundingClientRect();
  const bounds = felt.getBoundingClientRect();
  const tile = above ? Math.floor(Math.min((room-6)/1.48,(anchor.width-12)/5)) : 16;
  if (!(tile >= 10)) {
    delete panel.dataset.docked;
    return;
  }
  panel.dataset.docked = config.doraAt;
  panel.style.setProperty('--dock-tile',tile+'px');
  const width = panel.offsetWidth, height = panel.offsetHeight;
  const plan = tableGeometry(felt);
  if (!above && (plan?.farRight == null || plan.farAxis == null)) {
    delete panel.dataset.docked;
    return;
  }
  const x = above ? anchor.left + (anchor.width - width)/2 - bounds.left : plan.farRight + 7;
  const y = above ? anchor.top - (height+room)/2 - bounds.top : plan.farAxis - height/2;
  if (x < 0 || x + width > bounds.width || y < 0 || y + height > bounds.height ||
      (above && (width > anchor.width || height > room))) {
    delete panel.dataset.docked;
    return;
  }
  panel.style.setProperty('--dora-x',x+'px');
  panel.style.setProperty('--dora-y',y+'px');
}

export function mountDisplay(table, display, signal, slots = false) {
  active.get(table)?.abort();
  if (signal?.aborted) return;
  if (!display && !slots) {
    table.toggleAttribute('data-hide-rails',false);
    return;
  }
  display ??= {};
  const owner = new AbortController();
  active.set(table,owner);
  const media = matchMedia('(orientation: portrait)');
  let config, frame;
  const refresh = () => {
    if (frame || owner.signal.aborted) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      placeDora(table,config);
      placeBadges(table,config.badges);
    });
  };
  const update = () => {
    config = displayFor(display,media.matches);
    // Like the wall, keep this decoration policy until the next mount. Removing
    // it during teardown fetches both rail images before the screen is hidden.
    table.toggleAttribute('data-hide-rails', config.rails === 'off');
    for (const name of ['turn','winds','dealer','hubFrame','hubProjection','doraAt','doraBack','counters','portraits','safeMark','badgeMeter']) {
      const attr = 'data-display-' + name.replace(/[A-Z]/g,l => '-'+l.toLowerCase());
      if (config[name]) table.setAttribute(attr,config[name]);
      else table.removeAttribute(attr);
    }
    for (const key of ['notice','formatBadge']) {
      const position = config[key];
      table.toggleAttribute('data-display-' + key.toLowerCase(), !!position);
      ['x','y','w','h'].forEach((axis,i) => {
        const name = '--display-' + key.toLowerCase() + '-' + axis;
        if (position) table.style.setProperty(name,position[i]+'px');
        else table.style.removeProperty(name);
      });
    }
    for (const flag of ['dice','remaining','hub','stickInset','header','footer'])
      table.toggleAttribute('data-display-'+flag.toLowerCase(),!!config[flag] || config[flag] === 0);
    const [w,h] = config.hub || [];
    for (const [name,value] of [['width',w], ['height',h], ['stick',config.stickInset], ['header',config.header], ['footer',config.footer]]) {
      if (value == null) table.style.removeProperty('--display-'+name);
      else table.style.setProperty('--display-'+name,value+'px');
    }
    refresh();
  };
  update();
  media.addEventListener('change',update,{signal:owner.signal});
  const mutations = new MutationObserver(refresh);
  const resized = new ResizeObserver(refresh);
  if (slots || [display,display.portrait,display.landscape].some(v => v?.badges || v?.doraAt)) {
    mutations.observe(table,{subtree:true,childList:true});
    const felt = table.querySelector('#felt');
    if (felt && [display,display.portrait,display.landscape].some(v =>
        Object.values(v?.badges ?? {}).some(b => b.projection === 'table')))
      mutations.observe(felt,{attributes:true,attributeFilter:['style','data-perspective']});
    resized.observe(table);
  }
  const stop = () => owner.abort();
  signal?.addEventListener('abort',stop,{once:true});
  owner.signal.addEventListener('abort',() => {
    signal?.removeEventListener('abort',stop);
    mutations.disconnect();
    resized.disconnect();
    cancelAnimationFrame(frame);
    for (const key of table.getAttributeNames()) {
      if (key.startsWith('data-display-')) table.removeAttribute(key);
    }
    for (const name of [...table.style]) {
      if (name.startsWith('--display-')) table.style.removeProperty(name);
    }
    placeDora(table,{});
    placeBadges(table);
    active.delete(table);
  },{once:true});
}
