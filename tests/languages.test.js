import assert from 'node:assert/strict';
import test from 'node:test';
import { readGames, validateGame } from '../scripts/game-files.mjs';
import { languageMenu, variables } from '../scripts/languages.mjs';
import { builtins, messages, translations } from '../src/i18n/catalog.js';
import { i18n, localizeGame, playerName, roundName, storyText, t } from '../src/i18n/index.js';
import { selectLanguage } from '../src/i18n/select.js';
import { freeRoster } from '../src/games/roster.js';
import { speechFor, dialogueKinds } from '../src/games/speech.js';

const { base, tsukikage } = readGames().games;
const locales = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko'];

test('Chinese round names use Han numerals without changing numeric counters', () => {
  const expected = {
    ja: ['東一局','東二局','東三局','東四局'],
    en: ['E1','E2','E3','E4'],
    'zh-Hans': ['东一局','东二局','东三局','东四局'],
    'zh-Hant': ['東一局','東二局','東三局','東四局'],
    ko: ['동1국','동2국','동3국','동4국'],
  };
  for (const game of [base,tsukikage]) for (const tag of locales) {
    localizeGame(game,tag,messages(tag));
    const names = [1,2,3,4].map(handNumber => roundName({roundWind:'東',handNumber}));
    assert.deepEqual(names,expected[tag]);
    assert.equal(i18n.number(3),'3');
    if (tag.startsWith('zh-')) {
      assert.equal(roundName({roundWind:'南',handNumber:3}),'南三局');
      assert.equal(t('{n}本場',{n:3}),tag === 'zh-Hant' ? '3本場' : '3本场');
    }
  }
});

test('language selection respects the work, explicit links, stored preference and script', () => {
  const cfg = languageMenu(base);
  assert.deepEqual(Object.keys(cfg.supported), locales);
  assert.equal(selectLanguage(undefined,'en'), 'ja');
  assert.equal(selectLanguage(cfg,undefined,undefined,['ko']), 'ja');
  cfg.detect = true;
  for (const [tags,expected] of [[['en-US'],'en'], [['zh-SG'],'zh-Hans'], [['zh-TW'],'zh-Hant'],
    [['zh-Hant-CN'],'zh-Hant'], [['bad_tag','ko-KR'],'ko'], [['fr'],'ja']]) {
    assert.equal(selectLanguage(cfg,'missing','toString',tags),expected);
    assert.equal(selectLanguage(cfg,'missing','ja',tags),'ja');
    assert.equal(selectLanguage(cfg,'en','ja',tags),'en');
  }
});

test('language packs can be exported and imported as plain text with all variables preserved', () => {
  const check = spec => validateGame({
    formatVersion:1, id:'sample', title:'Sample', players:['a','b','c'].map(id=>({id,name:id})),
    languages:{default:'fr',supported:{fr:spec}},
  });
  for (const tag of builtins) {
    const pack = messages(tag);
    for (const [key,row] of Object.entries(translations)) {
      assert.equal(row.length,4,key);
      assert.equal(typeof pack[key],'string',key);
      assert.equal(variables(key),variables(pack[key]),key);
    }
    check({pack});
  }
  assert.notEqual(variables('{{progress.順位}} {{rank}}'),variables('{rank}'));
  const pack = {'遊び方':'Aide'};
  check({pack,dialogue:['fr','ja',false],story:false});
  for (const spec of [{}, {pack,dialogue:'de'}, {pack,announcements:[false,'ja']},
    {pack,unsupported:true}, {pack:{'ロン':''}}, {pack:{label:'<b>'}}, {pack:{'{n}人':'Players'}},
    {pack,content:{'人物':'</span>'}}, {pack,dialogueVoice:['ja','ja']}]) {
    assert.throws(()=>check(spec),/languages/);
  }
});

