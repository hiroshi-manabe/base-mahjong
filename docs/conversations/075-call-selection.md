# 第75章　チーとポンに使う牌を手元で選ぶ

2026年12月31日（日本時間）　·　[← 前章](074-character-voices.md)　·　[会話の目次](README.md)　·　[次章 →](076-languages.md)

鳴く形が複数あるとき、手牌に触れて選ぶ操作を検討した。最初の1枚で決まる場合と、2枚目を選ぶ必要がある場合を分けた。

関連資料　[操作の比較](../research/call-selection.md)・[候補を絞る条件](../mahjong-game-design.md#チーとポンに使う手牌の選択)・[作品ごとの設定](../game-customization.md#チーとポンに使う手牌の選択)・[操作試験](../../tests/hand-controls.mjs)

<a name="turn-506"></a>

## 506　手牌を1枚押すだけでチーが決まる場合

**開発者**

> そういえば、チーの牌選択の際に、手牌の中のチーを決定づける牌をクリックしたらそれで確定させるというのはどうかな。他のゲームも調べてみて。

**Codex の回答要旨**

上家の四萬に対し手元に二三五六萬があると、二萬と六萬はそれぞれ1通りに決まるが、三萬と五萬は2通りずつに関わる。手牌から使う2枚を指定する操作と完成形のボタンを併用する案を出した。赤五を使うかどうか選ぶポンにも同じ方式を適用できる。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think this is a good idea. In fact, **one existing game implements exactly what you’re suggesting.**

### How other games handle it

| Game | Selecting between multiple chi patterns |
|---|---|
| [Game I · S701](../research/sources.md#s701) | Selecting one tile immediately confirms the chi if it uniquely determines the combination. Otherwise, select another tile. |
| [Game H · S433](../research/sources.md#s433) | On PC, hovering raises the corresponding pair and clicking confirms it. On mobile, selectable tiles are highlighted directly in the hand. |
| [Game W · S011](../research/sources.md#s011) | Select a hand tile by double-tapping or swiping. Select an additional tile if ambiguity remains. |
| [Game A · S002](../research/sources.md#s002) | The paid Windows client requires clicking two tiles. |
| [Game P · S012](../research/sources.md#s012) | Click both tiles individually. The first turns yellow and can be deselected. |

Game H’s [PC illustration](../research/sources.md#s433) and [mobile illustration](../research/sources.md#s433) are particularly useful references.

### How I would implement it in Base Mahjong

Suppose the player has **二三五六萬** and the previous player discards **四萬**.

| Clicked tile | Remaining possibilities | Behavior |
|---|---|---|
| 二萬 | 二三四 | Immediately confirm |
| 三萬 | 二三四・三四五 | Request another selection |
| 五萬 | 三四五・四五六 | Request another selection |
| 六萬 | 四五六 | Immediately confirm |

I verified these combinations against our current engine.

The middle combination, 三四五, cannot be identified by a single tile. That makes retaining the existing combination buttons worthwhile.

I'd recommend the following behavior for both Base and Tsukikage.

- Enable direct hand selection only after pressing 「チー」.
- Dim unrelated tiles.
- Highlight the corresponding pair on mouse hover when uniquely determined.
- Immediately confirm a unique choice on click or tap.
- If ambiguous, highlight the first selection and narrow the remaining choices. Clicking it again cancels the selection.
- Preserve the existing combination buttons and 「戻る」.
- Distinguish red and ordinary fives throughout.

The same mechanism would also work for 「ポン」 when choosing whether to expose a red five.

### Implementation scope

We already have most of the necessary infrastructure. The engine provides every legal combination, including red-five variants, and the framework already supports highlighting eligible hand tiles through `callFocus`.

I'd make this a Level 1 customization with three options.

- Combination buttons only
- Direct hand selection only
- **Both — recommended default for Base and Tsukikage**

This would be a relatively small UI enhancement with no changes to the rules engine. No implementation changes made yet.

</details>

---

[← 前章](074-character-voices.md)　·　[会話の目次](README.md)　·　[次章 →](076-languages.md)
