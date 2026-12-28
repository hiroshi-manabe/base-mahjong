# 第63章　五つの卓の配置と、梟の麻雀で見えたツモ切り

2026年12月27日（日本時間）　·　[← 前章](062-matched-play.md)　·　[会話の目次](README.md)　·　[次章 →](064-panel-outlines.md)

残る5作品では、独自に画面の内部を調べなくても人物画や操作部を配置できるようにした。静止した画面の位置が近づいた後、梟の麻雀で立直後の牌が手牌の中央から出るように見えた。ツモ切り、自分の手出し、他家の手出しに分けて動き始める位置を決めた。

関連資料　[牌以外の配置の比較](../research/level2-layout.md#牌以外の配置を含む五つの試作)・[ゲームDの対局画面](../research/diagrams.md#d-table)・[打牌の見分け方](../research/discard-cues.md)・[出発点の試験](../../tests/discard-origin.mjs)

<a name="turn-448"></a>

## 448　残る5作品で卓上の部品を狙った位置に置けるか

**開発者**

> じゃあ、対象の他のゲーム全部に対してお願い。重視するのはレイアウト（牌に限らず、思う外見を思う場所に配置できるか等）で。ゲームを作りたいと思う人が既存のゲームのような見た目を再現できるかという観点で、シルエット等を駆使してお願い。

**Codex の回答要旨**　5作品の21局面を操作し、シルエットの重ね合わせと卓の拡張を外した場合の配置を調べた。全作で独自のCSSを使い、一部では内部のDOM構造にも依存していた。部品の寸法や代替位置、個々の操作ボタンの位置をレベル1で指定する案を出した。動きを収録したのは試作側だけだった。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Completed the layout study for all five remaining games.

**Open the interactive comparison**

The viewer supports silhouette comparisons, adjustable overlays, individual UI layers, playable checkpoints, and comparisons with table extensions enabled and disabled.

〔Five-game layout comparison〕

###### Main findings

| Reference | Remaining challenges |
|---|---|
| Game I | Score panel geometry and ability gauges |
| Game B | Portrait positioning and collision avoidance |
| Game C | Wait previews overlapping portraits |
| Game D | Independent positioning of action buttons |
| Game J | Portrait-mode controls and available space |

The framework is already quite flexible. However, **all five demos benefited from custom CSS**, and some still depend on internal DOM structures. I recommend extending Level 1 support for component sizing, fallback positions and independent action placement.

All 21 playable checkpoints passed in Chromium and WebKit. The comparisons use original demo artwork and previously measured reference silhouettes. Animation recordings cover the demos only.

- Extensions enabled versus disabled
- Detailed findings and recommendations
- 59 position measurements
- Complete local study package

The shared game engine remains unchanged. Nothing was published.

</details>

<a name="turn-449"></a>

## 449　5作品の卓の配置をレベル1と公開部品で指定する

**開発者**

> じゃあ、その方針でレベル1の範囲を拡張して、もう一度その5作品でどこまで再現できるか試してみて。内部のDOM構造への依存もできるだけなくす方向で。今回はまだ公開しないでいい。

**Codex の回答要旨**　人物や点数表示などの装飾用部品を公開し、操作ボタンの個別配置や待ち牌表示の重なり回避に対応した。5作品とも卓の拡張で内部のDOMへの直接の参照が不要になった。拡張を外したときの差は9場面238領域で1論理画素以内、参照元との中心の差が縦横とも10画素以内だったのは59か所中40か所だった。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Implemented the Level 1 extensions and repeated the comparison across all five games. **Everything remains local and unpublished.**

Open the interactive comparison · Download the study and demos

〔Reference silhouettes, prototype silhouettes, and playable implementations〕

##### Results

| Reference | Demo | Remaining Level 2 table features |
|---|---|---|
| Game I | 灯守麻雀 | Ability descriptions and activation effects |
| Game B | 花便り麻雀 | Greetings and automatic replies |
| Game C | 星峰杯 | None |
| Game D | 梟の麻雀 | None |
| Game J | 狐火麻雀 | Custom flame effects |

All five demos now express their table layouts through Level 1 configuration and named styling parts. None of their table extensions directly queries the framework’s internal DOM.

##### What changed

- Public styling parts for portraits, scores, dice, indicators, gauges and controls.
- Configurable hand rows and discard confirmation buttons.
- Individual action button positions, dimensions, shapes and fallback positions.
- Wait previews that avoid controls and portraits.
- Built-in round, credit and player display controls.

##### Verification

Removing the Level 2 table scripts preserved all **238 measured UI regions** within one logical pixel across nine scenes. The reference comparison remains approximate, with 40 of 59 measured centers matching within 10 pixels on both axes.

All 659 unit tests and 42 playable-scene checks passed. I also verified the comparison viewer in Chromium and WebKit.

The remaining differences mainly concern portrait placement, hand alignment and clearance around action buttons.

[Framework documentation](../game-table-parts.md) · [Research findings](../research/level2-layout.md#公開部品への置き換えと再測定) · Level 1 versus Level 2 comparison

</details>

編集注　レベル2の拡張を外した際の差と、参照元と試作の差では比較対象が異なる。[操作と画面遷移の再点検](064-panel-outlines.md#turn-456)では、まとめて測っていた表示を分けて確認した。

<a name="turn-450"></a>

## 450　梟の麻雀でツモ切りが手牌の中央から出る原因

**開発者**

> ところで、問題点を見つけた。梟のやつで、リーチ後のツモ切りが真ん中から出るように見えていた。ツモ切りはツモ牌をそのまま切るように見えないといけない。調べてみて。

**Codex の回答要旨**　立直後の最初のツモ切りで右端の發が消え、811画素左に現れた。ツモ牌の位置を測っていたのに、物理描画の処理が河の到着点から出発点を逆算していた。他家や立直前にも生じ、残る13枚も横に動いた。直前のツモ牌と打牌の最初のコマを比べる試験を提案した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Confirmed. **This is a rendering bug in the physical renderer.**

Here are two consecutive captures of the first automatic discard after riichi in 梟の麻雀.

〔Tsumogiri animation investigation〕

The 發 disappears from the right end of the hand and reappears 811 pixels to the left.

###### Cause

The game correctly identifies the drawn tile and measures its position. However, the [physical animation code](../../src/physical/flight.js) calculates the starting position backward from the destination in the river, discarding that information.

I also confirmed that this happens with opponents and before riichi.

| Renderer | Result |
|---|---|
| 梟の麻雀 | Reproduced in Chromium and WebKit |
| Base Mahjong | Correct starting position |
| Tsukikage | Correct starting position |

The other three experimental games using the physical renderer share the same faulty code.

###### Proposed invariant

- **Tsumogiri:** The animation must originate at the actual drawn tile.
- **Tedashi:** An approximate position within the concealed hand is acceptable to avoid revealing private information.
- Both rules apply to every seat, regardless of riichi.

I'd also address the remaining 13 tiles shifting sideways when the drawn tile disappears, which accentuates the unnatural movement.

The existing animation tests check clearance and drawing order but miss this starting-position discrepancy. A regression test should compare the actual drawn tile's position against the first rendered animation frame.

No game code has been changed or published.

</details>

編集注　梟の麻雀はゲームDを参考にした試作。問題が見つかったのは試作側のツモ切りだった。

<a name="turn-451"></a>

## 451　自分と他家で手出しの出発点を分ける

**開発者**

> 手出しは、自分の場合は対応する場所（それ以外にする理由を考えることは難しい）で、他家は対応する場所か、ランダムか、真ん中かが考えられる気がするな。

**Codex の回答要旨**　ツモ切りは全員がツモ位置から、自分の手出しは選んだ牌の位置から始める。他家の理牌位置を見せると手の内を推測できるため、ツモ牌を除く立ち牌から無作為に選び、再生時も同じ位置にする案を推した。実際の位置と中央も選択肢とした。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. I'd distinguish four cases.

| Discard | Animation origin |
|---|---|
| Your tsumogiri | The drawn tile |
| Your tedashi | The exact tile you selected |
| Opponent’s tsumogiri | The drawn tile |
| Opponent’s tedashi | A randomly selected concealed tile |

For an opponent’s tedashi, each approach has tradeoffs.

- **Actual position:** Most realistic, but automatic sorting could reveal unintended information about the opponent’s hand.
- **Random position:** Visually natural while preserving hidden information. The selected position should correspond to an actual standing tile.
- **Center:** Simple and predictable, but repetitive and artificial.

I recommend **random position** as the default for opponents, excluding the drawn tile. The chosen position should remain consistent during the animation and replay.

The framework could also expose all three approaches as a Level 1 setting. Some game authors might deliberately want positional information to be part of their gameplay.

Finally, I'd make continuity an invariant. The discarded tile should visibly leave its original position, and the remaining tiles should close the gap naturally. This is particularly important for your own tedashi.

</details>

<a name="turn-452"></a>

## 452　ツモ切りを直し、他家の手出しを3通りから選ぶ

**開発者**

> じゃあ、その方針で実装して。他家の手出しはデフォルトをランダムにして、レベル1で3通りから選べるようにしておいて。ツモ切りの件も含めて不変条件に加えて、テストもお願い。今回はまだ公開しないでいい。

**Codex の回答要旨**　立直後を含む全席のツモ切りをツモ牌から始め、自分の手出しは同じ牌が複数あっても選んだ位置から始めるようにした。他家の手出しは再生時に同じ位置になる無作為選択を標準とし、理牌後の実際の位置と中央もレベル1で選べる。回帰試験を追加した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented locally, including the post-riichi tsumogiri fix.

- **Tsumogiri** always starts from the drawn tile, at every seat.
- **Your tedashi** starts from the exact tile you selected, even with identical copies.
- **Opponent tedashi** supports three Level 1 settings through `table.opponentTedashi`.

| Setting | Behavior |
|---|---|
| `random` | Default. Random standing tile, reproducible on replay |
| `actual` | Actual position in the sorted hand |
| `center` | Middle of the standing hand |

Watch the owl layout in slow motion

I added the [design invariants](../mahjong-game-design.md#手出しとツモ切り), author documentation, and regression tests.

All 674 unit tests passed, along with the relevant Chromium, Firefox, and WebKit checks. The production build also passed.

**Nothing has been published.**

</details>

---

[← 前章](062-matched-play.md)　·　[会話の目次](README.md)　·　[次章 →](064-panel-outlines.md)
