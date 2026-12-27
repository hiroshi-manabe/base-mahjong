// The bar is optional. The table menu always has room for every owner's full
// text and action, even on the vertical tool strip and on a touch viewport.
export function tableNotice(owner, display, closeMenu) {
  const rail = document.getElementById('game-rail');
  const items = new Map();
  let badge, observer, layout, panel;

  function position() {
    if (!badge || owner.aborted) return;
    if (rail.closest('[data-control-slots][data-display-notice]')) {
      badge.hidden = false;
      return;
    }
    // Work only in the space between controls. In a wide layout the far
    // nameplate bridges the felt and the rail. Reserve its full desktop
    // width even before the first hand or while a seat is being redrawn.
    const width = rail.clientWidth;
    const occupied = [...rail.children].filter(n=>n!==badge && n.offsetWidth)
      .map(n=>[n.offsetLeft,n.offsetLeft+n.offsetWidth]);
    if (width >= 680) occupied.push([width/2-111,width/2+111]);
    occupied.sort((a,b)=>a[0]-b[0]);
    let room = 0, end = 0, edge = occupied[0]?.[1] ?? width;
    for (const [x,right] of occupied.slice(1)) {
      if (x-edge-12 > room) {
        room = x-edge-12;
        end = x-6;
      }
      edge = Math.max(edge,right);
    }
    const css = getComputedStyle(rail);
    badge.hidden = room < 92 || css.flexDirection !== 'row' || css.pointerEvents === 'none';
    if (!badge.hidden) {
      const size = Math.min(260,room);
      badge.style.width = size+'px';
      badge.style.left = (end-size)+'px';
    }
  }
  function refresh() {
    if (owner.aborted) return;
    if (panel?.isConnected) populate();
    if (!items.size) {
      observer?.disconnect();
      layout?.disconnect();
      badge?.remove();
      badge = null;
      return;
    }
    if (!badge) {
      badge = document.createElement('button');
      badge.className = 'rail-notice';
      badge.dataset.cmd = 'match-info';
      badge.setAttribute('aria-haspopup','dialog');
      badge.hidden = true;
      rail.append(badge);
      observer = new ResizeObserver(position);
      const sync = () => {
        for (const node of [rail,...rail.children]) if (node !== badge) observer.observe(node);
        position();
      };
      // After the first deal the opposite seat can move onto the rail.
      // A change in margins alone does not notify ResizeObserver.
      layout = new MutationObserver(sync);
      layout.observe(document.getElementById('felt'),{attributeFilter:['data-rack-layout','data-seat-strip']});
      layout.observe(rail,{childList:true});
      sync();
    }
    const label = [...items.values()].at(-1).label;
    if (badge.textContent !== label) badge.textContent = label;
    badge.title = label+'　卓上メニューで確認';
  }
  function populate() {
    const nodes = [];
    for (const [key,{label,details,action,fail}] of items) {
      const card = document.createElement('section');
      const title = document.createElement('strong');
      title.textContent = label;
      card.append(title);
      if (details) {
        const body = document.createElement('p');
        body.textContent = details;
        card.append(body);
      }
      if (action) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn';
        button.textContent = action.label;
        button.onclick = () => {
          if (owner.aborted || !button.isConnected || items.get(key)?.action !== action) return;
          closeMenu();
          try { Promise.resolve(action.run()).catch(fail); } catch { fail(); }
        };
        card.append(button);
      }
      nodes.push(card);
    }
    panel.replaceChildren(...nodes);
    panel.hidden = !nodes.length;
  }

  owner.addEventListener('abort',()=>{
    observer?.disconnect();
    layout?.disconnect();
    badge?.remove();
    panel?.remove();
    items.clear();
  },{once:true});
  if (display?.label) {
    items.set(owner,{label:display.label,details:display.details});
    refresh();
  }
  return {
    menu(root) {
      panel = document.createElement('div');
      panel.className = 'match-notices';
      root.prepend(panel);
      populate();
    },
    connect(signal,fail) {
      function clear() {
        if (items.delete(signal)) refresh();
      }
      signal.addEventListener('abort',clear,{once:true});
      return Object.freeze({
        show({label,details = '',action}) {
          if (owner.aborted || signal.aborted) return false;
          if (typeof label !== 'string' || !label.trim() || label.length > 80 ||
              typeof details !== 'string' || details.length > 1000 ||
              action !== undefined && (!action || typeof action.label !== 'string' || !action.label.trim() ||
                action.label.length > 32 || typeof action.run !== 'function')) throw Error('Invalid table notice');
          items.set(signal,{label,details,action:action && {label:action.label,run:action.run},fail});
          refresh();
          return true;
        },
        clear,
      });
    },
  };
}
