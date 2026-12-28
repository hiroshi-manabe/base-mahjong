# 第49章　設定で作る作品と、演出だけを取り替える拡張

2026年12月23日（日本時間）　·　[← 前章](048-customization.md)　·　[会話の目次](README.md)　·　[次章 →](050-wall-budget.md)

設定と素材で作品を作る範囲をレベル1、必要な部分だけJavaScriptを書く範囲をレベル2と呼ぶ。役満演出を一つ外しても同じ局に戻れるか試した。ところが碧岸麻雀と雷閃麻雀を実際に対局できるようにしても、参照した2作品とは卓の見え方に差があった。何を比べれば作者に必要な自由度が分かるか、測り方から見直した。

関連資料　[第0〜7段階の実装計画](../game-customization-plan.md)・[作品の定義](../game-customization.md)・[拡張の呼び出し方](../game-extension-api.md)・[視点、解像度、向き](../game-viewport.md)・[最初の試作](../research/game-customization.md)

<a name="turn-346"></a>

## 346　試作5作品をもとに拡張の設計と実装順を決める

**開発者**

> じゃあ、その方針で、まずは設計を文書にまとめて、具体的な実装計画を立ててみて。今回はまだ公開しないでいい。

**Codex の回答要旨**　一つの作品でレベル1の静的な設定とレベル2のJavaScriptを併用できる設計を文書にまとめた。ベースと月影を移す前に、設定だけで作る第3の作品と、役満演出だけを着脱する例で設計を確かめる。実装と公開はまだ行っていない。

<details>
<summary>Codex の返信原文（英語）　·　抜粋</summary>

I’ve written the design and implementation plan in Japanese, based on our discussions and the five playable prototypes.

- [Framework design](../game-customization.md)
- [Detailed implementation plan](../game-customization-plan.md)
- [Findings from the five prototypes](../research/game-customization.md)

##### Core design

**Level 1 and Level 2 coexist seamlessly within each game.** There is no mode switch or migration requirement.

| Level | Capabilities |
|---|---|
| Level 1 | Static configuration, artwork, image-based interfaces, characters, music, table layouts and presentation |
| Level 2 | Optional JavaScript that observes events, augments effects or replaces individual components |
| Independent development | Reuse the repository’s engine, rendering techniques, tests and documentation |

Both Base and Tsukikage must eventually work entirely within Level 1.

##### Implementation roadmap

| Phase | Objective |
|---|---|
| 0 | Establish regression tests and compatibility baselines |
| 1 | Unify game registration, identification and storage |
| 2 | Build a minimal third game using configuration alone |
| 3 | Add and remove a single custom yakuman effect |
| 4 | Implement declarative screens and asset configuration |
| 5 | Migrate Base and Tsukikage to Level 1 |
| 6 | Expand table layouts, investigate visible walls and tile disclosure |
| 7 | Validate component replacement and revisit all five prototypes |

I recommend proving phases 2 and 3 before migrating either existing game. That gives us an early opportunity to correct the architecture.

Each phase includes specific implementation targets, acceptance tests and rollback considerations.

[…]

**Verification:** All 259 unit tests passed. […]

No framework implementation has started. Nothing has been published.

</details>

<a name="turn-347"></a>

## 347　レベル1と2を実装し、試作5作品で対局する

**開発者**

> 君は能力があり、7まで一気にいけるんじゃないかと思う。やってみて。途中で問題があったり、根本的なところで決断が必要なところがあったりしたら止まって。

**Codex の回答要旨**　第0段階から第7段階までをローカルで実装した。ベースと月影はレベル1だけで動き、試作5作品でも対局を終えて成績を記録できた。役満演出の着脱で保存局や点数は変わらない。終局後の牌の開示は見送り、画面全体の自由な置き換えは対象外とした。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented **phases 0–7** locally. No fundamental design decision required stopping.

- **Level 1** supports static game definitions, image-based titles, characters, dialogue, music, themes, table layouts, and optional wall indicators.
- **Level 2** adds JavaScript extensions for discard commentary, table controls, riichi, yakuman effects, and statistics.
- **Base and Tsukikage** now run entirely as Level 1 games.
- All five experimental games completed actual matches and recorded their results.

###### Local preview

Open the experimental game catalogue

The catalogue contains ten games, including the five experimental designs. The production build still contains only Base and Tsukikage.

###### Verification

All 290 unit tests passed, along with the browser and layout suites across Chromium, WebKit, and Firefox.

I also verified that adding and removing a yakuman extension preserves the same saved hand, scores, and match records.

The optional post-game disclosure feature remains deferred. The wall indicator uses public draw counts. Arbitrary full-screen replacement is outside the current extension API.

