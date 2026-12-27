// Authored placements move the existing legal controls as one transaction.
// Rejected candidates never move the hand, suppress an action or change order.
export const actionTypes = ['ron', 'tsumo', 'riichi', 'nuki', 'kan', 'pon', 'chi', 'abort', 'pass'];
const win = type => type === 'ron' || type === 'tsumo';
const kinds = [...actionTypes, 'win', 'call'];
const integer = (v,min,max) => Number.isInteger(v) && v >= min && v <= max;

export function validateActionLayout(layout, fields, fail) {
  const root = 'table.actionLayout';
  function check(spec, path) {
    fields(spec,path,['buttons','gap','row',...(path === root ? ['portrait'] : [])]);
    if ('gap' in spec && !integer(spec.gap,0,48)) fail(path+'.gap');
    if ('buttons' in spec) {
      fields(spec.buttons,path+'.buttons',kinds);
      for (const [key,button] of Object.entries(spec.buttons)) {
        const field = path+'.buttons.'+key;
        fields(button,field,['shape','places']);
        if ('shape' in button && !['round','circle','rect'].includes(button.shape)) fail(field+'.shape');
        if (!Array.isArray(button.places) || !button.places.length || button.places.length > 8) fail(field+'.places');
        for (const box of button.places) {
          if (!Array.isArray(box) || box.length !== 4 || !integer(box[0],0,4096) || !integer(box[1],0,4096) ||
              !integer(box[2],32,640) || !integer(box[3],32,640) ||
              (button.shape === 'circle' && box[2] !== box[3])) fail(field+'.places');
        }
      }
    }
    if ('row' in spec) {
      const row = spec.row;
      fields(row,path+'.row',['left','right','y','width','height','gap']);
      if (!integer(row.left,0,4096) || !integer(row.right,row.left+32,4096) ||
          !integer(row.y,0,4096) || !integer(row.width,32,640) || !integer(row.height,32,640) ||
          ('gap' in row && !integer(row.gap,0,48))) fail(path+'.row');
    }
  }
  check(layout,root);
  if ('portrait' in layout) check(layout.portrait,root+'.portrait');
}

function box(x,y,w,h,shape) {
  return {left:x-w/2,top:y-h/2,right:x+w/2,bottom:y+h/2,shape};
}

// Prefer the rightmost free interval that fits a full button row. If none
// fits, share the widest interval. Avoid squashing variants into one tile.
function fitRow(row, items, occupied, gap, width, height) {
  const {left,right,y,height:h,width:w,gap:space = gap} = row;
  const min = items.some(i=>i==='variant') ? 90 : Math.min(w,64);
  if (y-h/2 < 0 || y+h/2 > height || right>width) return;
  let intervals = [[left,right]];
  for (const r of occupied) {
    if (y+h/2+gap<=r.top || y-h/2>=r.bottom+gap) continue;
    intervals = intervals.flatMap(([a,b])=>[[a,Math.min(b,r.left-gap)],[Math.max(a,r.right+gap),b]])
      .filter(([a,b])=>b-a>=min);
  }
  const n = items.length;
  let chosen;
  for (const [a,b] of intervals) {
    const cell = Math.min(w,Math.floor((b-a-space*(n-1))/n));
    if (cell>=min && (!chosen || cell>=chosen.cell)) chosen = {cell,end:b};
  }
  if (!chosen) return;
  const {cell,end} = chosen;
  return items.map((_,i)=>box(end-cell/2-(n-i-1)*(cell+space),y,cell,h,'round'));
}

export function actionPositions(layout, types, width, height, occupied) {
  const {buttons = {}, row, gap = 4} = height >= width ? {...layout,...layout.portrait} : layout;
  const result = [];
  for (const type of types) {
    const category = win(type) ? 'win' : ['pon','chi','kan','nuki'].includes(type) ? 'call' : null;
    const spec = buttons[type] ?? (category && buttons[category]);
    const candidate = spec?.places.map(p=>box(...p,spec.shape ?? 'round')).find(b=>
      b.left>=0 && b.top>=0 && b.right<=width && b.bottom<=height &&
      ![...occupied,...result].some(r=>b.left<r.right+gap && b.right+gap>r.left && b.top<r.bottom+gap && b.bottom+gap>r.top));
    if (!candidate) break;
    result.push(candidate);
  }
  if (result.length === types.length) return result;
  if (!row) return;
  // Keep a winning action prominent only if the other options still fit.
  const first = types.findIndex(win);
  if (first>=0 && result[first]) {
    const rest = fitRow(row,types.filter((_,i)=>i!==first),[...occupied,result[first]],gap,width,height);
    if (rest) {
      rest.splice(first,0,result[first]);
      return rest;
    }
  }
  return fitRow(row,types,occupied,gap,width,height);
}

const blockers = [
  '.river-anchor .mj-tile','.opponent-hand .tile-solid','.rack-pieces .meld-piece','.hand-tile',
  '.nuki-row .mj-tile','.tiles-wall [data-run] > div','.nameplate','.compass','.dora','.dora-inspect',
  '#game-rail button','[data-readout]','.rail-notice','.table-type','.table-summary',
].join(',');
const active = new WeakMap();
const prefixes = ['x','y','w','h'];

export function mountActionLayout(table, layout, signal) {
  active.get(table)?.();
  if (!layout || signal?.aborted) return;
  const rack = table.querySelector('#rack');
  const reset = () => {
    for (const button of rack.querySelectorAll('[data-action-shape]')) {
      delete button.dataset.actionShape;
      for (const name of prefixes) button.style.removeProperty('--choice-'+name);
    }
  };
  function update() {
    const actions = [...rack.querySelectorAll('.call-actions .call-btn')];
    if (!actions.length) return;
    const types = actions.map(b=>b.dataset.decision ?? (b.classList.contains('variant') ? 'variant' :
      b.hasAttribute('data-call-picker') ? 'back' : null));
    if (types.includes(null)) return reset();
    const {width,height,left,top} = table.getBoundingClientRect();
    const occupied = [];
    for (const item of table.querySelectorAll(blockers)) {
      const r = item.getBoundingClientRect();
      if (r.width && r.height && getComputedStyle(item).visibility !== 'hidden') occupied.push({
        left:r.left-left,top:r.top-top,right:r.right-left,bottom:r.bottom-top,
      });
    }
    const positions = actionPositions(layout,types,width,height,occupied);
    if (!positions) return reset();
    positions.forEach(({left:x,top:y,right,bottom,shape},i)=>{
      const button = actions[i];
      button.dataset.actionShape = shape;
      const values = [x+left,y+top,right-x,bottom-y];
      prefixes.forEach((name,j)=>button.style.setProperty('--choice-'+name,values[j]+'px'));
    });
  }
  const mutations = new MutationObserver(update);
  mutations.observe(table,{subtree:true,childList:true,attributeFilter:['hidden','data-show-seats']});
  const size = new ResizeObserver(update);
  size.observe(table);
  size.observe(rack);
  const stop = () => {
    mutations.disconnect();
    size.disconnect();
    signal?.removeEventListener('abort',stop);
    reset();
    active.delete(table);
  };
  active.set(table,stop);
  signal?.addEventListener('abort',stop,{once:true});
  update();
}
