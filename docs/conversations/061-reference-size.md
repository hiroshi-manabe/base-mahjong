# 第61章　基準画面での100項目と例外時の重なり

2026年12月27日（日本時間）　·　[← 前章](060-author-trials.md)　·　[会話の目次](README.md)　·　[次章 →](062-matched-play.md)

画面をいくつの寸法で開けるかを調べる前に、参照元と同じ寸法で比べることにした。灯守麻雀では卓の形やサイコロ、名札、操作部も比較対象に加えた。通常の画面で使える広さと、河や槓が長くなったときの扱いは別々に検討した。

関連資料　[基準画面の決め方](../game-viewport.md#基準画面を先に決める)・[ゲームIの卓と能力表示](../research/diagrams.md#i-power)・[例外時の指定](../game-geometry.md#通常時と例外時の扱い)・[通常時と例外時の比較](../research/level2-layout.md#通常時の寸法と例外時の重なり)

<a name="turn-430"></a>

## 430　複数の画面に合わせる前に基準画面を決める

**開発者**

> ありがとう。ところで、再現の根本的な思想のところなんだけど、複数のレイアウトに対応することよりも、まず元となるゲームでの画面サイズで、牌のレイアウトやアニメーションの位置などを含めて再現することが優先で、複数レイアウトの対応はその次だと思うんだよね。元がブラウザゲームなら別だけど。どうかな。今回は作業しないでいい。

**Codex の回答要旨**　参照元の代表的な解像度と縦横比で、静止時の配置とアニメーションの起点や軌道を先に照合する方針を提案した。別の寸法ではまず縦横の比率を保って全体を拡大縮小する。画面幅に応じて変化するブラウザーゲームでは、その変化も比較する。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. I think we’ve been giving responsive layout too much priority when evaluating the framework’s ability to reproduce a particular visual experience.

For future comparisons, I’d use the following order.

###### 1. Establish a reference layout

Choose a representative resolution and aspect ratio for each reference game. Compare the following under those conditions.

- Camera position, perspective and table geometry
- Tile dimensions, spacing, thickness and placement
- Hands, rivers, melds and walls
- Score displays, portraits and controls
- Animation origins, destinations, trajectories and timing
- Effects, transitions and visual hierarchy

Keep the artwork and branding original while evaluating these characteristics.

###### 2. Preserve the composition at other resolutions

Initially, scale the entire scene uniformly. Allow letterboxing or pillarboxing where necessary. Avoid independently repositioning individual elements.

Animations should use the same coordinate system as the static layout.

###### 3. Introduce alternative layouts where justified

Only after establishing the reference composition should we consider portrait layouts, compact controls and other responsive adaptations.

For browser games that already support variable aspect ratios, their responsive behavior itself becomes part of the reference.

###### Implications for Base Mahjong

I would distinguish three layout policies available to game authors.

| Policy | Behavior |
|---|---|
| Fixed | One logical resolution, uniformly scaled |
| Adaptive | Several independently designed layouts |
| Responsive | Continuous adjustment to available space |

Base and Tsukikage would continue to use responsive layouts. Many of our experimental games would be better evaluated using fixed layouts first.

**The framework should support all three policies without imposing responsiveness on every game.** Otherwise, we risk solving difficult layout problems that the reference game never attempted to solve, while overlooking differences in its primary visual experience.

I would adopt this principle for future framework evaluations. No changes made this time.

</details>

<a name="turn-431"></a>

## 431　6作品の基準画面を定めて牌の配置を見直す

**開発者**

> じゃあ、そのあたりを文書化して、それからまた再現をお願い。

**Codex の回答要旨**　基準画面を先に決める手順を文書化し、同じ局面で変更前後を比べ、計測結果の重ね合わせや半速再生もできるようにした。梟の麻雀では捨て牌が参照元よりなお25％小さく、河と他家の手牌の大きさ、点数表示の位置を個別に調整しにくい点が残った。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I documented the reference-first approach and revised all six playable prototypes.

**Open the comparison gallery**

You can compare the previous and revised layouts, overlay reference measurements, replay animations at half speed, and try the same saved hands without affecting your normal saves.

###### Results

| Prototype | Reference size | Main finding |
|---|---:|---|
| 入江三麻 | 1024 × 768 | Hand width and tsumo position closely match |
| 花便り麻雀 | 1200 × 675 | River perspective matches closely. Far hand remains small |
| 梟の麻雀 | 1640 × 1230 | Win button matches. Discards remain 25% smaller |
| 星峰杯 | 1144 × 582 | Hand and discard spacing closely match |
| 狐火麻雀 | 506 × 900 | Separate portrait and landscape layouts |
| 灯守麻雀 | 1280 × 720 | Score panel position and hand width closely match |

The most significant remaining framework limitation is the interdependence of river size, opponent hand size and score panel placement.

All six prototypes passed gameplay checks in Chromium and WebKit.

- [Updated design documentation](../game-viewport.md)
- Detailed findings
- Download the complete local package, 80 MB

I kept the prototypes and documentation changes local. Nothing has been published.

</details>

<a name="turn-432"></a>

## 432　牌以外も含めて画面全体の構成を比べる

**開発者**

> それにしても、かなり再現度が低い気がするな。[ゲームIの対局画面](../research/sources.md#s444) これとか、再現するとしたら、テクスチャー以外のすべてであって、例えばサイコロ・右上メニュー・テーブルの形・点数表示・アイコンの表示・手牌の枠・POW表示とかはすべてベンチマーキング対象じゃないだろうか。今回は作業しないでいい。

**Codex の回答要旨**　灯守麻雀の点数表示は中心のずれが約1画素でも、寸法は参照元の297×209に対して232×151で、面積は約56％だった。卓の外形やサイコロ、メニュー、手牌の枠、POWゲージまで列挙し、機能、見た目、設定の自由度を別々に評価する案を出した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

Yes. I think our previous evaluation was too narrowly focused on tile geometry. We should be benchmarking **the entire visual composition of the game**.

For the screenshot you linked, I would include all of the following.

| Element | What to measure |
|---|---|
| Table | Shape, perspective, borders, depth, surrounding space |
| Tiles | Dimensions, geometry, arrangement, lighting, shadows |
| Dice | Size, position, orientation, relationship to the table |
| Score display | Shape, internal layout, typography, orientation |
| Character icons | Size, framing, placement, prominence |
| Player’s hand | Frame, background, margins, relationship to the table |
| POW gauges | Shape, position, segmentation, state changes |
| Upper-right menu | Button arrangement, dimensions, visual hierarchy |
| Round information | Placement, grouping, indicators |
| Effects | Origin, destination, scale, timing, layering |

The previous comparison illustrates the problem particularly well. We reported that 灯守麻雀’s score panel center was within approximately one pixel of the reference. Yet its dimensions were **232 × 151 versus 297 × 209**. Its area was only about 56% of the reference. Describing that as a close match was misleading.

###### How I would change the evaluation

1. Inventory every visible element in the reference screenshot.
2. Measure its geometry, placement and stacking order.
3. Build an original visual study using neutral materials, placeholder illustrations and dummy text.
4. Compare the complete composition at the reference resolution.
5. Document every significant discrepancy and its cause.
6. Determine whether each limitation belongs in Level 1, Level 2, or game-specific development.
7. Consider additional screen sizes afterward.

I would also distinguish **visual similarity, functional coverage and framework flexibility** as three separate evaluation criteria.

A useful test would be whether two screenshots, with their distinctive artwork and text abstracted away, still exhibit comparable visual structure and information density.

That is a considerably more demanding benchmark than what we have been doing. It is also much more appropriate for evaluating Base Mahjong as a framework.

No changes made this time.

</details>

編集注　ゲームIの[対局画面の計測図](../research/diagrams.md#i-power)には、中央の点数表示、サイコロ、人物画、ゲージ、右上の操作部、自家の手牌欄を個別に記載した。

<a name="turn-433"></a>

## 433　自分の手牌を牌面だけで表示する設定を加える

**開発者**

> じゃあ、それでまたお願い。

**開発者**

> あと、見て気がついたんだけど、自分の牌については、前面だけの表示というオプションがあったほうがいいかもしれない。このゲームみたいに左右がくっついた表示まではやる必要があるかどうかはちょっと置いといて。

**Codex の回答要旨**　牌の間隔やタッチ範囲を保ったまま、レベル1で手牌の立体表示と牌面だけの表示を選べるようにした。灯守麻雀には台形の卓、装飾用のサイコロ、4人分の動作するPOWゲージなどを加えた。6作品の100項目中、実装45、部分対応50、対象外5とした。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I’ve updated all six playable studies, including the new **face-only hand option**.

Open the local comparison gallery

###### Player hand comparison

〔Solid and face-only player hands〕

The new Level 1 setting, `table.rendering.handView`, accepts `solid` or `face`. Tile spacing, touch targets and the drawn-tile gap remain unchanged.

Play with solid tiles · Play with face-only tiles

###### Full-screen benchmarking

〔Updated ability table〕

The updated 灯守麻雀 includes the trapezoidal table, framed hand, player-oriented scores, dice, upper-right controls and four working POW meters.

Across the six studies, I documented **100 UI observations**.

| Result | Items |
|---|---:|
| Implemented | 45 |
| Partially matched | 50 |
| Outside scope | 5 |

The principal remaining differences concern tile proportions, positioning and game-specific effects. The dice are decorative.

Chromium and WebKit checks passed, along with all 27 physical-rendering unit tests.

Comparison report · Download the complete local bundle (110 MB)

Everything remains local and unpublished.

</details>

<a name="turn-434"></a>

## 434　部分対応の50項目を実装方法で分ける

**開発者**

> ありがとう。じゃあ、今回部分対応になった50項目について、フレームワーク側の対応が必要なものと、作品側で頑張ればできるものを切り分けてみて。あと、レベル1の範囲を広げたほうがよさそうなところも。今回はまだ実装しないでいい。

**Codex の回答要旨**　共通機能や公開情報が必要な7項目、共通の配置計算が必要な10項目、内部のCSSやHTMLに依存する13項目の計30項目を拡張候補とした。操作ボタンや点数表示の設定を優先し、レベル2からも計算済みの位置や寸法を使えるようにする案を出した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I reviewed all **50 partially supported items** across the six prototypes.

Full item-by-item assessment and recommendations

##### Findings

| Category | Items |
|---|---:|
| Framework functionality or public data required | 7 |
| Shared layout calculations needed for reliable reproduction | 10 |
| Achievable by authors through internal CSS or HTML dependencies | 13 |
| Achievable through existing public Level 1 or Level 2 features | 9 |
| Insufficient evidence or differences in scope | 11 |
| **Total** | **50** |

The 13 items depending on internal implementation details are particularly important. Authors can achieve them today, but framework updates could break their work.

##### Recommended Level 1 extensions

In priority order, I would add the following.

1. **Configurable controls** — placement along any edge, button ordering, permanent versus menu-only visibility, and separate layouts for single and multiple action candidates.
2. **Configurable score panels and seat indicators** — shape, orientation, dealer markers, turn illumination, riichi sticks, portraits and nameplates.
3. **More flexible table geometry** — preferred river spacing, opponent hand dimensions, central panel position, and reserved areas for dora indicators and melds.
4. **Configurable visual indicators and settlement layouts** — unrevealed dora slots, safety markers, portraits, ranks and score changes.
5. **Additional playing controls** — automatic tsumogiri and manual hand sorting.

CPU takeover is worth supporting eventually, although I would give it lower priority.

##### Architectural recommendation

Level 2 should be able to query the positions and dimensions calculated by Level 1 and reuse the framework's existing commands. This would let authors customize individual elements without taking ownership of the entire interface.

I would also keep character-specific abilities, dialogue, challenge scoring and bespoke effects in Level 2.

Overall, **30 of the 50 items merit consideration for framework improvements**, including the 13 currently dependent on internal implementation details. Several can be resolved together through a relatively small number of shared features.

I verified the classification against all six inventories. No implementation or publication was performed.

</details>

<a name="turn-435"></a>

## 435　操作や卓上表示を拡張し、6作品で機能を再確認する

**開発者**

> じゃあ、その方針でフレームワーク側を拡張して、もう一度その6作品でどこまでできるか試してみて。限界まで「すべて」を再現する感じで。今回はまだ公開しないでいい。

**Codex の回答要旨**　点数やボタンの配置、手動理牌、自動ツモ切り、一時的なCPU代走などをレベル1に加えた。部分対応だった50項目のうち34項目が動作し、機能面では全100項目中79項目に対応した。捨て牌27枚と槓4組の場所を確保しながら牌を大きくする課題が残った。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I’ve extended the framework and rebuilt all six local prototypes. **Nothing has been published.**

Open the six-game overview · Interactive before-and-after comparison · Download the local preview ZIP

〔Six updated Mahjong prototypes〕

##### Results

Of the 50 previously partial items, **34 now have working implementations**.

| Reference | Implemented | Partial | Out of scope |
|---|---:|---:|---:|
| Game I | 19 | 1 | 1 |
| Game A | 11 | 3 | 2 |
| Game B | 12 | 1 | 1 |
| Game D | 12 | 5 | 1 |
| Game C | 13 | 3 | 0 |
| Game J | 12 | 3 | 0 |
| **Total** | **79** | **16** | **5** |

These counts measure functional coverage of the 100 benchmark items. The prototypes retain original artwork and visual identities.

##### Framework improvements

Level 1 now supports considerably more customization.

- Placement of scores, indicators, dice, dealer markers and player portraits.
- Table geometry, hand spacing and discard spacing.
- Action buttons, menus and confirmation controls.
- Manual tile arrangement, automatic tsumogiri and temporary CPU delegation.
- Rank changes, payment displays and result controls.

Level 2 also exposes additional coordinates and public game state for custom effects.

##### Remaining limitations

The most significant unresolved area is table geometry. Some reference layouts use larger tiles than we can currently accommodate while preserving space for 27 discards and four kans.

Several other items remain partial because the available reference material does not establish their exact behavior or animation timing.

The comparison viewer includes synchronized videos, adjustable overlays and playable checkpoints. Select **「前回の部分対応のみ」** to inspect the original 50 items.

Detailed reassessment · Results and limitations · [Framework documentation](../game-customization.md)

**Verification passed.** The production build, all 617 unit tests, browser layout regressions, and six playable trials passed their checks. I also unpacked and tested the standalone preview ZIP.

</details>

編集注　ここでの対応数は機能を使えた項目の数。後の[点数表示の輪郭の検討](064-panel-outlines.md#turn-455)では、実装の有無と形の一致を分けて評価した。

<a name="turn-436"></a>

## 436　長い河と大明槓4組をどこに収めるか

**開発者**

> ありがとう。じゃあ、残りの16項目について、フレームワーク側でさらに対応したほうがいいものがあるか検討してみて。特に、河の27枚とか大明槓4組とかは元のゲームでも起こりうるわけだから、どこでスペースを稼いでるのかが気になるな。今回はまだ実装しないでいい。

**Codex の回答要旨**　四人打ちで1人の打牌は最大27枚、鳴かれた牌を除くと24枚で、槓4組がある場合はそれぞれ26枚、23枚までと確認した。ゲームAのHTML5版の牌譜再生では長い河の末尾が隣の手牌に隠れ、大明槓は加槓と同じ積み方だった。梟の麻雀では牌幅を1画素増やすと槓が二段になり、河まで縮む例を示し、手牌、副露、河の配置を一緒に選ぶ案を出した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I’d extend the framework further, particularly the table layout engine. Of the 16 remaining items, I think six justify further framework work, one is worth a small optional extension, and the remaining nine can be handled by individual games or deferred.

The most interesting finding is that **other games gain space partly by relaxing constraints that Base Mahjong deliberately maintains.** We also have some opportunities to recover space without relaxing those constraints.

##### 1. Where other games find space

###### Long rivers

There is an important distinction between the number of discards made and the number physically remaining in a river.

| Four-player mahjong | Maximum per player |
|---|---:|
| Discard history, including claimed tiles | 27 |
| River with claimed tiles removed | 24 |
| Discard history with four kans made | 26 |
| River with claimed tiles removed and four kans made | 23 |

The first two limits are already documented in the [design guide](../mahjong-game-design.md). I extended the analysis for kans and verified that the latter two counts are achievable using the actual rules engine.

In particular, I constructed two legal hands in which one player made four direct open kans and reached 26 total discards or 23 visible discards, respectively.

So although 27 discards and four kans cannot occur together, **that distinction saves only one tile**. We still need to accommodate extremely long rivers alongside four kans.

The previous [Game A replay investigation](../research/long-rivers-and-walls.md) provides particularly useful evidence.

| Situation | Game A HTML5 behavior |
|---|---|
| 27 discards | Twelve were claimed, leaving a 6+6+3 river. |
| 24 visible discards | The third row extended to twelve tiles. |
| Final tile of that 24-tile river | Approximately 25 of its 40 pixels were hidden behind the neighboring hand. |

That last observation is significant. Game A's HTML5 replay renderer tolerates some overlap in exceptional circumstances.

[Game C footage at 9:45](../research/sources.md#s465) also shows a third row extending beyond six tiles. I couldn't establish how it handles the absolute maximum.

###### Four direct open kans

Game A has another substantial advantage here.

In its HTML5 renderer, a direct open kan uses the same stacked sideways arrangement as an added kan. This saves one tile's width per group.

Our previous [mobile measurements](../research/mobile-kan.md) quantify the difference.

| At 375 × 515 | Required width |
|---|---:|
| Four conventional direct kans and two hand tiles | 370 px |
| Game A's stacked arrangement | 294 px |
| Space saved | **76 px** |

Game A also repositions previously placed melds as additional melds are formed. In the desktop replay experiment, the first group's horizontal position moved from 530 to 572 px.

Both choices give its layout considerably more freedom.

Other examples include the following.

- [Game B](../research/sources.md#s116) uses smaller player melds than selectable hand tiles in this four-kan example.
- [Game C (1:50)](../research/sources.md#s467) appears to fit four mixed kans in one row in three-player mahjong.
- [Game U's version history](../research/sources.md#s193) explicitly records fixes for open kans obscuring neighboring melds and multiple kans obscuring drawn tiles.

The last example suggests that even commercial-style implementations sometimes encounter these boundary cases.

I would retain our existing requirements for distinguishable kans, stationary melds and unobscured tile faces. They are valuable properties for a reference implementation.

##### 2. Where Base Mahjong is wasting space

I ran additional layout experiments in memory using the current prototypes. No source files were changed.

###### 梟の麻雀 — the Game D study

This was the most revealing experiment.

At the reference resolution of 1640 × 1230, the current prototype falls short of the target opponent-hand and river sizes.

| Configuration | Opposite hand pitch | River pitch |
|---|---:|---:|
| Reference, approximate | 69 px | 75 px |
| Current prototype | 61.5 px | 71.0 px |
| Release unused portrait space | 62.0 px | 72.1 px |
| Also move the score display down 26 px | 61.8 px | **75.4 px** |

The prototype visually hides the permanent opponent portraits, but its layout calculation still reserves space for them under its current settings.

Releasing that reservation reduces the side inset from 190 to 124 px. Together with the small score-display adjustment, that is enough to reach the reference river spacing in this experiment. The opponent hand still needs further work.

I also found a discontinuity in the kan reservation calculation.

| Requested opposite rack span | Opposite hand pitch | River pitch |
|---|---:|---:|
| 1,100 px | 61.5 px | 71.0 px |
| 1,140 px | 61.0 px | 69.9 px |
| 1,150 px | 57.6 px | 57.7 px |

Increasing the available space actually made everything smaller.

The reason is in [the rack planner](../../src/river-layout.js). Increasing the nominal tile width from 68 to 69 px pushes both side racks across the threshold for two-tier kans.

- At 68 px, four inline kans require approximately 1,387 px.
- At 69 px, they require approximately 1,405 px.
- The available space is approximately 1,395 px.

A shortage of just 10 px causes the layout to reserve an entire additional tier on both sides.

The current algorithm chooses the largest feasible rack tile first and subsequently fits the rivers around that choice. This is a good candidate for improvement.

###### 入江三麻 — the Game A study

I also tested the four-player diagnostic version at 1024 × 768, matching the Windows reference.

| Nominal opponent tile width | Projected opposite hand pitch | River pitch |
|---|---:|---:|
| 27 px, current | 23.2 px | 37.1 px |
| 29 px | 25.0 px | 37.1 px |
| 31 px | 26.8 px | 35.9 px |
| 33 px | 28.5 px | 35.9 px |
| 35 px | 30.3 px | 34.8 px |

The reference's opposite hand pitch is approximately 32 px.

Part of the current discrepancy comes from a 27 px limit in the prototype's own CSS. Part also comes from how the framework interprets requested rack dimensions when a physical wall is present.

There is room for substantial improvement here, although the larger configurations still require collision testing.

The [Game A Windows footage](../research/sources.md#s172) also shows how tightly it packs the table. Our earlier measurements found approximately 3 px between the opposite hand and wall, and 22 px between the near wall and the player's hand. Some controls occupy part of the wall's visual area.

We should distinguish the Windows renderer from the HTML5 renderer. The extreme-hand replay findings do not establish how the Windows version handles those same hands.

###### 灯守麻雀 — the Game I study

Looking again at the [official Switch screenshot](../research/sources.md#s444), the side hands lean approximately 12° from vertical, compared with roughly 9° in our prototype.

The original also allows its upper-left information panel to cover part of the opposite player's meld area.

I think we can improve the angle and rack placement through framework controls. I would preserve our stronger visibility requirements.

##### 3. Framework extensions I recommend

###### A. Joint optimization of hands, melds and rivers

**Highest priority.**

Instead of committing to the largest possible opponent tile before calculating the rest of the table, evaluate several complete layouts.

For each candidate, calculate:

- Opponent tile size.
- Inline versus two-tier kan arrangements.
- River tile size and continuation positions.
- Wall clearance.
- Score display position.
- Permanent HUD reservations.

Then select the best overall result according to the game's preferences.

This would address the Game D prototype's 68-to-69 px discontinuity directly.

The chosen layout would still be fixed before play begins. No existing discard or meld would move as the hand progresses.

###### B. More precise reservations for exceptional hands

The current layout is deliberately conservative. We can improve it without giving up support for extreme cases.

For example, a second-tier kan occupies a particular portion of a rack. Reserving its maximum depth along the entire rack wastes space elsewhere.

Similarly, a 27-discard river does not require all four players to have 27 discards simultaneously. Across a normal four-player hand, the combined discard history cannot exceed 86 tiles, and the combined visible rivers cannot exceed 70 when claimed tiles are removed.

I would investigate:

- Reserving the actual projected footprint of possible second-tier kans.
- Reserving several permitted shapes for the final river continuation.
- Accounting for mutually exclusive arrangements where the exclusion can be proven from the rules.
- Keeping the existing extreme synthetic tests as additional stress tests.

This should be done using geometry calculated in advance, with no rearrangement during play.

###### C. Separate requested appearance from physical constraints

Level 1 should let an author specify preferred **visible** dimensions and layout priorities.

For example, an author might request:

| Property | Preference |
|---|---|
| Opposite hand pitch | 32 px |
| River pitch | 38 px |
| Hand-size priority | High |
| River-size priority | High |
| Score display vertical movement | ±16 px |
| Side portrait reservation | None |
| Kan placement | Prefer inline |

The framework would determine what is physically feasible.

It should also provide a diagnostic report explaining which constraint prevented each target from being achieved. The hidden portrait reservation and trial-specific CSS limit are good examples of problems that are unnecessarily difficult to diagnose today.

###### D. Additional rack and camera controls

Allow authors to adjust rack span and placement within a consistent perspective projection, including separate three-player and four-player preferences.

I would avoid allowing arbitrary independent perspective angles for every element. That would reintroduce the inconsistency between angled hands and flat rivers that we previously worked to eliminate.

###### E. Tenpai auto-play

This is the most compelling non-layout extension.

[Game C's official documentation](../research/sources.md#s004) confirms that its Auto function becomes available in tenpai, can automatically activate upon riichi, and temporarily suspends when a concealed or added kan is possible.

That is a useful reusable behavior distinct from our existing CPU takeover, automatic winning and call suppression controls.

I'd support it as an optional Level 1 capability.

##### 4. Disposition of all 16 remaining items

| ID | Item | Recommendation |
|---|---|---|
| S04 | 灯守 — opponent hand geometry | **Extend framework** |
| I07 | 入江 — opponent hand size and wall clearance | **Extend framework** |
| I09 | 入江 — river projection | **Extend calibration and diagnostics** |
| I11 | 入江 — online table information | Game-specific or out of scope |
| P04 | 花便り — ranked table category | Game-specific |
| R04 | 梟 — opponent hand size | **Extend framework** |
| R08 | 梟 — 開 button | Verify original behavior first |
| R12 | 梟 — river size | **Extend framework** |
| R14 | 梟 — 敵 button | Verify original behavior first |
| R17 | 梟 — announcement timing | Existing controls are sufficient pending better footage |
| L06 | 星峰杯 — unidentified markers | Verify original meaning first |
| L08 | 星峰杯 — ranks and seat information | Game-specific |
| L12 | 星峰杯 — Auto behavior | **Extend framework** |
| K08 | 狐火 — score visibility | Defer until the original interaction is established |
| K10 | 狐火 — blue discard highlighting | Optional Level 1 preference |
| K14 | 狐火 — meld placement | Existing framework is sufficient |

One correction to my previous assessment concerns K14. Comparing the [portrait](../research/sources.md#s445) and [landscape](../research/sources.md#s446) screenshots of Game J, the four tiles beside the river are the player's discards. Both melds are beside the player's hand. I would withdraw the earlier suggestion of a separate meld area.

The blue highlights also appear consistent with claimed discards, although I cannot confirm the exact condition from those screenshots alone. We already have most of the necessary functionality.

##### 5. Recommended next step

I would tackle these in the following order.

1. **Layout diagnostics** so we can identify exactly where space is lost.
2. **Joint rack and river optimization**, including precise kan and continuation reservations.
3. **Additional projected-size and camera preferences** for Level 1.
4. **Repeat the six-game comparison**, particularly the Game A and Game D studies.
5. Add tenpai auto-play and the optional claimed-discard preference.

I wouldn't relax the 27-discard requirement, conventional kan representation, or stationary tile positions at this stage. The experiments suggest that we still have meaningful room for improvement within those constraints.

No implementation or publication was performed.

</details>

<a name="turn-437"></a>

## 437　例外時の牌の重なりを作品ごとに選べるようにする

**開発者**

> だいたいそれでいいと思う。ただ、作者には、例外的な状況で牌の重なりを生じさせるようなレイアウトを明示的に選ぶ自由があったほうがいいと思う。

**Codex の回答要旨**　常に全牌を見せる方式、長い河などで重なりを許す方式、作品独自の方式を提案した。例外は作者が枚数や組数の境目、重ねてよい相手、描画順を明示する。配置済みの牌は原則動かさず、意図した重なりと予期しない衝突を診断で区別する。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. This is an important distinction between **the design principles of Base Mahjong as a game and the capabilities of Base Mahjong as a framework.**

I would introduce three layout policies at Level 1.

| Policy | Behavior |
|---|---|
| `strict` | Guarantee full visibility of every tile, including 27 discards and four direct kans. Default for Base Mahjong and 月影. |
| `overflow` | Optimize for ordinary play and permit explicitly configured overlap in exceptional situations. |
| `custom` | Allow Level 2 to provide its own placement and visibility rules. |

For `overflow`, authors could independently configure:

- How many discards per player are guaranteed unobstructed visibility.
- How many inline kans are guaranteed to fit.
- Which elements may overlap and their drawing order.
- Whether to prioritize tile size, composition or clearance.

For example, a game could guarantee 18 unobstructed discards, extend the third row toward the neighboring hand thereafter, and allow that hand to cover part of an exceptionally long river.

I'd retain three framework-level requirements even in this mode:

- Overlap must be explicitly authorized.
- Previously placed tiles must remain stationary unless the author separately opts into repositioning.
- Layout diagnostics must distinguish intentional overlap from unexpected collisions.

The discard viewer could also provide a way to inspect obscured tiles.

This changes how we should document our invariants. Some belong to the underlying mahjong rules, some to the framework's default behavior, and others to the individual game's design policy.

I would incorporate that distinction into the proposed framework expansion. No implementation yet.

</details>

<a name="turn-438"></a>

## 438　6作品で重なりの例外を指定して配置を比べる

**開発者**

> じゃあ、その方針でフレームワークを拡張して、もう一度その6作品でどこまで再現できるか試してみて。ベースと月影はこれまで通り重なりなしで。今回はまだ公開しないでいい。

**Codex の回答要旨**　重なりを許す牌と相手、描画順や配置の優先度を指定できるようにし、ベースと月影では重なりを認めない設定を維持した。6作品を再検証し、梟の麻雀の河で隣り合う牌の中心間隔は71.0画素から75.4画素になったが、対面の手牌の間隔は目標約69画素に対し61.7画素だった。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Implemented the framework extensions and retested all six studies locally. **Base and 月影 retain strict, overlap-free layouts.** Nothing has been published.

###### Preview

- Six-game comparison gallery — 25 matched before-and-after scenes
- Exceptional layouts with 27 discards and four kans
- Detailed assessment of the 16 remaining items
- Download the playable comparison package

〔Six experimental tables〕

###### Main findings

| Reference study | Before | After |
|---|---:|---:|
| Game D — discard spacing | 71.0 px | 75.4 px |
| Game A — opposite hand spacing on the four-player table | 23.2 px | 31.3 px |
| Game I — side-hand angle | 9.4° | 11.5° |

Authors can now explicitly specify which exceptional tiles may overlap, their permitted counterparts and their drawing order. They can also customize layout priorities through Level 1 settings or a Level 2 JavaScript function.

The remaining differences are documented, including Game D’s opposite hand, which still measures 61.7 px against a target of approximately 69 px.

**Verification passed** across 636 unit tests, the production build, browser layout regressions and 44 exceptional-layout scenarios per browser in Chromium and WebKit. The six playable studies also passed their interaction checks.

[Framework documentation](../game-geometry.md)

</details>

---

[← 前章](060-author-trials.md)　·　[会話の目次](README.md)　·　[次章 →](062-matched-play.md)
