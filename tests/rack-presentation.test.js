import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import { rackFor } from '../src/games/rack-options.js';
import { mountRack, rackRules } from '../src/games/rack-presentation.js';
import { geometryFor } from '../src/games/geometry-options.js';

const game = {formatVersion:1,id:'unit',title:'卓',
  players:[...'abcd'].map(id => ({id,name:id,stats:[3,3,3,3,3]}))};
const validate = (rack, geometry = {}) => validateGame({...game,table:{projection:'parallel', rack, geometry}});
const hand = {role:'hand',height:78};
const status = {role:'status',height:98};
const bar = {role:'bar',height:44};
const actions = {role:'actions',height:70};
const config = {
  rows:[bar, hand], actionGap:4, actionOffset:-6, confirmWidth:110,
  portrait:{rows:[actions, hand, status], padding:[0,6,0,6], actionOffset:0, actionHeight:52, confirmHeight:45},
  landscape:{handLimit:48},
};

test('fixed tracks inherit only the common settings and reserve empty lanes',()=>{
  validate(config);
  const wide = rackFor(config,false);
  const tall = rackFor(config,true);
  assert.deepEqual(wide, {rows:[bar, hand],actionGap:4,actionOffset:-6,confirmWidth:110,handLimit:48});
  assert.deepEqual(tall,{...config.portrait,actionGap:4,confirmWidth:110});
  assert.equal(rackRules(rackFor(undefined, false)), '');
  assert.match(rackRules(wide),/grid-template-rows:44px 78px/);
  assert.match(rackRules(tall),/grid-template-rows:70px 78px 98px/);
  assert.match(rackRules(tall),/grid-area:2 \/ 1 \/ auto \/ -1/);
  assert.match(rackRules(tall),/\[data-confirm-discard\]\{width:110px;height:45px;/);
  const geometry = {portrait:{farRoom:124,nearRoom:6,edgeGap:16,rackSpan:510}};
  validate(config, geometry);
  assert.deepEqual(geometryFor(geometry,false), geometry.portrait);
  assert.deepEqual(geometryFor(geometry,true), {});
});

test('malformed roles, units and nested overrides are rejected at registration',()=>{
  for (const rack of [null, [], {landscape:{portrait:{}}}, {unknown:2}, {actionHeight:'44px'},
    {actionInset:-1}, {actionAlign:'space-around'}, {padding:[0,6]}, {padding:[0,0,-1,0]},
    {portrait:{padding:[0,0,1.5,0]}}, {portrait:{rows:{}}}, {portrait:{rows:[hand]}},
    {rows:[hand,hand]}, {rows:[hand,status]}, {rows:[hand,actions,bar]}, {rows:[hand,actions,status,bar]},
    {rows:[hand,{...bar,height:0}]},{rows:[hand,{...bar,onclick:true}]}, {rows:[null,bar]},
  ]) assert.throws(()=>validate(rack), /table\.rack/, JSON.stringify(rack));
  for (const portrait of [{farRoom:3},{edgeGap:129},{rackSpan:'510px'}])
    assert.throws(()=>validate({}, {portrait}),/table\.geometry/);
});

test('reconfiguration and abort clean up only the owning table style',()=>{
  const sheets = new Set();
  const table = {
    ownerDocument:{createElement:()=>({remove(){sheets.delete(this);}})},
    append(node){sheets.add(node);},
    setAttribute(){this.active = true;}, removeAttribute(){this.active = false;},
  };
  const [a,b] = [new AbortController(),new AbortController()];
  mountRack(table, config, a.signal);
  mountRack(table, {rows:[hand,bar]}, b.signal);
  a.abort();
  assert.equal(sheets.size,1);
  assert.equal(table.active,true);
  assert.match([...sheets][0].textContent,/grid-template-rows:78px 44px/);
  b.abort();
  assert.equal(sheets.size,0);
  assert.equal(table.active,false);
  mountRack(table, config);
  mountRack(table);
  assert.equal(sheets.size,0);
});
