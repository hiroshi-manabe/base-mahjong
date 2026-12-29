import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../scripts/game-files.mjs';
import { displayFor, badgePlane, badgePosition, hubPlane } from '../src/games/display-options.js';
import { tableDice, meterData } from '../src/games/table-ornaments.js';
import { settlementData } from '../src/games/results.js';

const game = {formatVersion:1,id:'unit',title:'卓',
  players:[...'abcd'].map(id => ({id,name:id,stats:[3,3,3,3,3]}))};
const validate = display => validateGame({...game,table:{display}});
const badge = {at:[185,470],size:[130,45],angle:-10,fallback:[87,210]};

test('display settings inherit common values and keep orientation overrides local',()=>{
  const shared = {
    turn:'edge', winds:'corners', dealer:'pin', hubFrame:'recessed', hub:[540,300],
    dice:true, remaining:true, doraAt:'aboveHub', doraBack:'tile', counters:'hub',
    badgeMeter:'power', portraits:'event', safeMark:'triangle', ranks:true, resultActions:'nextFirst',
    hubProjection:'table', rails:'off',
    stickInset:18, header:24, footer:96, notice:[0,4096,30,360], formatBadge:[4096,0,480,18],
    badges:{self:badge,right:{...badge,projection:'table'},far:badge,left:badge},
  };
  const portrait = {rails:'wood', dice:false, portraits:'turn', hub:[100,44], hubProjection:'screen', doraAt:'farRight', stickInset:0};
  const landscape = {turn:'seat', winds:'score', dealer:'wind', hubFrame:'default', doraAt:'rail',
    doraBack:'slot', counters:'dora', portraits:'always', safeMark:'wind', resultActions:'default', footer:0};
  const config = {...shared,portrait,landscape};
  validate(config);
  assert.deepEqual(displayFor(config,true),{...shared,...portrait});
  assert.deepEqual(displayFor(config,false),{...shared,...landscape});
  assert.deepEqual(displayFor(undefined,false),{});
});

test('registration rejects unsupported placements, units and invalid orientation overrides',()=>{
  for (const display of [
    null, [], {unknown:'ignored'}, {turn:'timer'}, {rails:true}, {dealer:'hide'}, {doraBack:'front'},
    {badgeMeter:'skill'}, {remaining:1}, {ranks:'true'}, {dice:2}, {hub:[100,43]}, {hub:[541,300]},
    {stickInset:19}, {footer:-1}, {header:97}, {notice:[30,40]}, {formatBadge:[-1,0,30,18]},
    {notice:[0,0,481,18]}, {formatBadge:[2,3,33,17]}, {portrait:{badgeMeter:'score'}},
    {landscape:{landscape:{}}}, {portrait:{footer:0.5}}, {badges:{other:badge}},
    {hubProjection:'world'}, {portrait:{hubProjection:false}}, {landscape:{badges:{far:{...badge,projection:'camera'}}}},
    ...[{at:[20]}, {at:[-3,2]}, {size:[50,16]}, {size:[441,52]}, {angle:181},
      {angle:1.5}, {fallback:[4097,87]}, {rotate:0}].map(overrides=>({badges:{left:{...badge,...overrides}}})),
  ]) assert.throws(()=>validate(display),/table\.display/,JSON.stringify(display));
});

test('rotated table panels share a vanishing point and keep their short edges horizontal',()=>{
  const eye = [640,-1760];
  for (const [angle,x] of [[90,378],[-90,948]]) {
    const spec = {projection:'table',size:[106,61],angle};
    const at = [x,170];
    const {corners:[a,b,c,d]} = badgePlane(spec,at,eye);
    assert.equal(a[1],d[1]);
    assert.equal(b[1],c[1]);
    for (const [p,q] of [[a,b],[c,d]]) {
      const slope = ([u,v])=>(u-eye[0])/(v-eye[1]);
      assert.ok(Math.abs(slope(p)-slope(q))<1e-10);
    }
    assert.deepEqual(badgePlane(spec,at),badgePlane({...spec,projection:'screen'},at,eye));
  }
});

test('badge clearance is recomputed at the fallback point, including the wider near edge',()=>{
  const spec = {projection:'table',size:[180,120],at:[100,200],fallback:[380,210]};
  const eye = [500,-800];
  assert.deepEqual(badgePosition(spec,1000,600,[]),spec.at);
  assert.deepEqual(badgePosition(spec,1000,600,[],eye),spec.fallback);
  assert.equal(badgePosition(spec,1000,600,[{left:263,right:280,top:250,bottom:300}],eye),null);
  assert.equal(badgePlane(spec,[100,-770],eye),null);
});

