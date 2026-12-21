# 第36章　倒牌の支点の再検討と着地の速さ

2026年12月20日（日本時間）　·　[← 前章](035-base-mahjong.md)　·　[会話の目次](README.md)　·　[次章 →](037-free-play.md)

[第33章](033-reveal.md#turn-226)で牌の下端を支点にすることにしたが、画面によっては手牌が回転の前や着地の後に前後に滑っていた。他作品の流局映像を確認し、支点を変えた試作と、着地の直前だけを遅くした試作を順に比較した。牌の中心を基準に回し、最後の55 ms を100 ms に延ばす案を採用した。

関連資料　[変更前の実装](https://github.com/hiroshi-manabe/base-mahjong/blob/20ddfd78b00918c9d62538b38285cff8c4ec59c1/src/reveal.js)・[5製品の流局映像の比較](../research/draw-reveal-motion.md)・[流局時に牌を倒す支点](../mahjong-game-design.md#流局時に牌を倒す支点)・[姿勢と時間配分の検査](../../tests/reveal.test.js)

<a name="turn-246"></a>

## 246　回転の前後に手牌が動く理由

**開発者**

> 本筋の実装も続けよう。流局時の倒牌だけど、他の3Dまたは3D風のゲーム（デスクトップ・スマホ）がどんな感じか見てみて。ぼくの感覚では、倒牌時に前後に動かすほうが不自然なんじゃないかというのがあって、それよりは、下を支点にせずに中心を支点にするのもまた考えてもいいと思っている。もっとも、他のゲームを研究した後だけど。

**Codex の回答要旨**　5製品の録画では、倒牌の前後に手牌が独立して滑る動きは目立たなかった。録画から実装上の支点は特定できない。ベース麻雀で上家のノーテンを再現すると、iPhone SE 相当では回転前に約19 px、iPad 相当では着地後に約42 px 動いた。牌の中心の前後位置をほぼ固定し、卓面に接するよう高さを変える案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think the bottom-edge pivot is worth reconsidering. **The most consistent feature across the games I examined was the absence of a distinct sliding motion before or after the tiles fall.**

### 1. How other games handle exhaustive draws

I examined the following recordings frame by frame.

| Game | Observed behavior |
|---|---|
| [Mahjong Soul — 11:56](https://www.youtube.com/watch?v=nVDGhLzWCNs&t=716s) | The opposite hand tips inward for tenpai, while the player's hand tips outward for noten. Each takes roughly 0.1–0.2 seconds. Existing melds remain stationary. |
| [Riichi City — 11:14](https://www.youtube.com/watch?v=wEBZQRUP55c&t=674s) | Animated hands accompany the reveal. Intermediate tilted poses are visible. The tiles settle without an obvious subsequent adjustment. |
| [Tenhou — 12:14](https://www.youtube.com/watch?v=F0SAfKF22bY&t=734s) | The three opponents' hands progressively turn over from each player's left to right. Individual tiles appear to switch directly between standing and laid positions. |
| [Mahjong Fight Club Sp — 5:55](https://www.youtube.com/watch?v=rTgrIebr6b0&t=355s) | On mobile, each seat reveals separately. Most transitions complete within one or two recorded frames, including the [noten hand](https://www.youtube.com/watch?v=rTgrIebr6b0&t=358s). |
| [SEGA NET Mahjong MJ — 26:42](https://www.youtube.com/watch?v=txl_WYHe6Gc&t=1602s) | All four hands change almost simultaneously. The player's enlarged hand switches to smaller tiles on the table. |

One interesting detail is that [Mahjong Soul also reduces the player's hand size before revealing it](https://www.youtube.com/watch?v=nVDGhLzWCNs&t=2189s). I would retain our existing decision to keep the player's tile size consistent.

The recordings establish the visible movement, although they cannot establish the precise mathematical pivot used internally. Mahjong Fight Club Sp is a confirmed mobile title. The exact client platform of some cross-platform recordings remains uncertain.

### 2. What is happening in Base Mahjong

I reproduced the same exhaustive draw at three viewport sizes and captured the left opponent's noten animation.

Base Mahjong — comparison of the current noten animation at three viewport sizes

The cyan line indicates the final position of the row.

| Viewport | Movement before rotation | Movement after landing |
|---|---:|---:|
| iPhone SE-sized | 19 px | 0 px |
| iPad-sized | 0 px | 42 px |
| Desktop | 0 px | 34 px |

These are approximate CSS pixel measurements from browser emulation.

The iPad example is particularly revealing. The tiles fall outward, briefly overlap the character portrait, and then slide back toward the center by more than one tile width.

The [current implementation](https://github.com/hiroshi-manabe/base-mahjong/blob/20ddfd78b00918c9d62538b38285cff8c4ec59c1/src/reveal.js#L10-L45) prioritizes maintaining the physical pivot and compensates for the resulting displacement according to available space. This explains why the behavior varies between devices.

### 3. My recommendation

I would compare three approaches in a new 3D study.

| Approach | Description | Expected result |
|---|---|---|
| A | Current bottom-edge pivot | Physically accurate rotation, visible repositioning |
| **B** | **Center-based rotation with continuous contact with the felt** | **Minimal displacement and consistent movement** |
| C | Bottom-edge rotation with position correction blended into the rotation | Retains more of the physical tipping sensation |

My preference is **B**. The horizontal position of the tile center would remain approximately stationary while its height changes according to the rotation angle, keeping the rounded tile in contact with the table.

I would also experiment with shortening the rotation from the current 335–440 ms to approximately 180–250 ms.

The revised design principle would be:

- Tenpai tips toward the table center.
- Noten tips toward the owner.
- The tiles remain in contact with the felt.
- No independently visible movement occurs before rotation or after landing.
- Existing melds remain stationary.
- The first and final animation frames match their corresponding static states.

The bottom-edge pivot could then become an implementation choice rather than an invariant.

I would compare all three approaches using the same hands on desktop, iPad and iPhone SE, starting with actual 3D rendering as before.

No game code or published documentation has been changed yet.

</details>

**編集注**　246〜248の返信で紹介したローカルの比較画像、動画、操作用ページは名称のみを残した。

<a name="turn-247"></a>

## 247　下端を支点にする2案と中心を基準にする案

**開発者**

> じゃあ、Bをメイン候補として、プレビューをお願い。

**Codex の回答要旨**　下端を固定して回転前後に位置を直すA、中心を基準に回すB、下端を支点に回しながら位置を直すCを比較した。狭い画面ではBとCの見え方が近かった。

<details>
<summary>Codex の返信原文（英語）</summary>

I’ve prepared the preview with **B as the main candidate**, using an actual 3D model as the reference.

Draw animation comparison

Open the interactive preview

| Option | Motion | Duration |
|---|---|---:|
| A | Current bottom-edge pivot | 440–545 ms |
| **B** | **Center-based rotation with continuous felt contact** | **220 ms** |
| C | Bottom-edge rotation with simultaneous position correction | 220 ms |

The viewer supports desktop, iPad and iPhone SE 3 layouts, all four seats, both tenpai and noten, slow motion, and frame-by-frame inspection.

I still prefer B. It eliminates the conspicuous repositioning while retaining the sense of a solid tile falling. B and C look remarkably similar on narrow screens because of the clearance constraints.

I also corrected the desktop crown overhang and softened the lighting transition in this preview. Playback was verified in Chromium and WebKit.

The published game remains unchanged.

</details>

**編集注**　246の335〜440 ms は回転だけの時間、247の440〜545 ms は位置調整を含む時間。下図は後から作成したB案の側面図。回転角を等分しているため、各コマの間隔は実際の時間配分とは異なる。

![B案の3Dモデルを横から見た図。上段がテンパイ、下段がノーテン。左から順に回転開始から着地までの5姿勢。](../design/reveal-center.webp)

<a name="turn-248"></a>

## 248　最後の55 ms だけを延ばす

**開発者**

> いい感じだね。Bでいいとして、最後のほうだけちょっと遅くすることはできるかな。プレビューお願い。

**Codex の回答要旨**　B案の最初の165 ms を保ち、最後の55 ms を70、85、100 ms に延ばした3通りの動きを比較できるようにした。返信では30 ms 延長を勧めた。

<details>
<summary>Codex の返信原文（英語）</summary>

I’ve kept B’s rotation unchanged and slowed only the final part of the movement.

- First 165 ms — identical to the previous preview.
- Final 55 ms — gradually extended to 85 ms.
- Total duration — **220 ms → 250 ms**.

Original and adjusted landing comparison

Open the interactive preview

You can also try extensions of **+15, +30, or +45 ms**. My preference is +30 ms.

The published game remains unchanged.

</details>

<a name="turn-249"></a>

## 249　45 ms 延長する案の採用

**開発者**

> +45msでお願い。じゃあ、公開までお願い。

**Codex の回答要旨**　B案の最初の165 ms は保ち、最後の55 ms を100 ms に延ばして公開した。1席の倒牌にかかる時間は計265 ms。テンパイとノーテンの両方を公開版で確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published [Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/) with **option B, +45 ms**.

- First 165 ms unchanged, final 55 ms extended to 100 ms.
- Total animation duration of **265 ms** for all four seats.
- No separate sliding before or after rotation.

All 101 unit tests and GitHub Actions checks passed. I also verified both tenpai and noten on the live site.

[Commit](https://github.com/hiroshi-manabe/base-mahjong/commit/e98a6e877785d8db38da47f31616d3e1d74a0457) · [Updated design notes](https://hiroshi-manabe.github.io/base-mahjong/conversations/#ch-36)

</details>

---

[← 前章](035-base-mahjong.md)　·　[会話の目次](README.md)　·　[次章 →](037-free-play.md)
