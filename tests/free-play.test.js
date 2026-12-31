import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { games } from '../src/games/registry.js';
import { seating } from '../src/games/players.js';
import { freeRoster, modeRoster } from '../src/games/roster.js';
import { validateGame } from '../scripts/game-files.mjs';
import { planMatch } from '../src/games/mode-session.js';
import { createLocalMatch } from '../src/engine/match.js';
import { speechFor } from '../src/games/speech.js';
import { numberedArt } from '../src/games/numbered.js';

const roster = games.base.players;
const initial = freeRoster(games.base);
const { validSeats, drawSeats } = seating(roster, initial);

test('personal avatars stay out of all CPU seats, including explicit story invitations and grants', () => {
  for (const [id, avatar] of [['base','00'],['tsukikage','wayfarer']]) {
    const game = games[id];
    const player = game.players.find(p=>p.id===avatar);
    const access = freeRoster(game);
    assert(player.avatarOnly && access(avatar).playable && !access(avatar).opponent);
    for (const field of ['stats','style','cpu','tactic','greeting']) assert(!(field in player));
    assert(!game.dialogue.lines[avatar]);
    const {validSeats,drawSeats,canPick} = seating(game.players,access);
    const current = validSeats(null);
    assert.deepEqual(current,[avatar,null,null,null]);
    for (const i of [1,2,3]) assert(!canPick(avatar,i,current));
    assert.deepEqual(validSeats(Array(4).fill(avatar)),current);
    const other = game.players.find(p=>access(p.id).opponent).id;
    assert.deepEqual(validSeats([other,other,null,null]),[other,other,null,null]);
    const ordered = drawSeats(null,()=>0);
    assert.equal(ordered[0],avatar);
    assert(!ordered.slice(1).includes(avatar));
    const bad = [other,avatar,...ordered.slice(2)];
    assert.throws(()=>planMatch(game,{player:other,opponents:bad.slice(1)}),/opponent/);
    assert.throws(()=>createLocalMatch({gameId:id,lineup:bad}),/lineup/);
    assert.throws(()=>createLocalMatch({gameId:id,resume:{gameId:id,lineup:bad}}),/lineup/);
    const {roster:mode} = modeRoster(game,null,'test',{grants:{[avatar]:{visible:true,opponent:true}}});
    mode.unlock(avatar);
    assert(!mode.get(avatar).opponent);
    assert.throws(()=>mode.unlock(avatar,'opponent'),/opponent/);
  }
  const speech = speechFor(games.tsukikage);
  assert.equal(speech.lineClip('wayfarer','greeting'), undefined);
  assert.equal(speech.lineClip('wayfarer','formal','リーチ').file,'tsukikage/voice/wayfarer');
});

test('an avatar can stand apart from all three opponents without a CPU specification', () => {
  const players = ['a','b','c'].map(id=>({id,name:id,availability:{playable:false}}));
  const check = extra => validateGame({id:'sample',title:'卓',formatVersion:1,players:[
    {id:'me',name:'自分',avatarOnly:true,...extra},...players]});
  check({});
  for (const extra of [{avatarOnly:'yes'}, {stats:[1,1,1,1,1]}, {style:'門前'}, {availability:{opponent:true}}])
    assert.throws(()=>check(extra),/avatarOnly/);
});

test('each numbered player has a separate standing illustration', () => {
  const images = new Set();
  for (const { id } of roster) {
    const image = readFileSync(`public/art/base/${id}-standing.webp`);
    assert.equal(image.toString('ascii', 8, 12), 'WEBP', id);
    assert.equal(image.readUInt32LE(4) + 8, image.length, id);
    images.add(createHash('sha256').update(image).digest('hex'));
  }
  assert.equal(images.size, roster.length);
});

test('Base uses the same build for all poses and moods of a character, including 00 and the story guests', () => {
  const { art, speech } = games.base;
  const { avatar, scene } = numberedArt(art);
  const original = numberedArt({numbered:art.numbered});
  const { slim } = art.numberedVariants;
  assert.deepEqual(slim.players,roster.filter(p=>speech.ids[p.id].startsWith('female-')).map(p=>p.id));
  const poses = ['call','riichi','win','yakuman'];
  for (const pose of poses) assert(slim.poses[pose][0] !== art.numbered[pose][0],pose);
  for (const {id} of roster) {
    const alternate = slim.players.includes(id);
    for (const mood of ['normal','happy','sad']) {
      const svg = avatar(id,'portrait',mood);
      assert.equal(svg !== original.avatar(id,'portrait',mood),alternate,id+' '+mood);
      assert(svg.includes('>'+id+'</text>'));
    }
    assert(scene(id,'opening-art').includes(avatar(id,'opening-avatar')));
    for (const pose of poses) {
      const [url,w,h,x,y,size,angle] = (alternate ? slim.poses : art.numbered)[pose];
      const svg = scene(id,'cut-in',pose,2);
      assert(svg.includes('href="'+url+'"') && svg.includes('>'+id+'</text>'),id+' '+pose);
      assert(svg.includes(`viewBox="0 0 ${w} ${h}"`) && svg.includes(`translate(${x} ${y}) rotate(${angle})`));
      assert(svg.includes('font:900 '+size+'px'));
    }
  }
});

test('a numbered group can replace one pose while keeping the standard icon and other poses', () => {
  const {numbered} = games.base.art;
  const defaults = numberedArt({numbered});
  const art = numberedArt({numbered, numberedVariants:{
    alternate:{players:['01'],poses:{call:['other.webp',600,400,370,140,75,8]}},
  }});
  assert.equal(art.avatar('01'),defaults.avatar('01'));
  assert.equal(art.scene('01','cut-in','win'),defaults.scene('01','cut-in','win'));
  assert.equal(art.scene('02','call-art'),defaults.scene('02','call-art'));
  assert(art.scene('01','call-art').includes('href="other.webp"'));
});

test('Base starts with 16 selectable opponents and keeps story guests out of fixed and random seats', () => {
  for (const { id } of roster.slice(1, 17)) {
    assert.ok(initial(id).playable && initial(id).opponent, id);
  }
  for (const id of ['17', '18']) {
    assert.equal(initial(id).visibility, 'silhouette');
    assert.ok(!initial(id).playable && !initial(id).opponent, id);
    assert.deepEqual(validSeats([id, '01', '02', '03']), [null, '01', '02', '03']);
    assert.deepEqual(validSeats(['01', id, '02', '03']), ['01', null, '02', '03']);
  }
  assert.deepEqual(drawSeats([null, null, null, null], () => 0.999999), ['16', '16', '15', '14']);
});

test('free play draws an independent avatar and reserves fixed CPU opponents before sampling', () => {
  assert.deepEqual(validSeats(null), ['00', null, null, null]);
  assert.deepEqual(validSeats(['01', '01', 14, '99']), ['01', '01', null, null]);
  assert.deepEqual(drawSeats([null, '01', null, '02'], () => 0), ['00', '01', '03', '02']);
  assert.deepEqual(drawSeats(['03', '01', null, '02'], () => 0), ['03', '01', '03', '02']);
  for (const { id } of roster) {
    if (!initial(id).opponent) continue;
    for (const r of [0, 0.5, 0.999999]) {
      const picks = [null, null, id, null];
      const seats = drawSeats(picks, () => r);
      assert.equal(new Set(seats.slice(1)).size, 3);
      assert.equal(seats[2], id);
      assert.equal(picks[0], null);
      assert.ok(initial(seats[0]).playable && seats.slice(1).every(id => initial(id).opponent));
    }
  }
});
