# 第16章　残り0枚と5枚目待ちの区別

2026年12月14日（日本時間）　·　[← 前章](015-mobile-kan.md)　·　[会話の目次](README.md)　·　[次章 →](017-winning-hand.md)

[第10章](010-timing-and-guide.md#turn-089)では、待ち牌が残り0枚でもテンパイになるという説明を設計ガイドに残した。開発者が気づいたのは、自分の手だけで同じ牌を4枚使っている場合だった。例に挙がった萬子8枚を、すべて手の内にある場合と、二萬をポンしている場合に分けて調べた。

関連資料　[競技規定とゲームAの比較、修正前の判定](../research/fifth-tile.md)・[テンパイ判定と残り枚数](../mahjong-game-design.md#テンパイ判定と残り枚数)・[5枚目待ちのテスト](../../tests/fifth-tile.test.js)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-120"></a>

## 120　自分で二萬を4枚使っているときの嵌張待ち

**開発者**

> ドキュメントを見てて思ったんだけど、一般的に、自分の牌が原因で和了り牌がなくなってる場合はテンパイとはみなされないよね。123 222 13のカンチャン2待ちとか。そのへんはどうかな。現状確認と調査をお願い。

**Codex の回答要旨**　「123 222 13」は「123 123 22」に組み替えられるが、二萬をポンしていれば組み替えられない。月影麻雀では、副露や暗槓に含まれる分を合わせて4枚使った牌を待ちに含めていた。手の内だけで4枚使った例では、手牌欄に「聴牌」と出ても流局時はノーテンになった。調査した競技規定に合わせ、待ち牌の判定に自分の確定した面子も含める案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照情報を匿名化</summary>

Yes. **Under standard Japanese competitive rules, a hand requiring a fifth copy of a tile already used in your own hand is not tenpai.** This includes tiles in your melds.

**How different rules handle it**

| Rules | Fifth copy required, including own melds |
|---|---|
| [M.League, Article 11](https://m-league.jp/about/) | Noten |
| [Japan Professional Mahjong Association, Article 17](https://npm2001.com/about/regulations/) | Noten |
| [Saikouisen, Article 52](https://saikouisen.com/pdf/saikouisen_regulation.pdf#page=18) | Noten |
| [World Riichi Championship 2025](https://www.worldriichi.org/s/WRC-Rules-2025-42fx.pdf#page=10) | Noten |
| [Game A, four-player ranked games](../research/sources.md#s002) | Tenpai if fewer than four copies are in the concealed portion |

Incidentally, your `123 222 13` example has an interesting exception. If all eight tiles are concealed, they can be rearranged as `123 123 22`, potentially leaving another valid wait. Calling pon on `222` prevents that rearrangement.

**Current behavior in 月影麻雀**

I tested 17 positions and found the following.

| Situation | Current behavior | Recommended |
|---|---|---|
| Four copies in concealed tiles, no other wait | Displays 聴牌・0種, settles as noten | Noten throughout |
| Four copies including a pon | Tenpai | Noten |
| Waiting on a tile already used in one's concealed kan | Tenpai, riichi permitted | Noten |
| Two-sided wait with one impossible fifth copy | Both waits displayed | Only the valid wait |
| All four copies discarded by opponents | Tenpai | Keep as is |

The discrepancy also affects the 3,000-point draw settlement and dealer continuation.

**I recommend adopting the competitive rule.** Count all tiles belonging to the player's current hand, including declared sets, when determining valid waits. Keep the existing remaining-tile calculation separate.

I've updated the [research notes](../research/fifth-tile.md) and [design guide](../mahjong-game-design.md#テンパイ判定と残り枚数) locally. All 56 existing tests pass, although they miss these cases. Gameplay and the published version remain unchanged.

</details>

<a name="turn-121"></a>

## 121　競技規定を採用し、今回の牌姿をテストに加える

**開発者**

> じゃあ、競技規定に合わせる方針で実装して。今回のケースはテストにも追加しておいて。

**Codex の回答要旨**　自分の副露や暗槓を含めて4枚使った牌を待ちから除いた。立直の可否、立直後の暗槓、流局時の聴牌料と親の連荘にも同じ判定を使う。開発者の例を含む16件のテストを追加した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented the competitive tenpai rule.

- Fifth-copy waits are excluded, including tiles in chi, pon, and all types of kan.
- Other valid waits remain available.
- Zero-remaining waits caused by discarded tiles still count as tenpai.
- Riichi eligibility, post-riichi kan restrictions, draw settlement, and dealer continuation follow the same rule.

Added [16 regression tests](../../tests/fifth-tile.test.js), including your `123 222 13` example with and without a fixed pon.

**All 72 tests passed**, along with browser checks in Chromium, Firefox, and WebKit. The documentation and conversation archive are updated.

The changes are local and have not yet been published.

</details>

関連する変更　[`79d1a85`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/79d1a85e6154dc279570a0bca0abf7be4b9521ed)

---

[← 前章](015-mobile-kan.md)　·　[会話の目次](README.md)　·　[次章 →](017-winning-hand.md)