test('a custom locale can silence calls and retain a different language for subtitles and recordings', () => {
  const source = structuredClone(tsukikage);
  const id = 'fox', group = source.dialogue.lines[id].idle;
  const [first, second] = group;
  const original = speechFor(source);
  const fr = {pack:{'遊び方':'Aide','{n}人':'Joueurs {n}'},content:{[second]:'Bonjour'},
    announcements:false,dialogueVoice:'ja',dialogue:'fr'};
  source.languages.supported.fr = fr;
  const game = localizeGame(source,'fr');
  assert.equal(i18n.locale,'fr');
  assert.equal(t('{n}人',{n:5}),'Joueurs 5');
  assert.equal(game.caption(second),'Bonjour');
  assert.deepEqual(game.dialogue.lines[id].idle,[second]);
  const speech = speechFor(game);
  assert.equal(speech.voiceFile(id),undefined);
  assert.equal(speech.lineClip(id,'formal','ロン'),undefined);
  assert.ok(speech.lineClip(id,'idle',second));
  assert.deepEqual(speech.lineClip(id,'idle',second),original.lineClip(id,'idle',second));
  fr.announcements='ja';
  fr.dialogueVoice=false;
  fr.dialogue=['fr','ja'];
  const mixed = localizeGame(source,'fr');
  assert.equal(mixed.caption(first),first);
  assert.equal(mixed.caption(second),'Bonjour');
  assert.equal(speechFor(mixed).lineClip(id,'idle',second),undefined);
  assert.deepEqual(speechFor(mixed).lineClip(id,'formal','ロン'),original.lineClip(id,'formal','ロン'));
  fr.dialogue=false;
  assert.equal(localizeGame(source,'fr').dialogue,undefined);
});

test('a disabled story disappears and a source-language fallback stops the search', () => {
  const source = structuredClone(base);
  const spec = source.languages.supported.en;
  spec.story = false;
  const hidden = localizeGame(source,'en');
  assert.equal(hidden.modes.length,0);
  const storage = {getItem: key => key === base.prefix + 'mode.story' ?
    JSON.stringify({version:1,roster:{grants:{17:{visible:true,playable:true}}}}) : null};
  assert.equal(freeRoster(hidden,storage)('17').playable,true);
  spec.story = ['ja','en'];
  assert.equal(localizeGame(source,'en').modes.length,1);
  assert.equal(storyText('第一章'),'第一章');
  spec.story = 'en';
  localizeGame(source,'en');
  assert.equal(storyText('第一章'),'Chapter 1');
});

test('both games retain all dialogue variants, voice cues and player names across five languages', () => {
  for (const source of [base,tsukikage]) {
    const original=structuredClone(source);
    for (const tag of locales) {
      const game=localizeGame(source,tag,messages(tag));
      assert.equal(game.title,languageMenu(source).supported[tag].title);
      assert.equal(playerName({id:0,name:'一発'}),'一発');
      assert.equal(playerName({id:0,name:'あなた'}),t('あなた'));
      if (tag==='ja') assert.equal(game,source);
      assert.deepEqual(game.dialogue.lines,source.dialogue.lines);
      assert.deepEqual(game.dialogue.familiar ?? {},source.dialogue.familiar ?? {});
      const speech=speechFor(game);
      const canonical=speechFor(source);
      for (const group of Object.values(speech.familiar)) {
        for (const text of Object.values(group)) {
          if (tag !== 'ja') assert.equal(game.caption(text),source.languages.supported[tag].content[text]);
        }
      }
      for (const person of source.players) {
        const {id}=person;
        assert.equal(speech.voiceFile(id),canonical.voiceFile(id));
        assert.equal(playerName({id:1,name:person.name,characterId:id}),game.players.find(p=>p.id===id).name);
        if (person.avatarOnly) continue;
        for (const kind of dialogueKinds) {
          const lines=speech.lines[id]?.[kind];
          assert.ok(lines?.length,[tag,id,kind].join(' '));
          for (const line of lines) {
            if (tag!=='ja') assert.equal(game.caption(line),source.languages.supported[tag].content[line]);
            assert.deepEqual(speech.lineClip(id,kind,line),canonical.lineClip(id,kind,line));
          }
        }
      }
    }
    assert.deepEqual(source,original);
  }
});

test('a title with text baked into artwork needs an explicit image fallback', () => {
  const {artwork} = readGames(true).games;
  const source = {...artwork,languages:{default:'ja',supported:{ja:{},en:{}}}};
  const localized = () => localizeGame(source,'en',messages('en'));
  assert.equal(localized().screens.title.template,'classic');
  source.languages.supported.en.artwork='ja';
  assert.equal(localized().screens.title.template,'artwork');
  source.languages.supported.en.artwork='en';
  source.languages.supported.en.artworkSet={screens:{title:{template:'illustrated'}}};
  assert.equal(localized().screens.title.template,'illustrated');
});
