import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateGame } from '../scripts/game-files.mjs';
import { defaultNotation, notationFor, yakuNames } from '../src/games/notation.js';
import { hasYaku, objectiveLabel } from '../src/games/challenges.js';
import { goalText, verdict } from '../src/replay/records.js';
import { yakuClip } from '../src/yaku-voice.js';
import { yakuArt } from '../src/games/score-art.js';

const work = JSON.parse(readFileSync(new URL('./games/atelier/game.json', import.meta.url)));
const notation = {
  characters: { 翻: '飜', 么: '幺' },
  yaku: { chanta: 'チャンタ', ittsuu: '一通', riichi: 'リーチ', roundEast: '場風牌 東' },
  terms: { win: 'アガリ', drawGame: '荒牌流局', tenpai: 'テンパイ' },
};
const custom = notationFor({ notation });

test('character choices are independent, affect compounds, and belong to the work', () => {
  for (const han of ['翻', '飜']) for (const yao of ['么', '幺']) {
    const def = { notation: { characters: { 翻: han, 么: yao } } };
    validateGame({ ...work, ...def });
    const display = notationFor(def);
    assert.equal(display.text('平均翻数・3翻・么九牌・幺九牌'), '平均'+han+'数・3'+han+'・'+yao+'九牌・'+yao+'九牌');
    assert.equal(display.yaku('混全帯幺九'), '混全帯'+yao+'九');
  }
  assert.equal(defaultNotation.text('1翻・混全帯么九'), '1翻・混全帯么九');
  assert.equal(notationFor({ notation: { characters: { 翻: '飜' } } }).text('1翻 断么九'), '1飜 断么九');
});

test('whole labels override the character pass exactly once and protect longer terms', () => {
  validateGame({ ...work, notation });
  assert.equal(custom.text('3翻・断么九・混全帯么九・純全帯么九・一気通貫'), '3飜・断幺九・チャンタ・純全帯幺九・一通');
  assert.equal(custom.yaku('混全帯幺九'), 'チャンタ');
  assert.equal(custom.yaku('場風 東・自風 東'), '場風牌 東・自風 東');
  assert.equal(custom.text('立直・ダブル立直・和了率・流局・荒牌流局・途中流局'), 'リーチ・ダブル立直・アガリ率・荒牌流局・荒牌流局・途中流局');
  const special = notationFor({ notation: { ...notation,
    yaku: { ...notation.yaku, tanyao: '混全帯么九', chanta: '立直 翻 么', dora: '懸賞牌' } } });
  assert.equal(special.text('断么九・混全帯么九・立直'), '混全帯么九・立直 翻 么・リーチ');
  assert.equal(special.yaku('混全帯么九'), '立直 翻 么');
  assert.equal(special.text('ドラ・裏ドラ・カンドラ・赤ドラ・抜きドラ'), '懸賞牌・裏ドラ・カンドラ・赤ドラ・抜きドラ');
  assert.equal(special.yaku('ドラ 2'), '懸賞牌 2');
  for (const name of Object.values(yakuNames)) assert.equal(defaultNotation.yaku(name), name);
});

test('challenges, replay, art and voice use stable keys even if two labels coincide', () => {
  const name = '混全帯么九';
  const row = { name, han: 2 };
  const win = { winner: 0, yaku: [row] };
  const goal = { goal: 'yaku', yaku: name };
  const cast = [{ id: 'a', name: '立直么翻' }];
  assert.equal(objectiveLabel({ type: 'all', conditions: [
    { type: 'win', yaku: [name], minHan: 3, from: 'a' },
    { type: 'win', label: '混全帯么九で和了' },
  ] }, cast, false, custom), '（チャンタ・3飜以上・立直么翻からロンアガリ） かつ （混全帯么九で和了）');
  assert.equal(goalText(goal, custom), 'チャンタでアガリ');
  assert.equal(verdict(goal, win, custom), '達成　チャンタでアガリ');
  const same = notationFor({ notation: { yaku: { chanta: '同じ', junchan: '同じ' } } });
  assert.equal(verdict({ ...goal, yaku: '純全帯么九' }, win, same), '未達成　同じで和了');
  assert(hasYaku(win.yaku, name));
  assert.equal(yakuClip(row)[2], 'chanta');
  assert.equal(yakuArt({ yaku: { [name]: 'word.svg' } }, row).src, 'word.svg');
  assert.equal(goalText(goal), '混全帯么九で和了');
});

test('Level 1 rejects invalid variants, unknown keys, empty or unsafe labels', () => {
  for (const value of [null, [], { other: {} }, { characters: { 翻: '番' } }, { characters: { 么: '小' } },
    { characters: { 牌: 'パイ' } }, { yaku: { chnata: 'チャンタ' } }, { terms: { win: '  ' } },
    { terms: { win: '<b>和了</b>' } }, { yaku: { chanta: 1 } }, { yaku: [] }, { terms: { other: '和' } }])
    assert.throws(() => validateGame({ ...work, notation: value }), /invalid notation/);
});
