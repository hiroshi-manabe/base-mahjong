import test from 'node:test';
import assert from 'node:assert/strict';
import { readGames, validateGame } from '../scripts/game-files.mjs';
import { configureTable } from '../src/games/table-layout.js';

const { games, assets } = readGames(true);
const check = table => validateGame({
  id:'sample', title:'卓の検査', formatVersion:1, players:games['plain-table'].players, table,
});

test('static table colors and artwork accept partial overrides and resolve local assets', () => {
  check({skin:{accent:'#FF6701'}});
  check({skin:{frame:'bevel', images:{rail:'./strip.avif', seat:'seat.jpg'}}});
  for (const id of ['slate','voltage']) {
    const { skin } = games[id].table;
    for (const key of ['panel','text','muted','edge','accent','hub','ink','turn','emphasis'])
      assert.match(skin[key], /^#[0-9a-f]{6}$/i);
    for (const file of Object.values(skin.images)) {
      assert(file.startsWith('games/'+id+'/'));
      assert(assets.has(file), file);
    }
  }
  for (const skin of [
    null, [], {menu:true}, {frame:'metal'}, {ink:'#fff'}, {panel:123456},
    {turn:'red'}, {muted:'#ff0033;background:url(x)'}, {images:null},
    {images:{river:'tile.png'}}, {images:{texture:'../felt.jpg'}},
    {images:{seat:'https://outside.test/file.svg'}}, {images:{rack:'./code.js'}},
  ]) assert.throws(()=>check({skin}), /invalid table\.skin/);
});

test('corner controls and the next-draw marker are independent, reversible choices', () => {
  const attributes = new Set();
  const table = {
    style:{removeProperty(){},setProperty(){}},
    toggleAttribute(name, enabled) { if (enabled) attributes.add(name); else attributes.delete(name); },
  };
  for (const [settings, corners, unmarked] of [
    [{controls:'corners'},true,false],
    [{controls:'corners',wall:'tiles',wallOptions:{markNext:false}},false,true],
    [{controls:'corners',wall:'count'},false,false],
    [{controls:'corners',projection:'parallel'},false,false],
    [{controls:'corners',projection:'perspective',wall:'off'},true,false],
    [{wall:'tiles',wallOptions:{markNext:true}},false,false],
    [{wall:'tiles',wallOptions:{markNext:false}},false,true],
    [{wall:'tiles'},false,false],
  ]) {
    check(settings);
    configureTable(table,settings);
    assert.equal(attributes.has('data-corner-rail'), corners);
    assert.equal(attributes.has('data-unmarked-wall'), unmarked);
  }
  assert.throws(()=>check({controls:'left'}), /table\.controls/);
  assert.throws(()=>check({wall:'off',wallOptions:{markNext:false}}), /requires wall/);
  for (const markNext of ['false',1,null])
    assert.throws(()=>check({wall:'tiles',wallOptions:{markNext}}), /table\.wallOptions\.markNext/);
});

test('declaration artwork is local, bound to the matching announcement and independent of input', () => {
  const beat = {anchor:'seat',durationMs:850};
  const art = games.slate.table.announcementImages;
  assert.deepEqual(Object.keys(art).sort(),['chi','kan','pon','riichi','ron','tsumo']);
  for (const [key,file] of Object.entries(art)) {
    assert(assets.has(file));
    assert.notEqual(file,games.slate.table.actionImages[key]);
    const group = ['tsumo','ron'].includes(key) ? 'win' : key === 'riichi' ? key : 'call';
    check({announcements:{[group]:beat},announcementImages:{[key]:'./ink.svg'}});
    assert.throws(()=>check({announcementImages:{[key]:'./ink.svg'}}),/announcements/);
  }
  for (const entry of [{ron:'https://example.com/art.svg'},{chi:'../outside.svg'},{pass:'./ink.svg'}])
    assert.throws(()=>check({announcements:{win:beat,call:beat},announcementImages:entry}), /announcementImages/);
});
