import { meldInfo } from '../src/engine/presentation.js';
import { resolvedReaction } from '../src/games/dialogue-scenes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuPlayersFor } from '../src/games/players.js';
const roster = cpuPlayersFor('base');
import { dialogueKinds, speechFor } from '../src/games/speech.js';
import { games } from '../src/games/catalog.js';
import { lines } from '../src/games/voice.js';
import { createScript, dialogueTrigger } from '../src/games/dialogue.js';

const cases = ['idle', 'call', 'riichi', 'stall', 'dora', 'win', 'yakuman'];

test('every numbered player has four original lines per basic scene and two per special scene', () => {
  const all = new Set();
  const { auditions } = speechFor(games.base);
  assert.equal(dialogueKinds.length, 20);
  for (const person of roster) {
    const { id } = person;
    const book = ['rest','riichi','call','win','yakuman'].flatMap(pose => auditions(person, pose));
    assert.deepEqual(book.map(([,kind]) => kind).filter(kind => kind !== 'formal').sort(), [...dialogueKinds].sort());
    for (const key of dialogueKinds) {
      const variants = lines[id][key];
      assert.equal(variants.length, cases.includes(key) ? 4 : 2);
      for (const variant of variants) {
        assert(variant.trim() && variant.length <= 11 && !all.has(variant), variant);
        all.add(variant);
      }
    }
  }
  assert.equal(all.size, roster.length * 54);
});

test('every Base character has eight formal calls and keeps optional remarks text-only', () => {
  const { voiceFile, lineClip, auditions } = speechFor(games.base);
  const packs = {
    'female-1': ['00','01','09','12','15'],
    'male-1': ['02','07','08','16','17'],
    'female-2': ['03','06','11','14','18'],
    'male-2': ['04','05','10','13'],
  };
  const calls = ['チー','ポン','カン','リーチ','ロン','ツモ','テンパイ','ノーテン'];
  assert.deepEqual(Object.values(packs).flat().sort(), games.base.players.map(p => p.id).sort());
  for (const [pack, ids] of Object.entries(packs)) for (const id of ids) {
    const file = 'calls/' + pack;
    assert.equal(voiceFile(id), file);
    const person = games.base.players.find(p => p.id === id);
    const groups = ['call','riichi','win','rest','yakuman'].flatMap(pose => auditions(person,pose));
    assert.deepEqual(groups.filter(([,kind]) => kind === 'formal').flatMap(([, ,texts]) => texts), calls);
    for (const [offset,text] of calls.entries())
      assert.deepEqual(lineClip(id,'formal',text), { file, offset, duration: offset < 6 ? .52 : 1 });
    for (const [,kind,texts] of groups) if (kind !== 'formal')
      for (const text of texts) assert.equal(lineClip(id,kind,text), undefined);
  }
  assert.equal(voiceFile('unknown'), undefined);
  assert.equal(speechFor({ players: games.base.players }).lineClip('01','formal','ロン'), undefined);
});

const turn = (type = 'discard', tile = 'p3', river = [], riichi = false, characterId = '02') => ({
  event: { type, tile, player: 1 },
  players: [null, { characterId, riichi, discards: river.map((tsumogiri,i) => ({ tile: 's'+(i+1), tsumogiri })) }],
  dora: ['z4', 'm3'],
});

test('reactions follow public actions, including announced riichi before the stick and dora priority', () => {
  for (const type of ['pon','chi']) assert.equal(dialogueTrigger(turn(type)), 'call');
  for (const type of ['draw','dora','ron','tsumo','kan']) assert.equal(dialogueTrigger(turn(type)), undefined);
  assert.equal(dialogueTrigger(turn('riichi','m4')), 'riichi');
  for (const tile of ['z1','p0','m4']) assert.equal(dialogueTrigger(turn('discard', tile, [1,1,1])), 'drawnDora');
  assert.equal(dialogueTrigger(turn(), () => 0), 'idle');
  assert.equal(dialogueTrigger(turn(undefined, undefined, [], false, '99'), () => 0), undefined);
});

