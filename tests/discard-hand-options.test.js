import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import test from 'node:test';
import { readDefinitions, readGames, root, validateGame } from '../scripts/game-files.mjs';
import { discardHandImages, handEffectKeys, resolveDiscardHand } from '../src/games/discard-hand-options.js';

const game = {
  formatVersion:1, id:'sample', title:'卓',
  players:['a','b','c','d'].map(id=>({id,name:id})),
};
const hook = {id:'hand', apiVersion:1, target:'table.discardHand', mode:'augment', module:'./hand.js'};
const table = discardHand => ({effects:{discardHand}});
const check = value => validateGame({...game, table:table(value)});
const image = './neutral.png';

test('all six hand effects are opt-in and stay off in both standard games', () => {
  assert(Object.isFrozen(handEffectKeys));
  assert.deepEqual(handEffectKeys,['discardHand','drawHand','meldHand','winHand','tenpaiHand','notenHand']);
  const { games } = readGames();
  for (const key of handEffectKeys) {
    for (const g of [games.base,games.tsukikage]) {
      assert.equal(discardHandImages(g.table?.effects?.[key]).size,0);
      assert(!g.extensions?.some(e=>e.target==='table.'+key));
    }
    validateGame({...game,table:{effects:{[key]:false}}});
  }
  for (const config of [undefined,false]) {
    assert.equal(resolveDiscardHand(config,0,'a'),undefined);
    assert.equal(discardHandImages(config).size,0);
  }
});

test('each effect validates its own artwork and reports the offending override', () => {
  for (const key of handEffectKeys) {
    const effects = Object.fromEntries(handEffectKeys.map(name=>[name,image]));
    const validate = config => validateGame({...game,table:{effects:{...effects,[key]:config}}});
    validate(false);
    validate(image);
    validate({characters:{a:{seats:{right:image}}}});
    for (const [config,path] of [
      [{opacity:.5},'image'],
      [{image:'../other.png'},'image'],
      [{image,characters:{stranger:image}},'characters.stranger'],
      [{image,characters:{b:{seats:{left:{grip:[0,2]}}}}},'characters.b.seats.left.grip'],
    ]) assert.throws(()=>validate(config), {message:'Game sample: invalid table.effects.'+key+'.'+path});
  }
});

test('one game-local image serves every phase and seat with a shared grip', () => {
  check(image);
  for (const seat of [0,1,2,3]) {
    assert.deepEqual(resolveDiscardHand(image,seat,'a'), {
      image, grip:[.5,.16], width:5, angle:0, opacity:1, shadow:true,
      poses:{reach:image,grip:image,release:image},
    });
  }
  assert.deepEqual([...discardHandImages(image)],[image]);
});

test('character, seat and character-seat overrides compose without leaking other pose sets', () => {
  const spec = {
    image, width:7, poses:{reach:'./reach.png'},
    seats:{across:{angle:180},left:false,right:'./right.png'},
    characters:{
      a:{image:'./a.png', poses:{release:'./relax.png'}, angle:20, shadow:false,
        seats:{across:{grip:[0,1],poses:{grip:'./closed.png'}},left:'./unused.png'}},
      b:false,
      c:{seats:{across:false}},
    },
  };
  check(spec);
  const result = resolveDiscardHand(spec,2,'a');
  assert.deepEqual(result,{
    image:'./a.png', width:7, grip:[0,1], angle:180, opacity:1, shadow:false,
    poses:{reach:'./a.png',grip:'./closed.png',release:'./relax.png'},
  });
  assert.throws(()=>{result.grip[1] = .6;});
  assert.throws(()=>{result.poses.reach = image;});
  assert.equal(resolveDiscardHand(spec,0,'a').angle,20);
  assert.equal(resolveDiscardHand(spec,1,'a').poses.release,'./right.png');
  assert.equal(resolveDiscardHand(spec,0,'c').poses.reach,'./reach.png');
  assert.equal(resolveDiscardHand(spec,3,'a'),undefined);
  assert.equal(resolveDiscardHand(spec,1,'b'),undefined);
  assert.equal(resolveDiscardHand(spec,2,'c'),undefined);
});

