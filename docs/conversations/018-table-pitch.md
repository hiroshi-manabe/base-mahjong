# 第18章　卓の視点と副露牌の厚み

2026年12月14日（日本時間）　·　[← 前章](017-winning-hand.md)　·　[会話の目次](README.md)　·　[次章 →](019-river-depth.md)

和了演出の変更後、対局中の副露牌が端末によって違って見えるという報告があった。[第14章](014-opponent-tiles.md)で統一した投影前の寸法に加え、画面に映る側面と牌面の比を調べた。

関連資料　[設計ガイド](../mahjong-game-design.md#画面寸法による副露牌の見かけの厚み)・[描画テスト](../../tests/meld-layout.mjs)・[槓の配置テスト](../../tests/kan-layout.mjs)

<a name="turn-125"></a>

## 125　iPad と iPhone SE の副露牌

**開発者**

> そういえば、対局中の牌だけど、いまiPadでやってて、他家の副露牌が分厚すぎて不自然な気がする。1枚目。2枚目はiPhone SE 3で、こっちは自然。原因を調べてみて。あと、どの環境でも牌の厚さは同じにするというのも不変条件にしたほうがいいんじゃないかな。

*編集注　添付画面では、1枚目は対面の中と下家の七索、2枚目は下家の東がポンされていた。以下の画像は月影麻雀で再現したもの。*

**Codex の回答要旨**　牌の厚みは同じでも、角度の違いで側面が高くなり、牌面が縮んだ。24度に統一する試作では、長い牌列が他の表示に重なった。

<details>
<summary>Codex の返信原文（英語）</summary>

I reproduced it. **The cause is the viewing angle.** The tile models themselves have identical thickness.

| | iPhone SE 3 | iPad |
|---|---:|---:|
| Viewing angle | 24° | 45° |
| Physical thickness relative to tile width | 72% | 72% |
| Visible thickness relative to tile width | 29% | 51% |
| Vertical scale of the face | 91% | 71% |

The iPad shows more of the side while compressing the face. Together, these make the tiles appear **2.25 times as thick relative to their faces**.

I reproduced the difference by changing the browser width by just one pixel, keeping the tile width identical.

![Same meld at 24 and 45 degrees](../design/meld-pitch-breakpoint.png)

This predates the recent winning-animation changes.

### Recommended new invariant

**Tiles of the same orientation and purpose should maintain consistent apparent thickness across screen sizes.**

I would use the iPhone's 24° view as the reference for opponents' melds and revealed hands. Diagonal layouts should also match that apparent thickness.

There is one complication. Switching directly to 24° lengthens the side racks by 29%. My experimental change caused overlaps at three of 22 tested screen sizes, consistently across all three browser engines. The layout calculations need corresponding adjustments.

I've recorded the findings in the [design guide](../mahjong-game-design.md). The game itself remains unchanged.

</details>

<a name="turn-126"></a>

## 126　牌列の長さと位置の調整

**開発者**

> ありがとう。じゃあ、そのあたり気をつけて調整をお願い。

**Codex の回答要旨**　左右の列に必要な長さを確保し、斜めの列の投影も調整した。報告のあった iPad 相当の画面では牌幅を維持した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented. Opponents’ melds and revealed hands now maintain consistent apparent thickness across screen sizes, using the iPhone SE’s 24° view as the reference.

**Before**
![Previous thickness comparison](../design/meld-pitch-breakpoint.png)

**After**
![Corrected thickness comparison](../design/meld-pitch-unified.png)

- Preserved the original tile and discard sizes on the reported iPad layout.
- Adjusted diagonal views and resolved the previously identified overlaps.
- Added the thickness invariant to the design guide, AGENTS.md, and regression tests.

All 72 unit tests and layout checks across three browser engines passed. A few other screen sizes required reducing hand or discard dimensions by 1–2 pixels.

The changes are ready locally and haven't been published yet.

</details>

関連する変更　[他家の牌列の投影と配置](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/b9e8c71d027cdb4a0068268313cd60930a5c4339)

<a name="turn-127"></a>

## 127　45度の由来

**開発者**

> そういえば、元々なんで45度になってたのかな。

**Codex の回答要旨**　初期の立体表示で指定した角度が大画面に残っていた。45度を選んだ理由は推測である。

<details>
<summary>Codex の返信原文（英語）</summary>

The 45° angle dates back to [the first 3D table implementation](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/8d11709) on December 10.

My best reconstruction is that 45° was chosen as a convenient starting point for creating a convincing 3D appearance. At that angle, the top and vertical surfaces have equal projection factors. I found no record of a comparison establishing 45° as the optimal angle.

The following day, [the mobile readability improvements](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/85a1b6e) introduced 24° for compact screens and 28° for landscape phones. The original 45° remained on larger screens.

Subsequent rendering improvements inherited those angles.

So this appears to be **a legacy design choice that survived several rounds of refinement**. We had established consistency in physical tile dimensions, but hadn't yet established consistency in apparent thickness across devices.

</details>

<a name="turn-128"></a>

## 128　真上から見た卓と牌の角度

**開発者**

> なるほど。偽3Dだから角度はまあ適当といえば適当なんだけど、でも基本的には盤面は正方形だから、45度みたいな大きな角度にすると、実際は真上から見ているというのとのずれが大きくなりすぎるんだよね。

**Codex の回答要旨**　正方形の卓を傾けたときの縮みを計算し、牌の角度が卓から想定される視点に合うかを評価する方針を整理した。

<details>
<summary>Codex の返信原文（英語）</summary>

Exactly. The important distinction is between **the perspective of the table and the perspective of the tiles**.

Our table is essentially viewed from directly above. A genuine 45° projection would compress a square table vertically to about 71% of its width. Applying that angle only to the tiles creates a noticeable geometric inconsistency.

| Angle | Vertical compression |
|---|---:|
| 0° | 0% |
| 15° | 3.4% |
| 24° | 8.6% |
| 30° | 13.4% |
| 45° | 29.3% |

The advantage of 24° is that it provides visible depth while keeping the face distortion relatively modest.

I think this is a useful general design principle worth documenting. **In a pseudo-3D mahjong game, tile perspective should remain consistent with the implied viewing angle of the table.** A small exaggeration helps convey depth, but excessive exaggeration undermines spatial consistency.

</details>

<a name="turn-129"></a>

## 129　設計上の理由の記録と公開

**開発者**

> じゃあ、そのあたりの記録と公開をお願い。

**Codex の回答要旨**　真上に近い視点の卓で副露牌だけが厚く見えた理由と、45度の設定が残っていた経緯を記録した。修正を公開し、配信されたスタイルシートが検証時のものと一致することを確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published and verified.

- [Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/base-mahjong/)
- [Chapter 18 — Table perspective and tile thickness](https://hiroshi-manabe.github.io/base-mahjong/conversations/#ch-18)
- [Updated design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md#画面寸法による副露牌の見かけの厚み)

The documentation now records your observation about the overhead table perspective, the history of the 45° angle, and the new consistency requirement.

All automated checks passed. I also confirmed that the live stylesheet matches the tested build.

</details>

*編集注　[副露牌の見かけの厚みをそろえた変更](https://github.com/hiroshi-manabe/base-mahjong/commit/b9e8c71d027cdb4a0068268313cd60930a5c4339)と[設計ガイド](../mahjong-game-design.md#画面寸法による副露牌の見かけの厚み)を参照。*

---

[← 前章](017-winning-hand.md)　·　[会話の目次](README.md)　·　[次章 →](019-river-depth.md)
