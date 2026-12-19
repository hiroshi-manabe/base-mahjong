# 第32章　タップ操作とドラの表示・打牌音

2026年12月19日（日本時間）　·　[← 前章](031-table-rails.md)　·　[会話の目次](README.md)

赤牌と表ドラが重なる場合の表示を検討した。通常の五筒と赤五筒を並べた試作から、ドラを切るときの音や光の扱いに話が進んだ。

関連資料　[変更前](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/59df168db04859cfd2fb9b9e7402ec2db5552e07)・[ドラの重複とドラ切り](../research/dora-effects.md)・[手牌のドラとドラ切り](../mahjong-game-design.md#手牌のドラとドラ切り)

<a name="turn-211"></a>

## 211　タップによる文字選択

**開発者**

> 細かいけど、スマホとかでタップによる選択とかそのへんも起こるのを防いでくれるかな。今回は公開まで行かないでいい。

**Codex の回答要旨**　卓上の文字選択と画像のドラッグを抑え、打牌や長押しの操作を残した。公開は保留した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented locally.

- Disabled accidental text selection and long-press menus on the table, buttons, and results screens.
- Prevented portrait and logo dragging.
- Preserved tile selection, long-press previews, pinch zoom, and selectable rules text.

All 83 unit tests and Chromium/WebKit browser tests passed, including simulated mobile interactions. Physical-device testing remains outstanding.

**Nothing has been published.**

</details>

<a name="turn-212"></a>

## 212　赤ドラに表ドラが重なるとき

**開発者**

> あと、ドラとダブルドラ（赤ドラと通常ドラとか。槓ドラとか考えるとそれ以上もありうるけど）をメジャーなゲームでどういう表示にしているか調べて。

**Codex の回答要旨**　倍率表示の例は少なかった。最初は光の回数などで三段階に分ける試作を提案した。

<details>
<summary>Codex の返信原文抜粋（英語）</summary>

I looked into six major mahjong games. The most interesting finding is that **highlighting dora is common, but explicitly distinguishing double dora through a separate visual treatment appears much less common.**

［中略］

I would experiment with the following treatment.

| Value | Permanent appearance | Animation |
|---|---|---|
| Ordinary tile | Existing ivory finish | None |
| Dora ×1 | Subtle golden reflection | Occasional light sweep |
| Dora ×2 | Slightly richer golden reflection | Two closely spaced sweeps |
| Dora ×3 or more | Stronger golden reflection | Multiple small sparkles |

I would preserve the red engraving independently and avoid placing numerical badges directly on the tiles. The exact count could appear when inspecting a tile.

</details>

<a name="turn-213"></a>

## 213　二段階までに絞る

**開発者**

> ダブルドラも対応していないゲームが多いなら、3段階も用意するのはちょっと過剰じゃないかな。多くて2段階でいいんじゃないかと思う。

**Codex の回答要旨**　ドラ1とドラ2以上で強さを変える案と、一律に光らせる案を比較することにした。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. Three levels would probably be excessive, particularly given how rarely triple dora occurs.

I would simplify it to:

| Value | Appearance |
|---|---|
| Ordinary tile | Existing ivory finish |
| Dora ×1 | Subtle golden shimmer |
| Dora ×2 or more | Slightly stronger golden shimmer |

The exact count would remain available through tile inspection.

I would also keep **a single-level approach** as a candidate for comparison. If the two-level distinction requires an exaggerated effect to be noticeable, a uniform shimmer for all dora might be preferable.

Either way, the effect should preserve the readability and material quality of the tiles.

</details>

<a name="turn-214"></a>

## 214　五筒と赤五筒を並べる

**開発者**

> じゃあ、ちょっとモック作ってみて。

**Codex の回答要旨**　同じ手牌で二案を作り、赤五筒だけ少し強くする案を勧めた。

<details>
<summary>Codex の返信原文抜粋（英語）</summary>

I prepared two animated variants using the same hand. The ordinary five of circles is worth one dora, while the adjacent red five is worth two.

［ローカルの試作を省略］

I’d lean toward the second variant, provided the stronger reflection remains subtle enough during actual play.

</details>

<a name="turn-215"></a>

## 215　ドラを捨てたときの音と光

**開発者**

> あと、ドラ切りのときの効果があったりしないかも、メジャーなゲームについて調べて。

**Codex の回答要旨**　打牌音や台詞が変わる例を調べた。着地時の短い反射は本作向けの提案だった。

<details>
<summary>Codex の返信原文抜粋（英語）</summary>

Yes. **Special effects when discarding dora are fairly common**, particularly sound effects and character reactions.

［中略］

### 3. My recommendation for 月影麻雀

Given our current realistic visual direction, I would favor Mahjong Fight Club's approach.

| Element | Proposed treatment |
|---|---|
| Impact sound | A sharper, more resonant **バシッ** |
| Discard animation | Slightly more decisive movement |
| Contact effect | A brief golden reflection around the tile, approximately 150 ms |
| Double dora | Same impact sound, slightly stronger reflection |
| Character voice | None |
| Game progression | No additional delay |

I would apply this to all four players, including tsumogiri.

For a dora discarded as a riichi declaration, I would prioritize the riichi presentation. Likewise, a winning discard should give way to the ron effect.

The brief golden reflection is my own proposal. I couldn't verify that a dedicated visual flash is standard among the major games.

The current implementation already synchronizes the discard sound with the tile landing, so this should be relatively straightforward to introduce.

**I think the combination of the subtle shimmer in the previous mockup and a satisfying, distinctive impact when discarding dora would work particularly well.**

No changes have been made.

</details>

<a name="turn-216"></a>

## 216　二段階の反射とドラ切りを採用

**開発者**

> じゃあ、ドラの表示はダブルドラ以上は少し強くするほうで、ドラ切りもその方針で実装して。さっきのタップの件も含めて、公開までお願い。

**編集注**　この項は依頼までを収録した。下図は実装後の手牌で、中央の五筒はドラ1、右隣の赤五筒はドラ2。正確な数は各牌の読み上げ用ラベルに含めた。

![反射の強さを変えた五筒と赤五筒](../design/dora-hand.webp)

---

[← 前章](031-table-rails.md)　·　[会話の目次](README.md)
