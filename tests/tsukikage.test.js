import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { games } from '../src/games/catalog.js';
import { cpuPlayersFor, playersFor, seating } from '../src/games/players.js';
import { speechFor, dialogueKinds } from '../src/games/speech.js';
import { musicFor } from '../src/games/score-music.js';
import Majiang from '../src/engine/core.js';
import { StylePlayer } from '../src/engine/personality.js';
import { createLocalMatch } from '../src/engine/match.js';
import { presentationCheckpoint } from './fixtures/presentation.mjs';

const base = musicFor(games.base);
const music = musicFor(games.tsukikage);
const roster = cpuPlayersFor('tsukikage');
const { lines, familiar, scriptFor, tableGreetings, cues, scriptHash, voiceFile, lineClip, auditions } = speechFor(games.tsukikage);
const gameId = 'tsukikage';
const ids = roster.map(p => p.id);
const triggers = ['idle', 'call', 'riichi', 'stall', 'dora', 'win', 'yakuman'];

test('the new title has its own storage and leaves Base on the original keys', () => {
  assert.equal(games.base.prefix, 'tsukikage.v1.');
  assert.notEqual(games.base.prefix, games.tsukikage.prefix);
});

test('Tsukikage has sixteen independently selectable guests with distinct playing styles', () => {
  assert.equal(playersFor(gameId), games.tsukikage.players);
  assert.equal(roster.length, 16);
  for (const key of ['id', 'name', 'role', 'style', 'stats', 'greeting']) {
    assert.equal(new Set(roster.map(p => String(p[key]))).size, 16, key);
  }
  const { validSeats, drawSeats } = seating(playersFor(gameId));
  assert.deepEqual(validSeats(null), ['wayfarer', null, null, null]);
  assert.deepEqual(validSeats(['01', 'owl', 'owl', 'fox']), [null, 'owl', null, 'fox']);
  for (const { id, reading, story, description, stats } of roster) {
    assert(reading && story && description);
    assert.equal(stats.length, 5);
    assert(stats.every(n => Number.isInteger(n) && n >= 1 && n <= 5));
    for (const seat of [0, 1, 2, 3]) {
      const seats = Array(4).fill(null);
      seats[seat] = id;
      const picks = drawSeats(seats, () => 0);
      assert.equal(picks[seat], id);
      assert.equal(new Set(picks.slice(1)).size, 3);
      assert(picks.slice(1).every(p => ids.includes(p)));
    }
  }
});

test('each guest has standing art, three faces, a resting pose and four separate cut-ins', () => {
  const images = new Set();
  for (const {id} of playersFor(gameId)) {
    for (const pose of ['standing', 'face', 'happy', 'sad', 'rest', 'call', 'riichi', 'win', 'yakuman']) {
      const path = `public/art/tsukikage/${id}-${pose}.webp`;
      const image = readFileSync(path);
      assert.equal(image.toString('ascii', 8, 12), 'WEBP', path);
      assert.equal(image.readUInt32LE(4) + 8, image.length, path);
      images.add(createHash('sha256').update(image).digest('hex'));
    }
  }
  assert.equal(images.size, 17 * 9);
});

test('every caption selects a matching non-overlapping phrase, without a fallback speaker', () => {
  assert.deepEqual(Object.keys(lines), ids);
  assert.deepEqual(Object.keys(cues), ids);
  assert.equal(voiceFile('01'), undefined);
  assert.equal(lineClip('owl', 'win', lines.fox.win[0]), undefined);
  const unique = new Set();
  const checksum = createHash('sha256');
  for (const { id, greeting } of roster) {
    const script = scriptFor(id);
    checksum.update(JSON.stringify([id, greeting, script]));
    const file = `tsukikage/voice/${id}`;
    assert.deepEqual(lineClip(id, 'greeting'), { file, offset: 8 });
    assert(statSync(`public/audio/${file}.mp3`).size > 8 * 8000);
    let end = 0;
    assert.deepEqual(Object.keys(script).sort(), [...dialogueKinds, 'familiar'].sort());
    assert.deepEqual(Object.keys(cues[id]), Object.keys(script));
    for (const kind of Object.keys(script)) {
      assert.equal(script[kind].length, kind === 'familiar' ? 2 : triggers.includes(kind) ? 4 : 1);
      assert.equal(cues[id][kind].length, script[kind].length);
      for (const [i, text] of script[kind].entries()) {
        assert(text.trim() && text.length <= 12 && !unique.has(text), text);
        unique.add(text);
        const [offset, duration] = cues[id][kind][i];
        assert(offset >= end && duration > 0 && duration <= 2400, text);
        assert.deepEqual(lineClip(id, kind, text), {
          file: file + '-dialogue', offset: offset / 1000, duration: duration / 1000,
        });
        end = offset + duration;
      }
    }
    // The generator writes mono 64 kb/s, including a short silence after the last phrase.
    const length = statSync(`public/audio/${file}-dialogue.mp3`).size / 8;
    assert(length >= end && length < end + 300, id);
  }
  assert.equal(unique.size, 688);
  assert.equal(checksum.digest('hex'), scriptHash, 'Regenerate the recordings after editing a spoken line');
});

test('each guest recognizes only familiar faces at this table', () => {
  for (const id of ids) {
    const friends = Object.keys(familiar[id]);
    assert(!friends.includes(id));
    assert.deepEqual(tableGreetings(id, ids.filter(p => !friends.includes(p)).map(characterId => ({ characterId }))), []);
    for (const partner of friends) {
      assert(familiar[partner][id]);
      const text = familiar[id][partner];
      assert(text.includes(roster.find(p => p.id === partner).name));
      assert.deepEqual(tableGreetings(id, [{characterId: partner}]), [text]);
      assert.deepEqual(tableGreetings(id, [{characterId: partner},{characterId: partner}]), [text]);
      assert.deepEqual(lineClip(id, 'idle', text), lineClip(id, 'familiar', text));
    }
  }
});

