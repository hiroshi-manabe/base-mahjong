# 第12章　下家の副露牌と左右の名札

2026年12月13〜14日（日本時間）　·　[← 前章](011-rules-and-rendering.md)　·　[会話の目次](README.md)　·　[次章 →](013-about-this-record.md)

隣の面子が牌面を隠す問題を直す一方で、牌に重ならない名札でも、別の人の表示に見えることが分かった。名札を左右の中央と手牌列の上端に置いた場合を比べた。

関連資料　[座席の照合](../research/seat-identity.md)・[肖像の比較](../research/player-portraits.md)・[配置のテスト](../../tests/seat-positions.mjs)・[副露の描画テスト](../../tests/meld-layout.mjs)

<a name="turn-099"></a>

## 099　下家の副露牌が隣の面子に隠れる問題

**開発者**

> 下家の副露牌の描画順が悪くて牌の表面が隠れている。牌の表面が隠れないようにするというのはひとつの条件なんじゃないかな。

*編集注　添付1枚。流局で牌を開いたとき、下家の副露牌の一部に隣の面子の側面が重なっている。*

**Codex の回答要旨**　牌の位置と大きさを保って描画順を直した。同じ面子の中と隣り合う面子の間で牌面が隠れないことを、四席の描画結果で検査するようにした。

<details>
<summary>Codex の返信原文（英語）</summary>

Fixed. **Every exposed tile face must remain visible**, both within a meld and across adjacent melds.

The drawing order now respects that rule without changing tile sizes or positions.

**Before (left) and after (right)**

[Meld rendering comparison](../design/meld-paint-order.png)

I added this requirement to the design guide and AGENTS.md, along with a regression test that checks the rendered tile faces across all four seats.

All 56 unit tests and layout checks across 30 viewport sizes passed in Chromium, Firefox and WebKit.

The fix is ready locally and hasn’t been published yet.

</details>

![下家の副露牌。左は修正前、右は描画順を直した後](../design/meld-paint-order.png)

<a name="turn-100"></a>

## 100　名前と自風と点数の照合

**開発者**

> あと、現時点でどこの席に誰が座っているか見にくい気がする。このあたりについても、他のゲームを調べてみて。

**Codex の回答要旨**　7作品を比較し、中央の持ち点に名前と自風を添える案を示した。外周の名札と中央の点数が離れていても対応を追えるようにするためである。

<details>
<summary>Codex の返信原文（英語）</summary>

I compared seven mahjong games. **I think the biggest improvement would be to display each player's name alongside their wind and score in the center.**

**How other games handle it**

