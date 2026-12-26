import { nameCharacters, PLAYER_NAME_LIMIT, PLAYER_NAME_UNITS } from '../player-name.js';

// The layout and its labels travel together. No kana-specific operations
// are needed in the dialog. A modifier toggles the most recent character.
const kana = [
  { id:'voice', label:'゛', title:'濁点',
    pairs:['うゔ', 'かが', 'きぎ', 'くぐ', 'けげ', 'こご', 'さざ', 'しじ', 'すず', 'せぜ', 'そぞ',
      'ただ', 'ちぢ', 'つづ', 'てで', 'とど', 'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ'] },
  { id:'semi', label:'゜', title:'半濁点', pairs:['はぱば', 'ひぴび', 'ふぷぶ', 'へぺべ', 'ほぽぼ'] },
  { id:'small', label:'小⇔大', title:'小書き切り替え',
    pairs:['あぁ', 'いぃ', 'うぅ', 'えぇ', 'おぉ', 'つっ', 'やゃ', 'ゆゅ', 'よょ', 'わゎ', 'かゕ', 'けゖ'] },
];

const hiragana = 'あかさたなはまやらわ' + 'いきしちにひみーりを' + 'うくすつぬふむゆるん' +
  'えけせてねへめ・れっ' + 'おこそとのほもよろ〜';
const katakana = text => text.replace(/[ぁ-ゖ]/gu, ch => String.fromCodePoint(ch.codePointAt(0) + 0x60));
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ-_';

export const nameKeyboards = {
  ja: {
    heading:'プレイヤー名', direct:'直接入力', board:'文字盤に戻る',
    scripts:'文字種', keys:'文字盤', space:'空白', erase:'一字消す',
    clear:'初期値に戻す', cancel:'キャンセル', save:'保存',
    help:'次の対局から使い、この作品の成績にも記録します。空欄で「あなた」に戻ります。',
    tooLong:PLAYER_NAME_LIMIT + '文字以内にしてください。',
    tooComplex:'絵文字などの組み合わせを短くしてください。',
    pages:[
      { id:'hira', label:'かな', columns:10, keys:hiragana, modifiers:kana },
      { id:'kata', label:'カナ', columns:10, keys:katakana(hiragana),
        modifiers:kana.map(key => ({...key, pairs:key.pairs.map(katakana)})) },
      { id:'upper', label:'ABC', columns:7, keys:letters },
      { id:'lower', label:'abc', columns:7, keys:letters.toLowerCase() },
      { id:'symbols', label:'123', columns:10, keys:'1234567890' + '!?@#$%&*+=' + '()[]<>/:.,' + '☆★♡♪○◎△□◇※' },
      { id:'kanji', label:'漢字', columns:10, keys:'麻雀東南西北白發中赤' + '一二三四五六七八九萬' +
        '天風雲雨雪雷星月夜影' + '龍虎鶴鳳凰狐猫犬熊狼' + '王神鬼姫侍名人勝和夢' },
    ],
  },
};

export function keyboardPages({ layout = 'ja', kanji }) {
  return nameKeyboards[layout].pages
    .map(page => page.id === 'kanji' && kanji !== undefined ? { ...page, keys:kanji } : page)
    .filter(page => page.keys);
}

export function replaceLast(last, {pairs}) {
  const pair = last && pairs.find(values => values.includes(last));
  if (!pair) return;
  return pair[1] === last ? pair[0] : pair[1];
}

// Only accept complete edits. A full name can still change つ to っ.
// Space occupies a cell in the draft and is trimmed only when saved.
export function applyNameKey(value, key) {
  const parts = [...nameCharacters(value)];
  if (key === 'erase') return parts.slice(0,-1).join('');
  if (typeof key !== 'string') {
    const next = replaceLast(parts.at(-1),key);
    return next ? parts.slice(0,-1).join('') + next : value;
  }
  if (parts.length >= PLAYER_NAME_LIMIT || (key === ' ' && !value)) return value;
  const next = value + key;
  return next.length <= PLAYER_NAME_UNITS ? next : value;
}
