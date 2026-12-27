import assert from 'node:assert/strict';
import test from 'node:test';
import { readGames, validateGame } from '../scripts/game-files.mjs';
import { yakuArt } from '../src/games/score-art.js';
import { readingData } from '../src/games/extension-host.js';
import { yakuClip } from '../src/yaku-voice.js';

const game = { formatVersion:1, id:'unit', title:'卓',
  players: [...'東南西北'].map((name,i) => ({ name, id:'p'+i })) };
const image = './results/name.svg';

test('score art can be supplied a label at a time and stays inside the game', () => {
  const check = scoreArt => validateGame({ ...game, scoreArt });
  for (const layout of ['classic','header','panel']) check({ layout });
  check({ yaku: { 'ダブ東': image, '役牌 發': image, '国士無双十三面': image } });
  check({ dora: { ドラ: { 20: image }, 赤ドラ: { 3: image } } });
  check({ limits: { 数え役満: image, 二倍役満: image } });
  for (const invalid of [null, [], { yaku: null }, { layout: 'overlay' }, { label: image },
    { yaku: { 'ドラ 2': image } }, { yaku: { 未定義: image } }, { limits: { 役満貫: image } },
    { dora: { 槓ドラ: { 1: image } } }, { dora: { 赤ドラ: { 4: image } } },
    ...['0','01','-3','21','1.5'].map(n => ({ dora:{ 裏ドラ:{ [n]:image } } })),
    ...[null, 'games/slate/yaku.png', './a/../a.svg','./code.js','https://example.org/m.svg']
      .map(path => ({ yaku:{ 平和:path } }))])
    assert.throws(() => check(invalid), /invalid scoreArt/);
  const effect = { id:'glow', apiVersion:1, target:'win.yaku', mode:'augment', module:'./glow.js' };
  validateGame({ ...game, extensions: [effect] });
  assert.throws(() => validateGame({ ...game, extensions:[{...effect,mode:'replace'}] }), /mode/);
});

test('an exact dora count takes priority over its own generic label, then plain text', () => {
  const art = { yaku:{ ドラ:'any', 断么九:'simple' }, dora:{ ドラ:{ 2:'two' } } };
  assert.deepEqual(yakuArt(art,{name:'ドラ',han:2}),{src:'two',glyphs:3});
  assert.deepEqual(yakuArt(art,{name:'ドラ',han:1}),{src:'any',glyphs:2});
  assert.equal(yakuArt(art,{name:'裏ドラ',han:2}),undefined);
  assert.equal(yakuArt(art,{name:'断幺九',han:1}).src,'simple');
  assert.equal(yakuArt(undefined,{name:'平和'}),undefined);
});

test('trial artwork follows the scored names and is excluded from the production catalog', () => {
  const { games, assets } = readGames(true);
  const release = readGames();
  for (const id of ['slate','voltage']) {
    assert.equal(release.games[id],undefined);
    const art = games[id].scoreArt;
    const labels = Object.keys(art.yaku).map(name => ({name}));
    for (const name of ['ドラ','裏ドラ','赤ドラ'])
      for (let han = 1; han <= (name === '赤ドラ' ? 3 : 20); han++) labels.push({name,han});
    assert.equal(labels.length,98);
    const paths = new Set(labels.map(label => {
      assert.ok(yakuClip(label), label.name);
      return yakuArt(art,label).src;
    }));
    for (const path of Object.values(art.limits)) paths.add(path);
    assert.equal(paths.size,113);
    for (const path of paths) {
      assert.ok(path.startsWith('games/'+id+'/score-art/') && assets.has(path), path);
      assert.ok(!release.assets.has(path));
    }
  }
});

test('one frozen double-wind cue refers to both original rows without retaining the result', () => {
  const rows = [0,2];
  const result = { winner:1, kind:'ron', hand:['hidden'], loser:3, previousWins:[{}] };
  const data = readingData(result, { name:'ダブ東', label:'場風 東・自風 東', han:2, rows },
    0, 2, '満貫', '2 翻');
  rows.push(4);
  assert.deepEqual(data, { kind:'ron',winner:1,name:'ダブ東',label:'場風 東・自風 東',han:2,
    yakuman:0,rows:[0,2],index:0,total:2,limit:'満貫',value:'2 翻' });
  assert.ok(Object.isFrozen(data) && Object.isFrozen(data.rows));
});

test('native result frames validate rects per phase, card order, slants and input clearance', async () => {
  const { frameFits } = await import('../src/games/result-frames.js');
  const check = frames => validateGame({ ...game, scoreArt:{frames} });
  const cards = [[0,380,240,90], [250,380,240,90], [500,380,240,90], [750,380,240,90]];
  const frames = {
    canvas:[1000,600],
    reading:{hand:[40,50,610,85],panel:[0,160,640,400],portrait:[615,0,385,500],slant:56,next:[740,500,230,70]},
    settlement:{seats:cards,notes:[0,150,640,80],replay:[0,485,205,60],details:[220,485,200,60],next:[725,485,230,60]},
    final:{cards,leader:[0,0,640,560],contours:cards.map(() => [0,0,95,8,100,70,10,100]),
      title:[30,500,230,70],next:[730,500,230,70]},
  };
  check(frames);
  check([frames,frames]);
  check({...frames,reading:{...frames.reading,content:{
    name:[10,164,175,60],dora:[210,164,160,60],ura:[380,164,160,60],yaku:[75,249,320,182],points:[88,492,428,55],
  }},final:{...frames.final,contours:cards.map(()=>[0,0,73,0,74,8,95,8,100,69,65,84,64,77,10,100])}});
  check({canvas:frames.canvas,final:{banner:[20,20,500,120],list:[0,160,950,335],
    title:[30,500,230,70],next:[730,500,230,70],mode:[300,500,230,70]}});
  assert.equal(frameFits(frames,'settlement',1000,600,4,0), true);
  assert.equal(frameFits(frames,'settlement',1000,600,3,0), false);
  assert.equal(frameFits(frames,'final',1000,600,4,1), false);
  assert.equal(frameFits(frames,'reading',1000,720,4,0), false);
  assert.equal(frameFits(frames,'reading',400,240,4,0), false);
  for (const bad of [null, [], [frames,{}], {}, {canvas:frames.canvas}, {...frames,unknown:{}},
    ...[{content:{}},{hand:null},{panel:[5,20,10,0]},{next:[0,0,130,70]},{slant:170},{next:[840,0,140,60]}]
      .map(update=>({...frames,reading:{...frames.reading,...update}})),
    ...[{portraits:cards.slice(1)}, {seats:[cards[0],...cards.slice(0,2)]}]
      .map(update=>({...frames,settlement:{...frames.settlement,...update}})),
    ...[{list:frames.reading.panel}, {title:undefined},{cards:[]},{portraits:cards},{contours:[[0,1,2]]},
      {contours:cards.map(()=>[100,0,90,0,100,60,0,100])}]
      .map(update=>({...frames,final:{...frames.final,...update}}))])
    assert.throws(()=>check(bad),/invalid scoreArt.frames/);
});
