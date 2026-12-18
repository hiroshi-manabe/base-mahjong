# 第29章　3Dを基準にした牌の比較、五萬の光と対面の副露

2026年12月18日（日本時間）　·　[← 前章](028-river-contacts.md)　·　[会話の目次](README.md)　·　[次章 →](030-rack-perspective.md)

[前章の186](028-river-contacts.md#turn-186)で出た案を試した。東三局の牌を立体として描いた画像を用意し、公開版と、牌の向きや位置に応じて事前に描いた画像を使い分ける疑似3Dの試作を並べた。最初は3Dのほうにも、牌の丸みや厚み、光の当たり方を見直す余地があった。

関連資料　[比較時点の公開版](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/092e9c008bf51feaac86d0b76bf9732cbae3e579)・[河の中での牌の傾きの調査](../research/desktop-perspective.md#一人の河の中での傾き)・[デスクトップの河と副露牌の縁](../mahjong-game-design.md#デスクトップの河と副露牌の縁)・[和了演出の視点](../mahjong-game-design.md#和了演出の視点)

<a name="turn-189"></a>

## 189　対局中の同じ局面を3Dでも描く

**開発者**

> じゃあ、さっき言ってた、実際に3Dで牌をレンダリングしてみるやつをやってみようか。今の疑似3Dのやつと同じ局面で並べて比較できるようにしてみて。

*編集注　189〜196の返信原文は確認できなかった。197以降の比較で「現行」とあるのは、この時点の公開版を指す。*

<a name="turn-190"></a>

## 190　3Dを手本に疑似3Dを調整する

**開発者**

> いい感じだね。じゃあ、この3Dのレンダリング結果をお手本にして、疑似3Dでどこまで近づけられるかやってみて。また同じ局面で並べて比較できるようにして。

<a name="turn-191"></a>

## 191　河の牌をわずかにずらす処理はどうなったか

**開発者**

> ありがとう。ところで、河を微妙にずらすのはやめたんだっけ。

<a name="turn-192"></a>

## 192　ずれを小さくした理由

**開発者**

> それを減らしたのはどういう理由？

*編集注　[170](026-desktop-perspective.md#turn-170)で、デスクトップ版にはわずかにずらす案を採用した。ここでの質問に対する説明は記録に残っていない。*

<a name="turn-193"></a>

## 193　牌の形は試作、質感は公開版のほうがよい

**開発者**

> あと、現行と試作では、試作のほうがジオメトリは明らかによくなってるけど、牌の質感は現行のがいい気がする。3Dの段階で質感が落ちている気がする。まずは、河とかで3Dで質感を再現できるようにして。あと、河のずらす幅とかについては、まずは天鳳のベンチマーキングをするのがいい気がするな。そのあたりを考えてもう一度お願い。

<a name="turn-194"></a>

## 194　3Dの牌の端は丸すぎるか

**開発者**

> いい感じだけど、新3Dのほうが現行よりも端の丸みが大きい気がするな。どちらがいいのか、どちらが現実に近いのかとかはわからないけど。その観点で天鳳や現実の牌と比べてみて。

<a name="turn-195"></a>

## 195　公開版のほうが厚く見える

**開発者**

> あと、厚さも現行のほうがだいぶあるね。

<a name="turn-196"></a>

## 196　比較の範囲を和了時や携帯端末にも広げる

**開発者**

> いい感じだね。じゃあ、この調整後の3Dをお手本にして、疑似3Dでどこまで近づけられるかやってみて。また同じ局面で現行・調整後の3D・疑似3Dの試作を並べて比較できるようにして。あと、牌の出てくるところすべてに適用することにして。和了時のやつとか。で、iPhoneやiPadでも、質感とかの恩恵を受けられるようにして。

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