test('a work can supply artwork only for a particular seat or character', () => {
  const spec = {
    width:20, opacity:0, angle:-360,
    seats:{self:{image,width:.25}},
    characters:{b:{seats:{left:{image,angle:360}}}},
  };
  check(spec);
  assert.equal(resolveDiscardHand(spec,0,'b').width,.25);
  assert.equal(resolveDiscardHand(spec,3,'b').opacity,0);
  assert.equal(resolveDiscardHand(spec,2,'b'),undefined);
  assert.equal(resolveDiscardHand(spec,3,'a'),undefined);
  assert.deepEqual([...discardHandImages(spec)],[image]);
});

test('invalid image paths, bounds and unknown or recursive overrides fail at build time', () => {
  for (const bad of [
    true, null, [], {}, '', './.png', './x.js', './a/../x.png', './a//x.svg', 'public/a.png', 'https://example.org/a.jpg',
    {image,grip:[0]}, {image,grip:[.5,1.01]}, {image,grip:['0',1]}, {image,grip:[NaN,0]},
    {image,width:0}, {image,width:20.1}, {image,angle:361}, {image,angle:Infinity}, {image,shadow:'true'},
    {image,opacity:-.5}, {image,opacity:1.1}, {image,opacity:null}, {image,poses:{idle:image}},
    {image,poses:{grip:'./other/../foo.svg'}}, {image,seats:{opposite:image}},
    {image,characters:{unknown:image}}, {image,characters:{constructor:image}},
    {image,characters:{a:{unknown:false}}}, {image,characters:{b:{characters:{a:image}}}},
    {image,seats:{self:{seats:{left:image}}}}, {image,seats:{right:{characters:{}}}},
    {image,characters:{b:{seats:{right:{poses:{release:false}}}}}},
  ]) assert.throws(()=>check(bad), /invalid table\.effects\.discardHand/);
});

test('each hand effect accepts its own augment with either renderer and no artwork dependency', () => {
  const hooks = handEffectKeys.map(key=>({...hook,id:key.toLowerCase(),target:'table.'+key}));
  validateGame({...game,extensions:hooks});
  for (const mode of ['classic','physical'])
    validateGame({...game,table:{...table(image),rendering:{mode}},extensions:hooks});
  const renderer = {...hook,id:'arc',target:'table.renderer'};
  validateGame({...game,table:{rendering:{mode:'physical'}},extensions:[...hooks,renderer]});
  for (const entry of hooks) {
    assert.throws(()=>validateGame({...game,extensions:[...hooks,{...entry,id:'other'}]}),
      {message:'Game sample: invalid duplicate '+entry.target});
    for (const override of [{mode:'replace'},{target:[entry.target]},{apiVersion:2}])
      assert.throws(()=>validateGame({...game,extensions:[{...entry,...override}]}),/target, mode/);
  }
});

test('build resolves and verifies nested hand art in the author’s own game directory', t => {
  const dir = mkdtempSync(join(tmpdir(),'mahjong-hands-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const folder = join(dir,game.id);
  mkdirSync(join(folder,'hands'),{recursive:true});
  const effects = Object.fromEntries(handEffectKeys.map(key=>[key,{
    image:'./hands/palm.svg', seats:{right:'./hands/side.svg'},
    characters:{b:{seats:{left:{poses:{release:'./hands/'+key+'.svg'}}}}},
  }]));
  writeFileSync(join(folder,'game.json'),JSON.stringify({...game,table:{effects},extensions:[hook]}));
  writeFileSync(join(folder,'hand.js'),'export default function install() {}');
  const load = ()=>readDefinitions([relative(root,dir)]);
  const art = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>';
  for (const file of ['palm.svg','side.svg']) writeFileSync(join(folder,'hands',file),art);
  for (const key of handEffectKeys) {
    assert.throws(load,{message:'sample: missing asset ./hands/'+key+'.svg'});
    writeFileSync(join(folder,'hands',key+'.svg'),art);
  }
  const {games,assets} = load();
  assert.equal(assets.size,handEffectKeys.length+2);
  for (const key of handEffectKeys) {
    const config = games.sample.table.effects[key];
    const files = discardHandImages(config);
    assert.deepEqual(files,new Set(['palm','side',key].map(id=>'games/sample/hands/'+id+'.svg')));
    assert.equal(resolveDiscardHand(config,3,'b').poses.release,'games/sample/hands/'+key+'.svg');
    for (const file of files) assert.equal(assets.get(file),join(dir,file.slice('games/'.length)));
  }
});