test('a projected hub fits the reserved height at both edges for any table lens',()=>{
  for (const distance of [780,2068,3200]) {
    const matrix = hubPlane(distance,216).slice(9,-1).split(',').map(Number);
    for (const y of [-108,108]) {
      const w = 1+matrix[7]*y;
      assert.ok(Math.abs((matrix[5]*y+matrix[13])/w-y)<1e-8);
      assert.ok(Math.abs(matrix[0]/w-(1+y/distance))<1e-8);
    }
  }
});

test('badge clearance includes rotation, boundaries and a two-pixel guard around tiles',()=>{
  const spec = {at:[80,60],size:[100,30],fallback:[200,130]};
  const fit = (angle, blockers=[]) => badgePosition({...spec,angle},300,200,blockers);
  const tile = {left:132,top:45,right:175,bottom:75};
  assert.deepEqual(fit(0,[tile]),spec.at);
  assert.deepEqual(fit(0,[{...tile,left:131}]),spec.fallback);
  const below = {left:75,top:90,right:95,bottom:125};
  assert.deepEqual(fit(0,[below]),spec.at);
  for (const angle of [45,-45,90,-90]) assert.deepEqual(fit(angle,[below]),spec.fallback);
  assert.equal(fit(90,[below,{left:185,top:100,right:230,bottom:148}]),null);
  assert.equal(badgePosition({...spec,at:[50,15],angle:45},155,100,[]),null);
});

test('cosmetic dice are stable for a hand and render two valid nine-cell grids',()=>{
  const round = {roundWind:'南',handNumber:3,honba:2};
  const dice = tableDice(round);
  assert.equal(tableDice({...round}),dice);
  assert.notEqual(tableDice({...round,honba:3}),dice);
  assert.match(dice,/aria-hidden="true"/);
  const grids = [...dice.matchAll(/<i>(.*?)<\/i>/g)];
  assert.equal(grids.length,2);
  for (const [,grid] of grids) {
    const pips = grid.match(/<b>/g).length;
    assert(pips >= 1 && pips <= 6);
    assert.equal(grid.match(/<(?:b|span)>/g).length,9);
  }
});

test('power meters follow the named player, including empty charges, and fall back to points',()=>{
  const player = {id:2,score:24300};
  const state = {scenario:{charges:{1:{balance:1,capacity:2},2:{balance:3,capacity:4}}}};
  const meter = meterData(state,player,'power');
  assert.equal(meter.label,'能力残量 3 / 4');
  assert.match(meter.html,/--charge:75%;--unit:25%/);
  state.scenario.charges[2].balance = 0;
  assert.match(meterData(state,player,'power').html,/--charge:0%/);
  const points = meterData(state,player,'score');
  assert.match(points.html,/24,300/);
  assert.deepEqual(meterData({},player,'power'),points);
  state.scenario.charges[2].capacity = 0;
  assert.deepEqual(meterData(state,player,'power'),points);
});

function seats(count,first,hand) {
  const east = (first+hand-1)%count;
  return Array.from({length:count},(_,id)=>({
    id,name:'P'+id,score:count===3 ? 35000 : 25000,wind:'東南西北'[(id-east+count)%count],
  }));
}
for (const count of [3,4]) {
  test(count+' players use the starting dealer to break ties through every hand and repeat',()=>{
    for (let first=0;first<count;first++) for (let handNumber=1;handNumber<=count;handNumber++) {
      const players = seats(count,first,handNumber);
      const result = {kind:'draw',title:'流局',revealed:[],deltas:players.map(()=>0)};
      const data = settlementData({players,handNumber,honba:3,roundWind:'南',result});
      for (const {id,beforeRank,afterRank} of data.seats) {
        const rank = (id-first+count)%count+1;
        assert.equal(beforeRank,rank);
        assert.equal(afterRank,rank);
      }
    }
  });

  test(count+' players compare initial scores with combined double ron and break the final tie',()=>{
    const players = seats(count,1,2);
    const win = winner => ({kind:'ron',winner,loser:2,points:8000,yaku:[],
      deltas:players.map(({id})=>id===2 ? -8000 : id===winner ? 8000 : 0)});
    const first = win(0);
    for (const p of players) p.score += first.deltas[p.id];
    const result = {...win(1),previousWins:[first]};
    const data = settlementData({players,handNumber:2,roundWind:'東',honba:0,result});
    assert.deepEqual(data.seats.map(s=>s.beforeRank),count===3 ? [3,1,2] : [4,1,2,3]);
    assert.deepEqual(data.seats.map(s=>s.afterRank),count===3 ? [2,1,3] : [2,1,4,3]);
  });
}
