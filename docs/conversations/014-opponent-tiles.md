# 第14章　流局で並ぶ手牌と副露牌、他家三席の寸法

2026年12月14日（日本時間）　·　[← 前章](013-about-this-record.md)　·　[会話の目次](README.md)　·　[次章 →](015-mobile-kan.md)

流局で手牌が倒れると、隣の副露牌との大きさの差が分かる。両方をそろえると手牌が小さくなった。そこで左右の牌を大きくしてみると、今度は対面の牌が小さく見えた。

関連資料　[倒した手牌と副露牌の寸法](../mahjong-game-design.md#倒した手牌と副露牌の寸法)・[手牌の大きさと副露の配置](../research/hand-and-meld-size.md)・[卓の配置テスト](../../tests/table-layout.mjs)・[副露の描画テスト](../../tests/meld-layout.mjs)・[他家三席の寸法をそろえた変更](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/08c7a26f47426cdc6eaa510fe6a8af805a94c828)

<a name="turn-110"></a>

## 110　同じ席の手牌と副露牌を比べる

**開発者**

> PCでのプレイ画面。上家と下家の副露牌が手牌よりも小さいよね。手牌（流局などで開いたとき）と副露牌の大きさは同じでなければならないというのも条件としていいんじゃないかな。

*編集注　添付1枚。PCでの流局後の点棒移動。上家はノーテンで伏せ、下家はテンパイで牌を開いていた。どちらの席にも副露があった。*

**Codex の回答要旨**　四席とも流局で倒した手牌をその席の副露牌と同じ寸法にした。指摘のあったPC画面では、左右の手牌の幅を25pxから20pxに縮め、副露牌を18pxから20pxに広げた。自分の手牌もこの時点では倒すときに副露の寸法に合わせていた。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. I’ve added this as a layout requirement and implemented it for all four seats, including both tenpai and noten.

At the desktop size in your screenshot, the side tiles now measure:

| | Before | After |
|---|---:|---:|
| Laid hand | 25 × 34 | 20 × 27 |
| Melds | 18 × 24 | 20 × 27 |

Dimensions are in CSS pixels before perspective projection.

![Before and after comparison](../design/laid-hand-melds.png)

I preserved the larger playable tiles for the human player. When the hand is laid down, it transitions smoothly to the meld size.

The [design guide](../mahjong-game-design.md#倒した手牌と副露牌の寸法) and `AGENTS.md` now document this requirement. Regression tests passed across 34 viewport sizes in Chromium, Firefox, and WebKit.

The changes are local and ready for publication.

</details>

*編集注　返信中の[下家の比較画像](../design/laid-hand-melds.png)は Chromium、1,230 × 716 CSS ピクセル、デバイスピクセル比2。寸法は投影前の値。自分の手牌については、後に[流局でも打牌時の大きさを保つ](032-dora.md#turn-218)ように変更した。*

関連する変更　[対面のツモ時に牌幅を保つ修正](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/3b6d252a2058b8c859b3553e79f6717d133fb7fb)・[下家の副露牌の描画順と名札の修正](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/f0c8bac5c63308f55b084e29623a902f3be286a8)

<a name="turn-111"></a>

## 111　手牌をどこまで大きく保てるか

**開発者**

> ありがとう。ただ、手牌が小さくなるのはできるだけ避けたいな。このあたりの処理について、既存のゲームをいろいろ見てみて。

**Codex の回答要旨**　6作品を調べた。先のPC画面で牌幅を25pxに戻しても、チー・ポン・加槓が各1組の下家は1列に収まる。大明槓4組は収まらない。手牌と副露を両端に寄せ、面子間の余白を調整し、それでも足りなければ副露の一部を別の列に置く案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

I compared six mahjong games. My recommendation is to **preserve the original hand size and give melds more flexibility in their placement.**

**How other games handle it**

| Game | Observed approach |
|---|---|
| [Mahjong Soul](https://note.com/issan_ninyokki/n/n74292ea5f35d) | The player's tiles remain approximately 59 px wide even with four kans. Melds occupy the right end at a smaller scale. |
| [Tenhou](https://note.com/key3_/n/nd85945573b05) | Revealed hands and melds appear nearly identical in size at an exhaustive draw. |
| [Raijin](https://prtimes.jp/main/html/rd/p/000000078.000001348.html) | Melds sit near the corners, separated from the concealed hand. |
| [SEGA MJ](https://sega-mj.com/players/gameguide/manual/operation/assist/) | Side-seat hands and melds occupy opposite ends of their available space. |
| [Mahjong Fight Club Sp](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2023/0907/index.html) | Players can choose between two tile sizes. |
| [電脳麻将](https://blog.kobalab.net/entry/2026/03/27/080729) | Supports separate, parallel rows for hands and melds when space permits. |

**What this means for Tsukikage**

Our latest implementation reserves enough space for four open kans throughout every game. This is unnecessarily conservative.

I measured the right seat using your screenshot's viewport of 1,230 × 716.

| Layout at the original 25 px tile width | Required length |
|---|---:|
| Available space | **470 px** |
| Closed hand | 368 px |
| Three melds, as pictured | 431 px |
| Four ordinary melds | 447 px |
| Four open kans | 551 px |

The original size fits comfortably in most situations.

**Recommended approach**

1. Restore the original hand size wherever possible.
2. Anchor melds at the corresponding corner.
3. Reduce spacing when necessary.
4. If space runs out, place complete meld groups in a parallel row.
5. Keep tile dimensions stable throughout play, including draws and discards.
6. Preserve equal dimensions for revealed hands and melds.

The parallel-row fallback still needs visual testing, especially on smaller phones.

I've recorded the findings and measurements in the [research notes](../research/hand-and-meld-size.md). No gameplay or rendering changes have been made in this round.

</details>

*編集注　雀魂の例は大明槓2組、加槓1組、暗槓1組の牌譜。天鳳は検討記事の画面からの推定である。上の試算は下家の列に沿った長さだけを測っている。[比較条件と画面ごとの数値](../research/hand-and-meld-size.md#下家の列に必要な長さ)を参照。*

<a name="turn-112"></a>

## 112　大明槓4組を並べた試作

**開発者**

> じゃあ、どんな感じになるか見せて。画像でもただのHTMLでもモックでも、方法は任せる。

**Codex の回答要旨**　PCとiPhone SEの画面で、下家の牌を大きくした案と元の案を切り替えられるようにした。大明槓4組では1組だけを卓の内側に置いた。

<details>
<summary>Codex の返信原文（英語）</summary>

Try **「下家を比較」** for a side-by-side comparison, and **「大明槓4組」** to see the overflow arrangement. I prefer the larger tiles. This is a mockup only, with no changes to the game itself.

</details>

*編集注　操作できる試作のうち、開発者が見た「iPhone SE」「大明槓4組」「手牌の大きさを優先」の画面を次の比較の左に掲載した。この案では左右の牌を拡大した際に対面の寸法を据え置いていた。[113の試作](#turn-113)で三席をそろえた。*

<a name="turn-113"></a>

## 113　下家の副露を見ていて気づいた対面の大きさ

**開発者**

> iPhone SE, 大ミンカン4組を見てて、下家の前に対面の牌の小ささが気になった。各家で牌の大きさを揃えるというのも、これまで気づいていなかった不変条件じゃないかな。

**Codex の回答要旨**　iPhone SE相当の試作では対面の牌幅が14px、左右が21pxだった。PCでは対面の方が大きかった。投影前の寸法を他家三席で共通にし、自分の操作欄には大きな牌を残す案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. I think this is another important layout invariant we overlooked.

The previous mockup actually had these tile widths before perspective projection.

| Seat | iPhone SE | PC |
|---|---:|---:|
| Opposite | 14 px | 31 px |
| Left and right | 21 px | 25 px |
| Player | 24 px | 63 px |

The discrepancy even reverses between devices.

I tried **20 × 27 px for all three opponents** on the iPhone SE, including the four-open-kan scenario.

[iPhone SE with uniformly sized opponent tiles](../design/opponent-scale-se.png)

This looks considerably more natural to me.

I'd propose the following invariants.

- All three opponents share the same underlying tile dimensions.
- Standing tiles, revealed hands and melds share the same physical proportions.
- Perspective and orientation may change their apparent dimensions.
- The player's hand remains enlarged for readability and touch interaction.
- Tile dimensions remain constant throughout play.

I've verified that the opposite player's draw fits in this example and recorded the finding in the design guide. The game implementation remains unchanged.

</details>

| 112　左右の牌を拡大 | 113　他家三席を同寸にした試作 |
| --- | --- |
| <img src="images/side-melds-se.png" width="340" alt="対面の牌幅14px、左右21px。大明槓の4組目は右上にある"> | <img src="../design/opponent-scale-se.png" width="340" alt="対面も左右も牌幅20px。4組目を対面の手牌の下に移した"> |

両方とも Chromium、375 × 515 CSS ピクセル、デバイスピクセル比2での試作。自分の牌幅は24px。右の案では対面を大きくした分、下家の4組目を対面の牌の下まで移動した。[三席の寸法の比較](../mahjong-game-design.md#他家三席の寸法の比較)を参照。

<a name="turn-114"></a>

## 114　三席の寸法を先にそろえる

**開発者**

> じゃあ、そちらを先にやって、大明槓4組とかは後で再訪しようか。お願い。

**Codex の回答要旨**　他家三席の手牌と副露牌を、投影前の寸法で iPhone SE では20 × 27px、PCでは25 × 34pxにそろえた。自分の手牌は打牌を選びやすいように大きく表示した。大明槓4組の配置は保留した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented uniform tile sizing across all three opponents, including standing hands, revealed hands and melds.

| Layout | Opponents | Your playable tiles |
|---|---:|---:|
| iPhone SE | 20 × 27 px | 24 px wide |
| Desktop | 25 × 34 px | 63 px wide |

[SE gameplay](images/turn-114-1.webp) · [SE reveal](images/turn-114-2.webp) · [Desktop reveal](images/turn-114-3.webp)

All 56 unit tests passed. Layout tests also passed across 34 viewport sizes in Chromium, Firefox and WebKit.

I've documented the invariant and added regression tests. The dedicated four-open-kan layout remains deferred as requested.

Changes are local and unpublished.

</details>

*編集注　[他家三席の寸法をそろえた開発版](../mahjong-game-design.md#他家三席の寸法の比較)を使い、[次章](015-mobile-kan.md#turn-115)で大明槓4組の配置に戻った。*

---

[← 前章](013-about-this-record.md)　·　[会話の目次](README.md)　·　[次章 →](015-mobile-kan.md)
