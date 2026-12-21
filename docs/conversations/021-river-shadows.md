# 第21章　同じ高さに並ぶ捨て牌と影

2026年12月15日（日本時間）　·　[← 前章](020-river-overflow.md)　·　[会話の目次](README.md)　·　[次章 →](022-meld-layout.md)

[前章](020-river-overflow.md#turn-143)では打牌中に奥の牌の側面が手前の牌面に重なる問題を扱った。今度は対面の河で、横に並んだ牌の境目に影が見えた。画像は月影麻雀で同じ局面の影の描き方だけを変えた比較である。

関連資料　[河の牌の間隔](../mahjong-game-design.md#河の牌の間隔)・[打牌中と和了時の河の描画順](../mahjong-game-design.md#打牌中と和了時の河の描画順)・[河の牌面と卓上の影](../mahjong-game-design.md#河の牌面と卓上の影)・[河の影の描画テスト](../../tests/river-shadows.mjs)

<a name="turn-144"></a>

## 144　対面の河で隣の牌に影が落ちる

**開発者**

> 対面の河で、同じ高さの牌が横に並んでいるはずなのに、影が落ちてしまっているという問題があった。調査して。

**Codex の回答要旨**　各牌の右下に影を付けていた。対面は右から左へ並べるので、後から描いた牌の影が右隣の牌面にかかった。上家の河でも同じ現象を確認した。角の丸みによる陰影を残し、卓に落ちる影だけを全ての牌の下に描く方法を試した。

<details>
<summary>Codex の返信原文（英語）</summary>

Confirmed. **The shadow is a rendering defect.** It also occurs in the left player’s river.

Each tile casts a shadow down and to the right. Because the opposite player’s discards are drawn from right to left, each new tile casts its shadow onto the neighboring tile’s face.

I reproduced this in Chromium, Firefox, and WebKit. The problem predates the previous animation fix.

### Current appearance

![Current shadows](images/river-shadow-current.webp)

### Experimental correction

![Shadows behind the tiles](images/river-shadow-separate.webp)

I recommend drawing the shadows on a separate layer beneath the tiles. This preserves the impression of thickness and the shadows on the felt while eliminating the unnatural shading between adjacent faces.

I would also add another invariant to the design guide.

**Tiles at the same elevation must not cast shadows onto one another’s faces.** The natural shading of rounded edges should remain.

I’ve only investigated and tested the proposed correction. The game and published version remain unchanged.

</details>

*編集注　比較画像は Chromium、820 × 1,021 CSS px、デバイスピクセル比2で撮影した。下段中央に並ぶ白2枚の境目で、絵柄の影響を受けずに違いを確認できる。*

<a name="turn-145"></a>

## 145　影を牌の下に描く方法を採用

**開発者**

> じゃあ、それで最後までお願い。

**Codex の回答要旨**　角の丸みによる陰影を残し、牌が落とす影は卓布の上だけに描くようにした。四席の打牌中にも適用し、描画結果を比較するテストを加えて公開した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and [published to 月影麻雀](https://hiroshi-manabe.github.io/base-mahjong/).

| Before | After |
|---|---|
| ![Before](images/river-shadow-current.webp) | ![After](images/turn-145-2.webp) |

Shadows now fall on the felt, preserving the natural shading of rounded tile edges. The correction applies to all four seats, including during discard animations.

I added the new invariant to the design guide and `AGENTS.md`, updated the conversation archive, and added automated visual regression tests.

All 73 unit tests and cross-browser checks passed. The live deployment is verified.

[Design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md#河の牌面と卓上の影) · [Commit 7ac074e](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/7ac074e)

</details>

*編集注　[河の影を分離した変更](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/7ac074ed14071af3e52146da24c413b866d8ad1f)の後、[副露牌の試作](022-meld-layout.md#turn-148)でも同じ高さの牌に影が落ちるという指摘があった。*

---

[← 前章](020-river-overflow.md)　·　[会話の目次](README.md)　·　[次章 →](022-meld-layout.md)
