# 第64章　灯守麻雀のパネルの四隅と、移動する立直ボタン

2026年12月28日（日本時間）　·　[← 前章](063-discard-origin.md)　·　[会話の目次](README.md)　·　[次章 →](065-screen-flow.md)

点数表示の中心と幅、高さを比べるだけでは、卓の傾きに合わない四隅を見逃した。名札やゲージを一つずつ測り直し、ほかの試作も操作の前後を含めて調べた。待ちの情報をどこまで見せるかについても、設定とJavaScriptの両方で変更できるようにした。

関連資料　[ゲームIの計測図](../research/diagrams.md#i-power)・[四隅の計測](../research/level2-layout.md#中央計器と名札の四隅)・[5作品の再点検](../research/level2-layout.md#五つの試作の輪郭と画面遷移の再点検)・[待ち牌表示](../game-wait-panel.md)

<a name="turn-453"></a>

## 453　灯守麻雀の点数表示や名札が卓の傾きに合わない

**開発者**

> ところで、灯守麻雀だけど、パネル？ のジオメトリがベンチマーク元と違うよね。不自然な形になってる。

**Codex の回答要旨**　中央の点数表示は作品側で遠近補正が無効になり、各席の名札とPOWゲージも平面上の回転だけでは参照元の形にならなかった。画面に固定する操作部と分けて牌と同じ視点で卓面に投影し、中心に加えて四隅と辺の傾きも比べる案を出した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Yes. I checked both the central score panel and the player panels against the [original reference](../research/sources.md#s444).

〔Panel geometry comparison〕

The underlying problem is that the reference treats these panels as objects lying on the table. 灯守麻雀 treats them as flat UI elements superimposed on it.

- **Central panel** — The current skin disables the existing perspective correction.
- **Player panels** — The framework supports rotation, but rotation alone cannot reproduce perspective projection.
- **POW gauges** — These inherit the same geometric discrepancy.

I think Level 1 should support **table-plane projection for UI components**, using the same camera as the tiles. Screen-fixed controls should remain independently configurable.

Our previous evaluation also placed too much emphasis on center coordinates. We should compare all four corners and edge orientations as well.

No implementation changes yet.

</details>

編集注　ゲームIの[卓上の計器と4席の名札](../research/diagrams.md#i-power)を参照。[四隅と輪郭の再測定](../research/level2-layout.md#中央計器と名札の四隅)には修正前後の差を記載した。

<a name="turn-454"></a>

## 454　点数表示と各席の名札を卓面に投影する

**開発者**

> じゃあ、その方針でフレームワークのレベル1の範囲を拡張して、灯守麻雀に適用して、もう一度ベンチマーク元と比較してみて。今回はまだ公開しないでいい。

**Codex の回答要旨**　レベル1で中央と各席の投影を個別に選べるようにした。灯守麻雀の1280×720で参照元の推定輪郭と比べると、点数表示の四隅の平均誤差は12.7画素から1.4画素に減り、輪郭の重なりは88.6％から99.1％に増えた。左のPOWゲージはなお約6画素短かった。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Implemented the Level 1 extension and applied it to 灯守麻雀. Everything remains local.

**Interactive comparison** · Play the same hand · [Original benchmark](../research/sources.md#s444)

〔Panel comparison〕

###### Results

Measured at 1280 × 720 against the estimated reference outlines.

| Measurement | Reference | Before | After |
|---|---:|---:|---:|
| Score panel top width | 279 px | 296 px | 278.4 px |
| Score panel bottom width | 308 px | 296 px | 309.6 px |
| Mean corner error | — | 12.7 px | 1.4 px |
| Left panel tilt | −8° | −12° | −7.7° |
| Right panel tilt | +8° | +12° | +7.9° |

The score panel's outline overlap improved from **88.6% to 99.1%**. The side panels improved substantially too, although the left POW gauge remains approximately 6 px shorter than the reference.

###### Framework changes

Level 1 authors can now independently project the central score panel and each player's nameplate onto the table plane. Portraits, names and gauges follow the same projection. Existing games retain their previous defaults.

I also verified that removing 灯守麻雀's custom table JavaScript produces **zero positional difference** across the measured elements in both Chromium and WebKit.

All 677 unit tests passed, along with browser layout and interaction tests. WebKit uses a separate clipping technique to preserve the trapezoidal frame.

[Updated author documentation](../game-table-display.md) · Detailed measurements

Nothing has been published.

</details>

<a name="turn-455"></a>

## 455　点数表示の輪郭の違いを見落とした理由

**開発者**

> それにしても、元の画像の要素をシルエット化やワイヤーフレーム化したら違いにすぐ気がつくところだと思うんだけど、どうして人間チェックまで漏れてたんだろうな。

**Codex の回答要旨**　参照元の上辺279画素、下辺308画素に対し、試作は上下とも296画素だった。実際に描かれた面の代わりに外枠を測り、中心のずれがわずか3画素だったことを重視していた。機能への対応やビルド間の一致と、参照元に対する形や内部配置の一致を区別する必要があった。

<details>
<summary>Codex の返信原文（英語）</summary>

Looking back at the actual comparison scripts, I think this was a failure in **how I evaluated the results**.

The discrepancy was already present in the silhouette data.

| Score panel | Reference | Previous implementation |
|---|---:|---:|
| Top width | 279 px | 296 px |
| Bottom width | 308 px | 296 px |
| Center X | 640 px | 640 px |
| Center Y | 307 px | 310 px |

Three things went wrong.

- **I emphasized position over shape.** The center was only 3 px off, which obscured the substantial difference in geometry.
- **I measured the containing rectangle.** The previous script measured `.compass`, rather than the actual painted surface, `.compass-face`.
- **I conflated feature support with visual fidelity.** The earlier review marked the central panel as supported because the framework could display its frame, recess and turn indicator. The accompanying notes actually acknowledged the remaining shape discrepancy.

The automated checks also primarily verified consistency between different builds of Base Mahjong itself.

For future comparisons, I would require each significant element to be evaluated independently on:

1. Position and dimensions.
2. Corner coordinates and edge angles.
3. Silhouette overlap and contour differences.
4. Internal arrangement.
5. Actual rendered appearance at native resolution.

Any substantial discrepancy should remain explicitly unresolved until corrected or accepted as a deliberate deviation.

The silhouette approach itself was sound. I had the evidence and failed to use it rigorously enough.

</details>

<a name="turn-456"></a>

## 456　5作品の操作経路と画面の切り替わりを再点検する

**開発者**

> 〔…〕改めてその方針で5作品について、ほかにも見落としているところがないか確認してみて。対局画面以外の遷移とかも含めて。

**Codex の回答要旨**　9場面104項目を再点検し、花便り麻雀の人物画2点が互いに逆方向に約30画素ずれる例や、星峰杯でポインターを近づけると立直ボタンが動く現象を見つけた。全作でモードを開くと見出しだけの画面が、保存して退出すると共通の卓が一瞬見えた。参照元との正確な時間差は未確認。

<details>
<summary>Codex の返信原文（英語）　·　抜粋　·　ローカル資料は未収録</summary>

[…] I re-audited all five prototypes, including their menus, transitions, and results screens.

**Open the interactive comparison report**

The report covers nine gameplay scenes and 104 component comparisons, with enlarged silhouettes and overlays.

##### Previously overlooked issues

| Prototype | Findings |
|---|---|
| 灯守麻雀 | The corrected score panel matches closely, but portrait dimensions, orientation, and some controls still differ. |
| 花便り麻雀 | Two portraits were displaced by approximately 30 px in opposite directions. The previous measurement combined them, concealing both errors. |
| 星峰杯 | The riichi button moves away from the pointer. Only 1 px of the tournament Start button is initially visible. |
| 梟の麻雀 | The player's 13-tile hand starts approximately 70 px farther right than the reference. |
| 狐火麻雀 | The dora indicators and opposite player's tiles are substantially shorter than the reference. |

The riichi issue is particularly significant. The red circle below marks the same intended click position.

〔Riichi button moving away from the pointer〕

##### Transitions and other screens

I found two issues common to **all five prototypes**.

- Opening a mode briefly displays an empty screen with only the header.
- Saving and leaving a match briefly exposes the underlying common table layout.

Four prototypes also move the remaining 13 tiles after tsumogiri, by 19.5–62.5 px.

The character-selection and settlement screens still rely heavily on shared layouts. Their visual differences from the references are greater than the gameplay comparisons previously suggested.

Results and settlement comparison · Reference research

[…]

Chromium and WebKit checks passed for the comparison viewer. All ten save-and-resume checks restored the sampled geometry correctly. Exact transition timing against the original games remains unverified.

I also updated the [design guide](../mahjong-game-design.md) and [research notes](../research/level2-layout.md).

**No game implementation changes or publication were made in this pass.**

</details>

編集注　具体的な再現条件は[五つの試作の輪郭と画面遷移の再点検](../research/level2-layout.md#五つの試作の輪郭と画面遷移の再点検)、修正は[待ち表示と操作部の変更](064-panel-outlines.md#turn-458)を参照。

<a name="turn-457"></a>

## 457　聴牌候補や待ち牌の表示をどこまで選べるか

**開発者**

> ところで、どれを切ったらどういうテンパイみたいなやつも、カスタマイズしたり、表示しないようにしたりできるようになってる？

**Codex の回答要旨**　利用者は打牌のヒントや待ち牌、点数を設定で隠せた。作者は表示位置や外観を変えられるが、残り枚数だけを省いたり、立直時に限って表示したりする専用の設定がなかった。項目と表示条件はレベル1、表示内容の差し替えはレベル2に加える案を出した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, partially. There are currently three levels of control.

###### Player settings

| Setting | Effect |
|---|---|
| 向聴数・待ち牌を表示 | Disables discard hints, wait previews and shanten information. |
| 待ち牌ごとの点数を表示 | Hides ron and tsumo scores while retaining waits and remaining tile counts. |
| 聴牌候補 | Hides only the candidate markers, where the game provides this control. |

###### Level 1 customization

Game authors can already customize:

- Panel position, spacing and compactness.
- Placement relative to the selected tile.
- Areas to avoid overlapping.
- Appearance through the public `preview`, `waits` and `choice:preview` CSS parts.

They can also visually hide these elements entirely.

[Wait panel documentation](../game-wait-panel.md) · [Customizable UI parts](../game-table-parts.md)

###### What's missing

There is no dedicated game-level configuration for controlling the information itself. For example, an author cannot declaratively specify:

- Always disable the preview.
- Show waits only when declaring riichi.
- Show remaining counts without scores by default.
- Show scores but omit remaining counts.
- Replace the contents with a custom presentation.

I think this deserves a Level 1 extension, with independent settings for **candidate markers, waits, remaining counts, scores, and display conditions**, plus a Level 2 hook for completely custom presentations.

The existing 17 related unit tests passed. I haven't changed the implementation.

</details>

<a name="turn-458"></a>

## 458　待ち牌表示を拡張し、5作品の操作と遷移を直す

**開発者**

> じゃあ、その方針でレベル1とレベル2の両方に対応して。あと、さっきの5作品の再点検で見つかった問題にもあわせて対応しておいて。今回はまだ公開しないでいい。

**Codex の回答要旨**　レベル1で聴牌候補、打牌後と現在の待ち、残り枚数、点数、立直時だけの表示を選べるようにした。レベル2の独自描画が失敗すると標準表示に戻る。立直ボタンの移動や遷移時のちらつきなども直し、104項目中67項目が改善、33項目は不変、4項目は差が広がった。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented both customization levels and addressed the issues found in all five prototypes. Everything remains local.

**Open the interactive review**

###### Tenpai previews

- **Level 1** — Independently configure candidate markers, discard previews, current waits, remaining counts, scores and riichi-only display.
- **Level 2** — Replace the preview with custom JavaScript, with automatic fallback if rendering fails.

[Author documentation](../game-wait-panel.md)

###### Five-prototype review

Fixed the moving riichi button, clipped tournament controls, transition flashes and portrait positioning. Adjusted tile layouts, indicators and settlement screens.

Of 104 measured component comparisons, 67 improved, 33 remained unchanged and four declined. The report documents those tradeoffs. Some dimensional differences remain, particularly in 狐火麻雀, to preserve consistent tile proportions.

###### Verification

- All 680 unit tests passed.
- Chromium and WebKit passed the preview and layout checks.
- All ten save-and-resume comparisons preserved the measured positions.
- The production build passed.

**Nothing was published or committed.**

</details>

---

[← 前章](063-discard-origin.md)　·　[会話の目次](README.md)　·　[次章 →](065-screen-flow.md)