| Game | Player identification |
|---|---|
| [雀魂](https://mahjongsoul.com/startguide/assets/img_tutorial_01.png) | Portraits and names near each hand. Winds and scores in the center. |
| [麻雀格闘倶楽部Sp](https://eacache.s.konaminet.jp/game/mfc/mfcsp/p/howto/screenshot/v3_taikyoku_01.jpg) | Portraits beside each hand, with a prominent red dealer indicator in the center. |
| [MJ](https://sega-mj.com/players/gameguide/manual/image/screenshot/78/04.jpg) | Four distinct corners for player identities, oriented toward each seat. |
| [天鳳](https://mj-news.net/game-app/tenhou/2017012558251) | Names around the rivers, with winds and scores centrally displayed. The example is from 2017. |
| [ドマ式麻雀](https://lds-img.finalfantasyxiv.com/h/j/D-QvXLQ_XmBcIGsiD5JCK12DVg.png) | Name, portrait, wind and score grouped together. A star identifies the dealer. |
| [Maru-Jan](https://www.maru-jan.com/image/marujan_guide/ss_playing_01.jpg?1811=) | Names and scores along the respective table edges. |
| 麻雀雷神 | Central winds and scores, with detailed player cards during settlement, as shown in your screenshots. |

**Where 月影麻雀 falls short**

I measured the current layout in WebKit.

| Distance from the left opponent's nameplate | iPad portrait | iPad landscape |
|---|---:|---:|
| To your nameplate | 65 px | 310 px |
| To their own hand | 343 px | 78 px |

In portrait mode, their nameplate is considerably closer to yours than to their own tiles. On smaller phones, the central wind labels also shrink to 8 CSS pixels.

**My recommendation**

Using your latest screenshot as an example, the central display could convey this information:

| | | |
|---|---|---|
| | **東 親・白鶴**<br>39,000 | |
| **南・夜梟**<br>20,000 | 東一局<br>残り 0 | **北・旅人**<br>20,000 |
| | **西・あなた**<br>18,000 | |

- Keep the existing portraits around the table.
- Give the dealer a distinctive red badge and the active player a separate illuminated underline.
- Keep names and scores upright for readability.
- Preserve the existing river dimensions. On narrow screens, prioritize readable winds and scores, with explicit 上家・対面・下家 labels beside the portraits where needed.

The iPad measurements suggest that the two-character opponent names should fit inside the existing central panel.

I've recorded the [comparative research](../research/seat-identity.md) and updated the design guide. The game interface remains unchanged for now.

</details>

<a name="turn-101"></a>

## 101　中央に自風と名前を並べる試作

**開発者**

> じゃあ、まずはモックを見せて。

**Codex の回答要旨**　提供された画面の座席と点数を再現した試作で、持ち点を押すと対応する席が分かるようにした。牌の並びは概略で、本体はまだ変更していない。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I prefer **自風と名前**. Use the arrows to compare both proposals with the current design. Tap a score to highlight its player.

The mockup reconstructs your screenshot’s seating and scores, with approximate tile arrangements. The game itself remains unchanged.

</details>

<a name="turn-102"></a>

## 102　対局中と演出中の肖像の使い分け

**開発者**

> 他の麻雀ソフトのキャラクター画像の見せ方も研究して。

**Codex の回答要旨**　8作品の対局中、宣言、和了、精算の画面を比較した。対局中の顔は名前と組み合わせて外周に置き、宣言などでは大きな絵を使う案を検討した。

<details>
<summary>Codex の返信原文（英語）</summary>

I compared character presentation across **eight mahjong games**, including the artwork used during ordinary play, declarations, wins and settlement.

**How other games present characters**

| Game | Character presentation | Reference |
|---|---|---|
| 雀魂 | Square, tightly cropped faces with names underneath. All portraits face the viewer. | [Screenshot](https://mahjongsoul.com/startguide/assets/img_tutorial_01.png) |
| 麻雀格闘倶楽部Sp | Compact vertical nameplates with expressive portraits. Separate miniature characters accompany notifications. | [Table](https://eacache.s.konaminet.jp/game/mfc/mfcsp/p/howto/screenshot/v3_taikyoku_01.jpg) · [Notification](https://eacache.s.konaminet.jp/game/mfc/mfcsp/p/howto/screenshot/pp_taikyoku_01.jpg) |
| MJ | Illustrated nameplates occupying the spaces between rivers. Larger character illustrations accompany significant actions. | [Table](https://sega-mj.com/players/gameguide/manual/image/screenshot/78/04.jpg) · [Ron](https://sega-mj.com/players/gameguide/manual/image/screenshot/171/01.jpg) |
| 麻雀ファイトガール | Characters physically surround the table. Riichi introduces a separate illustration with a more dramatic pose. | [Table](https://www.4gamer.net/games/660/G066032/20230320020/SS/033.jpg) · [Riichi](https://img.konami.com/amusement/corporate/ja/topics/20230809/img/05.jpg) |
| ドマ式麻雀 | Large faces integrated into rectangular panels, with names and scores over the darker side. | [Screenshot](https://lds-img.finalfantasyxiv.com/h/j/D-QvXLQ_XmBcIGsiD5JCK12DVg.png) |
| 麻雀雷神 | The supplied screenshots show portraits prominently during settlement, while ordinary play concentrates on the table. | Your screenshots |
| Maru-Jan | Large bust portraits alongside player statistics, with an option to replace them with symbols. | [Screenshot](https://www.maru-jan.com/image/game/avatar/ss_01.png) |
| 麻雀一番街 | Certain animated portrait frames change appearance according to the player's score. | [Official announcement](https://www.mahjong-jp.com/news/detail/wR22iZVoXskXLVpm2UHxijsGkjWDngG4) |

**What this means for 月影麻雀**

I measured our existing game and the previous portrait mock in WebKit.

| Portrait width | iPad 820 × 1021 | iPhone 390 × 844 |
|---|---:|---:|
| Current side portraits | 53 px | 39 px |
| Mock's central side portraits | 17 px | 8 px |

The central portraits become extremely small on phones. The mock also drops the player names at that size.

**My recommendation is to develop the previous 自風と名前 mock further**, with these additional changes.

- **Center** — Keep names, seat winds and scores together.
- **Outer nameplates** — Give the characters more presence. I'd particularly like to explore the integrated portrait treatment used by ドマ式麻雀.
- **Riichi and wins** — Use distinct poses and compositions for each occasion, drawing inspiration from 麻雀ファイトガール.
- **Settlement** — Reuse the familiar nameplate portraits alongside prominent score changes, as seen in 雷神.
- **Small screens** — Prioritize identifying the player even when portraits must disappear.

I've recorded the screenshots, measurements, comparisons and proposed design direction in the [Japanese research notes](../research/player-portraits.md) and updated the [design guide](../mahjong-game-design.md).

This was a research pass. The game itself remains unchanged.

</details>

<a name="turn-103"></a>

## 103　肖像の名札と四隅の立ち絵

**開発者**

> じゃあ、モックの更新をお願い。

**Codex の回答要旨**　試作に「肖像の名札」と「四隅の立ち絵」を追加した。どちらも検証した局面では牌に重ならず、読みやすさから前者を推した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I’ve added two new designs, **肖像の名札** and **四隅の立ち絵**, alongside the three previous options. You can compare riichi, wins, settlement and draws on both screen sizes. Tap a portrait or score to highlight the corresponding seat.

I prefer the first design for readability. Both passed the tile-overlap checks in Chromium and WebKit for the pictured hands. The live game remains unchanged.

</details>

<a name="turn-104"></a>

## 104　左右の名札が自分の領域に見える理由

**開発者**

> なんか、下にあると「自分の領域」みたいな感じがしちゃうな。まあ、ぼくだけの感性かもしれないから、他のゲームでもこのレイアウトがあるならいいけど、そのあたりはどうかな。

**Codex の回答要旨**　タブレット用の試作で、左右の名札の上端と自分の河の3段目がともに画面上端から703ピクセルの位置にあった。左右の中央と手牌列の上端を代案とした。

<details>
<summary>Codex の返信原文（英語）</summary>

I checked several more games. **I couldn't find a matching example where both side opponents have upright nameplates in the lower corners.**

| Game | Left opponent | Right opponent |
|---|---|---|
| [雀魂](https://mahjongsoul.com/startguide/assets/img_tutorial_01.png) | Upper left | Upper right |
| [麻雀格闘倶楽部Sp](https://eacache.s.konaminet.jp/game/mfc/mfcsp/p/howto/screenshot/v3_taikyoku_01.jpg) | Middle left | Middle right |
| [麻雀一番街](https://www.4gamer.net/games/640/G064036/SS/002.jpg) | Upper left | Upper right |
| [MJ](https://sega-mj.com/players/gameguide/manual/image/screenshot/78/04.jpg) | Upper left | Lower right |
| [天鳳](https://s3-ap-northeast-1.amazonaws.com/img.mj-news.net/wp-content/uploads/2017/01/25204109/IMG_1090.png) | Lower left | Upper right |
| [どこパ](https://dokopa.com/images/games-screenshots/mahjong/02.webp) | Upper left | Lower right |

Interestingly, MJ, Tenhou and どこパ assign one lower corner to you and rotate the opponent's nameplate toward their seat.

I also measured our iPad mock. The upper edges of both side nameplates are at exactly the same height as the third row of your discards, **703 pixels from the top**. That alignment could explain why they feel like part of your area.

I'd revise my recommendation accordingly.

- **First choice** — Position opponents beside their respective hands, near the vertical midpoint.
- **Second choice** — When horizontal space is limited, position them near the upper ends of their hands.
- Reserve the lower portion of the table for your own information.

I still favor the integrated portrait style. I'd change its placement.

I've recorded these findings in the [research notes](../research/seat-identity.md). The mock and game remain unchanged.

</details>

<a name="turn-105"></a>

## 105　中央案と上端案の比較

**開発者**

> じゃあ、その二つの案をモックで見せて。

**Codex の回答要旨**　スマートフォン用の試作で左右の中央に名札を置くと、捨て牌の縦横をそれぞれ26%縮める必要があった。この試作ではタブレットに中央案、スマートフォンに上端案を推した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I’d recommend **左右の中央** for iPad and **手牌の上端** for iPhone, where the midpoint placement requires 26% smaller discards. I’ve included the previous layout for comparison.

</details>

**編集注**　26%は当時の試作で用いた縮小率。実装では端末名やこの数値を切り替えの基準にしていない。

<a name="turn-106"></a>

## 106　捨て牌の寸法で名札の位置を決定

**開発者**

> じゃあ、基本は左右の中央で、捨て牌が小さくなるような場合には手牌の上端にするという方針で行こうか。実装して本家に反映してみて。

**Codex の回答要旨**　左右の手牌列の中央を優先し、捨て牌が小さくなる場合は上端に置くようにした。ツモ、副露、流局の宣言で名札の位置が変わらないことも確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented in the main game.

- Side portraits default to the midpoint beside each hand.
- When that would reduce discard size, they move to the upper end.
- Names and seat winds also appear alongside the central scores.
- Positions remain stable throughout play, including calls and tenpai declarations.

| Viewport | Placement | Discard width |
|---|---|---:|
| [820 × 1021](images/tablet-end.png) | Middle | 38 px |
| [820 × 1180](images/tall-end.png) | Upper | 42 px |
| [390 × 844](images/phone-end.png) | Upper | 27 px |
| [375 × 515](images/compact-end.png) | Compact upper | 18 px |

All 56 unit tests passed, along with layout and gameplay tests in Chromium, Firefox and WebKit. I also updated the design guide and added regression tests.

The changes are in the main repository locally. They haven't been published yet.

</details>

| 左右の中央、820 × 1,021 | 手牌列の上端、390 × 844 |
| --- | --- |
| <img src="images/tablet-end.png" width="400" alt="左右の手牌の中央に置いた縦長の名札"> | <img src="images/phone-end.png" width="230" alt="左右の手牌の上に置いた横長の名札"> |

同じ流局を表示した開発時の画面。寸法は CSS ピクセル。[820 × 1,180 での上端配置](images/tall-end.png)と[375 × 515 での省スペース表示](images/compact-end.png)も比較できる。

---

**12月14日**

<a name="turn-107"></a>

## 107　名札の新配置と副露牌の修正を公開

**開発者**

> じゃあ、それで公開お願い。

**Codex の回答要旨**　名札の配置と下家の副露牌の修正を同時に公開した。公開版をWebKitの5通りの表示領域で確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published successfully.

**[Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)**

The adaptive portrait layout and meld rendering fix are now live. All GitHub Actions checks passed, and I verified the public game in WebKit at five screen sizes.

[Release commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/f0c8bac5c63308f55b084e29623a902f3be286a8)

</details>

関連する変更　[`f0c8bac`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/f0c8bac5c63308f55b084e29623a902f3be286a8)

---

[← 前章](011-rules-and-rendering.md)　·　[会話の目次](README.md)　·　[次章 →](013-about-this-record.md)
