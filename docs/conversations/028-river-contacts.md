# 第28章　上家の二筒の欠けと、隣り合う捨て牌の陰影

2026年12月18日（日本時間）　·　[← 前章](027-tile-sides.md)　·　[会話の目次](README.md)　·　[次章 →](029-tile-rendering.md)

[前章](027-tile-sides.md#turn-175)で牌の側面を付けた卓を実際に使うと、参考にしたゲームAとはまだ印象が違った。牌の丸みや光の当たり方を変えた試作では、上家の二筒の左下が欠けて見えた。そこで、隣の牌に隠れない四家の第一打を先に比較し、次に複数の牌が接する部分を調べた。河と副露に適用する段階で、竹色の背や副露牌の厚みも見直した。

関連資料　[卓の位置に応じて側面を描いた変更](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/209016fe045cd3efa7797a08ec281ed6025a63e6)・[ゲームAの河の牌の重なりと影](../research/desktop-perspective.md#ゲームaの河の牌の重なりと影)・[河の牌面と卓上の影](../mahjong-game-design.md#河の牌面と卓上の影)・[対面の捨て牌に影が落ちた例](021-river-shadows.md#turn-144)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-176"></a>

## 176　まず画素単位で違いを調べたい

**開発者**

> やってみた感じ、やっぱりゲームAとは全然違うな。まずは、ゲームAとほぼドット単位で同じ結果になるようなやり方を試して、そこから独自にずらすのはどうかな。今回は作業しないでいい。

**Codex の回答要旨**　ゲームAの画面から牌の寸法や消失点を測り、卓全体を一つの視点で説明できるかを調べる案を出した。月影麻雀の牌画と操作画面で試作し、位置の差を測ってから一項目ずつ変える。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think that would be a much better approach than continuing to adjust individual parameters by eye.

The current implementation has accumulated many reasonable decisions individually, but their combination may be producing an unnatural overall perspective.

I would approach the next iteration in four stages.

1. **Measure Game A precisely.** Collect screenshots at several resolutions and measure tile dimensions, projected angles, spacing, vanishing points, visible thickness, and the relative positions of all four seats.
2. **Reconstruct the camera geometry.** Determine whether a single perspective projection explains the observed layout or whether different parts of the table use independent projections.
3. **Build a comparison prototype.** Use our own tiles, artwork and interface, aiming for pixel-level accuracy in the measured geometry. Compare corresponding positions with overlays and numerical error measurements.
4. **Introduce deliberate differences.** Adjust readability, tile sizes, spacing and visual character one parameter at a time, so we understand exactly what each departure achieves.

I would also be willing to revisit some of our existing layout assumptions if the measurements reveal better solutions.

**The important thing is to establish a coherent geometric baseline before making further aesthetic decisions.** I suspect that will be considerably more productive than another round of incremental adjustments.

No changes this time.

</details>

<a name="turn-177"></a>

## 177　牌画はそのままで、丸みや質感を比べる

**開発者**

> ジオメトリもあるかもしれないけど、牌の感じも大きい。丸みとかの微妙な質感。もちろん、牌の模様は今のやつを使うし、そこは問題ないんだけど、それ以外について、まずはゲームAを再現したい。今回は作業しないでいい。

**Codex の回答要旨**　視点に気を取られ、牌自体の質感を見落としていた。模様のない白で角の丸み、牌面から側面へのつながり、光沢や厚みを比べ、次に牌を並べたときの継ぎ目と卓全体を確認する案を出した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

That makes sense. I may have been concentrating too much on perspective and overlooking the **material qualities of the tiles themselves**.

For the next prototype, I would use Game A as the visual benchmark and examine these details in particular.

- **Corner curvature** — both the silhouette and the three-dimensional rounding where surfaces meet.
- **Edge transitions** — how gradually the face curves into the sides.
- **Material** — ivory color, warmth, gloss and subtle surface shading.
- **Lighting** — highlight width, intensity and direction.
- **Thickness** — the proportions of the ivory and colored layers.
- **Contact between tiles** — the appearance of seams when identical tiles are placed together.
- **Rasterization** — how all these details survive at actual playing sizes.

I would start with **白**, since its blank surface makes these differences easiest to isolate. Then I would compare complete rows of tiles, followed by a full table.

We would retain our existing engraved tile markings and independently construct the tile bodies, aiming for a very close visual match in material and dimensional qualities. Once that baseline looks convincing, we can decide where to introduce our own aesthetic preferences.

No work this time.

</details>

<a name="turn-178"></a>

## 178　同じ東三局で牌の質感を変えてみる

**開発者**

> じゃあ、その方針でお願い。

**Codex の回答要旨**　ゲームA Windows 版の牌譜画面を参考に、角を丸くし、牌面の明るさを抑え、背を濃紺にした。カメラ、牌の位置、彫りのある牌画はそのままで、白と縁を拡大して比較できるようにした。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は静止画を収録　·　参照先は記号表記</summary>

I’ve built a desktop prototype using [Game A’s Windows replay](../research/sources.md#s151) as the visual reference, retaining our existing engraved tile markings.

The main changes are softer three-dimensional edges, subdued ivory surfaces, deep indigo backs, and more realistic lighting on standing tiles.

Switch between **試作** (prototype) and **現行** (current), or select **白と縁** to inspect the finish closely.

I verified that tile positions and markings remain unchanged across Chromium, WebKit, and Firefox. The camera and table geometry are deliberately unchanged for this comparison.

This is still a prototype. The published game remains unchanged.

</details>

*編集注　12月18日に保存した月影麻雀の比較画面から自家の河を抜き出した。中央の白では、手前の縁に沿う光の幅や、胴から背にかけての色の違いが分かる。試作の背の色については[183](#turn-183)で改めて指摘があった。*

| 当時の公開版 | 試作 |
| --- | --- |
| ![八筒、八索、白、七萬、三索。白の手前に薄い茶色の背が見える](images/river-material-before.webp) | ![同じ5枚。白の手前の縁に細い光が入り、灰色の胴の下に濃紺の背が見える](images/river-material-trial.webp) |

<a name="turn-179"></a>

## 179　二筒の左下が欠けて見える。四家の第一打で牌の輪郭を調べる

**開発者**

> なんか、上家の河の2ピンとか、明らかにおかしい気がするな。とりあえず、隠れてない4方向の河の牌の画像をゲームAから持ってきて、その模様以外のところをドット単位で再現できないかやってみて、再現結果と元画像を並べて見せて。

**Codex の回答要旨**　四家が第一打に南を切った四風連打の場面を使った。各席の牌に合わせて試作した結果、左右の輪郭位置の差は平均約0.14画素だった。別に、上家の二筒の欠けが描画順によって生じることを確認した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I found a particularly useful [Game A screenshot](../research/sources.md#s170) in a [four-wind draw report](../research/sources.md#s171). All four players discarded 南, leaving every tile completely unobstructed.

The left images are the originals. The right images are independently rendered using our engraved markings.

The average measured outline deviation is **0.14 pixels** across these four fitted examples. The highlights align on the same pixel rows. Some differences remain in corner shading and JPEG compression.

I also confirmed that the 二筒 problem was a drawing-order defect. The second tab shows the corrected result. The published game remains unchanged.

</details>

*編集注　当初は引用で残っていた返信を掲載した。後に原文と照合し、本文が一致することを確認した。原画像は1,024 × 768。輪郭の差は、水平に走査して左右の外縁の位置を明るさから推定し、元画像と試作の差の絶対値を平均したもの。この4枚の形に合わせたときの値である。比較画面のもう一方のタブにあった、月影麻雀の二筒と三萬を以下に載せた。牌の位置と厚みを保ち、描画順だけを変えた。*

| 最初の試作 | 描画順を変更 |
| --- | --- |
| ![右下の二筒の左端で、牌面のすぐ下に三萬の側面が入り込む](images/river-pin2-before.png) | ![二筒の左下まで灰色の胴が続く](images/river-pin2-after.png) |

<a name="turn-180"></a>

## 180　上家と下家で、段差のある列と端がそろう列を比べる

**開発者**

> いい感じだね。じゃあ、今度はそのやり方で、実際に河に牌が何枚も並んでいる状態をゲームAと比較してみて。特に上家と下家の牌の重なり方とか、影のでき方とか。

**Codex の回答要旨**　ゲームA Windows 版の牌譜画面にある43枚を月影麻雀の牌画で並べた。上家では八索が五萬の側面の一部を隠し、下家では九索と九萬の胴が連続して見えた。牌の背の色と卓面に落ちた影を区別するため、試作では影を切り替えられるようにした。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I matched all 43 discards in [Game A’s official Windows replay screenshot](../research/sources.md#s151), using the same rendering approach as our previous experiment and our own engraved tile markings.

Select **境目を拡大** to inspect the overlaps. **試作の落ち影** toggles the prototype’s cast shadows.

Three observations stand out.

- **上家** — The 八索 naturally conceals part of the 五萬’s side wall. Both faces remain fully visible.
- **下家** — The 九索 and 九萬 form an almost continuous front wall, with a small indentation where their rounded corners meet.
- **Shadows** — The dark strip beneath the tiles consists of approximately five pixels of navy backing, followed by a soft shadow extending another ten pixels across the felt. Between adjacent faces, the shading is only one or two pixels wide.

The prototype matches all six horizontal highlight positions on both side rivers to the nearest pixel in this frame. Reversing the drawing order also produces identical results.

I think this approach is promising enough to pursue for the desktop renderer. The remaining visible differences are mainly the markings, felt texture, and subtle corner shading.

The published game remains unchanged.

</details>

*編集注　当時の比較画面では、席ごとに原画像と試作を左右に並べ、境目を拡大できた。ここには月影麻雀の牌画と試作用の青い卓面で描いた四家の河を載せた。原画像は[ゲームAの公式資料](../research/sources.md#s151)を参照。画素数の測定と描画順の比較は、この1場面で行った。*

![月影麻雀の試作。左の河は五萬の隣に八索が手前へ1枚分出ている。右の河は九索と九萬の手前の縁がそろう](images/river-contact-trial.png)

<a name="turn-181"></a>

## 181　デスクトップ版の河への実装を依頼する

**開発者**

> いい感じだね。じゃあ、このやり方でデスクトップ版の河の牌を実装してみて。公開までお願い。

*編集注　[188](#turn-188)までが一連の実装中のやり取りで、公開後の返信を同項に収録した。*

<a name="turn-182"></a>

## 182　副露牌にも同じ描き方を適用する

**開発者**

> 副露も同じようにお願い。

*編集注　河の実装中に副露牌も対象に加わった。対応結果は[188](#turn-188)を参照。*

<a name="turn-183"></a>

## 183　牌の背を竹色に統一したい。他家の副露牌が薄く見える

**開発者**

> 途中で文句をつけるけど、ゲームAの真似をする際に、牌の裏側の色も真似をしなかったかな。紺色というか。もちろん、すべての牌は同じ裏側を持たないといけない。標準的な竹色。あと、他家の副露が薄く見えるけど、気のせいかな。

*編集注　[最初の実装](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/18f21c3e6e5d623de1bf3292ecd2866b03cc0c35)では、河と副露で表向きに置いた牌の下端に濃紺の帯があり、立てた手牌や伏せた牌の竹色と一致していなかった。厚みにも投影上の差があった。投影前の短辺を基準にすると、画面上の側面の高さは卓の中央に換算した河で49%、対面の副露牌で約29%、上家・下家の副露牌で約28%だった。[設計ガイド](../mahjong-game-design.md#デスクトップの河と副露牌の縁)に変更後の卓と検証方法を記載した。この版の公開処理は配信前に停止した。[188](#turn-188)は調整後の公開報告。*

<a name="turn-184"></a>

## 184　自分の手牌も上面が見えるように立てたい

**開発者**

> あと、試作では、自分の牌も立っている感じ（牌の上面が見える感じ）になってたけど、それがいいと思う。質感が出るからね。

*編集注　この案は[188](#turn-188)で公開した版に含まれる。*

<a name="turn-185"></a>

## 185　竹色の明るさを調整する

**開発者**

> 竹色の調整もいるな。明るすぎるところが多い。

*編集注　同じ竹色でそろえた後、立った牌の背や手牌の上端が明るく見えたため、[竹色の明度と反射の強さを調整した](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/b0cd062c178717908a8f28ce2cc6ee720573d0be)。その後の副露牌の調整を含めた返信は[188](#turn-188)を参照。*

<a name="turn-186"></a>

## 186　3Dで描いた牌を疑似3Dの調整に使う案

**開発者**

> 将来的には、試しに3Dでいい感じの設定で牌をレンダリングしてみて、その結果に合わせて疑似3Dの外見を調整するとかやってもいいかもしれない。まあ、アイデア段階だけど。

*編集注　[188](#turn-188)の公開後、別にレンダリングした牌を比較の基準にする案を[次章の189](029-tile-rendering.md#turn-189)で実際に試した。*

<a name="turn-187"></a>

## 187　副露牌は河の牌よりも丸みが少なく見える

**開発者**

> 副露牌についても、できるだけ真面目に外見の調整をお願い。今のところ、河よりも丸み感が少なく見える。

*編集注　丸みの調整結果は[次の指摘への返信](#turn-188)に併せて収録した。*

<a name="turn-188"></a>

## 188　下家の發の縁から光が伸びている

**開発者**

> それに、下家の発はなんか変な光が伸びてる感じがあるな。

**Codex の回答要旨**　[181](#turn-181)からの実装で、他家の副露牌の厚みを河に合わせ、角を丸くして發の縁の反射を直した。牌の背を落ち着いた竹色で統一し、立てた自分の手牌は上面が見えるようにして公開した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published and verified on [GitHub Pages](https://hiroshi-manabe.github.io/base-mahjong/).

- Rounded the meld tiles and corrected the unnatural highlight on 發.
- Matched opponents’ meld thickness to the desktop discards.
- Unified all tile backs in a darker bamboo color.
- Restored the visible top surface of your standing hand.

**發 before and after**

![Before and after](images/turn-188-1.webp)

All 83 unit tests and the Chromium, Firefox, and WebKit rendering checks passed. I also verified gameplay on the live site.

[Latest commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/092e9c008bf51feaac86d0b76bf9732cbae3e579) · [Updated design guide](https://github.com/hiroshi-manabe/base-mahjong/blob/092e9c008bf51feaac86d0b76bf9732cbae3e579/docs/mahjong-game-design.md#デスクトップの河と副露牌の縁)

</details>

*編集注　[竹色を調整したときの卓](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/b0cd062c178717908a8f28ce2cc6ee720573d0be/docs/design/desktop-river-contacts.webp)では、下家の發の手前の縁に沿う光が、卓の中央を向く側面まで伸びていた。副露牌の画像を事前に生成する際に、丸い角の各点で面の向きに応じて反射の強さを求めるようにした。[設計ガイド](../mahjong-game-design.md#デスクトップの河と副露牌の縁)に修正前後の比較を載せた。*

---

[← 前章](027-tile-sides.md)　·　[会話の目次](README.md)　·　[次章 →](029-tile-rendering.md)
