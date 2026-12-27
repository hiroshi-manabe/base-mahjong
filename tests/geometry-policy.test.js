import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { desktopLayout, riverPieces } from '../src/desktop-layout.js';
import { authorPlan, geometryFor, validateGeometry } from '../src/games/geometry-options.js';
import { clearance, fitCost, rackPlan } from '../src/games/geometry-policy.js';
import { resolveRendering } from '../src/games/render-options.js';
import { separate } from '../src/physical/flight.js';
import { overflowOrder } from '../src/physical/overflow.js';

const allow = overflow => ({policy:'overflow', overflow});
const late = {discards:18, against:['rack']};
const kan = {kans:2, kanAgainst:['wall']};
const check = plan => validateGeometry(plan, path => { throw Error(path); });

test('Base and Tsukikage require full clearance for both formats and orientations', () => {
  for (const id of ['base','tsukikage']) {
    const game = JSON.parse(readFileSync(new URL('../src/games/'+id+'/game.json', import.meta.url)));
    for (const landscape of [true,false]) for (const sanma of [true,false]) {
      const plan = geometryFor(game.table?.geometry, landscape, sanma);
      assert.equal(plan.policy ?? 'strict','strict');
      assert.equal(clearance(plan),undefined);
    }
  }
});

test('only explicit exceptional pairs and valid counts may release clearance', () => {
  check({policy:'strict', priority:'center', hubDrift:0, sideAngle:24, sideMin:182});
  check(allow(late));
  check(allow(kan));
  check(allow({discards:26, against:['wall','rack'], kans:3, kanAgainst:['river','wall'], front:'river'}));
  for (const invalid of [null, {}, [], {discards:27,kans:4}, {discards:18}, {kans:1},
    {...late,discards:17}, {...late,discards:27}, {...late,discards:28}, {...late,discards:20.5},
    {...kan,kans:0}, {...kan,kans:4}, {...kan,kans:'2'}, {...kan,kanAgainst:[]},
    {...kan,kanAgainst:['rack']}, {...late,against:['river']}, {...late,against:['rack','rack']},
    {...late,front:'wall'}, {...late,unknown:true}])
    assert.throws(()=>check(allow(invalid)),/table\.geometry\.overflow/);
  for (const invalid of [{policy:'loose'}, {overflow:late}, {policy:'strict',overflow:late},
    {policy:'custom',overflow:kan}, {policy:'overflow'}, {priority:'hand'}, {hubDrift:-1},
    {sideAngle:25}, {sideMin:-1}, {sideMin:2049}, {kanLayout:'compact'}, {continuation:'left'}, {sanma:{yonma:{}}}])
    assert.throws(()=>check(invalid),/table\.geometry/);
});

test('format overrides orientation without leaking prior overflow permissions', () => {
  const config = {riverPitch:42, portrait:{...allow(late),riverPitch:21},
    landscape:allow(kan), sanma:{policy:'strict'}, yonma:{rackPitch:25}};
  check(config);
  assert.deepEqual(geometryFor(config,false,true),{riverPitch:21,policy:'strict'});
  assert.deepEqual(geometryFor(config,true,true),{riverPitch:42,policy:'strict'});
  const profile = geometryFor(config,false,false);
  assert.deepEqual(profile,{riverPitch:21,rackPitch:25,...allow(late)});
  const rule = clearance(profile);
  assert.deepEqual(rule,{...late,kans:4,kanAgainst:[],front:'depth'});
  assert.throws(()=>rule.against.push('wall'),TypeError);
  assert.deepEqual(clearance(geometryFor(config,true,false)),{...kan,discards:27,against:[],front:'depth'});
});

test('Level 2 must return a valid synchronous opt-in, otherwise it keeps the strict targets', () => {
  const context = {width:1280,height:607,landscape:true,sanma:false,wall:false};
  const config = {policy:'custom',rackPitch:30};
  const base = {policy:'strict',rackPitch:30};
  const chosen = authorPlan(config,context, input => {
    assert(Object.isFrozen(input) && Object.isFrozen(input.defaults));
    assert.deepEqual(input,{...context,defaults:base});
    return allow(late);
  });
  assert.deepEqual(chosen,{rackPitch:30,...allow(late)});
  for (const hook of [undefined,()=>{throw Error();},async()=>allow(kan),async()=>{throw Error();},
    ()=>null,()=>({policy:'custom'}),()=>({sanma:allow(kan)}),()=>({overflow:late}),
    ()=>allow({discards:16,against:['rack']})])
    assert.deepEqual(authorPlan(config,context,hook),{...base,plannerFailed:true});
  assert.deepEqual(authorPlan(base,context,()=>allow(late)),base);
});

test('paint exceptions only apply after the guaranteed discard or kan and to the named pair', () => {
  assert.equal(overflowOrder(clearance(allow(late))),undefined);
  for (const front of ['river','rack']) {
    const order = overflowOrder(clearance(allow({...late,...kan,front})));
    const hidden = (a,b)=>order.hidden[a|b] & (a|b);
    const river = order.river(17), tail = order.river(18), rack = order.rack(0);
    assert.equal(hidden(river,rack),0);
    assert.equal(hidden(tail,rack),front === 'rack' ? river : rack);
    assert.equal(hidden(tail,order.wall),0);
    assert.equal(hidden(order.rack(2),order.wall),0);
    assert.equal(hidden(order.rack(3),order.wall),order.wall);
    assert.equal(hidden(order.rack(3),river),0);
  }
});