test('the same character reacts only in a CPU seat, regardless of the chosen appearance', () => {
  for (const { id } of roster) {
    for (const [type, tile, river, trigger] of [
      ['discard', 's2', [], 'idle'], ['discard', 's2', [1, 1, 1], 'stall'], ['discard', 'm4', [], 'dora'],
      ['riichi', 'm4', [], 'riichi'], ['chi', '', [], 'call'], ['pon', '', [], 'call'],
    ]) {
      const state = turn(type, tile, river, false, id);
      state.players = Array(4).fill(state.players[1]);
      for (const seat of [0, 1, 2, 3]) {
        state.event.player = seat;
        assert.equal(dialogueTrigger(state, () => 0), seat ? trigger : undefined);
      }
    }
  }
});

test('only the third consecutive public tsumogiri can prompt a stall line and riichi suppresses it', () => {
  for (const river of [[1,1], [1,0,1], [1,1,1,1]]) {
    assert.equal(dialogueTrigger(turn('discard','p2',river), () => .9), undefined);
  }
  assert.equal(dialogueTrigger(turn('discard','p2',[0,1,1,1])), 'stall');
  assert.equal(dialogueTrigger(turn('discard','p2',[1,1,1],true), () => 0), undefined);
});

test('skip intervening chatter, interrupt with key events and avoid repeating the last line', () => {
  const say = createScript(() => 0);
  const first = say('01', 'idle', 0);
  assert(first);
  for (const key of ['call','stall','idle']) assert.equal(say('03', key, 4600), undefined);
  for (const key of ['riichi','dora','win','yakuman']) assert(say('02', key, 4650));
  assert.equal(say('01', 'idle', 9200), undefined);
  assert.notEqual(say('01', 'idle', 9350), first);
});

function table(n, type, player, tile) {
  const ids = ['01', '01', '02', '03'].slice(0, n);
  return {
    phase: 'playing', event: { type, player, tile }, rules: { sanma: n === 3 },
    remaining: 35, dora: ['p2'], players: ids.map((characterId, id) =>
      ({ id, characterId, discards: [], melds: [], north: 0, riichi: false })),
  };
}
const always = () => 0;

