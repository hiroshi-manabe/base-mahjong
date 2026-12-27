import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame, readGames } from '../scripts/game-files.mjs';
import { dealSteps } from '../src/games/transition-options.js';

const game = { formatVersion:1, id:'unit', title:'卓',
  players: [...'東南西北'].map((name,id) => ({ name, id:'p'+id })) };

test('transitions are optional, bounded and confined to known screen changes', () => {
  const check = transitions => validateGame({ ...game,transitions });
  check({ opening:{ seatsMs:0, roundMs:0, dealMs:0 } });
  check({ opening:{ buildWall:'parallel', roundMs:1080, dealMs:1840 } });
  for (const transferMs of [0,200,2500]) check({ timing:{transferMs} });
  check({ routes:{ title:{ inMs:1500, motion:'wipe' }, setup:{outMs:0,inMs:30},
    menu:{inMs:230,color:'#012abc',image:'./sheet.svg'} }, timing:{ drawIntroMs:0,yakuMs:320 } });
  for (const value of [null,[],{routes:[]},{routes:{setup:{outMs:-1}}},{routes:{win:{outMs:2}}},
    {routes:{advance:{inMs:120}}},{routes:{menu:{inMs:1501}}},{routes:{title:{motion:'fade'}}},
    {routes:{reselect:{outMs:250,motion:'custom'}}},{routes:{online:{inMs:80}}},
    {routes:{start:{inMs:42,color:'red'}}},{routes:{resume:{inMs:64,next:'final'}}},
    {opening:{dealMs:42.1}},{opening:{round:'skip'}},{opening:{seats:'around'}},
    {opening:{continueButton:1}},{opening:{buildWall:true}},{opening:{order:'random'}},
    {opening:{buildWall:'all',dealMs:200}},{opening:{buildWall:'parallel',roundMs:0,dealMs:200}},
    {timing:{drawSeatMs:349}},{timing:{winIntroMs:NaN}},{timing:{yakuMs:99999}},
    {timing:{winTotalMs:-1}},{timing:{waitForMusic:false}},
    ...[null,'0',1,199,2501].map(transferMs => ({timing:{transferMs}})),
    ...['../outside.png','./other/../file.jpg','./bad.js','images/bg.svg','https://example.org/ui.svg']
      .map(image => ({opening:{image}}))])
    assert.throws(()=>check(value),/invalid transitions/);
  const module = {id:'test',target:'screen.transition',apiVersion:1,mode:'augment',module:'./effect.js'};
  validateGame({...game,extensions:[module]});
  assert.throws(()=>validateGame({...game,extensions:[{...module, mode:'replace'}]}),/mode/);
});

test('both examples resolve their own static assets without affecting release games', () => {
  const { games, assets } = readGames(true);
  for (const id of ['slate','voltage']) {
    const { opening } = games[id].transitions;
    assert(assets.has(opening.image));
    assert(opening.image.startsWith('games/'+id+'/'));
    assert(games[id].extensions.some(e=>e.target==='screen.transition'));
  }
  const release = readGames().games;
  for (const id of ['slate','voltage']) assert.equal(release[id], undefined);
});

test('dealing always opens 4, 4, 4 and 1 from the dealer in seat order', () => {
  for (let dealer=0; dealer<4; dealer++) {
    const order = dealSteps(dealer,'turns');
    assert.equal(order.length,16);
    let previous = [0,0,0,0];
    for (const [i,counts] of order.entries()) {
      for (let p=0; p<4; p++)
        assert.equal(counts[p]-previous[p], p===(dealer+i)%4 ? (i<12?4:1) : 0);
      previous = counts;
    }
    assert.deepEqual(order.filter((_,i)=>i%4===3), dealSteps(dealer,'together'));
    assert.deepEqual(previous,[13,13,13,13]);
  }
});
