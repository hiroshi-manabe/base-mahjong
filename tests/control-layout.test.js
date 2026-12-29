import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateControls, controlsFor, controlPositions } from '../src/games/control-layout.js';

const check = config => validateControls(config, key => {throw Error(key)});
const available = new Set(['rivers','settings','menu','autoWin','manualSort','suspend']);
const config = {
  slots: {topLeft: ['settings','orientation','rivers'], right:{buttons:['manualSort','autoWin'], x:-3, y:6, gap:10},
    bottomRight:['suspend','menu']},
  gap: 4, size:40, inset:12, single:'stagger', multiple:{align:'center', y:-20},
  portrait:{ slots:{bottom:['manualSort','autoWin']}, size:42 },
};

test('work control slots are strictly validated and cannot add a game action', () => {
  check(config);
  check({single:'right'});
  check({slots:{menu:['dora','labels'], topRight:{buttons:['menu'], axis:'y', size:30, width:42}}});
  for(const invalid of [
    null, [], {slots:null}, {slots:{left:['ron']}}, {slots:{left:['menu'],right:['menu']}},
    {slots:{menu:['menu']}}, {slots:{right:{axis:'z'}}}, {slots:{left:[]},portrait:{slots:{top:['call']}}},
    {slots:{top:{buttons:['manualSort'],x:1.5}}}, {size:24}, {gap:-1}, {bottom:'left'},
    {single:{align:'any'}}, {multiple:'all'}, {portrait:{portrait:{}}}, {slots:{unknown:[]}},
  ]) assert.throws(() => check(invalid),/table\.controlLayout/);
});

test('edge groups preserve requested order and anchor offsets, skipping unavailable controls', () => {
  const layout = controlPositions(config,available,1000,700,120);
  const byName = Object.fromEntries(layout.map(({name,x,y})=>[name,[x,y]]));
  assert.deepEqual(byName,{
    menu:[948,528], suspend:[904,528],
    settings:[12,12], rivers:[56,12], manualSort:[945,251], autoWin:[945,301],
  });
  assert.equal(controlPositions({...config,bottom:'table'},available,1000,700,120)[0].y,648);
});

test('portrait override changes slots together and preserves the menu when space runs out', () => {
  const portrait = controlsFor(config,true);
  assert.equal(portrait.inset,12);
  assert.equal(portrait.size,42);
  const layout = controlPositions(portrait,available,390,750,105);
  assert.deepEqual(layout.map(({name,x,y})=>[name,x,y]),[
    ['menu',336,12],['manualSort',151,591],['autoWin',197,591],
  ]);
  const cramped = {slots:{topLeft:['settings','menu'],topRight:['autoWin'],bottom:{buttons:['rivers'],y:300}}, size:60};
  const compact = controlPositions(cramped,available,190,285,120,70);
  assert.deepEqual(compact.map(item=>item.name),['menu','settings']);
  assert.equal(compact[0].w,70);
  assert.equal(compact[0].h,70);
});

test('only blocked shortcuts fold, and the menu stays on its edge if possible', () => {
  const slots = {left:['manualSort','autoWin','suspend'],topRight:['menu']};
  const positions = obstacles => controlPositions({slots},available,375,502,97,0,obstacles);
  const original = positions([]);
  const obstacles = [
    {left:2,top:190,right:24,bottom:210}, // middle shortcut only
    {left:253,top:4,right:372,bottom:30}, // counters at the top
    {left:74,top:34,right:330,bottom:58}, // far rack
  ];
  const [menu,...shortcuts] = positions(obstacles);
  assert.deepEqual(shortcuts,original.filter(p=>['manualSort','suspend'].includes(p.name)));
  assert.equal(menu.x,original[0].x);
  assert(menu.y>=58 && menu.y+menu.h<=405);
  assert.deepEqual(positions([]),original);
  // A mast covering the whole edge forces the menu to move inwards.
  const [moved] = positions([{left:300,top:0,right:375,bottom:405}]);
  assert.equal(moved.y,original[0].y);
  assert(moved.x+moved.w<=300);
  const [only] = positions([{left:0,top:0,right:375,bottom:405}]);
  assert.equal(only.name,'menu');
});
