# 第20章　対面の三索と河の27枚目

2026年12月15日（日本時間）　·　[← 前章](019-river-depth.md)　·　[会話の目次](README.md)　·　[次章 →](021-river-shadows.md)

[第9章](009-tile-geometry.md#turn-075)で河の3段を確保した。今度は iPhone SE で、対面の4段目の先頭に置くはずの三索がほかの牌から離れた。19枚目を近づけてから27枚目まで並べてみると、最後の1枚だけが逆側に付いた。以下の画像は月影麻雀で枚数を指定した検証用の局面である。

関連資料　[牌の寸法と各段の開始位置](../mahjong-game-design.md#牌の寸法と各段の開始位置)・[27枚の根拠と手順](../mahjong-game-design.md#四人打ちで1人が捨てる牌の最大枚数)・[上限の検算](../../tests/discard-limit.test.js)・[河の配置テスト](../../tests/river-stability.mjs)

<a name="turn-136"></a>

## 136　19枚目だけが離れる

**開発者**

> SE 3で対面の捨て牌の三索がはぐれてる。これもテストとかで弾けないかな。

*編集注　添付画面では、流局した卓で対面の三索が下家の河の近くにあった。下の画像は配置を変更した後に同じ牌種で試したもの。*

**Codex の回答要旨**　4段目のために確保した6枚分の領域の遠い端から並べていた。既存の牌に近い端から置き、各席の19枚目と25枚目が孤立していないかを検査した。

<details>
<summary>Codex の返信原文（英語）</summary>

Reproduced and fixed. The 19th discard was being placed at the far end of the reserved overflow area.

**Corrected SE 3 layout**

![Corrected three of bamboo placement](images/river-se-19.webp)

The three of bamboo now touches the third row without reducing tile size.

I added regression tests for detached 19th and 25th discards across all four seats and documented the placement requirement.

All checks passed across Chromium, Firefox and WebKit, including 15 river layouts and 36 table layouts.

The fix is local and ready to publish.

</details>

*編集注　この段階では3段目に接することを調べた。先頭の位置をそろえる条件は[139](#turn-139)で追加された。*

<a name="turn-137"></a>

## 137　1人が27枚捨てても収まるか

**開発者**

> 捨て牌は最大27枚らしい。問題ないかな。

**Codex の回答要旨**　30枚分を予約していたので27枚は入ると答えた。この時点では上限を確認できていなかった。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, the current implementation handles 27 discards without any problems.

- **Capacity:** 30 tiles per player, arranged in five groups of six.
- **27th discard:** Third tile of the fifth group.
- **Regression tests:** Already cover every discard from 1 through 30, across all four seats, including riichi and called tiles.

The tests passed in Chromium, Firefox and WebKit.

I couldn't independently confirm that 27 is the theoretical maximum from published sources, but the current layout has sufficient capacity either way.

</details>

*編集注　27枚を置けるかどうかは確認していたが、表示順に問題が残った。[140](#turn-140)で指摘を受け、[141](#turn-141)で予約する枚数を変更した。*

<a name="turn-138"></a>

## 138　27枚並べた画面

**開発者**

> その場合はどういう画面になるかな。

**Codex の回答要旨**　対面だけが27枚捨てた状態を試した。小画面では4段目と5段目の領域が横に並ぶため、捨てた順番を追いにくかった。

<details>
<summary>Codex の返信原文（英語）</summary>

Here’s the current implementation with **27 visible discards from the opposite player**. The highlighted three of bamboo is the 27th discard.

### iPhone SE 3

![27 discards on iPhone SE 3](images/river-se-27.webp)

### Desktop

![27 discards on desktop](images/river-desktop-27.webp)

These are synthetic test positions. All 27 tiles fit without shrinking or moving earlier discards.

On the SE 3, the fourth and fifth groups share a horizontal strip. It fits, although the discard order becomes less intuitive.

</details>

<a name="turn-139"></a>

## 139　縦に並ぶ段の先頭をそろえる

**開発者**

> 場所があるなら、SE 3のほうでも、4段目の開始位置は3段目までと合わせたほうがいいんじゃないかな。河のそれぞれの段は同じ位置から始まるべきというのがあると思う。終わりは必ずしもそうじゃなくてもいい。

**Codex の回答要旨**　19枚目を1、7、13枚目にそろえた。4段目は8枚までしか同じ向きに置けないと判断し、27枚目を先頭の反対側に置いた。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented the aligned fourth row. The starting position now matches the first three rows wherever space permits.

### iPhone SE 3 — 19 discards

![Aligned fourth row](images/river-se-aligned-19.webp)

### iPhone SE 3 — 27 discards

![27 discards](images/river-se-reversed-27.webp)

On this screen, eight tiles fit in the forward direction. The 27th extends the fourth row at its opposite end, keeping all previously placed tiles stationary.

I documented the alignment requirement and added regression tests. All 72 unit tests and cross-browser layout checks passed.

The changes are ready locally, pending publication.

</details>

*編集注　8枚という制限は、左右の河に30枚分ずつ確保した試作での値。[同じ寸法で9枚を一方向に並べた結果](#turn-141)と比較できる。*

<a name="turn-140"></a>

## 140　三索が先頭の右側にある

**開発者**

> あれ、27枚のやつ、やっぱり三索が右に行ってない？

**Codex の回答要旨**　対面が捨てた牌は画面の右から左へ増える。27枚目だけが右へ戻ったのは、左右の席に確保した領域を避けたためだった。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, you're right. The 27th discard (三索) appears to the right of the fourth row’s starting position.

I deliberately placed it there because the reserved space for the side rivers prevents extending the row further left. However, this breaks the visual ordering of discards and undermines the alignment requirement.

I think we should reconsider the space reserved for the side rivers. In particular, **reserving 30 discards for every player simultaneously may be unnecessarily conservative**, since that situation cannot occur in an actual game.

</details>

<a name="turn-141"></a>

## 141　左右の席に確保する領域の見直し

**開発者**

> 27枚というのはこれね。［共有先のURLを省略］ 同じ位置から始めても入るんじゃないかな。

*編集注　共有された説明の条件は、四人打ちで、他家に鳴かれた牌も河に残す場合だった。上限の検算は[設計ガイド](../mahjong-game-design.md#四人打ちで1人が捨てる牌の最大枚数)に収録した。*

**Codex の回答要旨**　左右の河の端に用意していた6枚分のうち、25〜27枚目に必要な3枚分を残した。対面の4段目は19枚目から27枚目まで同じ向きに並んだ。

<details>
<summary>Codex の返信原文（英語）</summary>

You were right. **All 27 discards fit with aligned starting positions and unchanged tile sizes.**

The previous layout unnecessarily reserved space for 30 discards per player. I checked the shared calculation and adjusted the layout for the 27-tile maximum.

### iPhone SE 3 — corrected layout

![27 aligned discards](images/river-se-aligned-27.webp)

The highlighted 三索 is now correctly placed at the left end of the fourth row, immediately after the 26th discard.

All 72 unit tests and cross-browser layout checks passed. I also documented the maximum-discard calculation and added regression tests.

The changes are local, pending publication.

</details>

<a name="turn-142"></a>

## 142　27枚の根拠を記録して公開

**開発者**

> じゃあ、知見（27枚のやつ）や条件（縦に並んだ河の段は同じ位置から始まらないといけない）なども書いて、それを含めて公開して。27枚の件は改めてその根拠を書いておいて。

**Codex の回答要旨**　28打に届かない理由と27打までの手順を記述した。手番と副露回数から上限を調べるテストを追加して公開した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published successfully. [Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

The release includes:

- Aligned starting positions for vertically stacked discard rows.
- Correct placement of all 27 discards on the SE 3.
- A mathematical proof of the 27-discard maximum and a sequence that achieves it.
- Regression tests and updated development guidelines.

All 73 unit tests and cross-browser checks passed.

[Design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md#四人打ちで1人が捨てる牌の最大枚数) · [Commit 6cc7707](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/6cc7707)

</details>

*編集注　このときは自家と対面の4段目に9枚を並べることを確認した。上家と下家で19枚目以降が各自の左へ進む問題は[第25章](025-kan-and-rivers.md#turn-157)で取り上げた。*

<a name="turn-143"></a>

## 143　打牌の途中で隠れる手前の牌

**開発者**

> 特に対面と下家なんだけど、牌を捨てるときき、牌の下側が既存の下の牌を一瞬隠すことがある。これも疑似3Dだから起こることだな。物理世界では起こらないことで、違和感がある。この件に対処して、他に同じような現象がないか確認して、あれば対処して。また、条件に加えておいて。文書更新・公開までお願い。また、それを今後デフォルトにして。

**Codex の回答要旨**　打牌やロンの強調表示の途中で、奥の牌の側面が手前の牌面を隠していた。移動中も牌の位置に合わせて描画順を変え、ロンの強調は牌面だけに適用した。ツモ牌が副露牌にかかる問題も修正した。以後は実装の依頼に文書の更新と公開を含めることにした。

<details>
<summary>Codex の返信原文（英語）</summary>

Fixed and [published to 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

The animation temporarily changed the drawing order, allowing a tile’s lower rim to obscure neighboring faces. I corrected this for discards, riichi declarations, and ron highlights. I also fixed a similar overlap between drawn tiles and exposed melds.

**Before and after**

| Before | After |
|---|---|
| ![Before](../design/river-motion-before-2-discard.webp) | ![After](../design/river-motion-final-2-discard.webp) |

Tile faces must now remain visible throughout animations. This invariant is documented and automatically tested across all four seats in Chromium, Firefox, and WebKit.

All tests passed, and the live deployment was verified.

I also updated `AGENTS.md` so that **documentation updates and publication are the default** for future implementation requests.

[Design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md#打牌中と和了時の河の描画順) · [Commit 3157491](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/3157491)

</details>

*編集注　[打牌中の検査](../../tests/river-motion.mjs)では移動中の7時点を調べた。静止した牌の間に残る影については[次章](021-river-shadows.md#turn-144)で調べた。*

---

[← 前章](019-river-depth.md)　·　[会話の目次](README.md)　·　[次章 →](021-river-shadows.md)
