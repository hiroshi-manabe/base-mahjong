# 第10章　立直中の打牌、音楽の切り替えと設計ガイド

2026年12月13日（日本時間）　·　[← 前章](009-tile-geometry.md)　·　[会話の目次](README.md)　·　[次章 →](011-rules-and-rendering.md)

リーチの絵が消える前に他家が打牌していた。進行を止める時間を測り、演出と音楽を合わせた。この頃から、個々の報告を設計ガイドにどこまで残すかも話し合った。

関連資料　[立直時の進行](../research/riichi-presentation.md)・[場面ごとの音](../research/music-and-sound.md)・[設計ガイド](../mahjong-game-design.md)

<a name="turn-084"></a>

## 084　立直演出の途中で進む対局

**開発者**

> /goal ところで、ゲーム進行のタイミングとか、どういうタイミングでどういう音楽が流れるとか、どういう効果が表示されるかとか、全体的に研究が必要だと思うんだよね。現状では、リーチとかの効果が表示されているときにゲームが進行していたりする。そういうのはあんまりないんじゃないかな。あと、タイトルとか、和了の場面とか、それぞれ音楽とかがあったりする。あと、流局時の点数移動とかも、わかりやすいソフトが多いと思う。あと、「テンパイ」「ノーテン」の出し方とか、そのあたりも研究の余地がありそう。このあたりについて、参照元のゲームを中心に徹底的に研究して、画像や動画などの参考資料とともに実装方針を決めてほしい。

**Codex の回答要旨**　通常速度でも立直の絵が出ている間に他家3人が打牌できる場面を再現した。宣言への応答、供託、曲の切り替えの順と、進行を止める区間を提案した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I completed the research across seven reference games, including 雀魂, 雷神, MJ, 麻雀格闘倶楽部 and 麻雀ファイトガール.

**Open the illustrated research report and implementation plan**

The report includes reference screenshots, timestamped videos, recordings of 月影麻雀, an interactive timing comparison and a working mockup of draw settlement.

**Most important finding**

I reproduced the riichi problem. At normal speed, **three opponents can discard while the riichi animation is still covering the table.** At fast speed, the player can receive control over a second before the animation disappears.

Riichi animation covering an already playable hand

**Recommended direction**

| Scene | Proposed behavior |
|---|---|
| Title | Dedicated, calm background music |
| Round opening | Complete the announcement before play begins |
| Riichi | Pause progression, resolve claims, confirm the stake, then change music |
| Chi, pon and kan | Short, synchronized effects that finish before subsequent actions |
| Win | Distinct impact, winning-hand reveal, yaku narration and a musical conclusion |
| Draw | Sequential テンパイ／ノーテン announcements, followed by a dedicated four-seat settlement |
| Match end | Placement-specific music and persistent final standings |

