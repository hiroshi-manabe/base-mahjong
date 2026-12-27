import test from 'node:test';
import assert from 'node:assert/strict';
import { callChoices, handAction } from '../src/call-controls.js';
import { canSort, HandOrder, retainedHand } from '../src/games/hand-controls.js';
import { autoplayAction, canStartTenpaiAuto, TenpaiAuto } from '../src/games/autoplay.js';

const copy = { type:'discard', tile:'m5', drawn:false, id:'copy' };
const red = { type:'discard', tile:'m0', drawn:false, id:'red' };
const draw = { type:'discard', tile:'m5', drawn:true, id:'draw' };
const state = { hand:['m0','m5','m5','p2'], drawn:'m5', players:[{}], turn:0, phase:'playing',
  event:{type:'draw'}, actions:[copy,red,draw] };

const ready = {...state, shanten:0, previews:{m5:{waits:[{tile:'z1', remaining:0}],furiten:true}},
  actions:[...state.actions,{type:'riichi',tile:'m5',drawn:true}]};
const after = {...ready, drawn:null, actions:[], previews:{}, waits:['z1'], event:{type:'discard',player:0}};

test('tenpai auto preserves a legal wait and never declares riichi or calls by itself', () => {
  const auto = new TenpaiAuto();
  assert(!auto.action(ready));
  assert(canStartTenpaiAuto(ready));
  assert(canStartTenpaiAuto(after));
  assert(canStartTenpaiAuto({...state,players:[{riichi:true}]}));
  for (const change of [{phase:'result'}, {presenting:'配牌'}, {actions:[copy]}, {previews:{m0:ready.previews.m5}},
    {previews:{m5:{waits:[]}}}, {drawn:null, waits:[]}]) assert(!canStartTenpaiAuto({...ready,...change}));
  auto.update(ready,true);
  assert.equal(auto.action(ready),draw);
  for (const type of ['abort','exchange','nuki','kan']) {
    assert.equal(auto.action({...ready,actions:[draw,{type}]}),undefined);
  }
  const pass = {type:'pass'}, ron = {type:'ron'}, tsumo = {type:'tsumo'};
  const call = {...after,turn:1,event:{type:'discard',player:1},actions:[pass,{type:'kan'}]};
  auto.update(call);
  assert.equal(auto.action(call),pass);
  assert.equal(auto.action({...call,actions:[pass,ron]}),ron);
  assert.equal(auto.action({...ready,actions:[draw,tsumo]}),tsumo);
  assert.equal(auto.action({...ready,presenting:'配牌'}),undefined);
  auto.update({...after,waits:[]});
  assert(!auto.active);
});

test('tenpai auto waits through a kan or North choice and replacement, then resumes after discard', () => {
  for (const type of ['kan','nuki']) {
    const auto = new TenpaiAuto();
    const choice = {...ready,actions:[draw,{type}]};
    auto.update(choice,true);
    assert(auto.paused);
    assert.equal(auto.action(choice),undefined);
    auto.update({...after,event:{type,player:0}});
    auto.update({...after,event:{type:'dora'}});
    auto.update(ready);
    assert(auto.paused);
    assert.equal(auto.action(ready),undefined);
    auto.update(after);
    assert(!auto.paused);
    assert.equal(auto.action(ready),draw);
    auto.update({...after,phase:'result',actions:[{type:'next'}]});
    assert(!auto.active);
    auto.update({...ready,players:[{riichi:true}]});
    assert(!auto.active);
    auto.update(ready,true);
    auto.update({...ready,event:{type:'deal'}});
    assert(!auto.active);
  }
});

test('auto tsumogiri selects only the legal draw and keeps all special decisions manual', () => {
  assert.deepEqual(callChoices(state, {}), {manual:state.actions});
  assert.equal(callChoices(state, {}, true).automatic, draw);
  for (const extra of [{turn:1}, {phase:'result'}, {presenting:'配牌'}, {drawn:null},
    {drawn:'m0'}, {actions:[copy, red]}, {actions:[{type:'pass'}]}])
    assert.equal(callChoices({...state,...extra}, {}, true).automatic, undefined);
  for (const type of ['riichi','tsumo','abort','kan','nuki','exchange','pass']) {
    const special = {type};
    const options = {...state, actions:[...state.actions, special]};
    assert.deepEqual(callChoices(options, {}, true), {manual:options.actions});
    if (type === 'tsumo') assert.equal(callChoices(options, {autoWin:true}, true).automatic, special);
  }
});

