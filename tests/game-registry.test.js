import assert from 'node:assert/strict';
import test from 'node:test';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { readDefinitions, readGallery, readGames, root, validateGame } from '../scripts/game-files.mjs';
import { createLocalMatch } from '../src/engine/match.js';
import { games } from '../src/games/registry.js';
import { actionOrder, actionTypes } from '../src/games/table-options.js';
import { publicDiscard, publicScores } from '../src/games/extension-host.js';
import { presentationCheckpoint } from './fixtures/presentation.mjs';
import { checkpoint } from './fixtures/pacing.mjs';

const examples = readGames(true).games;
test('work credits accept named text and links without injecting HTML or navigating out of the notices', () => {
  const check = credits => validateGame({formatVersion:1,id:'credits',title:'卓',players:['a','b','c'].map(id=>({id,name:id})),credits});
  const row = {label:'作画',text:"A & B's studio"};
  check([row,{...row,url:'https://example.org/art?a=1&b=2'},{...row,url:'third_party/audio.md'}]);
  for (const bad of [null, {}, [null], [{...row,label:''}], [{...row,text:'<a>link</a>'}], [{...row,html:'test'}],
    ...[null, 1, 'data:,a', 'javascript:void(0)', 'http://example.org', 'https://u:p@example.org',
      'third_party/../private', '/third_party/audio.md'].map(url=>[{...row,url}])])
    assert.throws(()=>check(bad),/credits/);
});

test('games select an input method separately from their keyboard layout and optional kanji', () => {
  const players = ['a','b','c'].map(id=>({id,name:id}));
  const check = nameInput => validateGame({formatVersion:1,id:'sample',title:'卓',players,nameInput});
  for (const mode of ['native','hybrid','grid']) check({mode});
  for (const kanji of ['', '月影雀', '𠮷']) check({mode:'grid',layout:'ja',kanji});
  for (const bad of [null, {}, {mode:'ime'}, {mode:'grid',key:'a'}, {mode:'grid',layout:'constructor'},
    ...[12, '雀雀', 'a', '<', Array.from({length:51},(_,i)=>String.fromCodePoint(0x4e00+i)).join('')]
      .map(kanji=>({mode:'hybrid',kanji}))]) assert.throws(()=>check(bad), /nameInput/);
});