test('a partial continuation row still protects the named number of ordinary discards', () => {
  for (let discards=18; discards<=26; discards++) {
    const order = overflowOrder(clearance(allow({discards,against:['wall'],front:'rack'})));
    for (let i=0; i<27; i++) {
      const mask = order.river(i) | order.rack(0) | order.wall;
      assert.equal(order.hidden[mask] & mask,i<discards ? 0 : order.wall);
    }
  }
});

test('inline and tiered kan thresholds include a draw, three gaps and room for pon upgrades', () => {
  const inline = rackPlan(68,1395,true);
  const tier = rackPlan(69,1395,true);
  assert(!inline.pair && tier.pair);
  assert.equal(rackPlan(69,1395,true,{kanLayout:'inline'}),undefined);
  assert(rackPlan(68,1395,true,{kanLayout:'tiered'}).pair);
  assert(rackPlan(69,1395,true,allow(late)).pair);
  // Long physical faces cost extra room along a run. A short face on
  // a stacked pon instead reaches farther inward from the rack axis.
  const elongated = rackPlan(68,1395,true,{},1.45);
  assert(elongated.pair && elongated.reach >= 1.5 * 1.45 * 68);
  assert(rackPlan(68,1395,true,{},1.25).reach > inline.reach);
  for (const kans of [1,2,3]) {
    const plan = rackPlan(69,1395,true,allow({...kan,kans}));
    assert.equal(plan.upperAt ?? 2,kans+1);
    const long = Math.round(1.34*69);
    const wide = 3*69+long, pon = 2*69+long;
    const hand = 2*69+1+Math.round(.23*69);
    const needed = Math.max(3*wide,kans*wide+(4-kans)*pon);
    assert(plan.length >= needed+hand+plan.start+3*plan.gap && plan.length <= 1395);
    assert(plan.reach >= 1.5*long);
  }
});

test('layout priority changes the preferred joint fit and leaves the hub drift interval free', () => {
  const target = {riverPitch:40,rackPitch:30,hubY:300,hubDrift:10};
  const score = (priority,river,rack,y=300)=>fitCost({...target,priority},river,rack,y);
  assert.equal(score('balanced',40,30,290),0);
  assert.equal(score('center',41,31,310),0);
  assert(score('center',40,30,315)>score('balanced',40,30,315));
  assert(score('river',40,27)<score('river',36,30));
  assert(score('rack',40,27)>score('rack',36,30));
});

function solve(continuation, policy = {}, extra = {}) {
  const rack = {layout:'side-lanes',tile:30,axis:169,reach:62,center:297,near:46,
    hubW:296,hubH:204,farAxis:38,farSpan:666,across:{reach:40},cameraGap:6,...extra,
    preferences:{continuation,riverPitch:42,priority:'river',...policy}};
  const portrait = {inset:13,width:85,height:208};
  const rendering = resolveRendering({mode:'physical',placement:'aligned',
    camera:{pitch:37,focal:1.05,verticalScale:.94}});
  return desktopLayout(1280,607,rack,portrait,rendering);
}

test('only the matching obstacle can free room, and all 27 river slots remain available', () => {
  const strict = solve('long');
  const relaxed = solve('long',allow(late));
  const wallOnly = solve('long',allow({...late,against:['wall']}));
  assert.equal(strict.riverPitch,wallOnly.riverPitch);
  assert(relaxed.riverPitch>strict.riverPitch);
  assert.deepEqual(solve('rows').vertical.map(r=>r.count),[6,6,6,6,3]);
  assert.deepEqual(solve('block').horizontal.map(r=>r.count),[6,6,6,3,3,3]);
  for (const continuation of ['auto','rows','block','long']) for (const policy of [{},allow(late)]) {
    const layout = solve(continuation,policy);
    const shape = {U:layout.width,A:layout.aspect};
    for (let seat=0; seat<4; seat++) {
      const ordinary = riverPieces(layout,seat);
      for (let turned=-1; turned<27; turned++) {
        const pieces = riverPieces(layout,seat,turned);
        assert.equal(pieces.length,27);
        const placed = [];
        for (const [i,p] of pieces.entries()) {
          if (i<turned) assert.deepEqual(p.center,ordinary[i].center);
          assert.equal(p.sideways,i===turned);
          const tile = {x:p.center[0],y:p.center[1],angle:p.sideways?90:0};
          if (seat%2) tile.angle+=90;
          // A late discard may overlap a rack, never an earlier river tile.
          for (const q of placed) assert(separate(shape,tile,q),continuation+' seat '+seat+' slot '+(i+1));
          placed.push(tile);
        }
        if (continuation==='long' && seat%2===0) {
          const sign = seat===0 ? 1 : -1;
          const edge = p => sign*p.center[1]+(p.sideways ? layout.width : layout.height)/2;
          for (let i=18; i<27; i++) {
            assert(Math.abs(edge(pieces[i])-edge(pieces[12]))<1e-6);
            assert(sign*(pieces[i].center[0]-pieces[i-1].center[0])>0);
          }
        }
      }
    }
  }
});


test('control clearance and a North rail take precedence over the preferred side angle and tail', () => {
  const adjusted = solve('block', {sideAngle:20,sideMin:201});
  assert(169+adjusted.shift>=201);
  const sanma = {north:26,sanma:true,far:60};
  const normal = solve('rows',{},sanma);
  const relaxed = solve('rows',allow(late),sanma);
  assert.equal(relaxed.riverPitch,normal.riverPitch);
  assert.equal(relaxed.shift,normal.shift);
  assert.equal(relaxed.cy,normal.cy);
});