test('a manual move is confined to the concealed row and does not rewrite legal decisions', () => {
  assert(canSort(state,false,null,{}));
  assert(!canSort(state,true,null,{}));
  assert(!canSort(state,false,'kan',{}));
  for (const extra of [{players:[{riichi:true}]},{turn:1},{actions:[]},{presenting:'立直'}, {phase:'result'},
    {hand:['z1']},{actions:[draw,{type:'tsumo'}]}]) assert(!canSort({...state,...extra},false,null,{autoWin:true}));
  const order = new HandOrder();
  order.arranging = true;
  order.choose(state.hand, 0);
  order.choose(state.hand, state.hand.length);
  assert.equal(order.source, 0);
  order.choose(state.hand, 2);
  assert.deepEqual(state.hand, ['m0','m5','m5','p2']);
  const sorted = order.view(state);
  assert.deepEqual(sorted.hand, ['m5','m5','m0','p2']);
  assert.equal(handAction(sorted, state.actions, false, 2), red);
  assert.equal(handAction(sorted, state.actions, false, 1), copy);
  assert.equal(handAction(sorted, state.actions, false, 4), draw);
  assert.equal(handAction(sorted, [copy], false, 2), undefined);
  order.choose(state.hand, 1);
  order.choose(state.hand, 1);
  assert.equal(order.source, null);
  order.update({...state, event:{type:'deal'}});
  assert.equal(order.view(state), state);
  assert(!order.arranging);
});

test('latest order survives an intervening call, identical draw and explicit suspend', () => {
  const start = ['m5','p2','m0','m5'];
  const order = new HandOrder();
  for (const invalid of [null, {}, ['p2'], ['m5','m5','p2','m5'], ['p2','m5','m0','m3']]) {
    order.restore(invalid,state.hand);
    assert.equal(order.tiles, null);
  }
  order.restore(start, state.hand);
  assert.deepEqual(order.tiles, start);
  order.discarded = 0;
  order.update({...state,event:{type:'discard'}});
  assert.deepEqual(order.tiles,['p2','m0','m5','m5']);
  order.update({...state,event:{type:'pon'},hand:['m0','p2']});
  assert.deepEqual(order.tiles,['p2','m0']);
  assert.deepEqual(retainedHand(start,['p2','m5','s1'],3), ['m5','p2','s1']);
  assert.deepEqual(start, ['m5','p2','m0','m5']);
});

test('temporary autoplay chooses among legal actions from public tiles and the player’s own rack', () => {
  const players = [...'東南西北'].map(wind=>({wind,discards:[],melds:[],riichi:false}));
  const hand = ['p1','p2','p3','p4','p5','p6','p7','p8','p9','s6','s7','s2','s2'];
  const declaration = {type:'riichi',tile:'z4',drawn:true};
  const ordinary = {...declaration,type:'discard'};
  const actions = [...new Set(hand)].map(tile=>({type:'discard',tile})).concat(ordinary, declaration);
  const table = {players, hand, drawn:'z4', phase:'playing', roundWind:'東', actions, dora:['p1']};
  assert.equal(autoplayAction(table), declaration);
  assert.equal(autoplayAction(table, [{...ordinary}]),undefined);
  assert.equal(autoplayAction(table, [ordinary, {type:'tsumo'}]),undefined);
  // No worker checkpoint, concealed opponent tiles or future wall are needed.
  const privateData = () => { throw Error('read private tiles'); };
  const publicOnly = {...table, get wall(){return privateData()}, get checkpoint(){return privateData()},
    players: players.map((p,i)=>i ? {...p,get hand(){return privateData()}} : p)};
  assert.equal(autoplayAction(publicOnly),declaration);
  assert.equal(autoplayAction({...table,previews:{z4:{furiten:true}}}),ordinary);
  const nuki = {type:'nuki',tile:'z4',drawn:true};
  assert.equal(autoplayAction({...table,rules:{sanma:true},actions:[...actions,nuki]}),nuki);
  const tsumo = {type:'tsumo'};
  assert.equal(autoplayAction({...table,actions:[...actions,tsumo]}),tsumo);
  const pass = {type:'pass'}, ron = {type:'ron'};
  assert.equal(autoplayAction({...table,actions:[ron,pass]}),ron);
  const pon = {type:'pon',tiles:['z5','z5','z5']};
  const calling = {...table, hand:[...hand.slice(0,10),'z1','z5','z5'],
    drawn:null, shanten:1, actions:[pon,pass]};
  assert.equal(autoplayAction(calling),pon);
  assert.equal(autoplayAction(calling,[pass]),pass);
  players[1].riichi = true;
  assert.equal(autoplayAction(calling),pass);
  for (const extra of [{phase:'result'}, {presenting:'配牌'}, {actions:[...actions,{type:'exchange'}]},
    {actions:[{type:'next'}]}, {actions:[]}]) assert.equal(autoplayAction({...table,...extra}),undefined);
});
