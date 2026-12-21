# 第33章　流局時に手牌を倒す方向と支点

2026年12月20日（日本時間）　·　[← 前章](032-dora.md)　·　[会話の目次](README.md)　·　[次章 →](034-backs.md)

流局時に手牌がどちらに倒れるかを確認した。最初の試作を見て、側面から動きを確認できる3Dの基準映像を先に作り、同じ動きを疑似3Dで比較することになった。

関連資料　[変更前](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/740b29e648a535856b09c245f4e1c4fb5b12e19c)・[流局時に牌を倒す支点](../mahjong-game-design.md#流局時に牌を倒す支点)・[投影の定義](../../src/reveal-geometry.js)

<a name="turn-222"></a>

## 222　立っている状態からの動き

**開発者**

> ところで、流局時の牌オープンのアニメーションは、立ってる状態から上を前に倒すようになってるかな。確認して。

**Codex の回答要旨**　他家は倒した牌に置き換えてから表示し、自分の牌は中心を基準に回していた。

<details>
<summary>Codex の返信原文（英語）</summary>

**Partially.** I checked intermediate animation frames on desktop and mobile.

- **Opponents:** The tiles unfold toward the center of the table, but the standing tiles are immediately replaced with tilted, partially transparent tiles. They don't physically rotate continuously from their standing position.
- **Your hand:** The tiles rotate from their playing orientation, but the rotation is simulated around their center rather than anchored at the bottom edge.

Ideally, a tenpai reveal should pivot around the bottom edge, with the top falling toward the center of the table. A noten reveal should fall in the opposite direction, leaving the backs visible.

The current implementation approximates this motion, but doesn't faithfully reproduce it. No changes made yet.

</details>

<a name="turn-223"></a>

## 223　下端を支点にした最初の試作

**開発者**

> じゃあ、自分も他家も、牌の下端を支点にして、テンパイなら前に、ノーテンなら手前に倒すように実装してみて。まずはプレビュー。

**Codex の回答要旨**　支点を補助線で表示できる試作を作った。次の発言を受けて作り直した。

<details>
<summary>Codex の返信原文（英語）</summary>

Open the interactive preview

Tenpai and noten animation preview

All four seats now use a fixed bottom-edge pivot.

- **Tenpai** — tiles fall toward the table center, revealing their faces.
- **Noten** — tiles fall toward their owner, exposing their bamboo backs.

The preview supports slow motion, frame-by-frame scrubbing, simultaneous or sequential reveals, and red pivot guides.

I reserved extra space around the standing hands to accommodate both directions. This is a standalone prototype. The published game remains unchanged.

</details>

<a name="turn-224"></a>

## 224　3Dで側面から確認する

**開発者**

> はっきり言うけど全然ダメだな。まずは3Dのやつでやってみて、それを見せて。

**Codex の回答要旨**　角を丸めた立体を回転させ、斜め上と横から見た映像、四席を同時に見た映像を作った。

<details>
<summary>Codex の返信原文（英語）</summary>

I rebuilt the animation using actual 3D geometry and ray tracing.

### Close-up comparison

Tenpai on the left, noten on the right. The lower views show the pivot from the side. Slow motion plays first, followed by normal speed.

3D tile rotation comparison

### All four seats

Full-table 3D reveal animation

The tiles maintain their physical dimensions and continuous contact with the felt throughout the rotation. Both clips are standalone 3D references. The game remains unchanged.

</details>

**編集注**　動画の代わりに同じ描画から三時点を抜き出した。上二段がテンパイ、下二段がノーテン。

![斜め上と側面から見た立位、回転中、着地](../design/reveal-pivot.webp)

<a name="turn-225"></a>

## 225　同じ角度で疑似3Dと比較する

**開発者**

> さすがに3Dだと間違いはないな。じゃあ、これをお手本に疑似3Dでやって、プレビューをお願い。

**Codex の回答要旨**　無地の牌体を事前に描画し、牌面の模様をブラウザで重ねた。同じ角度で止めて比較できるようにした。

<details>
<summary>Codex の返信原文（英語）</summary>

Open the interactive preview

**Left — 3D reference · Right — pseudo-3D**

### Close-up and side views

3D and pseudo-3D rotation comparison

### All four seats

Full-table comparison

Both clips show quarter speed followed by normal speed.

This version uses pre-rendered blank tile bodies and shadows, with the face markings drawn independently in the browser. The interactive preview supports frame-by-frame inspection, changing tile markings, and viewing pseudo-3D alone.

The published game remains unchanged.

</details>

![左が3Dの基準、右が疑似3Dの試作](../design/reveal-comparison.webp)

<a name="turn-226"></a>

## 226　対局画面への適用

**開発者**

> いい感じだね。じゃあ、このやり方で本家に実装して、公開までお願い。牌を倒すときに下を支点にするというのも知見として追加しておいて。

**Codex の回答要旨**　四家とも下端を支点に、テンパイでは卓の中央へ、ノーテンでは自分の側へ倒す動きを公開した。場所が足りないときは回転前後に手牌の位置を調整し、副露は動かさない。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published on [GitHub Pages](https://hiroshi-manabe.github.io/base-mahjong/).

- All four seats now use the approved pseudo-3D animation with a fixed lower-edge pivot.
- **Tenpai** falls toward the table center. **Noten** falls toward the owner.
- On constrained layouts, the hand briefly adjusts its position before or after rotation. Existing melds remain fixed.

All automated checks passed, and both reveal directions were verified on the live site.

The pivot principle is now documented as a design invariant.

[Design guide](https://github.com/hiroshi-manabe/base-mahjong/blob/8464805d3aa5a2a7473471014495ba91b6e586a7/docs/mahjong-game-design.md#流局時に牌を倒す支点) · [Development record](https://hiroshi-manabe.github.io/base-mahjong/conversations/#turn-224) · [Commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/8464805)

</details>

**編集注**　[当時の実装](https://github.com/hiroshi-manabe/base-mahjong/commit/8464805d3aa5a2a7473471014495ba91b6e586a7)では牌体を一枚単位で再利用し、影は各席の手牌をまとめてから描く。[回転中の支点の検査](https://github.com/hiroshi-manabe/base-mahjong/blob/8464805d3aa5a2a7473471014495ba91b6e586a7/tests/reveal.test.js)と[四席のブラウザテスト](../../tests/meld-layout.mjs)を追加した。公開後に[上家の手牌が回転前に動く距離](034-backs.md#turn-227)と[自分の牌の最初の姿勢](034-backs.md#turn-228)を確認した。後に[回転前後の手牌の移動量](036-reveal-center.md#turn-246)を測り、下端を固定する条件を見直した。

---

[← 前章](032-dora.md)　·　[会話の目次](README.md)　·　[次章 →](034-backs.md)
