// Stable author keys map to the framework's canonical Japanese labels. These
// names also occur in records, audio and score art, which must remain unchanged.
export const yakuNames = {
  riichi: '立直', doubleRiichi: 'ダブル立直', ippatsu: '一発', menzenTsumo: '門前清自摸和',
  haitei: '海底摸月', houtei: '河底撈魚', rinshan: '嶺上開花', chankan: '槍槓',
  tanyao: '断么九', pinfu: '平和', iipeikou: '一盃口', yakuhai: '役牌',
  haku: '役牌 白', hatsu: '役牌 發', chun: '役牌 中',
  roundEast: '場風 東', roundSouth: '場風 南', roundWest: '場風 西', roundNorth: '場風 北',
  seatEast: '自風 東', seatSouth: '自風 南', seatWest: '自風 西', seatNorth: '自風 北',
  sanshokuDoujun: '三色同順', ittsuu: '一気通貫', chanta: '混全帯么九', chiitoitsu: '七対子',
  toitoi: '対々和', sanankou: '三暗刻', sankantsu: '三槓子', sanshokuDoukou: '三色同刻',
  honroutou: '混老頭', shousangen: '小三元', honitsu: '混一色', junchan: '純全帯么九',
  ryanpeikou: '二盃口', chinitsu: '清一色', nagashiMangan: '流し満貫',
  tenhou: '天和', chiihou: '地和', kokushi: '国士無双', kokushi13: '国士無双十三面',
  suuankou: '四暗刻', suuankouTanki: '四暗刻単騎', daisangen: '大三元',
  daisuushii: '大四喜', shousuushii: '小四喜', tsuuiisou: '字一色', ryuuiisou: '緑一色',
  chinroutou: '清老頭', suukantsu: '四槓子', chuuren: '九蓮宝燈', junseiChuuren: '純正九蓮宝燈',
  dora: 'ドラ', redDora: '赤ドラ', uraDora: '裏ドラ', kanDora: '槓ドラ', northDora: '抜きドラ',
};
export const termNames = {
  win: '和了', tenpai: '聴牌', noten: 'ノーテン',
  drawGame: '流局', exhaustiveDraw: '荒牌流局', abortiveDraw: '途中流局',
};
export const characterChoices = { '翻': ['翻', '飜'], '么': ['么', '幺'] };

// Apply only to framework labels, before escaping or composing with player
// names. Never process arbitrary markup, scripts or an already localized string.
export function notationFor({ notation = {} } = {}) {
  const { characters: map = {}, yaku: names = {}, terms = {} } = notation;
  const characters = value => String(value).replace(/[翻飜]/g, map['翻'] ?? '翻').replace(/[么幺]/g, map['么'] ?? '么');
  const labels = new Map();
  for (const [dictionary, overrides] of [[yakuNames, names], [termNames, terms]]) {
    for (const [id, name] of Object.entries(dictionary)) {
      const key = characters(name);
      labels.set(key, overrides[id] ?? key);
    }
  }
  // Some headings and announcements use kana. Keep their original form
  // unless the author has explicitly named the corresponding term.
  labels.set('カンドラ', names.kanDora ?? 'カンドラ');
  labels.set('テンパイ', terms.tenpai ?? 'テンパイ');

  // Include longer *unchanged* names in the match so a renaming of ドラ
  // leaves 裏ドラ alone. Replacement text is final, even if it contains 么
  // or another term. Only fixed Japanese dictionary keys enter the pattern.
  const words = Object.keys(names).length || Object.keys(terms).length
    ? new RegExp([...labels.keys()].sort((a,b) => b.length - a.length).join('|'), 'g') : null;
  const text = value => {
    const source = characters(value);
    return words ? source.replace(words, key => labels.get(key)) : source;
  };
  const term = value => {
    const key = characters(value);
    return labels.get(key) ?? key;
  };
  // Narration can group two winds or append a bonus count to one name.
  const yaku = value => /・|\d$/.test(value) ? text(value) : term(value);
  return { text, yaku, characters, term };
}

export const defaultNotation = notationFor();