test('the guest book can audition all 832 utterances by speaker, pose and caption', () => {
  const unique = new Set();
  for (const person of roster) {
    for (const pose of ['rest','call','riichi','win','yakuman']) {
      for (const [, kind, choices] of auditions(person, pose)) {
        for (const text of choices) {
          const clip = lineClip(person.id, kind, text);
          assert(clip && clip.file.startsWith(voiceFile(person.id)), text);
          unique.add(clip.file + ' ' + clip.offset);
        }
      }
    }
  }
  assert.equal(unique.size, 832);
});

test('music selections accept only pieces in the active game and match the shipped recordings', () => {
  assert.notEqual(music.musicCache, base.musicCache);
  assert.equal(music.sceneChoice('riichi', { riichi: 'lounge' }), 'riichi');
  assert.equal(base.sceneChoice('riichi', { riichi: 'shizima' }), 'riichi');
  assert.equal(music.trackForScene('riichi', 'oboro', true, { riichi: 'sakuya' }), 'sakuya');
  for (const track of Object.values(music.tracks)) {
    for (const {file, bytes} of [track, track.preview])
      assert.equal(statSync('public/audio/' + file).size, bytes, file);
  }
});

// Let the engine evaluate each candidate, including the alternatives
// described in the guest book. These hands use only the player's own view.
function guest(id, hand, indicator = 's5') {
  const player = new StylePlayer(roster.find(p => p.id === id));
  player.kaiju({ id: 0, rule: Majiang.rule(), qijia: 0 });
  player.qipai({ zhuangfeng: 0, jushu: 0, defen: Array(4).fill(25000),
    changbang: 0, lizhibang: 0, baopai: indicator, shoupai: [hand, '', '', ''] });
  return player;
}

test('the guest book matches actual decisions about speed, safety, pairs, suit and dora', () => {
  function choose(id, hand, tile, indicator, threat) {
    const player = guest(id, hand, indicator);
    if (threat) player.dapai({ l: 3, p: threat });
    player.zimo({ l: 0, p: tile });
    const action = player.select_dapai();
    assert(player.get_dapai(player.shoupai).includes(action.replace('*', '')));
    return action;
  }
  const straight = 'm123456789p34s22';
  const againstRiichi = id => choose(id, straight, 'p6', 's5', 'm4*');
  for (const id of ['owl', 'kotone', 'snow']) assert.equal(againstRiichi(id), 'm4', id);
  for (const id of ['wolf', 'bear']) assert.equal(againstRiichi(id), 'p6_*', id);

  assert.equal(choose('fox', straight, 'p6', 'p5'), 'p6_*');
  assert.equal(choose('raven', straight, 'p6', 'p5'), 'p3*', 'keep the dora');
  assert.equal(choose('fox', 'm12344578p347z11', 'm3'), 'm1');
  assert.equal(choose('ayano', 'm12344578p347z11', 'm3'), 'p7', 'keep the manzu');
  assert.equal(choose('calico', 'm123456p24s456z22', 'p2', 'p5'), 'p4*', 'keep a pair');
  assert.equal(choose('kingfisher', straight, 'p6'), 'p6_*');
  assert.equal(choose('kingfisher', 'm123456789p24s22', 'z5'), 'z5_', 'a thinner wait');
  assert.equal(choose('stag', 'm123s789p4567z555', 'p8', 'p4'), 'p4*', 'keep the triplet');
  assert.equal(choose('otter', 'm123s789p4567z555', 'p8', 'p4'), 'z5*', 'take the wider wait');

  for (const id of ['rabbit', 'tanuki', 'traveler', 'kotone']) {
    const player = guest(id, 'm23467p123s45z255');
    const discard = { l: 1, p: 'z5' };
    player.dapai(discard);
    assert.equal(player.select_fulou(discard), ['rabbit','tanuki'].includes(id) ? 'z555+' : undefined, id);
  }
});

test('the same saved hand follows the seated CPU on riichi and replays with the same cast', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const fixture = presentationCheckpoint(true);
  function open(resume) {
    let state, save;
    const match = createLocalMatch({ gameId, speedMs: 0, resume }, s => { state = s; }, c => { save = c; });
    t.after(() => match.dispose());
    match.start();
    t.mock.timers.tick(0);
    return { match, get state() { return state; }, get save() { return save; } };
  }
  for (const [seat, opposite] of [['traveler','crane'], ['crane','traveler']]) {
    const lineup = ['ayano', seat, opposite, 'owl'];
    const game = open({ ...fixture, gameId, lineup });
    const drawn = game.state.actions.find(a => a.type === 'discard' && a.drawn);
    assert(game.match.act(drawn.id));
    t.mock.timers.tick(0);
    assert.equal(!!game.state.players[1].riichi, seat === 'traveler');
    assert.equal(game.save.gameId, gameId);
    assert.deepEqual(game.save.lineup, lineup);
    assert.deepEqual(game.state.players.map(p => p.characterId), lineup);
    assert.deepEqual(game.state.players.map(p => p.name), ['あなた', seat === 'traveler' ? '旅人' : '白鶴',
      opposite === 'crane' ? '白鶴' : '旅人', '夜梟']);
    const replay = open(game.save);
    assert.deepEqual(replay.state, game.state);
    replay.match.dispose();
    game.match.dispose();
  }
  assert.throws(() => createLocalMatch({ gameId, resume: fixture }), /Invalid game or lineup/);
  assert.throws(() => createLocalMatch({ gameId, lineup: ['fox','owl','snow','01'] }), /Invalid game or lineup/);
});
