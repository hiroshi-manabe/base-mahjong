# 第29章　3Dを基準にした牌の比較、五萬の光と対面の副露

2026年12月18日（日本時間）　·　[← 前章](028-river-contacts.md)　·　[会話の目次](README.md)　·　[次章 →](030-rack-perspective.md)

[前章の186](028-river-contacts.md#turn-186)で出た案を試した。東三局の牌を立体として描いた画像を用意し、公開版と、牌の向きや位置に応じて事前に描いた画像を使い分ける疑似3Dの試作を並べた。最初は3Dのほうにも、牌の丸みや厚み、光の当たり方を見直す余地があった。

関連資料　[比較時点の公開版](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/092e9c008bf51feaac86d0b76bf9732cbae3e579)・[河の中での牌の傾きの調査](../research/desktop-perspective.md#一人の河の中での傾き)・[デスクトップの河と副露牌の縁](../mahjong-game-design.md#デスクトップの河と副露牌の縁)・[和了演出の視点](../mahjong-game-design.md#和了演出の視点)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-189"></a>

## 189　対局中の同じ局面を3Dでも描く

**開発者**

> じゃあ、さっき言ってた、実際に3Dで牌をレンダリングしてみるやつをやってみようか。今の疑似3Dのやつと同じ局面で並べて比較できるようにしてみて。

**Codex の回答要旨**　公開版の局面にある106枚を、牌画と背の色を変えずに3Dで描いた。公開版と見比べると河の差は小さく、他家の立てた手牌に最も差があった。自分の手牌には読みやすさを保つため別のカメラを使った。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は未収録</summary>

I rendered all 106 tiles in genuine 3D, using the same position, tile markings, and bamboo-colored backs as the current game.

**Click any tile in either view to compare its counterpart.** You can also select a region and adjust the magnification up to 9×.

The biggest difference is in the opponents’ standing tiles. The rivers are already surprisingly close. I particularly like the 3D version’s rounded edges and softer transitions between adjacent tiles.

This is an offline rendering experiment. The foreground hand uses a separate camera to preserve readability, and the published game remains unchanged.

</details>

*編集注　この章の比較で「現行」とあるのは、[188](028-river-contacts.md#turn-188)で公開した版を指す。*

<a name="turn-190"></a>

## 190　3Dを手本に疑似3Dを調整する

**開発者**

> いい感じだね。じゃあ、この3Dのレンダリング結果をお手本にして、疑似3Dでどこまで近づけられるかやってみて。また同じ局面で並べて比較できるようにして。

**Codex の回答要旨**　二次元の画像を重ねて牌の丸みや反射、接地部の影を再現した。この局面で牌が占めると推定した領域では、3Dとの色の差はRGBの各成分で平均2.7（最大値255）だった。細い反射と接地部の影に差が残った。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は未収録</summary>

The revised pseudo-3D prototype comes surprisingly close to the ray-traced reference. I recreated the rounded edges, bamboo backs, reflections, and contact shadows using layered 2D graphics.

You can switch between three comparisons and click individual tiles to magnify both views simultaneously.

- **試作と3D** — Revised pseudo-3D versus true 3D
- **現行と試作** — Current game versus revised prototype
- **現行と3D** — Current game versus true 3D

With all 106 tiles in matching positions, the average difference across estimated tile areas was **2.7 out of 255 per RGB channel**. The remaining differences are most visible in narrow edge reflections and contact shadows.

This is a single-position rendering experiment. The live game remains unchanged.

</details>

<a name="turn-191"></a>

## 191　河の牌をわずかにずらす処理はどうなったか

**開発者**

> ありがとう。ところで、河を微妙にずらすのはやめたんだっけ。

**Codex の回答要旨**　隣の牌との間に卓布が見えるのを抑えるため、回転と位置のずれを小さくした。ずれは席と河の位置で決まり、同じ局面の3Dと疑似3Dの試作にも残っている。立直宣言牌は真横に置く。

<details>
<summary>Codex の返信原文（英語）</summary>

We kept it, but reduced it considerably.

| | Original | Current |
|---|---:|---:|
| Maximum rotation | ±2° | ±0.77° |
| Maximum displacement | 2% of tile width | 0.77% |

We reduced both to prevent visible strips of felt between adjacent tiles.

The latest 3D and pseudo-3D prototypes also retain this variation. I verified that the largest rotation in the comparison scene is 0.756°.

The variation is fixed by seat and discard position. Riichi declarations remain exactly sideways.

</details>

<a name="turn-192"></a>

## 192　ずれを小さくした理由

**開発者**

> それを減らしたのはどういう理由？

**Codex の回答要旨**　当初は固定の隙間に回転と位置のずれが加わり、隣り合う牌の間に卓布が帯状に見えた。固定の隙間をなくすと同時にずれを減らしたので、隙間だけをなくした場合は比較できていなかった。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

The reason was **visible gaps between adjacent tiles**.

When we studied Game A’s discards, we found that the original layout combined three effects:

- A fixed gap of 2.7% of tile width.
- Rotation of up to ±1.8°.
- Displacement of up to ±1.8% of tile width.

Together, these exposed noticeable strips of felt between tiles, weakening the impression that they were physically touching.

So I removed the fixed gaps and reduced both variations at the same time.

In retrospect, removing the fixed gaps may have been sufficient. We never independently tested whether the original variation would look natural without those gaps. That would be worth revisiting with the new rendering.

</details>

*編集注　[170](026-desktop-perspective.md#turn-170)で、デスクトップ版にはわずかにずらす案を採用した。[当初のコード](https://github.com/hiroshi-manabe/base-mahjong/blob/d31d154e5307481df4fd3f3934ed6e253597825f/src/desktop-layout.js#L98-L99)で計算に使う回転と移動の上限はそれぞれ1.792度、牌幅の1.792%だった。191の「2」と192の「1.8」は丸め方が違う。[変更後](https://github.com/hiroshi-manabe/base-mahjong/blob/18f21c3e6e5d623de1bf3292ecd2866b03cc0c35/src/desktop-layout.js#L125-L126)の上限は0.768度、牌幅の0.768%。*

<a name="turn-193"></a>

## 193　牌の形は試作、質感は公開版のほうがよい

**開発者**

> あと、現行と試作では、試作のほうがジオメトリは明らかによくなってるけど、牌の質感は現行のがいい気がする。3Dの段階で質感が落ちている気がする。まずは、河とかで3Dで質感を再現できるようにして。あと、河のずらす幅とかについては、まずはゲームAのベンチマーキングをするのがいい気がするな。そのあたりを考えてもう一度お願い。

**Codex の回答要旨**　3Dの形を保ったまま、四家の河で牌面の色の中央値を公開版に合わせた。ゲームAの公式動画では幅38画素の牌のうち2枚が約1画素ずれていたが、個別の回転は判別できなかった。固定の隙間をなくして4案を比べ、位置だけをずらす案を勧めた。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は未収録　·　参照先は記号表記</summary>

#### 1. Revised 3D tile materials

I kept the previous 3D geometry and recalibrated the ivory, engraving contrast, curved-edge reflections, and bamboo backing using the current game as the reference.

The median face color now matches the current game across all four rivers. The broader highlights are particularly noticeable on the white dragon.

#### 2. Game A’s discard alignment

The benchmark produced an interesting result.

- [Official Windows demo, 0:57](../research/sources.md#s172) — Two tiles sit approximately 1 pixel higher than their neighbors, at a tile width of 38 pixels. No clear individual rotation was measurable.
- [Official Windows replay](../research/sources.md#s151) — All six tiles in the nearest first row appear level.
- [A custom table designer’s observations](../research/sources.md#s158) — Reports positional variation during ranked play.

These samples suggest that **small positional offsets alone can convey natural placement**. The exact behavior in live ranked games remains unconfirmed.

I rendered four variations using the new 3D materials, removing fixed gaps in every case.

My preference is **位置のみ・Game Aを参考**. It preserves the impression of physical contact while avoiding mechanically perfect alignment.

Both comparisons are previews. The published game remains unchanged.

</details>

<a name="turn-194"></a>

## 194　3Dの牌の端は丸すぎるか

**開発者**

> いい感じだけど、新3Dのほうが現行よりも端の丸みが大きい気がするな。どちらがいいのか、どちらが現実に近いのかとかはわからないけど。その観点でゲームAや現実の牌と比べてみて。

*編集注　角の丸みについての回答は、厚みを比較した[195](#turn-195)に収録した。*

<a name="turn-195"></a>

## 195　公開版のほうが厚く見える

**開発者**

> あと、厚さも現行のほうがだいぶあるね。

**Codex の回答要旨**　[194](#turn-194)の丸みと厚みを分けて調べた。外周の角の半径はどちらも牌幅の約8%で、3Dのほうが隣り合う牌の境目の陰影が広かった。厚みの見え方には視点の影響が大きく、実物の寸法比を使い、見える側面の高さを牌幅の約半分に保つ案を勧めた。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は未収録　·　参照先は記号表記</summary>

The current version is substantially thicker on screen, particularly in your own river. The difference in roundness is also real, although its cause is a little surprising.

I rendered the same position again, separating the effects of physical thickness, edge curvature, tile spacing and camera projection.

#### Roundness

The outer corner radius is approximately 8% of tile width in both versions. My estimates from [Game A](../research/sources.md#s151) are 9–10%, and from [the AMOS catalog](https://makeshop-multi-images.akamaized.net/amos/shopimages/30/00/3_000000000030.png) and [VIERAL product image](https://shopping.c.yimg.jp/lib/telj/ta3vi_03.jpg) are 7–8.5%.

The main difference is the shaded transition between adjacent tiles. The new 3D version makes this almost twice as wide as the current game. [Photographs of real AMOS tiles](../research/sources.md#s173) show much narrower dark seams.

#### Thickness

The new 3D model uses a thickness of 72% of its width. An actual AMOS SMART tile measures 28 × 21 × 16.5 mm, giving **78.6%**. [Manufacturer specifications](https://shop.taiyo-chemicals.co.jp/blog/?p=622)

However, correcting the physical dimensions alone makes only a modest difference. Camera projection accounts for most of the discrepancy, especially near the player.

#### My recommendation

Try **Adjusted view · same touching tiles** in the comparison above. I think this is the best direction for the game.

- Preserve the approximately 8% outer corner radius.
- Reduce the face-to-wall bevel to 6.6%.
- Use realistic physical thickness.
- Adjust the projection to maintain a visible wall around 50% of tile width, close to Game A.

The last adjustment deliberately favors visual consistency over strict physical perspective. I think that tradeoff works particularly well for mahjong.

The published game remains unchanged.

</details>

<a name="turn-196"></a>

## 196　比較の範囲を和了時や携帯端末にも広げる

**開発者**

> いい感じだね。じゃあ、この調整後の3Dをお手本にして、疑似3Dでどこまで近づけられるかやってみて。また同じ局面で現行・調整後の3D・疑似3Dの試作を並べて比較できるようにして。あと、牌の出てくるところすべてに適用することにして。和了時のやつとか。で、iPhoneやiPadでも、質感とかの恩恵を受けられるようにして。

**Codex の回答要旨**　調整後の3Dを基準に、和了演出、結果、ドラ表示牌、待ち表示まで含めて対局できる疑似3Dの試作を作った。他家の手牌と副露は従来の配置を保ったため、遠近感の違いが残った。スマートフォンとタブレットの確認にはブラウザの端末エミュレーションを使った。

<details>
<summary>Codex の返信原文（英語）　·　試作と比較画面は未収録</summary>

I’ve built a playable pseudo-3D prototype based on the adjusted 3D rendering, covering the entire game.

**Open the full-resolution comparison** · **Play the prototype**

The comparison includes synchronized zooming, the winning animation, results, melds, dora indicators, wait previews and other tile displays.

The desktop rivers come particularly close to the 3D reference. The main remaining difference is the perspective of opponents’ hands and melds, where I preserved the existing layout constraints.

All 83 unit tests and 11 relevant browser test suites passed. The phone and tablet layouts were tested through browser emulation, without physical devices.

I’ve kept this as a local prototype for review. The published game remains unchanged.

</details>

<a name="turn-197"></a>

## 197　斜めに並んだ和了手と他家の副露を拡大する

**開発者**

> ありがとう。あと、和了時に斜めで表示されるやつとかもお願い。あと、他家の副露が特に難しいところだから、それも。

**Codex の回答要旨**　和了手の中で牌の位置ごとに見える側面を変え、三家の副露を個別に比較できるようにした。上家のチーは3Dに比べて小さく見えると報告した。

<details>
<summary>Codex の返信原文（英語）</summary>

I’ve extended the prototype to cover both areas, with three-way comparisons across desktop, iPad and iPhone SE.

**Angled winning hand**

The visible sidewalls now vary with each tile’s position. I also adjusted the rounded edges, highlights and bamboo backing to follow the 3D reference more closely.

**Opponents’ melds**

You can inspect the left player’s chi, the opposite player’s pon and chi, and the right player’s open kan individually.

The remaining discrepancy is most noticeable in the desktop left player's chi. The prototype preserves fixed tile dimensions and positions, which limits how closely it can reproduce the reference’s perspective.

**Play the updated prototype** · Full-resolution comparison

All 83 unit tests and 11 browser regression suites passed. Mobile checks used browser emulation. This remains a local prototype, with the published game unchanged.

</details>

*編集注　比較画面から五萬の周囲を抜き出した。左から当時の公開版、3D、疑似3Dの試作。中央と右では五萬の右下に黒い帯がある。対面の副露の比較は[198](#turn-198)の返信原文にある。*

![五萬の右下で牌の竹色の部分と金色の光が離れている](images/win-glow-offset.webp)

<a name="turn-198"></a>

## 198　五萬の周りの光がずれている。対面の副露が公開版に近いのは意図的か

**開発者**

> 和了時の5万の周りの強調が3D・プロトタイプの疑似3Dでずれてる気がするな。あと、デスクトップのプロトタイプの疑似3Dの対面の副露が現状に近くて3Dと違うのは意図的なもの？

**Codex の回答要旨**　光が元の矩形に残っていた。対面では配置を保つために従来の寸法と角度を使っていて、3Dより牌面が縦に長く、側面は薄く見えた。

<details>
<summary>Codex の返信原文（英語）</summary>

**The highlight around 五萬 is indeed misaligned.** Both the 3D reference and the pseudo-3D prototype retain the original rectangular glow, while the new tile geometry curves inward. This leaves a dark gap, particularly at the bottom-right corner. The glow should follow the actual projected silhouette.

**The opposite player’s melds are partly intentional.** I preserved the existing layout dimensions to maintain stable tile positions, but I underestimated how much that affected the appearance.

Current

![Current](images/far-meld-live.png)

Adjusted 3D

![3D](images/far-meld-reference.png)

Pseudo-3D prototype

![Prototype](images/far-meld-proto.png)

Measurements of the leftmost 中 in these screenshots:

| | Current | 3D | Prototype |
|---|---:|---:|---:|
| Face height | 84 px | 70 px | 85 px |
| Visible sidewall | 32 px | 39 px | 34 px |

The prototype still uses the existing 24° projection for the far rack. The 3D reference produces a more foreshortened face and a thicker visible sidewall.

I think both issues deserve correction. We can improve the projection while preserving the requirement that placed melds remain stationary.

</details>

*編集注　上の数値は1440 × 900の卓を2倍で撮影し、左端の中を縦に1か所測ったときの値。後に同じ位置の周囲11か所の中央値を取ると、調整前の側面の高さは公開版31画素、3D 39画素、疑似3Dの試作32画素だった。*

<a name="turn-199"></a>

## 199　和了牌の輪郭に光を合わせ、対面の牌面と側面の比率を調整する

**開発者**

> じゃあ、その両方とも調整して、また同じ局面で現行・3D・疑似3Dの試作を並べて比較できるようにして。

**Codex の回答要旨**　五萬の輪郭に沿うように光を付けた。対面の副露の投影を変えると、中の高さに占める側面の割合が3Dと疑似3Dでともに約36%になった。

<details>
<summary>Codex の返信原文（英語）</summary>

Both adjustments are ready, using the same scenes as before.

**Winning tile highlight**

The golden glow now follows the actual silhouette of 五萬, including its rounded corners and bamboo backing. The dark gap has disappeared in all three screen sizes.

**Opposite player’s melds**

I adjusted the foreshortening, apparent thickness, horizontal scale and placement. The visible sidewall now accounts for approximately **36%** of the tile height in both the 3D reference and the prototype.

The geometry is considerably closer now. The main remaining difference is the sharper engraving in the true 3D rendering.

**Full-resolution comparison** · Play the updated prototype

All 83 unit tests and 11 browser regression suites passed. Mobile checks used browser emulation. The published game remains unchanged.

</details>

*編集注　下の比較はどちらも上から当時の公開版、調整後の3D、疑似3Dの試作。[比較に使った卓](../design/tiles-desktop.webp)は東三局、残り16枚。和了の場面はこの手から九筒を切り、後に五萬をツモるものとして別に設定した。*

![五萬の周りの光。調整後は右下の黒い帯が消えた](../design/tiles-win-glow.webp)

![対面の中のポンと索子のチー。下の2段では牌面が短く、手前の側面が厚く見える](../design/tiles-far-meld.webp)

---

[← 前章](028-river-contacts.md)　·　[会話の目次](README.md)　·　[次章 →](030-rack-perspective.md)