[Author guide](../game-customization.md) · [Extension API](../game-extension-api.md) · [Implementation results](../game-customization-plan.md)

**Nothing has been published.**

</details>

<a name="turn-348"></a>

## 348　碧岸の四辺の山と雷閃の和了演出を試す

**開発者**

> じゃあ、試しに、2つぐらい、メジャーなゲームをレベル2で実装できるか試してみて。ローカルで、絵とかは抽象的な図形しテキストもダミーとかでもいいけど、演出とかの本質は保ったままで。ひとつは山牌のあるやつがいい。

**Codex の回答要旨**　ゲームAを参考に碧岸麻雀で四辺の山とドラ表示牌を、ゲームCを参考に雷閃麻雀で文字実況や和了牌に落ちる稲妻を試作した。卓上の描画領域を確保し、公開情報から分かる山の減り方や和了牌の座標を拡張側に渡した。開門位置は仮に固定した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Both prototypes are playable locally, with original artwork and effects inspired by the reference games.

**Open the interactive comparison**

| Prototype | Reference | Features |
|---|---|---|
| **碧岸麻雀** | [Game A](../research/sources.md#s151) | Four physical tile walls, visible dora indicators, restrained riichi presentation, score differences |
| **雷閃麻雀** | [Game C](../research/sources.md#s398) | Character cut-ins, live text commentary, lightning targeting the winning discard, mechanical tsumo effect, yakuman animation |

###### Same hand, different riichi presentations

**碧岸麻雀**

〔Slate riichi〕

**雷閃麻雀**

〔Voltage riichi〕

You can also try Ron, Tsumo, and Yakuman directly.

###### Framework findings

The existing Level 2 API handled most presentation differences. Three additional capabilities proved useful.

- Persistent drawing layers with reserved table space.
- Public information about wall depletion and replacement draws.
- Exact winning-tile coordinates and effect timing.

I implemented these as an experimental `table.stage` extension. The **卓上拡張** switch lets you compare both configurations.

The wall uses a fixed symbolic break. Commentary is text-only. Neither prototype reproduces the reference game's assets.

All 291 unit tests passed, along with Chromium and WebKit prototype tests. The ordinary release build excludes both experiments.

**Everything remains local and unpublished.**

</details>

編集注　碧岸麻雀はゲームA、雷閃麻雀はゲームCを比較対象とした。[立直の文字と河の位置](../research/diagrams.md#a-detail-10)と[ロンの対象牌と演出](../research/diagrams.md#c-detail-06)を計測図で確認できる。

<a name="turn-349"></a>

## 349　試作と参照画面の違いを場面ごとに調べる提案

**開発者**

> どうだろう。リファレンス元のゲームとそんなに画面が一致していない気がするな。どのレベルのサポートが必要かを調べるためには、例えば画像をシルエットとかにしたうえで、元のゲームとの一致を目指すとかしたほうがいい気がする。君の考えはどうかな。

**Codex の回答要旨**　碧岸では卓の形や視点、雷閃ではベース由来の画面構成が参照作と異なる。人物などをシルエットに置き換え、画面の重ね合わせや動画の同期で差を調べる案を示した。各差を設定、既存の拡張、共通機能の追加、独自実装に分ける。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I agree with your assessment. The previous experiment demonstrated that Level 2 can produce two visually distinct games, but it didn't adequately test the limits of the framework.

For example, the Game A-inspired prototype still has a substantially different table geometry, camera angle, score display and interface layout. The Game C-inspired prototype also retains much of Base Mahjong's presentation structure.

I'd propose a more rigorous comparison.

###### 1. Establish reference measurements

Collect screenshots and videos of several representative scenes from each game.

- Ordinary gameplay
- Riichi declaration
- Calls and kan
- Ron and tsumo
- Yakuman
- Exhaustive draw
- Point settlement
- Final standings

###### 2. Abstract the visual assets

Use silhouettes, geometric substitutes, dummy text and our existing tile artwork. Measure the reference's composition, proportions, visual hierarchy and animation timing. We can study these closely while keeping the resulting game design original.

###### 3. Evaluate each difference

| Classification | Meaning |
|---|---|
| Level 1 | Achievable through static configuration |
| Level 2 | Achievable through existing JavaScript extensions |
| Framework extension | Requires a reasonably general new capability |
| Independent implementation | Requires changes beyond the framework's intended scope |

###### 4. Compare actual rendered results

Use side-by-side screenshots, geometric overlays and synchronized animation comparisons. Account for significant discrepancies individually.

I'd also avoid extending the framework immediately whenever we encounter a limitation. First record the limitation, then determine whether the proposed capability would benefit multiple independent works.

**My recommendation is to revisit Game A and Game C using this methodology.** Their contrasting approaches to table geometry and presentation make them particularly useful for evaluating customization boundaries.

The ultimate objective should be that an author can create a game with a genuinely different visual identity, without players immediately recognizing the underlying Base Mahjong interface.

</details>

<a name="turn-350"></a>

## 350　視点と解像度、画面の向きを別々に指定する

**開発者**

> じゃあ、それでお願い。

**開発者**

> 作品の作者には視点固定や解像度固定の自由もあっていいと思う。

**開発者**

> ランドスケープだけとか、ポートレートだけとかも。

**Codex の回答要旨**　ゲームAとゲームCの11種類の場面から31点の画像を比較し、うち5系列は同期再生にも対応した。投影法と解像度、縦横の制限を独立に指定する試作では、向きを変えても局を維持できた。固定解像度では小画面で操作部が小さくなる。実機では未確認。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I’ve completed the comparison study and added experimental support for author-controlled layouts. Everything remains local.

##### Comparison study

Open the interactive comparison viewer

The viewer covers 31 reference images across 11 scene types from Game A and Game C. Five sequences also support synchronized playback, including slow motion.

- Game A — table layout overlay
- Game C — revised table layout
- Game A — pon animation
- Game C — winning sequence

The closer comparisons revealed limitations in score-panel geometry, wall placement, effect positioning, animation timing, and settlement presentation.

##### Author-controlled layouts

I recommend making three independent options available at Level 1.

| Setting | Options |
|---|---|
| Projection | Automatic, parallel, perspective |
| Resolution | Responsive, fixed logical resolution |
| Orientation | Automatic, landscape only, portrait only |

You can try the experimental implementations here.

- Landscape-only example
- Portrait-only example

Both preserve the current hand when the window changes orientation. Fixed-resolution layouts maintain their proportions, although extremely small screens can produce tiny controls.

##### Framework recommendations

Level 1 should accommodate the layout policies above, table geometry and effect anchors. Level 2 should additionally support custom animation phases and settlement views. Fully custom camera choreography can remain the individual game's responsibility.

[Detailed findings and proposed framework boundaries](../research/level2-layout.md)

All 31 comparisons passed verification in Chromium and WebKit. The orientation prototypes also passed simulated touch tests. Physical-device testing remains outstanding.

These are experimental implementations. The production API is unchanged, and nothing has been published.

</details>

<a name="turn-351"></a>

## 351　卓の寸法と演出を拡張し、碧岸と雷閃を再比較する

**開発者**

> じゃあ、その方針でフレームワーク側を拡張して、もう一度その2作品でどこまでできるか試してみて。今回はまだ公開しないでいい。

**Codex の回答要旨**　レベル1に卓や手牌の寸法、操作の並びなどを、レベル2に和了牌の演出や精算画面の差し替えを加えた。手牌1枚の幅は両作で参照値に合ったが、河27枚と槓4組の場所を確保すると、捨て牌の幅は碧岸で参照値38に対し27、雷閃で30に対し21論理画素となった。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Implemented the framework extensions and repeated both trials. **Everything remains local and unpublished.**

##### Interactive comparison

- Game A × Slate
- Game C × Voltage
- Synchronized tsumo comparison
- Playable layout and orientation experiments

The viewer includes 31 comparisons across 11 scene types. Use **拡張前 / 拡張後** to compare the implementations.

##### Framework extensions

| | Newly supported |
|---|---|
| Level 1 | Fixed resolution, orientation restrictions, projection, four-sided walls, hand and score-panel dimensions, action ordering, announcement positioning and timing |
| Level 2 | Persistent table overlays, animation events, winning-tile effects, custom settlement and final standings |

##### Measured results

Dimensions are in logical pixels.

| Element | Reference | Before | After |
|---|---:|---:|---:|
| Slate hand tile | 47 | 66 | **47** |
| Slate score panel | 174 × 123 | 215 × 104 | **174 × 123** |
| Slate discard | 38 | 25 | 27 |
| Voltage hand tile | 72 | 51 | **72** |
| Voltage score panel | 176 × 158 | 240 × 70 | **176 × 157** |
| Voltage discard | 30 | 30 | 21 |

**The remaining significant limitation is discard size.** Reserving space for 27 discards per player and four kans constrains the available space. I preserved those guarantees.

Arbitrary camera movement, individual tile reveal timing and physically animated hands remain outside the current framework.

The production build, 78 unit tests, browser layout checks and all 39 synchronized comparison samples passed. Physical devices remain untested.

[Detailed findings](../research/level2-layout.md) · [Framework documentation](../game-customization.md) · [Extension API](../game-extension-api.md)

</details>

---

[← 前章](048-customization.md)　·　[会話の目次](README.md)　·　[次章 →](050-wall-budget.md)
