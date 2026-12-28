# 第62章　同じ局面の同期再生と、実際に打てる卓の違い

2026年12月27日（日本時間）　·　[← 前章](061-reference-size.md)　·　[会話の目次](README.md)　·　[次章 →](063-discard-origin.md)

素材が異なる画面の配置を比べるため、参照画面と試作を同じ方法で図にした。ゲームAの一局を打牌ごとに比べた。比較映像では位置がよく合ったが、右側で動いていたものの一部は比較専用だった。そこで、作者向けに公開した機能だけで対局できる卓を作り、同じ局面で改めて位置を測った。

関連資料　[ゲームAの東一局](../research/diagrams.md#a-clip-s172)・[暗槓と加槓](../research/diagrams.md#a-clip-s614)・[立直とダブロン](../research/diagrams.md#a-clip-s120)・[同一局面での再測定](../research/level2-layout.md#同一局面での表示時点と河の位置)

<a name="turn-439"></a>

## 439　参照元と試作を同じ方法でシルエットにする

**開発者**

> じゃあ、シルエットにするとかはどうかな。

**Codex の回答要旨**　人物は姿勢や比率の近い輪郭、背景は奥行きや明暗を保った簡略図、操作部は同じ寸法の単色図で表す案を出した。参照画面と試作を同じ方法で抽象化して並べれば、各部の占める面積や間隔、重なり順の違いを見分けやすい。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. Silhouettes would be a good compromise, and considerably more informative than our current geometric placeholders.

I'd suggest the following treatment.

| Element | Representation |
|---|---|
| Characters | Original silhouettes with comparable poses, proportions and visual weight |
| Backgrounds | Simplified scenery preserving depth and contrast |
| UI artwork | Original monochrome graphics with comparable dimensions |
| Typography | Freely licensed fonts with similar visual characteristics |
| Mahjong tiles | Our existing tile artwork |
| Effects | Original effects with comparable intensity, duration and screen coverage |
| Audio | Original or appropriately licensed alternatives |

For reference images you supply, we can also use silhouette transformations directly for visual analysis.

The particularly useful technique would be to **apply the same visual abstraction to the reference screenshot and our experimental rendering**, then compare them side by side. This would make differences in composition, occupied area, spacing and layering much easier to identify.

It still wouldn't justify recreating an entire copyrighted game, but it would give us a substantially more rigorous framework evaluation.

I'd make this the next stage of our six-game study.

</details>

<a name="turn-440"></a>

## 440　6作品9場面の輪郭を左右の比較と重ね合わせで調べる

**開発者**

> じゃあ、その方針で、さっきの6作品について、リファレンス元とベース麻雀で実装したほうの両方を同じようにシルエット化して、並べて比較できるようにしてみて。

**Codex の回答要旨**　両側を別々に測り、部品ごとに単色の輪郭や色分けした差を表示できるようにした。ゲームAとの比較では山の位置と厚みが異なり、梟の麻雀のチーボタンは参照元より右に約144画素、下に約151画素ずれていた。局面による牌数の違いがあり、隠れた境界は推定した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I’ve prepared **all six games across nine scenes**, with the reference on the left and the Base Mahjong implementation on the right.

Open the interactive comparison · Offline HTML · Download all comparisons

〔Six-game silhouette comparison〕

The viewer supports side-by-side comparison, color-coded differences, a sliding divider, monochrome silhouettes, and individual element filters.

View the monochrome overview

A few differences stand out immediately.

- **Game A** — Wall placement and thickness differ considerably.
- **Game D** — The win button aligns closely, but the chi button sits approximately 144 px farther right and 151 px lower.
- **Game J** — The reference has considerably more space between the rivers and the score display.

Both sides were independently measured using the same drawing conventions. The underlying hands differ, so tile counts can affect the comparison. Obscured boundaries are estimated.

Verified in Chromium and WebKit at desktop and phone sizes. Everything remains local and unpublished.

</details>

<a name="turn-441"></a>

## 441　山や操作ボタンのずれを作品側の設定で直す

**開発者**

> とりあえず、この段階でわかった問題とかには対応して。

**Codex の回答要旨**　既存の仕組みで入江三麻の開門位置、梟の麻雀のチーとパス、狐火麻雀の点数表示周辺とドラ表示牌、星峰杯の立直ボタンと両脇の手牌、灯守麻雀の名札とゲージを調整した。花便り麻雀では人物画が副露を覆わないようにした。山の高さや他家の牌の寸法などには差が残った。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I’ve addressed the layout issues across all six demos.

- **入江三麻** — corrected the wall break position and adjusted the four-player table’s perspective and wall thickness.
- **梟の麻雀** — improved the opposite hand’s appearance and repositioned Chi and Pass.
- **狐火麻雀** — increased clearance around the score panel and enlarged the dora indicators.
- **星峰杯** — repositioned the riichi button and side hands.
- **灯守麻雀** — aligned nameplates with the racks and improved gauge readability.
- **花便り麻雀** — prevented portraits from covering exposed melds.

###### Updated previews

Before and after — 25 scenes · Silhouette comparisons — 9 scenes · Extreme layouts

〔Updated six-table gallery〕

Chromium and WebKit passed the layout checks, including 140 action-button configurations per browser and 1,645 wall-state checks.

Some differences remain in wall height, opponent tile dimensions and table geometry. I’ve documented them in the results.

Everything remains local. These fixes were achievable through the existing customization framework, without changing the shared engine.

Download the complete preview package

</details>

<a name="turn-442"></a>

## 442　試作を始める前に参照元の輪郭と動きを確定する

**開発者**

> こういう順番にするのはどうかなと考えている。まず、既存のゲームの動画（HTMLならプレイ画面）を十分にシルエット化する。そして、そのシルエット化したものをゲームで再現できるように頑張る。今回は作業しないでいい。

**Codex の回答要旨**　参照映像から牌や操作部の輪郭、動きの軌道、表示の開始と終了、重なり順を先に記録する案を出した。試作はレベル1から始め、部品ごとの差と拡張が必要な箇所を記録する。捨て牌27枚や槓4組にも対応できるかは別に検証する。

<details>
<summary>Codex の返信原文（英語）</summary>

I think that’s a better methodology than our current approach. It would put the visual target first and make it harder for us to unconsciously accept limitations of the existing framework.

I’d organize the process into five stages.

###### 1. Establish the reference

Collect gameplay footage covering representative situations.

- Title screen and match setup
- Dealing and ordinary play
- Drawing and discarding
- Chi, pon, kan and riichi
- Ron, tsumo and yakuman
- Exhaustive draws and hand reveals
- Score transfers and final results

For browser games, we could also measure interactive states directly.

###### 2. Produce independent silhouettes

Preserve the following information while removing distinctive artwork and branding.

- Position, dimensions and orientation of individual tiles
- Table geometry, walls and perspective
- Portrait frames, score displays and controls
- Animation trajectories, timing and layering
- The appearance and disappearance of interface elements

Importantly, **the reference silhouettes should be completed and frozen before implementation begins.**

###### 3. Implement original test games

Use the silhouettes as layout and motion benchmarks for original games built with Base Mahjong.

Start with Level 1 customization, introduce Level 2 where necessary, and record precisely where the framework becomes restrictive.

###### 4. Compare systematically

| Measurement | Comparison method |
|---|---|
| Tile geometry | Position, dimensions and rotation |
| UI layout | Bounding boxes and overlap |
| Perspective | Projected edges and convergence |
| Animation | Synchronized frames and trajectories |
| Timing | Event onset, duration and pauses |
| Visibility | Occlusion and drawing order |

I would avoid a single overall similarity percentage. A perfectly aligned table background could easily conceal significant errors in individual tiles or controls.

###### 5. Generalize the findings

Classify each discrepancy as something addressable through existing configuration, a reasonable Level 1 extension, a Level 2 customization, or something outside the framework’s intended scope.

---

I would also separate **visual benchmarking from functional verification**. Even an excellent visual match is insufficient if it only works for one recorded hand. The implementation still needs to accommodate 27 discards, four kans, different player counts and other exceptional situations.

For the next experiment, I would concentrate on one or two games initially and investigate them much more thoroughly than we did with the six-game comparison. Once the methodology is reliable, we can apply it more broadly.

</details>

<a name="turn-443"></a>

## 443　ゲームAの東一局を流局まで同期して比べる

**開発者**

> じゃあ、その方針で、まずはゲームAについてやってみて。シルエット化した動画とベース麻雀で実装したほうを同期させて、並べて比較できるようにして。今回はまだ公開しないでいい。

**Codex の回答要旨**　Windows版の東一局3,522フレームで、70打と7回の鳴きの選択場面を追った。1024×768で中心間の距離の中央値は自分の手牌0.27画素、静止後の捨て牌1.06画素、他家の手牌2.77画素、山の各幢4.28画素だった。副露の成立、立直、和了はこの局に出ず、未確認。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

**Open the synchronized comparison**

〔Game A and Base Mahjong comparison〕

I used a complete East 1 hand from Game A’s Windows demo, covering 3,522 frames, 70 discards and seven call prompts through the exhaustive draw.

The viewer supports three modes.

- **実画面** — Game A silhouettes alongside Base Mahjong’s 入江 implementation.
- **シルエット** — Both recordings represented as silhouettes.
- **スライド** — An adjustable overlay for examining positional differences.

You can step through individual frames, slow playback to ⅛ speed and jump between 14 scenes.

###### Measured differences

At 1024 × 768, the median distance between corresponding centers was:

| Element | Difference |
|---|---:|
| Player’s hand | 0.27 px |
| Settled discards | 1.06 px |
| Opponents’ hands | 2.77 px |
| Wall stacks | 4.28 px |

The wall geometry and intermediate animation frames still have room for improvement. This particular recording contains no completed calls, riichi or wins, so those remain untested.

Synchronization passed frame-level checks in Chromium and WebKit.

Comparison MP4 · Offline viewer ZIP · Detailed measurements

Everything remains local and unpublished.

</details>

編集注　ゲームAの[タイトルから東一局の終了までの記録](../research/diagrams.md#a-clip-s172)を使用。比較用に描いた部分と、作者用の機能だけで作れた部分の内訳は[右側の実装の確認](062-matched-play.md#turn-445)にある。

<a name="turn-444"></a>

## 444　ゲームAのタイトルから槓やダブロンまで比較を広げる

**開発者**

> いい感じだね。じゃあ、タイトル画面からの遷移とか、ゲーム内でのイベントとかを含めて、もうちょっと包括的にやってみて。

**Codex の回答要旨**　4本の映像を46区間に分け、着席、配牌、鳴き、槓ドラ、嶺上開花、ダブロンの精算などに計295か所の目印を付けた。鳴きの表示中に次の動作が始まる例や、版による精算への遷移の違いを確認した。ベース側は台本で進め、HTML5版の手動送りの間隔は別に記録した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I’ve expanded the comparison to **four recordings, 46 chapters and 295 event markers**, covering about 3 minutes and 33 seconds.

Open the synchronized viewer · Download the offline viewer (55 MB)

###### 47-second highlights

〔Game A and Base Mahjong synchronized comparison〕

###### Coverage

| Recording | Events |
|---|---|
| Opening | Title, lobby, table selection, seating, dealing, 70 discards and exhaustive draw |
| Calls and yakuman | Pon, chi, tenpai settlement, dealer continuation and tenhou |
| Kans | Concealed kan, added kan, kan-dora timing, rinshan kaihou and scoring |
| Double ron | Riichi declaration, deposit, failed riichi and consecutive settlements |

The viewer supports side-by-side silhouettes, a draggable overlay, frame stepping and playback down to ⅛ speed.

An interesting finding is that Game A allows call announcements to remain visible while subsequent actions begin. Its scoring transitions also vary across clients.

Both Chromium and WebKit passed the final playback and layout checks. Measurement notes and remaining differences are included in Japanese.

The Base Mahjong side uses scripted comparison sequences and its tile renderer. The recordings are silent, and the HTML5 replay’s manual stepping intervals are documented separately.

**Everything remains local and unpublished.**

</details>

編集注　[鳴き、流局、次局の天和](../research/diagrams.md#a-clip-s440)・[暗槓と加槓](../research/diagrams.md#a-clip-s614)・[立直とダブロン](../research/diagrams.md#a-clip-s120)はそれぞれ別の映像をもとにした。

<a name="turn-445"></a>

## 445　同期映像の右側はどこまで共通機能で動いたか

**開発者**

> ところで、今回の右側のやつは、実際にベース麻雀のフレームワークの範囲内でどこまで実装できてるのかな。

**Codex の回答要旨**　卓の基本配置や牌の描画には共通機能を使ったが、山や河の位置は独自に計算し、内部の描画処理も直接使っていた。タイトルや精算は比較専用に描き、実際には対局できなかった。映像を目標として残し、公開された機能だけで共通の対局処理につなぎ直す案を出した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

To be precise, **the right-hand side is only partially implemented within the Base Mahjong framework.** I relied too heavily on comparison-specific rendering code for this to constitute a proper framework evaluation.

###### What was actually implemented

| Component | Implementation |
|---|---|
| Table background and basic layout | Level 1 + Level 2 |
| Tile artwork and materials | Existing Base Mahjong renderer |
| 3D tile projection | Internal renderer with experimental access |
| Wall, river and hand positioning | Custom calculations outside the public API |
| Title and lobby | Comparison-specific Canvas drawing |
| Dealing and discarding | Scripted replay |
| Pon, chi, kan and riichi effects | Comparison-specific drawing |
| Winning and settlement screens | Comparison-specific drawing |
| Event timing | Recorded timeline |
| Interactive gameplay | Not implemented in the comparison |

In particular, the experimental server exposes internal rendering functions that ordinary game authors cannot access through the documented API. The replay harness also hides several standard components and draws replacements.

###### How much could the current framework support?

My preliminary assessment is as follows.

| Feature | Likely requirement |
|---|---|
| Title, lobby and menu layout | Level 1–2 |
| Table appearance and controls | Level 1–2 |
| Precise physical tile placement | Framework extension |
| Discard trajectories | Level 2 + possible extension |
| Declaration graphics | Level 1–2 |
| Overlapping announcements and subsequent actions | Framework extension |
| Customized winning and settlement screens | Level 2 |
| Simultaneous double-ron announcements | Framework extension |
| Full replay and frame-level timing control | Framework extension |

These are estimates. They have yet to be demonstrated through the public API.

###### What I recommend next

Keep the current comparison as a **visual target**, and build a second implementation under stricter conditions.

- Use only documented Level 1 and Level 2 interfaces.
- Run actual matches through the common game engine.
- Prohibit direct imports of internal modules and manipulation of framework-owned DOM.
- Record every discrepancy and determine whether it belongs in Level 1, Level 2, or the framework itself.

That would finally tell us how capable Base Mahjong is as a game-development framework. The current comparison establishes visual feasibility, but it does not establish that capability yet.

</details>

<a name="turn-446"></a>

## 446　公開された機能だけで入江麻雀を作り直す

**開発者**

> じゃあ、その方針で対応お願い。

**Codex の回答要旨**　レベル1と2の公開機能で実際に対局できるようにし、見えない他家の手牌は代用した。東一局の70打、自分のツモ17回、鳴きの機会7回と精算が一致した。1024×768で河の位置のずれは中央値18.2画素で、配布用ビルドで他家の顔が消える問題も見つかった。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I’ve implemented **入江麻雀** using only the documented Level 1 and Level 2 interfaces, with the real Base Mahjong engine and no changes to the framework.

- Synchronized comparison and 24 scenes
- Play the implementation
- Detailed findings and limitations

〔Side-by-side comparison〕

###### What worked

The reconstructed East 1 hand matched all 70 discards, 17 player draws, seven call opportunities and the final settlement. Unknown opponents’ hands were substituted using the documented practice interfaces.

The implementation also supports ordinary CPU matches and eight additional event scenarios.

###### Remaining framework limitations

- Opponent portrait dimensions collapse in the production build under one nameplate configuration.
- Per-seat river positioning needs finer control. The median positional difference was 18.2 pixels at 1024 × 768.
- Wall construction, declaration timing and transitions into settlement need more customization.

I recommend addressing these three areas next.

All 27 automated tests passed, along with browser verification in Chromium and WebKit and ordinary match testing.

Preview package · Game source · Comparison video

Everything remains local and unpublished.

</details>

編集注　ここで使った入江麻雀は四人打ちの検証用。[三人打ちの試作](060-author-trials.md#turn-426)と区別している。

<a name="turn-447"></a>

## 447　席ごとの河の位置と立直を告げる時機を調整する

**開発者**

> じゃあ、対応お願い。

**Codex の回答要旨**　他家の顔が消える問題を直し、席別の河の配置、山の一斉表示、打牌前の立直宣言、鳴き待ちの仮置き、精算への直接の遷移を選べるようにした。入江麻雀の1024×768で70打の位置のずれは中央値18.2画素から4.6画素に縮んだ。対面の河にはまだ差があった。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented the framework improvements and updated the local **入江麻雀** demo.

- Fixed the missing opponent portrait in production builds.
- Added independent river positioning for each seat, with collision checks.
- Added simultaneous wall construction, pre-discard riichi announcements, temporary discard placement while awaiting calls, and direct settlement transitions.

At 1024 × 768, the median positional difference across all 70 discards improved from **18.2 px to 4.6 px**.

###### Preview

- Synchronized comparison video
- Before and after — river layout
- Before and after — riichi
- 3D motion comparison
- Play the demo
- Download the offline preview

All 641 unit tests passed, along with eight practice hands and Chromium/WebKit verification. The recorded hand matched all 70 discards and seven call opportunities.

The far river still has a small positional discrepancy. Hidden opponent hands use compatible substitute deals.

The new presentation options are opt-in. Base Mahjong and Tsukikage retain their existing defaults. Everything remains local and unpublished.

</details>

編集注　[443](#turn-443)では対応する牌の中心間の距離を測った。[446](#turn-446)と447では、最終打直後の70枚について[上辺中央の位置](../research/level2-layout.md#同一局面での表示時点と河の位置)を比べた。測定点が異なるため、443の数値とは直接比較できない。

---

[← 前章](061-reference-size.md)　·　[会話の目次](README.md)　·　[次章 →](063-discard-origin.md)
