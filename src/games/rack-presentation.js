import { rackFor } from './rack-options.js';

// Only emit rules for the named parts an author configured. All selector
// details stay in the framework. No free-form CSS values come from games.
export function rackRules(config) {
  const groups = {};
  const set = (selector, prop, value) => {
    if (value == null) return;
    (groups[selector] ??= []).push(prop + ':' + (typeof value === 'number' ? value + 'px' : value));
  };
  const {rows} = config;
  if (rows) {
    const position = key => rows.findIndex(r => r.role === key) + 1;
    set('', 'grid-template-rows', rows.map(row => row.height+'px').join(' '));
    set('', 'grid-template-columns', 'minmax(0,1fr) auto');
    if (position('actions')) set('.call-actions:not(:empty)','overflow-x','auto');
    set('', '--hand-row', rows.find(r => r.role === 'hand').height);
    set('.rack-pieces','grid-area',position('hand')+' / 1 / auto / -1');
    set('.rack-header','display','flex');
    set('.rack-header','grid-area',(position('bar') || position('status'))+' / 1');
    if (position('bar')) {
      set('.rack-foot','display','flex');
      set('.rack-foot','grid-area',position('bar')+' / 2');
    } else {
      set('.rack-foot','display','contents');
      set('.hand-state','grid-area',position('status')+' / 2');
      set('.hand-state','max-width','48cqw');
      set('.turn-message','align-self','center');
      set('.turn-message','padding',0);
      set('.call-actions:not(:empty)','grid-area',position('actions')+' / 1 / auto / -1');
      set('.call-actions:not(:empty)','align-self','start');
    }
  }
  set('','padding',config.padding?.map(n=>n+'px').join(' '));
  set('','gap',config.gap);
  set('','--action-row',config.actionHeight);
  set('.rack-pieces','--hand-limit',config.handLimit);
  set('.call-actions','gap',config.actionGap);
  if (config.actionAlign) set('.call-actions:not(:empty)','justify-content','safe '+config.actionAlign);
  const actions = rows?.length === 3 ? '.call-actions:not(:empty)' : '.rack-foot';
  set(actions,'padding-right',config.actionInset);
  if (config.actionOffset != null) set(actions,'translate','0 '+config.actionOffset+'px');
  set('[data-confirm-discard]','width',config.confirmWidth);
  set('[data-confirm-discard]','height',config.confirmHeight);
  set('[data-confirm-discard]','font-size',config.confirmFont);
  if (config.confirmHeight != null) set('[data-confirm-discard]','min-height',0);
  if (config.confirmWidth != null) set('[data-confirm-discard]','min-width',0);
  set('.nameplate','height',config.badgeHeight);
  if (config.badgeHeight != null) set('.nameplate','display','flex');
  set('.nameplate .portrait','width',config.portraitSize);
  set('.nameplate .portrait','height',config.portraitSize);
  set('.nameplate .seat-name','font-size',config.nameFont);
  set(':is(.turn-message,.hand-state)','font-size',config.statusFont);
  for (const [key, node] of [['headerInset','.rack-header'],['statusInset','.hand-state']]) {
    if (config[key] == null) continue;
    set(node,'align-self','start');
    set(node,'margin-top',config[key]);
  }
  return Object.entries(groups).map(([selector,declarations]) =>
    '#match-screen #table[data-work-rack] #rack '+selector+'{'+declarations.join(';')+'}').join('\n');
}

const mounts = new WeakMap();

export function mountRack(table, rack, signal) {
  mounts.get(table)?.();
  if (!rack || signal?.aborted) return;
  const sheet = table.ownerDocument.createElement('style');
  sheet.textContent = ['portrait','landscape'].map(direction =>
    '@media (orientation:'+direction+'){'+rackRules(rackFor(rack,direction==='portrait'))+'}').join('\n');
  const stop = () => {
    sheet.remove();
    table.removeAttribute('data-work-rack');
    signal?.removeEventListener('abort', stop);
    mounts.delete(table);
  };
  table.setAttribute('data-work-rack','');
  table.append(sheet);
  mounts.set(table,stop);
  signal?.addEventListener('abort', stop, {once:true});
}