for (const n of [3, 4]) {
  const draw = table(n, 'draw', 2);
  const resolve = (a, b, random = always) => resolvedReaction(a, b, lines, random);

  test(n + ' seats: one reaction for a dora discard and its resolved claim, same avatar included', () => {
    for (const [source, caller] of [[1,2], [0,1], [0,2], [n-1,0]]) {
      const a = table(n, 'discard', source, 'p3');
      const b = table(n, 'pon', caller);
      b.players[caller].melds.push(meldInfo('p333' + (source === 0 && caller === 2 && n === 4 ? '='
        : source === (caller + 1) % n ? '+' : '-'), caller, n));
      assert.equal(resolve(draw, a), undefined);
      assert.deepEqual(resolve(a, b), caller ? { player: caller, trigger: 'doraPon' }
        : { player: source, trigger: 'doraTaken' });
      assert.equal(resolve(b, draw), undefined);
      a.event.type = 'riichi';
      assert.deepEqual(resolve(a, b), caller ? { player: caller, trigger: 'doraPon' }
        : { player: source, trigger: 'doraTaken' });
      assert.equal(resolve(a, table(n, 'ron', 2)), undefined);
    }
  });

  test(n + ' seats: red-only pon, indicator dora, repeated indicator, and newly revealed kan dora', () => {
    const p = table(n, 'pon', 1);
    for (const code of ['p550-', 'p505-']) {
      p.players[1].melds = [meldInfo(code, 1, n)];
      p.dora = ['p2'];
      assert.equal(resolve(null, p).trigger, 'redPon');
      p.dora = ['p4','p4'];
      assert.equal(resolve(null, p).trigger, 'doraPon');
      const d = { ...p, event: { type: 'dora', tile: 's4' }, dora: [...p.dora, 's4'] };
      assert.equal(resolve(draw, d), undefined, 'an existing bonus alone is insufficient');
      d.event.tile = 'p4';
      d.dora = ['p2','p4'];
      assert.deepEqual(resolve(draw, d), { player: 1, trigger: 'kanDora' });
      assert.equal(resolve(d, draw), undefined);
    }
    p.players[1].melds = [meldInfo('m999-', 1, n)];
    p.dora = ['m1'];
    assert.equal(resolve(null, p).trigger, n === 3 ? 'doraPon' : 'call');
  });

  test(n + ' seats: self-supplied kans never thank a supplier or speak before a robbery is settled', () => {
    for (const [kind,code,tile] of [['ankan','z1111','z1'],['kakan','p555-0','p0'],['daiminkan','z5555-','z5']]) {
      const k = table(n,'kan',1, n === 3 || kind === 'kakan' ? tile : undefined);
      k.players[1].riichi = kind === 'ankan';
      const waiting = n === 3 && kind !== 'daiminkan';
      if (waiting) k.pending = { type:'kan', player:1, kind, tile };
      k.players[1].melds = [meldInfo(waiting && kind === 'kakan' ? 'p555-' : code, 1, n)];
      if (kind === 'kakan') k.players[1].melds.push(meldInfo('s555-5',1,n),meldInfo('z7777-',1,n));
      assert.equal(resolve(draw,k), undefined);
      assert.equal(resolve(k,table(n,'ron',2)), undefined);
      assert.equal(resolve(k,draw).trigger, kind);
      assert.equal(resolvedReaction(k,draw,{ '01': {call:['いただきます']} }), undefined);
      const d = table(n,'dora',undefined,'s2');
      assert.equal(resolve(k,d).trigger, kind);
      assert.equal(resolve(d,draw), undefined);
    }
  });

  test(n + ' seats: free, locked and declaration discards use distinct lines irrespective of hidden state', () => {
    const a = table(n,'discard',1,'p3');
    const p = a.players[1];
    p.discards = [{tile:'p3',tsumogiri:false}];
    assert.equal(resolve(a,draw).trigger, 'dora');
    p.discards[0].tsumogiri = true;
    assert.equal(resolve(a,draw).trigger, 'drawnDora');
    p.riichi = true;
    assert.equal(resolve(a,draw).trigger, 'lockedDora');
    assert.equal(resolve(a,draw, () => .25), undefined);
    assert.equal(resolvedReaction(a,draw,{'01': {dora:['手放します']}},always), undefined);
    const privateView = { ...a, rules: { ...a.rules, uraDora:false }, waits:['s1'], shanten:0,
      hand:['m1'], actions:[{type:'ron'}], previews:{}, players:a.players.map(x=>({...x, hand:['z1']})) };
    assert.deepEqual(resolve(a,draw), resolve(privateView,draw));
    p.riichi = false;
    a.event.type = 'riichi';
    assert.equal(resolve(a,draw).trigger, 'riichi');
    a.players[2].riichi = true;
    assert.deepEqual(resolve(a,draw), {player:1,trigger:'chase'});
    a.event.player = 0;
    assert.deepEqual(resolve(a,draw), {player:2,trigger:'chased'});
    a.event = { type:'discard', tile:'s2', player:1 };
    assert.equal(resolve(a,draw), undefined, 'no idle dialogue facing riichi');
    p.discards = ['s1','s4','s2'].map(tile => ({ tile,tsumogiri:true }));
    assert.equal(resolve(a,draw), undefined, 'three discards under pressure do not prove a stalled hand');
    a.players[2].riichi = false;
    assert.equal(resolve(a,draw).trigger,'stall');
    p.discards = ['s5','s0','s5'].map((tile,i) => ({ tile,tsumogiri:true,called:i===0 }));
    a.event.tile = 's5';
    assert.equal(resolve(a,draw).trigger,'repeat');
    p.riichi = true;
    assert.equal(resolve(a,draw),undefined);
    p.riichi = false;
    a.remaining = 0;
    assert.equal(resolve(a,draw),undefined);
    assert.equal(resolve(a,{...draw,phase:'result'}),undefined);
  });
}

test('North uses the committed count and remains independent of kans, even after riichi', () => {
  const nuki = table(3,'nuki',2,'z4');
  const draw = table(3,'draw',2);
  nuki.players[2].riichi = true;
  for (let count = 1; count <= 4; count++) {
    nuki.players[2].north = count - 1;
    draw.players[2].north = count;
    assert.equal(resolvedReaction(null,nuki,lines),undefined);
    assert.equal(resolvedReaction(nuki,table(3,'ron',1),lines),undefined);
    assert.equal(resolvedReaction(nuki,draw,lines)?.trigger, count < 3 ? undefined : 'north');
  }
});
