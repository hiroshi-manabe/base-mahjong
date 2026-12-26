import assert from 'node:assert/strict';
import test from 'node:test';
import { applyNameKey, keyboardPages } from '../src/games/name-keyboard.js';
import { normalizePlayerName } from '../src/player-name.js';

const pages = keyboardPages({layout:'ja'});
const page = id => pages.find(p=>p.id === id);

test('Japanese keyboard includes both scripts and Latin cases, with per-game kanji', () => {
  for (const p of pages) {
    assert.equal(new Set(p.keys).size,[...p.keys].length);
    assert([...p.keys].length <= p.columns * 5);
    for (const key of p.keys) assert.equal(applyNameKey('',key),key);
  }
  assert.equal(page('hira').keys[10],'い');
  assert.equal(page('kata').keys[10],'イ');
  assert.equal(page('upper').keys.toLowerCase(),page('lower').keys);
  const custom = keyboardPages({kanji:'旅人𠮷'}).find(p=>p.id === 'kanji');
  assert.deepEqual([...custom.keys],['旅','人','𠮷']);
  assert(!keyboardPages({kanji:''}).some(p=>p.id === 'kanji'));
  assert(page('kanji').keys.includes('麻'));
});

test('kana modifiers toggle on the last character, even at eight characters', () => {
  for (const id of ['hira','kata']) {
    for (const modifier of page(id).modifiers) {
      for (const [original,variant] of modifier.pairs) {
        assert(page(id).keys.includes(original));
        assert.equal(applyNameKey('1234567'+original,modifier),'1234567'+variant);
        assert.equal(applyNameKey(variant,modifier),original);
      }
      assert.equal(applyNameKey('',modifier),'');
      assert.equal(applyNameKey('麻雀',modifier),'麻雀');
    }
  }
  const [voice,semi] = page('hira').modifiers;
  assert.equal(applyNameKey('ぱ',voice),'ば');
  assert.equal(applyNameKey('ば',semi),'ぱ');
});

test('grid edits preserve graphemes, spaces and the shared name limits', () => {
  const press = (value,...keys) => keys.reduce(applyNameKey,value);
  assert.equal(press('',' ','M',' ','J'),'M J');
  assert.equal(press('星',' ','erase'),'星');
  assert.equal(press('星🀄️👩🏽‍💻','erase'),'星🀄️');
  assert.equal(press('星🀄️👩🏽‍💻','erase','erase'),'星');
  assert.equal(press('𠮷𠮷𠮷𠮷𠮷𠮷𠮷','𠮷','や'),'𠮷'.repeat(8));
  const family = '👨‍👩‍👧‍👦'.repeat(7);
  assert.equal(press(family,'👨‍👩‍👧‍👦'),family);
  assert.equal(normalizePlayerName(press(family,'あ')),family+'あ');
});
