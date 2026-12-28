# 第52章　卓全体の描画と、ロンの比較で見落とした一瞬

2026年12月24日（日本時間）　·　[← 前章](051-tile-lighting.md)　·　[会話の目次](README.md)　·　[次章 →](053-authored-surfaces.md)

試作の描画方法を河から山、副露、手牌へと広げた。和了演出の比較では、碧岸麻雀のロンの画面に何も見えないという指摘があった。比較用の再生をどこで止めたかと、作品側がどの時点の演出を差し替えたかを調べた。

関連資料　[山と手牌への適用](../research/level2-layout.md#山と副露と手牌を同じ方式で描く場合)・[和了形と役読み](../research/level2-layout.md#和了形と役読みの配置)・[画面遷移の比較](../research/game-transitions.md)・[役名画像の検証](../../tests/score-art.mjs)

<a name="turn-370"></a>

## 370　疑似3Dを作品ごとに選べる共通機能にする案

**開発者**

> じゃあ、それでいいかな。そろそろ、既存のゲームを再現するためのフレームワークの拡張に戻っても大丈夫そうかな。

**Codex の回答要旨**　疑似3Dで牌の形や反射、打牌中の前後関係と影を扱える見通しが立った。視点や材質、配置はレベル1、独自の動きや演出はレベル2に切り分けてゲームAとゲームCの比較に戻る案を示した。縦長画面などに向く従来の軽い描画方式も残す。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

Yes. I think this is a good point to return to the framework project.

We have established that the pseudo-3D approach can support:

- Consistent physical geometry across hands, discards, melds and walls.
- Rounded edges, realistic lighting and material properties.
- Natural variations in discard position and rotation.
- Depth-aware occlusion and moving shadows.
- Real-time animation at practical resolutions.

The remaining performance issues can be addressed during integration.

###### Recommended next steps

| Phase | Objective |
|---|---|
| 1 | Extract the experimental renderer into a reusable framework component. |
| 2 | Expose camera, tile geometry, materials, lighting and placement parameters through Level 1 configuration. |
| 3 | Provide Level 2 hooks for custom motion, rendering and effects. |
| 4 | Revisit the Game A and Game C benchmarks using original assets and independent designs. |
| 5 | Identify remaining limitations in layout, interface composition and animation. |

I would also retain the existing lightweight renderer as an available option, particularly for portrait layouts.

**The most important architectural principle is that a framework author should be able to choose how physically realistic their game looks.** A game with walls and realistic perspective, a stylized arcade presentation, and a compact portrait game should all be possible within the same framework.

I think we've explored the rendering problem sufficiently to proceed with that design.

</details>

<a name="turn-371"></a>

## 371　遠近表示の河に疑似3Dの描画方式を組み込む

**開発者**

> じゃあ、お願い。

**Codex の回答要旨**　レベル1でカメラや牌の寸法、縁、光沢、河のばらつきや打牌時間を、レベル2で動きの曲線や効果を指定できるようにした。新方式の対象は遠近表示の河に限った。雷閃では河27枚と槓4組の場所を取ると捨て牌の幅は約21.4画素で、ゲームCの30画素には届かない。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Implemented the framework expansion locally, including the new pseudo-3D discard renderer.

###### Interactive comparisons

| Reference | Comparison | Live animation |
|---|---|---|
| Game A | Slate | Try it |
| Game C | Voltage | Try it |

###### Framework capabilities

- **Level 1:** Configurable camera, tile proportions, rounded edges, gloss, lighting, discard variation and animation timing.
- **Level 2:** Custom JavaScript animation curves and visual effects.
- **Compatibility:** The lightweight renderer remains available. Base and Tsukikage retain their existing presentation.

###### Remaining limitations

The Game A-oriented layout is reasonably close in its principal dimensions. The Game C-oriented layout still has noticeably smaller discards, approximately 21.4 px versus 30 px in the reference. Reserving space for 27 discards and four kans remains the main constraint.

The new renderer currently covers perspective rivers. Extending the same rendering model to walls, melds and hands remains worthwhile.

###### Verification

- All 333 unit tests passed.
- Layout checks passed at 51 viewport sizes across Chromium, Firefox and WebKit.
- All 31 comparison cases and 39 animation samples passed.
- Production build succeeded.

The [framework documentation](../game-extension-api.md) and [comparison findings](../research/level2-layout.md) are updated.

Everything remains local. Nothing has been published.

</details>

<a name="turn-372"></a>

## 372　山と副露、四家の手牌にも河と同じ描画方式を使う

**開発者**

> じゃあ、山牌・副露・手牌にも同じ描画方式を適用して。今回はまだ公開しないでいい。

**Codex の回答要旨**　碧岸と雷閃で山の上下段を別々に描き、手牌や副露も河と同じ方式で照明や縁の丸み、前後関係を扱うようにした。自分の手牌だけはタップできる範囲を保つため別のカメラを使う。320通りの基準姿勢で確認し、ベースと月影の見た目は変えていない。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented locally. **Walls, melds, and all four players’ hands now use the same pseudo-3D rendering technique as the rivers.**

Before-and-after gallery · Playable preview · 3D comparison

The wall now has two individually rendered layers, with consistent lighting, rounded edges, and depth ordering. The player's own hand retains a separate camera to preserve its tap targets.

Verification passed, including 339 unit tests, 320 reference poses, browser layout tests across Chromium, Firefox and WebKit, and the production build.

The new renderer remains opt-in for the two experimental games. Base and Tsukikage retain their existing appearance.

**Nothing has been published.**

</details>

<a name="turn-373"></a>

## 373　卓の外観や操作ボタンを画像と設定で作る

**開発者**

> ありがとう。じゃあ、また既存のゲームに戻って、合理的な範囲（文字の代わりに画像UIにするとか）でレベル1で対応できるかやってみて、レベル2の自由度が必要なところはそれで対応して、高い再現度が達成できるまで、適宜フレームワークの実装を見直したりしながらやってみて。

**Codex の回答要旨**　レベル1で卓の模様、枠、点数表示、名札、操作ボタンや発声の画像などを指定し、実況や牌を追う効果、独自の精算画面はレベル2に分けた。捨て牌の幅は碧岸が参照値38に対し36.5画素、雷閃が30に対し29画素まで近づいた。他家の位置や動きには差が残る。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented both trial games and extended the framework. **Most of the table’s appearance can now be customized entirely at Level 1.**

###### See the results

- Level 1 vs. Level 2 — interactive comparison
- Previous version vs. revised version
- Reference comparison — 31 scenes

The gallery supports synchronized playback, enlargement and launching the corresponding playable scenes.

###### Framework improvements

| Feature | Level |
|---|---|
| Table textures, frames, score panels and nameplates | 1 |
| Image-based action buttons and announcements | 1 |
| Wall placement, perspective and toolbar layout | 1 |
| Dynamic commentary and score comparisons | 2 |
| Effects tracking individual tiles | 2 |
| Custom settlement and ranking screens | 2 |

The revised layouts also bring tile dimensions closer to the benchmarks.

| Measurement | Reference | Trial |
|---|---:|---:|
| Slate — hand width | 47 px | 47 px |
| Slate — discard width | 38 px | 36.5 px |
| Voltage — hand width | 72 px | 72 px |
| Voltage — discard width | 30 px | 29 px |

The artwork and screen designs remain original. Some differences remain in opponent placement, animation and presentation.

All 342 unit tests passed, alongside the browser comparisons, layout checks and production build. I updated the development documentation as well.

**Everything remains local and unpublished.**

</details>

編集注　碧岸麻雀の和了場面を比較する際の問題は、[次の指摘](052-render-and-results.md#turn-374)を受けて修正した。

<a name="turn-374"></a>

## 374　碧岸のロンとツモの比較が空白で止まる不具合

**開発者**

> 碧岸のレベル2のロン、何も出てないように見えるな。

**Codex の回答要旨**　比較用の再生が最初の役を表示する直前の空白で止まっていた。ロンとツモの両方で最初の役と和了形を表示して止めるように直した。碧岸のロンの発声はレベル1と2で共通にしており、独自の演出は精算時に現れる。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I reproduced and fixed it. The replay was freezing on an empty transition frame before the first yaku appeared. Slate’s tsumo preview had the same problem.

View the corrected ron comparison

Both sides now finish with the first yaku and winning hand visible. I added regression checks for both browsers.

Slate intentionally uses the same ron announcement at Levels 1 and 2. Its custom presentation becomes apparent during settlement.

</details>

<a name="turn-375"></a>

## 375　役名や満貫以上の点数区分を画像にする提案

**開発者**

> ありがとう。ところで、役名とかの画像もカスタマイズできるようになってるかな。

**Codex の回答要旨**　発声の画像は指定できるが、読み上げ中の個々の役にはまだ専用の仕組みがない。ダブ東などの異なる役名、満貫などの区分、ドラの枚数をレベル1で画像にし、未指定なら文字を使う案を示した。読み上げに合わせた独自の動きはレベル2で扱う。

<details>
<summary>Codex の返信原文（英語）</summary>

Not yet. The current support is:

| Element | Level 1 | Level 2 |
|---|---|---|
| Riichi, pon, chi, kan, ron, tsumo images | ✅ | ✅ |
| Individual yaku images during narration | ❌ | No dedicated API |
| Mangan, haneman, baiman, etc. | ❌ | Partial |
| Yaku list on the settlement screen | ❌ | ✅ |
| Special yakuman opening effects | ❌ | ✅ |

I think **individual yaku and scoring-limit images belong in Level 1**. They are static assets, and the framework already knows when to display them.

I'd support separate images for each yaku, including variants such as ダブ東 and 国士無双十三面待ち, plus scoring limits and dora counts. Missing images would automatically fall back to the existing typography.

Level 2 could then handle custom animation and transitions synchronized with the narration.

No changes made yet.

</details>

<a name="turn-376"></a>

## 376　碧岸と雷閃に役名などの画像を各113点用意する

**開発者**

> じゃあ、そのあたりをお願い。このあたりも、既存のゲームを忠実に再現しようと思ったら出てくるところだと思うから、引き続きそれをお願い。

**Codex の回答要旨**　レベル1で役名、ドラの枚数、満貫などの画像を指定できるようにし、結果画面の配置を2種類追加した。画像がなければ文字で表示する。レベル2では各役の読み上げに合わせた演出の再生やスキップを扱う。雷閃で斜めに置く和了形の高さには差が残った。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented the scoring presentation extensions in both experimental games.

- **Level 1** supports custom artwork for individual yaku, counted dora, and scoring limits, with automatic text fallback. It also supports two additional result layouts.
- **Level 2** supports custom visual effects for each yaku announcement, including replay and skip handling.

Each experimental game now has 113 original scoring graphics.

###### Local previews

- Compare all 113 graphics side by side
- 碧岸麻雀 — Ron
- 雷閃麻雀 — Tsumo
- 雷閃麻雀 — Yakuman
- Reference comparisons

The remaining visual differences include the height occupied by the angled winning hand in 雷閃麻雀.

All 346 unit tests passed. The comparison gallery also passed Chromium and WebKit checks across five viewport sizes.

Base and 月影 retain their existing presentation. Everything remains local and unpublished.

</details>

<a name="turn-377"></a>

## 377　タイトルから配牌、和了や流局までの遷移を試す

**開発者**

> ありがとう。じゃあ、既存のゲームのいろいろな遷移（タイトル画面からゲーム画面とか）とか、それらのタイミングとかも調べて、それらも可能な範囲でレベル1での対応をして、難しいところはレベル2という感じでやってみて。オンライン対局は今のところサポート予定はないからそこは度外視して、他はできるだけ再現できるように。

**Codex の回答要旨**　ゲームAとゲームCを中心に6作品を調べ、オフライン対局の画面遷移を試した。タイトルからのCPU戦、対局者の紹介、山積みと配牌、役や点数の表示時間などをレベル1で指定し、独自の動きはレベル2で加えた。9系列を比較できる。手で牌を扱う動きや配牌後の理牌は未対応。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Implemented the transition framework and applied it to both experimental games.

###### Live previews

- 碧岸麻雀 — Title, table selection and dealing
- 雷閃麻雀 — Direct start and player introductions
- Winning and settlement
- Exhaustive draw

The viewer compares Level 1 and Level 2 side by side, with nine selectable sequences and an elapsed-time history.

###### Framework support

| Feature | Support |
|---|---|
| Fades, wipes, split transitions | Level 1 |
| Direct CPU match from the title | Level 1 |
| Player introductions and round banners | Level 1 |
| Wall construction and sequential dealing | Level 1 |
| Yaku, winning score and draw timings | Level 1 |
| Custom animated graphics and effects | Level 2 |

I researched six games, focusing on [Game A’s COM demo](../research/sources.md#s172) and [Game C](../research/sources.md#s199). The resulting framework covers most of the observed offline sequences declaratively. Physical hand animations and rearranging unsorted tiles remain outside the current implementation.

[Research findings](../research/game-transitions.md) · [Authoring documentation](../game-transitions.md)

**Verification passed** across 349 unit tests, Chromium, WebKit and Firefox transition tests, and all nine live preview sequences.

The changes remain local. The published games retain their existing presentation.

</details>

<a name="turn-378"></a>

## 378　ゲームAとゲームCを使った拡張の検討に区切りをつける

**開発者**

> ありがとう。その二つについてはだいたい対応できたと見ていいかな。

**Codex の回答要旨**　タイトルや卓、配牌、点数移動などは設定で、作品特有の動きは拡張で扱えると評価した。手の動きや理牌、一部の特殊効果には差があり、時間の一致も未確認の場面がある。この2作向けの拡張はここで止め、次は表現の異なる作品で試す案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

Yes. I think we can consider both **Game A and Game C substantially covered** for the purposes of evaluating the framework.

| Area | Coverage |
|---|---|
| Title and game selection | Level 1 |
| Table layout and tile rendering | Level 1 |
| Player introductions and dealing | Level 1 |
| Calls, riichi and winning effects | Level 1 + 2 |
| Yaku and score presentation | Level 1 + 2 |
| Draws and point transfers | Level 1 |
| Scene transitions and timing | Level 1 + 2 |
| Distinctive animated effects | Level 2 |

The remaining differences are mainly physical hand animations, tile rearrangement, and highly specialized visual effects. Exact timing fidelity also remains unverified in some scenes.

**I would stop expanding the framework specifically for these two games here.** Further improvements are more likely to come from testing games with substantially different presentation styles.

The important result is that most customization can now be achieved declaratively, with Level 2 available for individual exceptions. That matches our original design goal.

</details>

---

[← 前章](051-tile-lighting.md)　·　[会話の目次](README.md)　·　[次章 →](053-authored-surfaces.md)