test('an author can register the port example with any input mode or omit nameInput', t => {
  // Follow the author guide without changing the checkout used by other tests.
  const dir = mkdtempSync(join(tmpdir(),'mahjong-registry-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  cpSync('tests/games/port',join(dir,'voyage'),{recursive:true});
  const file = join(dir,'voyage','game.json');
  const copy = JSON.parse(readFileSync(file,'utf8'));
  copy.id = 'voyage';
  assert(!Object.hasOwn(copy,'nameInput'));
  for (const mode of [undefined,'native','grid','hybrid']) {
    if (mode) copy.nameInput = {mode};
    writeFileSync(file,JSON.stringify(copy));
    const { games: { voyage } } = readDefinitions([relative(root,dir)]);
    assert.deepEqual(voyage.nameInput,copy.nameInput);
  }
});

test('story chapters validate styling and reuse the same registered image as other screens', t => {
  const dir = mkdtempSync(join(tmpdir(),'mahjong-story-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  cpSync('tests/games/port',join(dir,'port'),{recursive:true});
  const file = join(dir,'port','game.json');
  const g = JSON.parse(readFileSync(file,'utf8'));
  const mode = {id:'story',apiVersion:1,label:'夜の港',entries:['start'],module:'./port.story',
    chapterStyle:{tone:'dark',headingPanel:true,circle:false},backgrounds:{dock:'./beacon.svg'}};
  const check = entry=>validateGame({...g,modes:[entry]});
  check({...mode,chapterStyle:{tone:'light'}});
  for (const chapterStyle of [null,{tone:'blue'},{headingPanel:1},{circle:'off'},{overlay:true}])
    assert.throws(()=>check({...mode,chapterStyle}),/chapterStyle/);
  assert.throws(()=>check({...mode,module:'./trip.js'}),/chapterStyle/);
  for (const backgrounds of [[],null,{constructor:'./beacon.svg'},{dock:'../beacon.svg'},{dock:'./trip.js'}])
    assert.throws(()=>check({...mode,backgrounds}),/backgrounds/);
  writeFileSync(join(dir,'port','port.story'),'*start\nbg dock\nend');
  g.modes.push(mode);
  writeFileSync(file,JSON.stringify(g));
  const {games,assets} = readDefinitions([relative(root,dir)]);
  assert.equal(games.port.modes.at(-1).backgrounds.dock,'games/port/beacon.svg');
  assert.deepEqual([...assets.keys()],['games/port/beacon.svg']);
});

test('both standard games use static definitions, with legacy storage keys and no dependencies on trial games', () => {
  assert.equal(games.base.prefix,'tsukikage.v1.');
  assert.equal(games.tsukikage.prefix,'base-mahjong.tsukikage.v1.');
  for (const id of ['base','tsukikage']) {
    assert.equal(games[id].nameInput.mode,'hybrid');
    assert(!games[id].extensions?.length);
    const paths = readdirSync('src/games/'+id,{recursive:true});
    assert(!paths.some(path=>/\.(?:[cm]?js|css)$/.test(path)));
  }
  for (const id of ['plain-table','plain-plus','senpu','hanakari','yako','kyokuten','sumire','artwork','slate','voltage']) {
    assert(examples[id] && !games[id]);
  }
  assert.equal(new Set(Object.values(examples).map(g=>g.prefix)).size,Object.keys(examples).length);
  assert.equal(examples.artwork.mark,'games/artwork/indigo');
  const simple = examples['plain-table'];
  assert.deepEqual(simple.players.map(p=>p.id),['a','b','c','d']);
  assert(!simple.music && !simple.speech && !simple.art && !simple.dialogue && !simple.extensions);
});

test('character voice aliases resolve local files once, falling back to the character ID', t => {
  const dir = mkdtempSync(join(tmpdir(),'mahjong-voices-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const game = 'plain-table';
  const source = join(dir,game);
  cpSync('tests/games/'+game,source,{recursive:true});
  const file = join(source,'game.json');
  const work = JSON.parse(readFileSync(file,'utf8'));
  const voices = './{id}';
  const check = speech => validateGame({...work,speech});
  for (const speech of [{seats:true},{voices,seats:true},{voices:'./shared'},
    ...[null,[],{unknown:'shared'},{a:1},{a:'../shared'},{a:'constructor'}].map(ids=>({voices,ids}))])
    assert.throws(()=>check(speech),/invalid speech/);
  work.speech = {voices,ids:{a:'shared',b:'shared',d:'c'}};
  writeFileSync(file,JSON.stringify(work));
  const register = () => readDefinitions([relative(root,dir)]);
  assert.throws(register,/missing asset .*shared\.mp3/);
  for (const name of ['shared','c']) writeFileSync(join(source,name+'.mp3'),'');
  const {games,assets} = register();
  assert.equal(games[game].speech.voices,'games/plain-table/{id}');
  assert.deepEqual([...assets.keys()],['audio/games/plain-table/shared.mp3','audio/games/plain-table/c.mp3']);
});

test('numbered variants override declared poses for disjoint groups of roster IDs', () => {
  const players = ['00','01','02','03'].map(id=>({id,name:id,avatarOnly:id==='00'}));
  const check = art => validateGame({formatVersion:1,id:'sample',title:'卓',players,art});
  const win = ['./win.webp',800,500,130,80,60,-10];
  const numbered = {win,call:['./call.webp',700,400,400,220,80,0]};
  const slim = {players:['00','01'],silhouette:'slim',poses:{win:['./slim.webp',900,600,330,90,70,5]}};
  check({numbered});
  check({numbered:{...numbered,bonus:win},numberedVariants:{special:{players:['02'],poses:{bonus:win}}}});
  check({numbered,numberedVariants:{slim,second:{players:['03'],poses:{call:win}}}});
  assert.throws(()=>check({numberedVariants:{slim}}),/art\.numberedVariants/);
  assert.throws(()=>check({numbered,portraits:'./{id}-{pose}.webp'}),/art\.numbered/);
  for (const numberedVariants of [null,[],{constructor:slim},{'bad id':slim},{slim:null},
    {slim:{...slim,extra:true}},{slim:{...slim,silhouette:'unknown'}},{slim,other:{players:['01'],poses:{call:win}}},
    ...[undefined,'00',[],['00','00'],['missing'],[0]].map(players=>({slim:{...slim,players}})),
    ...[undefined,null,[],{},{typo:win},{riichi:win}].map(poses=>({slim:{...slim,poses}}))])
    assert.throws(()=>check({numbered,numberedVariants}),/art\.numberedVariants/);
  for (const bad of [null,win.slice(0,-1),[...win,1],
    ...['./win.png','./../win.webp','win.webp','https://example.org/win.webp',null].map(path=>[path,...win.slice(1)]),
    ...[[1,0],[2,-1],[3,NaN],[4,'80'],[5,0],[6,Infinity]].map(([index,value])=>win.with(index,value))]) {
    assert.throws(()=>check({numbered:{win:bad}}),/art\.numbered\.win/);
    assert.throws(()=>check({numbered,numberedVariants:{slim:{...slim,poses:{win:bad}}}}),
      /art\.numberedVariants\.slim\.poses\.win/);
  }
});

test('numbered artwork is embedded once per pose without expanding groups into player copies', t => {
  const dir = mkdtempSync(join(tmpdir(),'mahjong-numbered-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source = join(dir,'plain-table');
  cpSync('tests/games/plain-table',source,{recursive:true});
  const file = join(source,'game.json');
  const work = JSON.parse(readFileSync(file,'utf8'));
  const win = ['./win.webp',800,500,130,80,60,-10];
  const alternate = ['./alternate.webp',900,600,330,90,70,5];
  work.art = {numbered:{win},numberedVariants:{slim:{players:['a','c'],poses:{win:alternate}}}};
  writeFileSync(file,JSON.stringify(work));
  const register = () => readDefinitions([relative(root,dir)],{ids:[work.id],includePublic:true});
  const standard = readFileSync('src/games/base/art/win.webp');
  const replacement = readFileSync('src/games/base/art/yakuman.webp');
  writeFileSync(join(source,'win.webp'),standard);
  assert.throws(register,/alternate\.webp/);
  writeFileSync(join(source,'alternate.webp'),replacement);
  const {games,assets} = register();
  const {numbered,numberedVariants} = games[work.id].art;
  const embedded = bytes => 'data:image/webp;base64,'+bytes.toString('base64');
  assert.deepEqual(numbered.win,[embedded(standard),...win.slice(1)]);
  assert.deepEqual(numberedVariants,{slim:{players:['a','c'],poses:{win:[embedded(replacement),...alternate.slice(1)]}}});
  assert(![...assets.keys()].some(path=>path.endsWith('.webp')));
});

test('gallery definitions collect only the voice packs requested by selected demos', () => {
  const calls = ids => [...readGallery(ids).assets.keys()].filter(path=>path.startsWith('audio/calls/')).sort();
  assert.deepEqual(calls(['slate']),[]);
  assert.deepEqual(calls(['atelier','voltage']),
    ['female-1','female-2','male-1','male-2'].map(name=>'audio/calls/'+name+'.mp3'));
});

test('invalid declarations are caught at build time with a path to the problem', () => {
  const players = examples['plain-table'].players;
  const g = {id:'plain',title:'試験',formatVersion:1,players};
  const stats = examples['plain-plus'].extensions.at(-1);
  validateGame(g);
  for (const [partial,field] of [
    [{id:null},'id'], [{id:'constructor'},'id'], [{players:[...players,{id:'x',name:'X',stats:null}]},'stats'],
    [{players:[...players,{id:'x',name:'X',stat:[2,3,3,5,4]}]},'stat'],
    [{mark:'../other/mark'},'mark'], [{speech:{}},'speech'], [{sounds:{discard:'x.js'}},'discard'],
    [{extensions:null},'extensions'],
    [{formatVersion:2},'formatVersion'], [{id:'../a'},'id'], [{player:players},'player'],
    [{players:players.slice(2)},'players'], [{players:[...players,players[1]]},'players'],
    [{players:[...players,{id:'x',name:'X',stats:[1,2,3,4,6]}]},'stats'],
    [{table:{projection:'fixed'}},'projection'], [{table:{wall:'expose'}},'wall'],
    [{disclosure:'review'},'disclosure'], [{rules:{length:'one'}},'length'],
    [{music:{...games.base.music, loops:{invalid:[0,3,1,'曲']}}},'loops.invalid'],
    [{music:{...games.base.music, clips:{win:[-1,5,1,'曲']}}},'clips.win'],
    [{music:{...games.base.music, credits:[{...games.base.music.credits[0],url:'file:///music'}]}},'url'],
    [{music:{tracks:{},defaultTrack:'missing'}},'music'], [{themes:[['a','空','missing','green']]},'themes'],
    [{extensions:[stats,{...stats,id:'duplicate'}]},'duplicate replacement'],
    [{extensions:[{...stats,module:'./../base/run.js'}]},'module'],
    [{extensions:[{...stats,target:'engine.wall'}]},'target'],
    [{extensions:[{...stats,target:'table.stage',mode:'replace'}]},'target'],
    [{extensions:[{...stats,apiVersion:5}]},'apiVersion'],
  ]) assert.throws(()=>validateGame({...g,...partial}),error=>error.message.includes(field),field);
});

test('unsupported saved games are never silently reassigned or overwritten', () => {
  const old = presentationCheckpoint();
  function write() { assert.fail('overwritten'); }
  for (const values of [{gameId:'missing'}, {gameId:'tsukikage'}, {version:99}, {lineup:['01','02','03','removed']}]) {
    assert.throws(()=>createLocalMatch({gameId:'base',resume:{...old,...values}},()=>{},write), /Invalid game or lineup/);
  }
  assert.throws(()=>createLocalMatch({gameId:'constructor'}),/Invalid game or lineup/);
});

test('rearranging opponents’ concealed hands leaves the visible opening and notifications unchanged', t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const hands = ['m123456789p34s22','m123p4678s34679z2','m24568p2679s468z3','m13479p467s1358z4'];
  function play(order) {
    const states=[];
    const resume=checkpoint(order,['z7']);
    const game=createLocalMatch({resume,speedMs:0}, state=>{
      states.push([state.event, state.players, state.hand, state.drawn, state.actions, state.dora,
        publicDiscard(state.event), publicScores(state.players)]);
    });
    game.start();
    t.mock.timers.tick(0);
    game.dispose();
    assert(states.at(-1)[4].length);
    return states;
  }
  assert.deepEqual(play(hands),play([hands[0],hands[2],hands[3],hands[1]]));
});

test('call selection is opt-in per work and independent of call focus', () => {
  const { prefix, ...game } = examples['plain-table'];
  const check = table => validateGame({ ...game, table });
  check({});
  for (const callSelection of ['buttons','hand','both']) check({callSelection, layout:{callFocus:false}});
  for (const callSelection of [true, null, '', 'auto', ['hand']])
    assert.throws(() => check({callSelection}), /invalid table\.callSelection/);
  for (const id of ['base','tsukikage']) assert.equal(games[id].table.callSelection, 'both');
});

test('the opponent hand-discard origin is a table option for both renderers', () => {
  const { prefix, ...game } = examples['plain-table'];
  for (const mode of ['classic','physical']) {
    const check = fields => validateGame({ ...game, table: { rendering: { mode }, ...fields } });
    check({});
    for (const opponentTedashi of ['random','actual','center']) check({ opponentTedashi });
    for (const opponentTedashi of ['drawn','',true,null,['random']])
      assert.throws(() => check({ opponentTedashi }), /invalid table\.opponentTedashi/);
  }
});

test('work policies combine independently and presentation cannot suppress legal actions', () => {
  const {prefix, ...g} = examples['plain-table'];
  const valid = table => validateGame({...g, table});
  valid({orientation:'portrait',projection:'perspective',resolution:{portrait:[375,502]}});
  valid({orientation:'landscape',projection:'parallel',resolution:{landscape:[960,600]}});
  valid({actionOrder:['pass','pon'],wall:'tiles',wallOptions:{start:67,direction:'clockwise'}});
  valid({actionImages:{ron:'./buttons/ron.webp',pass:'pass.png'}});
  for (const type of actionTypes) for (const id of type === 'nuki' ? ['triad'] : ['slate','voltage'])
    assert.equal(examples[id].table.actionImages[type], 'games/'+id+'/buttons/'+type+'.svg');
  assert.deepEqual(actionOrder().slice(3,5), ['nuki','kan']);
  assert.deepEqual(actionOrder(examples.triad.table.actionOrder).slice(0,2), ['kan','nuki']);
  valid({wall:'tiles',wallOptions:{perspective:'standard',actionOverlap:0}});
  valid({wall:'tiles',wallOptions:{perspective:'deep',actionOverlap:32}});
  valid({layout:{surface:'continuous',labels:'hub',scores:'seat',hub:[174,128],callFocus:true}});
  valid({layout:{surface:'panels',labels:'seats',callFocus:false}});
  assert.deepEqual(actionOrder(['pass','pon']).slice(0,2), ['pass','pon']);
  assert.deepEqual(new Set(actionOrder(['pass','pon'])), new Set(actionTypes));
  for (const table of [
    {orientation:'north'}, {resolution:{}}, {resolution:{portrait:[800,600]}},
    {resolution:{landscape:[340,280]}}, {resolution:{portrait:[370,820.5]}},
    {resolution:{landscape:[4097,600]}}, {actionOrder:['pass','pass']}, {actionOrder:['wait']},
    {actionImages:null}, {actionImages:{discard:'discard.png'}}, {actionImages:{pass:''}},
    {actionImages:{chi:'../outside.webp'}}, {actionImages:{ron:'https://outside.com/ron.svg'}},
    {actionImages:{pon:'./pon.js'}}, {actionImages:{riichi:{src:'./riichi.png'}}},
    {wallOptions:{start:3}}, {wall:'tiles',wallOptions:{start:68}},
    {wall:'tiles',wallOptions:{insets:[-1,20,50]}}, {wall:'tiles',wallOptions:{direction:'reverse'}},
    {wall:'tiles',wallOptions:{perspective:'wide'}}, {wall:'tiles',wallOptions:{actionOverlap:-1}},
    {wall:'tiles',wallOptions:{actionOverlap:33}}, {wall:'tiles',wallOptions:{actionOverlap:1.5}},
    {layout:{hand:'10em'}}, {layout:{hub:[12,10]}}, {layout:{edge:0}}, {layout:{scores:'x'}},
    {layout:{surface:'x'}}, {layout:{labels:'none'}}, {layout:{callFocus:1}},
    {announcements:{call:{anchor:'seat',durationMs:0}}}, {standings:'custom'}, {payments:'manual'},
  ]) assert.throws(() => valid(table), /invalid table/);
});

test('replay controls are optional with independent viewer, storage and practice settings', () => {
  const check = replay => validateGame({formatVersion:1,id:'study',title:'卓',players:['a','b','c'].map(id=>({id,name:id})),replay});
  check({enabled:false});
  check({enabled:true, wall:true, practiceWall:false, wallLayout:'split', reveal:false});
  check({enabled:true, wall:false, practiceWall:true, wallLayout:'panel'});
  check({enabled:true, editor:false, exchange:false, reveal:false, takeover:false, position:'bottom',
    density:'compact', screen:'table', defaultView:'seat', speeds:[0.25, 1, 8], limit:200});
  for (const bad of [null,[], {enabled:1},{editor:0},{speeds:[]},{speeds:[1,1]}, {speeds:[NaN]},
    {speeds:[.24]},{speeds:[9]}, {limit:0},{limit:201},{position:'center'},{defaultView:'hidden'},
    {wall:1},{wallLayout:'tiles'},{practiceWall:'yes'},{screen:'custom'},{density:'large'},{load:'game.js'}]) assert.throws(()=>check(bad),/replay/);
});