The [MJ riichi sequence](https://www.youtube.com/watch?v=hyRwNnr6AGM&t=63s), [Mahjong Soul draw sequence](https://www.youtube.com/watch?v=nVDGhLzWCNs&t=2188s) and [KONAMI soundtrack catalogue](https://p.eagate.573.jp/game/mfc/ac/event/soundtrack/2025/0605/index.html) were particularly useful.

I recommend implementing the timing controls first, followed by settlement presentation and music.

The report was tested in Chromium and WebKit, including small-phone layouts. Proposed timings remain tuning targets. The reference recordings for MJ and 雷神 provided usable visual evidence but insufficient audio for precise mixing comparisons.

**No game code or published version has been changed.** Research took approximately 23 minutes.

</details>

[立直演出中の卓の記録](../design/riichi-before.webp)・[実測条件と経過時間](../research/riichi-presentation.md)

<a name="turn-085"></a>

## 085　演出中の進行停止と場面別の音楽

**開発者**

> じゃあ、それで実装をお願い。

**Codex の回答要旨**　立直演出中に他家が切った牌は、記録した例で3枚から0枚になった。開局から終局までの曲と、流局時に宣言を聞いてから点数移動を見る手順も改めた。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Implemented the new presentation system in 月影麻雀.

**Watch the before-and-after comparison with sound**

- **Timing** — Gameplay waits for riichi, calls, kan and other blocking effects to finish.
- **Music** — Added title music, riichi tension music, win and draw cues, and final-ranking music. Fixed-track playback remains available.
- **Draws** — Players announce tenpai or noten in seat order, followed by simultaneous point transfers and updated balances.
- **Wins** — Improved winning-tile emphasis, narration timing, double-ron settlement and replay controls.
- **Settings** — Added shorter presentations independently of CPU speed.

In the recorded riichi example, opponents previously discarded three tiles during the portrait. They now discard **zero**.

All 55 automated tests passed, along with browser checks in Chromium, Firefox and WebKit. Physical iPhone and iPad testing remains outstanding.

The implementation is complete locally and has not yet been published.

</details>

<a name="turn-086"></a>

## 086　開発で得た知見を残す提案

**開発者**

> ところで、これまでの開発の間に、「いい麻雀ゲームを作るためのコツ」みたいなやつがたくさんあったと思うんだよね。そういうのをまとめて、リポジトリのREADMEからリンクして、今後も更新していくとかはどうかな。今回は作業しないでいい。

**Codex の回答要旨**　牌の寸法や音の選び方を、実際に起きた問題、試した方法、判断の理由、確認方法と一緒に記録する構成を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think that’s an excellent idea. We’ve accumulated quite a bit of practical knowledge that would be valuable independently of the game itself.

I’d suggest creating **`docs/mahjong-game-design.md`**, titled **「麻雀ゲームの作り方 — 月影麻雀の開発から得た知見」**, and linking it prominently from the README.

**Suggested contents**

| Chapter | Topics |
|---|---|
| 牌のデザイン | Readability, proportions, engraving, rounded edges, thickness |
| 卓のレイアウト | Maximizing discard size, fixed positions, three-row allocation |
| 情報設計 | Centralized scores, dora indicators, riichi sticks, wait previews |
| 操作性 | Call buttons, automatic wins, 鳴無, accidental taps |
| ルールの実装 | Furiten, kuikae, seven pairs, double ron, extensions |
| ゲームのテンポ | Animation synchronization, decision windows, CPU speed |
| 演出 | Riichi, wins, draws, point transfers, final standings |
| 音響・音楽 | Tile impacts, voice accents, scene transitions, preloading |
| モバイル対応 | Small screens, aspect ratios, touch gestures |
| 品質検証 | Screenshot comparisons, commercial benchmarks, regression tests |

**How each lesson should be documented**

For example:

> **捨て牌は局の途中で動かさない**
>
> プレイヤーは捨て牌の位置を記憶している。牌が増えるたびに縮小したり、既存の牌を移動したりすると、その記憶を利用できなくなる。
>
> 開局時に最低三段分の領域を確保し、その条件で牌を最大化する。四段目以降も既存の牌の位置と大きさを維持する。

Each entry could include the reasoning, alternatives considered, reference games, before-and-after screenshots and relevant regression tests.

I’d particularly like to preserve **the unsuccessful approaches and why we abandoned them**. Those are often the most valuable lessons for another developer.

For maintenance, we could add a short instruction to `AGENTS.md` encouraging future development sessions to update the document whenever a broadly applicable lesson emerges.

I’d keep it in Japanese, publicly accessible, and useful to anyone developing a mahjong game.

No changes made this time.

</details>

<a name="turn-087"></a>

## 087　設計ガイドと更新手順

**開発者**

> じゃあ、それでお願い。READMEからリンクして、今後も更新していくようにAGENTS.mdにも書いておいて。

**Codex の回答要旨**　日本語の設計ガイドを作成し、READMEからリンクした。今後の開発で得た知見も追記するようにAGENTS.mdに明記した。

<details>
<summary>Codex の返信原文（英語）</summary>

Created **[麻雀ゲームの作り方 — 月影麻雀の開発から得た知見](../mahjong-game-design.md)** in Japanese.

It covers ten topics, including tile design, mobile layouts, rules, timing, sound and testing, with seven screenshots, failed approaches and concrete regression cases.

I also:
- Added a prominent link at the top of [README.md](../../README.md).
- Added instructions to [AGENTS.md](../../AGENTS.md) to keep the guide updated as development continues.
- Corrected outdated presentation notes.

All local documentation links and images were verified, and 43 relevant tests passed.

The changes are local and haven't been published yet.

</details>

<a name="turn-088"></a>

## 088　演出の公開と七対子の記録の見直し

**開発者**

> じゃあ、さっきの演出とか音楽の変更も含めて、まとめて公開お願い。

**開発者（追記）**

> 七対子がイーシャンテンになったのは、実際は6ピンと8ピンを見間違えたからであって、知見として残すようなものじゃないんじゃないかな。それは牌側の問題だし、消してもよくないかな。今回は作業しないでいい。

**Codex の回答要旨**　演出と音楽、点数表示、設計ガイドを公開した。七対子の例は六筒と八筒の見分けにくさに起因すると整理し、ガイドの修正は次の依頼まで保留した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, I’d remove the seven-pairs anecdote. The actual issue was distinguishing 6-pin from 8-pin, which the tile-legibility section already covers. I’d retain the general rule about tenpai with zero remaining tiles. I’ve left the guide unchanged for now.

The earlier update is **published and verified**, including the presentation, music, scoring improvements, and design guide. I also fixed a reduced-motion issue found during deployment.

- [Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)
- [Design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md)
- [All deployment checks passed](https://github.com/hiroshi-manabe/tsukikage-mahjong/actions/runs/49061478493)

The live game passed browser checks for riichi, narration, settlement, and mobile draw-screen interactions.

</details>

**編集注**　2件目は公開作業中に追加された発言。[007の手牌確認](002-tiles-and-rounds.md#turn-007)に関するもの。

関連する変更　[`7da3477`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/7da34778902165829e13116a7fe56c30396b9703)・[`9e464e9`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/9e464e94ef1dbc438f4f0c32cd48c06b74e4b7e4)

<a name="turn-089"></a>

## 089　待ち牌が残り0枚のときのテンパイ

**開発者**

> じゃあ、それでお願い。七対子の件は消して、残り0枚でもテンパイという一般論は残しておいて。あと、書き方はあんまりキャッチーにしないで、実務者向けの淡々とした感じにしておいて。GitHubにも反映して。

**Codex の回答要旨**　七対子の個別の経緯を設計ガイドから削り、待ち牌の残り枚数が0枚でもテンパイは成立するという説明を残した。開発者向けに文体も改めた。

<details>
<summary>Codex の返信原文（英語）</summary>

Published the [revised design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md).

- Removed the seven-pairs anecdote.
- Retained the general rule that zero remaining tiles does not invalidate tenpai.
- Rewrote the guide in a restrained, technical style for developers.
- Updated the README link and `AGENTS.md` to maintain that style.

All 55 tests passed, and the published files were verified on GitHub.

[Commit a5c32e9](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/a5c32e94f1f13a43b547504aec0e570f71f7b8a4)

</details>

関連する変更　[`a5c32e9`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/a5c32e94f1f13a43b547504aec0e570f71f7b8a4)

*編集注　ここでいう残り0枚は、待ち牌がすべて河などに見えている場合を指す。自分の手牌と副露だけで4枚を使い切った場合の扱いは、[第16章](016-fifth-tile.md#turn-120)で改めて検討した。*

---

[← 前章](009-tile-geometry.md)　·　[会話の目次](README.md)　·　[次章 →](011-rules-and-rendering.md)
