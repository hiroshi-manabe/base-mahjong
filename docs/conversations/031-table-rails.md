# 第31章　卓枠の素材と横長の画面

2026年12月19日（日本時間）　·　[← 前章](030-rack-perspective.md)　·　[会話の目次](README.md)　·　[次章 →](032-dora.md)

[前章](030-rack-perspective.md#turn-205)で画面の幅と卓の幅を分けて考えた。左右に木枠を描いたときの印象を、同じ東三局の画面で比べた。木枠を採用した後、画面幅によって河と手牌の遠近感がそろわない問題を調べた。

関連資料　[変更前](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/a8997a4d351a36ce5b4dd7db84d09091f102b3e9)・[卓枠の見せ方と表示領域](../research/table-rails.md)・[デスクトップの木枠](../mahjong-game-design.md#デスクトップの木枠)

<a name="turn-206"></a>

## 206　ブラウザの幅を変えると卓枠はどうなるか

**開発者**

> ところで、けっこうリアル路線が完成してきたから、デスクトップ版でテーブルの枠を描画することを考えてもいいかもしれない。他の3D・疑似3Dのゲームでどういうふうに扱ってるか調べて。画面サイズ可変のブラウザのやつがあればなおいい。

**Codex の回答要旨**　左右の枠だけが見える例が複数あった。紫煙の卓でブラウザの幅を広げると、卓の幅はほぼ変わらず床が広がった。暗い木、金線入りの漆、奥の枠まで見せる案を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think **adding a physical table frame would be a worthwhile next step** for the desktop version. The current tiles have enough depth and material detail that the flat gold border now feels slightly disconnected from them.

I examined five games, including two browser implementations that I tested at different window sizes.

### 1. How other games handle the frame

| Game | Treatment of the table edge |
|---|---|
| [Mahjong Soul](https://www.4gamer.net/games/517/G051738/SS/005.jpg) | Dark, substantial side rails following the table perspective. Player portraits and controls overlap them. |
| [Riichi City](https://www.4gamer.net/games/640/G064036/SS/002.jpg) | Bright, beveled side rails with highlights and shadows. Recessed lines on the felt suggest an automatic mahjong table. |
| [Tenhou — Windows](https://cdn.tenhou.net/img/shot2f.jpg) | No visible physical frame. The felt extends to the image boundaries. |
| [Mahjong Raijin](https://www.gaming-city.com/images/cms/0029/2968/005.jpg?t=1599982184) | Broad wooden side rails, with the dora indicators and controls positioned over them. |
| [Shien no Taku](https://amix-design.com/tl/tool-g-mahjong/) | A fully modeled 3D table with dark wooden rails, rounded inner edges, reflections and a surrounding room. |

An interesting common feature is that **the entire rectangular frame rarely needs to be visible**. Mahjong Soul, Riichi City and Raijin primarily establish the physical table through the two side rails.

Tenhou demonstrates that a convincing table can also work without a frame.

### 2. Browser resizing

#### Shien no Taku

This was particularly useful because it is a [browser-based 3D mahjong game](https://amix-design.com/news-ja/2026/213-tool-g-mahjong) with offline CPU opponents.

I started a CPU match and resized the same game window in Chromium.

| Viewport | Observed behavior |
|---|---|
| 1024 × 768 | The camera crops the sides of the table, including portions of the opponents' hands. |
| 1366 × 768 | Both wooden rails are visible. The table occupies most of the screen. |
| 2200 × 768 | More of the surrounding floor becomes visible. The table retains essentially the same dimensions. |
| 800 × 900 | The layout changes substantially. Opponent information moves to the top, and the side hands disappear from view. |

I also measured the visible felt width at three screen heights.

| Horizontal scanline | 1366 × 768 | 2200 × 768 |
|---|---:|---:|
| y = 115 | 856 px | 849 px |
| y = 355 | 1,111 px | 1,105 px |
| y = 525 | 1,291 px | 1,287 px |

These are approximate measurements from screenshots. The window became 834 pixels wider, while the measured table width changed by less than 1%.

**This is very close to the distinction you made earlier between the width of the monitor and the width of the physical table.**

The narrow-screen cropping is something I would avoid adopting.

#### Tenhou HTML5

I also tested the [official browser replay viewer](https://tenhou.net/5/) using the [official kan example](https://tenhou.net/mjlog.html).

At 1366 × 768 and 2200 × 768, the playing area retained essentially the same size. Additional width became black margins. At 800 × 900, the replay controls moved underneath the table.

Tenhou uses a much flatter projection, but its responsive behavior is relevant to us.

#### Mahjong Soul

A [technical article examining Mahjong Soul's browser screenshots](https://qiita.com/xenepic/items/4aa94bece50364002497) also documents black margins appearing above and below or on either side of the game to accommodate different browser aspect ratios. This is secondary evidence from an earlier version.

### 3. What I would recommend for 月影麻雀

I would use Raijin's wooden frame as the starting point, incorporating some of the material qualities of Shien no Taku.

| Element | Proposed treatment |
|---|---|
| Material | Dark brown or nearly black lacquered wood |
| Inner edge | Rounded bevel with a subdued reflected highlight |
| Felt transition | A narrow recessed edge with soft contact shading |
| Side rails | Follow the perspective of the existing desktop table |
| Far rail | Partially visible, depending on available space |
| Near rail | Mostly concealed behind the player's hand area |
| Gold ornament | A thin inlaid line, retaining the existing visual identity |
| Ultrawide margins | Dark, understated surroundings beyond the physical table |

The distinction between the existing **decorative screen border** and a new **physical table frame** is important. A physical frame should follow the same camera projection as the tiles.

I would also establish several constraints.

- The frame must never cover tiles, including melds and late discards.
- Adding the frame should preserve the current tile sizes wherever possible.
- The frame may extend beyond the viewport when space is limited.
- Additional screen width should reveal more surroundings once the table reaches its intended size.
- The frame should remain independent of the number of tiles currently on the table.

### 4. Suggested mockups

I'd compare three alternatives using our existing 3D reference renderer and the same East 3 position.

| | Design |
|---|---|
| **A** | Subtle dark wooden side rails, similar in prominence to Mahjong Soul |
| **B** | Substantial lacquered rails with rounded edges and gold inlay, inspired by Raijin |
| **C** | A more complete physical table, including the far rail and visible surroundings on wide displays |

I would initially favor **B**, with C's handling of ultrawide displays.

The existing 3D comparison tools make this particularly suitable for another round of reference rendering followed by pseudo-3D approximation.

No game changes have been made yet.

</details>

<a name="turn-207"></a>

## 207　東三局の同じ局面で3案を比較

**開発者**

> じゃあ、それでやってみて。

**Codex の回答要旨**　3Dと疑似3Dで比較し、卓布と金線に合う漆のB案を勧めた。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は静止画を収録</summary>

I’ve prepared all three mockups using the same East 3 position and camera angle.

**Open the interactive comparison**

You can switch between 3D and pseudo-3D, compare them side by side, zoom into individual edges, and simulate an ultrawide display.

### A — Dark hardwood
![Option A](images/rail-a.webp)

### B — Red lacquer with gold inlay
![Option B](images/rail-b.webp)

### C — Walnut frame with a visible far edge
![Option C](images/rail-c.webp)

### Ultrawide example
![Ultrawide](images/rail-wide.webp)

My preference is **B**. The reddish wood complements the green felt, and the gold inlay fits Tsukikage’s existing visual identity. I also like C’s sense of being a physical table.

The frames were rendered as rounded three-dimensional solids and converted into transparent layers for the browser mockups. Neither rendering showed tile obstruction in this test position.

These are visual prototypes. The live game remains unchanged.

</details>

*編集注　比較用のローカルページへのリンクは省き、試作画面を縮小して収録した。*

<a name="turn-208"></a>

## 208　目立たない木枠を選ぶ

**開発者**

> ぼくの好みはAだな。あまり主張しない感じで。それで公開までお願い。

**Codex の回答要旨**　A案を採用し、デスクトップ版の卓の左右に角を丸めた暗い木枠を付けた。幅が足りないときは牌の大きさと位置を保って枠を細くする。携帯端末の配置は変えていない。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published **Option A**.

The desktop table now has understated dark wooden side rails with softly rounded edges. They narrow when space is limited, preserving tile sizes and positions. Mobile layouts remain unchanged.

![Updated desktop table](../design/desktop-rails.webp)

All tests passed, including layout checks at 41 viewport sizes across Chromium, Firefox, and WebKit. The live deployment has also been verified.

[Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/base-mahjong/) · [GitHub commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/1be405d45daded4f0bbb6a68b010461c317120f7)

</details>

*編集注　返信中の画像はA案を本体に組み込んだ東三局の画面。手牌の位置を先に決め、狭い場合は木枠の幅を抑える。*

<a name="turn-209"></a>

## 209　河が平行でも左右の手牌が傾く

**開発者**

> ありがとう。ところで、ブラウザの枠をいろいろ動かしてると、上家と下家の牌が斜めになりつつ、河は完全に平面、という組み合わせになることがあるんだよね。これは排除したほうがいいと思う。ちょっと条件を見てみて。

**Codex の回答要旨**　[木枠を追加した版](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/1be405d45daded4f0bbb6a68b010461c317120f7)で再現した。手牌と河の遠近を別々の寸法で切り替えていた。投影を卓全体で統一し、小さい卓にも遠近感を付けられる範囲を調べることを提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

I reproduced it on the live site. **There is a mismatch between the conditions for angled hands and perspective rivers.**

The two features use different thresholds, measured against the playing area excluding the header and your hand.

| Condition | Angled opponent hands | Perspective rivers |
|---|---:|---:|
| Minimum width | 680 px | 1,000 px |
| Minimum height | 325 px | 410 px |
| Minimum aspect ratio | 1.7 | 1.7 |

### Actual browser measurements

| Window size | Side hand angle | Rivers |
|---|---:|---|
| 1440 × 900 | 6.2° | Perspective |
| 1000 × 680 | 6.2° | Perspective |
| 999 × 680 | 4.9° | **Flat** |
| 900 × 620 | 4.9° | **Flat** |
| 1253 × 523 | 4.9° | **Flat** |
| 820 × 1021 | 0° | Flat |

Even reducing the window width by a single pixel from 1,000 to 999 can trigger this inconsistency.

### My recommendation

Establish a new layout invariant.

**The opponent hands, rivers, score panel and physical table frame must share the same projection.**

I would also investigate extending the perspective layout to smaller windows. Whenever there is insufficient space for perspective, everything should switch together to the parallel layout.

The existing automated tests check whether perspective is enabled at certain sizes, but they currently allow this inconsistent combination. We should explicitly prohibit it in the tests.

No changes have been made yet.

</details>

<a name="turn-210"></a>

## 210　卓全体で投影を切り替える

**開発者**

> じゃあ、その方針で。不変条件を追加して、公開までお願い。

**Codex の回答要旨**　他家の手牌、副露、河、中央の点数表示、立直棒と木枠の投影を一斉に切り替えるようにした。遠近感を付ける卓の最小幅を1,000から800画素に下げ、3種類のブラウザで画面を変えながら45通りの寸法で牌の並びを検査した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented, published, and verified on the live site.

**The entire table now switches projection together.** This invariant covers opponent hands, melds, rivers, score panel, riichi sticks, and wooden rails.

I also lowered the minimum playing-area width for perspective from 1,000 to 800 px.

| Browser size | Result |
|---|---|
| 999 × 680 | Perspective |
| 900 × 620 | Perspective |
| 800 × 620 | Perspective |
| 799 × 620 | Parallel |
| 1253 × 523 | Parallel |

The regression tests now measure actual tile alignment during resizing. All 45 layout sizes passed across Chromium, Firefox, and WebKit.

[Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/base-mahjong/) · [Design invariant](https://github.com/hiroshi-manabe/base-mahjong/blob/59df168db04859cfd2fb9b9e7402ec2db5552e07/docs/mahjong-game-design.md#卓全体の投影の切り替え) · [Commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/59df168db04859cfd2fb9b9e7402ec2db5552e07)

</details>

*編集注　[投影の切り替え条件](../mahjong-game-design.md#卓全体の投影の切り替え)と[同じ局面でのリサイズ試験](../../tests/desktop-layout.mjs)を追加した。*

![800 × 620の透視投影](../design/projection-800.webp)

![799 × 620の平行表示](../design/projection-799.webp)

---

[← 前章](030-rack-perspective.md)　·　[会話の目次](README.md)　·　[次章 →](032-dora.md)
