# 第17章　和了手の厚みと役の読み上げ中の視点

2026年12月14日（日本時間）　·　[← 前章](016-fifth-tile.md)　·　[会話の目次](README.md)　·　[次章 →](018-table-pitch.md)

[第11章](011-rules-and-rendering.md#turn-097)では、卓上と同じ厚みの牌を使い、ロン・ツモのときに28度傾けた牌列を最初の役に合わせて14度に戻した。開発者が記録を読み返したのを機に、和了手にだけ厚い牌を使う方法と、役が出るときに牌列を動かす必要があるかを順に検討した。

関連資料　[和了演出での牌の厚み](../research/winning-tile-depth.md)・[和了演出の視点](../mahjong-game-design.md#和了演出の視点)・[和了画面のテスト](../../tests/win-show.mjs)

<a name="turn-122"></a>

## 122　和了の演出に厚い牌を使う案

**開発者**

> そういえば、ログを見直していて気づいたんだけど、和了時の牌が薄く見えるのを角度で調整してるよね。これは、通常のゲーム内での牌よりも実際に分厚いものを使うという手もあるんじゃないかな。このあたりは前にも調査したと思うから、それの確認と、追加調査が必要なら適宜お願い。

**Codex の回答要旨**　牌本体を厚くする場合と、視点を変えて側面を同じ程度見せる場合を比べた。牌面の縦方向の縮みが少なかったのは本体を厚くする方だった。この時点では、和了手全体の厚みを牌幅の約0.85倍にして、角度を変える動きは残す案を示した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Yes. I think **using physically thicker tiles specifically for the winning animation** is a better approach.

I revisited our [previous research](../research/winning-tile-depth.md). [Mahjong Fight Girl](https://eacache.s.konaminet.jp/game/mfg/1/images/howto/guide/play_guide3.png) clearly shows substantial tile depth during wins, although the available evidence cannot establish whether it changes the underlying geometry.

Our current tiles have a thickness of 72% of their width. Real [AMOS PRIME GEAR tiles](https://shop.taiyo-chemicals.co.jp/view/item/000000000035) reach 84.6%.

I rendered several alternatives using our actual tile renderer.

The thicker model preserves the readability of the tile faces considerably better than increasing the viewing angle.

**My recommendation**

- Use 0.85 thickness for the entire winning hand, including melds.
- Retain the existing 28° → 14° camera movement.
- Keep ordinary gameplay and scoring unchanged.
- Reserve additional clearance for stacked kans on narrow landscape screens.

I've updated the Japanese research notes and design guide. The game itself remains unchanged.

</details>

*編集注　角度と厚みを切り替えられる比較画面は未収録。ツモ時の同じ七萬を含む部分を3通り掲載した。Chromium、1,440 × 900 CSS ピクセル。各画像の下の数値は[牌面の表示領域の高さ](../research/winning-tile-depth.md#同じ和了手で厚みと角度を別々に変えた結果)。*

| 変更前 | 本体を厚くする | 角度を増す |
| --- | --- | --- |
| ![厚み0.720、28度](../design/win-depth-current.jpg) | ![厚み0.846、28度](../design/win-depth-thicker.jpg) | ![厚み0.720、33.49度](../design/win-depth-angle.jpg) |
| 103.1 px | 102.8 px | 96.8 px |

<a name="turn-123"></a>

## 123　最初の役が出るときに牌列を回転させるか

**開発者**

> 回転はいるかな。他のところがやってなかったらいらないと思う。

**Codex の回答要旨**　麻雀ファイトガールの役満の映像では、斜めの牌列を背景に残して正面向きの和了手を別に表示していた。雷神HDと麻雀格闘倶楽部Spでも、役の表示中は牌列の向きが変わらなかった。月影麻雀では、厚い牌を使い、ロン・ツモから役の読み上げまで20度で固定する案に変更した。

<details>
<summary>Codex の返信原文（英語）</summary>

I’d remove the rotation. I checked the actual footage again.

| Game | Observed behavior |
|---|---|
| [Mahjong Fight Girl](https://www.youtube.com/watch?v=Xi6IrqgANjk&t=125s) | The angled hand remains in the background while a separate front-facing hand appears. |
| [Raijin HD](https://www.youtube.com/watch?v=3nem7Jxgk1A&t=103s) | Switches directly to a static results screen. |
| [Mahjong Fight Club Sp](https://www.youtube.com/watch?v=evIM2FZb2FU&t=220s) | Tiles remain stationary while yaku and points appear. |

I found no confirmed example of our current 28° → 14° rotation.

**My revised recommendation** is to use thicker tiles (0.85) at a fixed 20° viewing angle throughout the winning animation.

![Fixed-angle winning tiles](../design/win-depth-fixed.jpg)

This preserves depth and readability without unnecessary movement. The experimental layout also passed all 72 spacing checks across three browser engines.

I've updated the research notes. The game remains unchanged.

</details>

*編集注　72条件は3ブラウザー、6通りの画面寸法、2種類の手、ツモと最初の役の2時点の組み合わせ。画面上で右上がりに3度傾けた配置は保ち、[横長の2画面で牌列を2 px下げた](../research/winning-tile-depth.md#視点を固定した場合)。下はWebKit、568 × 320 CSS ピクセルでの試作。*

![發の表示中、左端の加槓と進捗記号の間に余白がある](../design/win-depth-fixed-kan.jpg)

<a name="turn-124"></a>

## 124　厚い牌と固定視点での実装と公開を依頼

**開発者**

> じゃあ、その方針で実装してみて、公開までお願い。

**Codex の回答要旨**　和了手を厚くし、20度で固定した。公開後の対局画面でも確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published. [Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

- Winning tiles now have a thickness of **85% of their width**, compared with 72% during ordinary play.
- The viewing angle stays fixed at **20°** throughout the win sequence.
- The previous rotation during yaku narration is removed. The subtle 3° diagonal composition remains.
- Ordinary gameplay and score settlement are unchanged.

[View the updated winning hand](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/win.webp) · [Development notes](https://hiroshi-manabe.github.io/tsukikage-mahjong/conversations/#turn-123)

All automated checks passed across Chromium, Firefox, and WebKit, including simulated mobile layouts. I also verified the live game after deployment.

</details>

関連する変更　[和了手の牌の厚みを牌幅の0.85倍、視点を20度に固定](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/637a1083118115e688e73b4b36eb4833948ea6c4)

---

[← 前章](016-fifth-tile.md)　·　[会話の目次](README.md)　·　[次章 →](018-table-pitch.md)
