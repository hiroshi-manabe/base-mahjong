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
