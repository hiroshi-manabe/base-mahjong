# 第32章　タップ操作とドラの表示・打牌音

2026年12月19〜20日（日本時間）　·　[← 前章](031-table-rails.md)　·　[会話の目次](README.md)　·　[次章 →](033-reveal.md)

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

**Codex の回答要旨**　二段階の反射、ドラ切り、タップ操作の調整を公開した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published and verified on [GitHub Pages](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

- **Dora** — subtle golden shimmer, slightly stronger for double dora or higher.
- **Dora discards** — sharper impact sound, more decisive movement, and a 150 ms golden reflection.
- **Touch controls** — prevented accidental text selection and image dragging.

Riichi and ron take priority, with no additional gameplay delay.

All 83 unit tests and cross-browser deployment checks passed. Physical-device testing remains outstanding.

[Commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/b67c2801aecfb2c08b833751d3635fdf51a8b13c) · [Development record](https://hiroshi-manabe.github.io/tsukikage-mahjong/conversations/#turn-216)

</details>

**編集注**　下図は実装後の手牌で、中央の五筒はドラ1、右隣の赤五筒はドラ2。正確な数は各牌の読み上げ用ラベルに含めた。

![反射の強さを変えた五筒と赤五筒](../design/dora-hand.webp)

---

**2026年12月20日（日本時間）**

<a name="turn-217"></a>

## 217　河と副露のドラ

**開発者**

> ところで、河とか副露牌のドラも光らせているゲームはどれぐらいあるのかな。自分の手牌以外のドラの扱いについても調べてみて。

**Codex の回答要旨**　MJ には河と副露を黄色で示す設定がある。ほかの作品では静止画だけで周期的な反射の有無を判別できなかった。打点の判断に使える面子は強調し、河は着地時に限る案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

I looked into the six major games again, this time focusing on dora outside the player's concealed hand.

**Highlighting dora throughout the table exists, but it appears less universal than highlighting dora in your own hand.** SEGA MJ provides the clearest example.

### 1. Comparison

| Game | Own hand | Exposed melds | Discards |
|---|---|---|---|
| **SEGA NET Mahjong MJ** | Yellow | Yellow | Yellow |
| **Mahjong Fight Club Sp** | Glow | Evidence of glow | Unconfirmed |
| **Mahjong Soul（雀魂）** | Shimmer | No obvious persistent highlight observed | Unconfirmed |
| **Riichi City（麻雀一番街）** | Shimmer | Unconfirmed | No obvious persistent highlight observed |
| **Mahjong Raijin（麻雀雷神）** | Yellow glow | Unconfirmed | Unconfirmed |
| **Tenhou（天鳳）** | Generally unhighlighted | No evidence found | No evidence found |

These findings distinguish confirmed functionality from observations of individual screenshots. A periodic shimmer can easily be missed in a still image.

### SEGA NET Mahjong MJ

SEGA explicitly documents that its dora assist colors every visible dora yellow, including opponents' exposed melds and discarded tiles. The feature can be toggled in settings.

This is the strongest precedent for extending our current implementation across the entire table.

[Official assist guide and screenshots](https://sega-mj.com/players/gameguide/manual/operation/assist/)

### Mahjong Fight Club Sp

Konami provides a configurable dora glow. Interestingly, an October 2025 update fixed a bug where non-dora tiles could glow after a pon or kan involving a red five.

This is good evidence that the game processes dora highlighting in connection with exposed melds, although it doesn't establish precisely how long the effect lasts or which seats receive it.

[Official assist guide](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/taikyoku_kinou/index.html) · [October 2025 release notes](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2025/1030/update/index.html)

### Mahjong Soul and Riichi City

I found two particularly useful examples.

- [Mahjong Soul — an opponent calls pon on dora](https://note.com/okuohouko/n/nd37cbd8722c1). The exposed triplet appears fairly ordinary in the subsequent replay frames.
- [Riichi City — an opponent discards the four of bamboo, which is dora](https://note.com/okuohouko/n/nb11d3b337c7c). The discarded tile appears white alongside the other discards several turns later.

Both are replay screenshots. Live play might behave differently.

Mahjong Soul's [official FAQ](https://mahjongsoul.com/faq) specifically describes glowing tiles in the player's hand.

### Mahjong Raijin and Tenhou

[An Android review of Raijin](https://octoba.net/archives/20110806-android-1910.html) confirms yellow dora illumination, but doesn't specify its coverage. [This comparison of Tenhou and Mahjong Soul](https://note.com/birsoromyukaba/n/n2f5b2666eab3) describes their differing levels of assistance.

### 2. My recommendation for 月影麻雀

I would distinguish between **tiles that contribute to someone's score and tiles that have already been discarded**.

| Location | Proposed appearance |
|---|---|
| Own concealed hand | Current two-level golden shimmer |
| Own exposed melds | Same golden treatment, slightly subdued |
| Opponents' exposed melds | Same treatment as own exposed melds |
| Discards at contact | Current 150 ms reflection |
| Discards after settling | Ordinary ivory |
| Revealed winning hands | Golden highlighting |
| Hands revealed at exhaustive draw | Golden highlighting |

An opponent's exposed dora pon is strategically significant. Recognizing it immediately helps the player assess the potential cost of dealing into that hand.

By contrast, permanently illuminating discarded dora would compete with several existing visual signals in our rivers, including tsumogiri, riichi declarations, called discards, and the latest discard.

I would also ensure that revealing a new kan-dora indicator immediately updates existing exposed melds.

**My preference is to extend the shimmer to all exposed melds while keeping settled rivers visually quiet.** MJ's approach could be offered later as an optional assist setting.

No changes have been made.

</details>

<a name="turn-218"></a>

## 218　流局で自分の手牌が小さくなる

**開発者**

> じゃあ、その方針で。ところで、別件だけど、デスクトップモードでの流局時に、自分の牌を倒した後に副露と同じサイズに小さくなったということがあった。これはよくないな。

**Codex の回答要旨**　各家の副露と公開した手牌に反射を付け、自分の手牌幅を流局時にも維持した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published and verified on [GitHub Pages](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

- **Dora** — exposed melds now shimmer subtly at all four seats. Revealed hands also receive highlights. Settled discards remain unlit.
- **Draw reveals** — fixed the shrinking-hand issue. At 1230 × 716, your tiles previously shrank from 63 px to 46 px. They now remain at 63 px throughout the reveal.

**During play**

![During play](../design/dora-play.webp)

**Tenpai**

![Tenpai](../design/dora-tenpai.webp)

**Noten**

![Noten](../design/dora-noten.webp)

Added regression tests and documented the new sizing invariant. All automated checks passed, including a four-kan test on the live site.

[Commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/894f97170d28a22ca0d4fc1471fd4b340f4cca6e) · [Development record](https://hiroshi-manabe.github.io/tsukikage-mahjong/conversations/#turn-218)

</details>

**編集注**　河の表示は[221](#turn-221)で変更した。以前は[自分の副露を小さくする判断](022-meld-layout.md#turn-149)に加え、流局で手牌を倒す際にも副露の寸法に合わせていた。変更後の[自分と他家の寸法の扱い](../mahjong-game-design.md#倒した手牌と副露牌の寸法)と[回転途中の測定](../../tests/meld-layout.mjs)を参照。上の返信の図は同一の並びに三つの表示状態を適用した比較用の画面である。

<a name="turn-219"></a>

## 219　他家のドラ切りが普通の打牌に聞こえる

**開発者**

> いまやってて、他家のドラ切りは音とか普通な気がするけど、そう決めたんだっけ。

**Codex の回答要旨**　四席とも通常音を加工していた。処理は動作していたが、聞き分けにくいため専用音源を検討した。

<details>
<summary>Codex の返信原文（英語）</summary>

No. We explicitly decided that **all four players should have a distinctive dora discard sound**, including tsumogiri. Riichi declaration tiles are the exception.

I verified the audio processing in Chromium for all four seats. It is working as designed.

| | Normal discard | Dora discard |
|---|---|---|
| Volume gain | 0.88 | 0.94 |
| Playback speed | 97–103% | 106–112% |
| High-frequency boost | None | +4 dB above 2.4 kHz |

However, both use the same three recorded tile sounds. The difference may simply be too subtle, particularly with BGM playing.

I think a dedicated recording with a distinctly sharper, weightier **バシッ** would be worth exploring.

[Original decision](https://hiroshi-manabe.github.io/tsukikage-mahjong/conversations/#turn-215)

No changes made.

</details>

<a name="turn-220"></a>

## 220　通常の打牌音と候補4種の聞き比べ

**開発者**

> じゃあ、ドラ切り用の音をいくつか探して、普通の打牌音と聞き比べられるようにしてみて。あと、他家の河のドラは強調されないんだっけ。

**Codex の回答要旨**　麻雀牌の録音を基に、ドミノや碁石も使った候補を用意した。当時は河のドラの反射を着地時に限っていた。

<details>
<summary>Codex の返信原文（英語）</summary>

I prepared **four alternative dora discard sounds** alongside the current one.

Open the interactive sound comparison

Each comparison plays **normal → dora → normal → dora**.

| Candidate | Character |
|---|---|
| Current | Slightly sharper ordinary discard |
| A | Heavy impact with a deeper thud |
| **B** | **Sharp, dry crack — my recommendation** |
| C | Hard, resonant clack |
| D | Two closely spaced impacts |

Listen to all five in sequence (WAV)

I used CC0 recordings of [mahjong tiles](https://freesound.org/people/Detective_Lemons/sounds/785585/), [dominoes](https://freesound.org/people/Macif/sounds/329100/), and [Go stones](https://freesound.org/people/billhails2/sounds/588317/).

### Dora in opponents’ rivers

Correct. We deliberately decided on the following behavior for all four seats.

- **At discard** — a brief golden reflection lasting 150 ms.
- **After settling** — ordinary ivory, without persistent highlighting.
- **Exposed melds** — persistent golden shimmer.

The rationale was to avoid competing with tsumogiri and riichi indicators.

The sound comparison is a local preview. The published game remains unchanged.

</details>

<a name="turn-221"></a>

## 221　B案の採用と河のドラ表示の変更

**開発者**

> じゃあ、Bで。あと、やってみた感覚だけど、個人的には一貫性を重視して、どこでもドラはドラとしての表示があったほうがいいな。そっちでお願い。公開まで。

**Codex の回答要旨**　B案の打牌音と河のドラ表示を公開し、実際の公開先でも動作を確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published and verified on [GitHub Pages](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

- **Sound B** — the sharp, dry strike now plays when any player discards a dora. Riichi declarations retain their own sound.
- **Consistent dora highlighting** — dora remain highlighted in all four rivers, melds, revealed hands, discard history, and tile previews.
- **Double dora and above** receive a slightly stronger golden shimmer.

All automated checks passed, including the four-kan test on the live site.

[Commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/740b29e648a535856b09c245f4e1c4fb5b12e19c) · [Visual examples](https://hiroshi-manabe.github.io/tsukikage-mahjong/conversations/#turn-221)

</details>

**編集注**　[採用した音源](../../third_party/audio.md#mahjong-tiles)と[河の表示方針](../mahjong-game-design.md#手牌のドラとドラ切り)を参照。下図はツモ切り、鳴かれた牌、立直宣言牌とドラの表示が重なる例を作ったものである。

![PCでの四席の河](../design/river-dora.webp)

![スマートフォンでの四席の河](../design/river-dora-phone.webp)

---

[← 前章](031-table-rails.md)　·　[会話の目次](README.md)　·　[次章 →](033-reveal.md)
