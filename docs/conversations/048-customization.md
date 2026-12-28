# 第48章　雀士一覧の共通化と作品ごとのカスタマイズ

2026年12月23日（日本時間）　·　[← 前章](047-statistics.md)　·　[会話の目次](README.md)　·　[次章 →](049-work-levels.md)

[対局成績](047-statistics.md#turn-339)に続いて、雀士一覧の操作をベースと月影で共通にした。さらに、ほかの作品を作る人がどこまで共通の実装を使えるかを五つの試作で調べた。最後に、画像と設定で作った作品の一部だけにJavaScriptを加える場合を検討した。ここでいうレベル1と2は、前章の成績機能の区分とは別のものである。

関連資料　[ベースの雀士一覧の追加](https://github.com/hiroshi-manabe/base-mahjong/commit/7ee6916)・[共通化の変更](https://github.com/hiroshi-manabe/base-mahjong/commit/16e9947)・[作品とテーマ](../mahjong-game-design.md#作品とテーマ)・[カスタマイズの設計案](../game-customization.md)・[実装計画](../game-customization-plan.md)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-340"></a>

## 340　ベースからも16人の雀士を閲覧する

**開発者**

> ベースにも雀士一覧を実装しといて。

**Codex の回答要旨**　ベースのタイトルに「雀士一覧」を追加した。対局相手の指定を変えずに、表情や場面ごとの絵、セリフ、対戦成績を確認できるようにした。

<details>
<summary>Codex の返信原文（英語）</summary>

Added **「雀士一覧」** to the [Base Mahjong title screen](https://hiroshi-manabe.github.io/base-mahjong/?game=base).

All 16 characters have browsable profiles featuring:

- Standing portraits and three expressions
- Playing-style charts
- Riichi, call, win and yakuman artwork
- Scene-specific dialogue
- Your statistics against each character

Browsing does not change your selected opponents.

Published and verified on desktop, portrait and landscape mobile layouts. All release checks passed.

</details>

<a name="turn-341"></a>

## 341　雀士一覧と対局相手の選択を共通化する

**開発者**

> 雀士一覧の基本機能は共通にして、ベースと月影はそれに対するカスタマイズみたいな感じの実装でお願い。

**Codex の回答要旨**　人物の選択や席の割り当て、場面の切り替え、試聴などを共通化した。ベースと月影は、それぞれの一覧の構成や表示する内容を指定する。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published the [shared roster component](https://github.com/hiroshi-manabe/base-mahjong/blob/main/src/games/book.js).

**Common functionality**
- Character selection and seat assignment
- Portraits, expressions and scene switching
- Dialogue selection and optional voice playback
- Playing-style charts and opponent statistics

**Game-specific customization**
- [Base](https://hiroshi-manabe.github.io/base-mahjong/?game=base) — compact layout and text dialogue
- [Tsukikage](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage) — biographies, artwork and recorded voices

Future games can customize the shared component through their own `book` configuration.

All 259 unit tests passed. GitHub Actions passed on retry, and both deployed games were verified in Chromium and WebKit.

</details>

<a name="turn-342"></a>

## 342　どこまでをベース麻雀で扱うか

**開発者**

> あと、例えばメジャーな麻雀ゲームを想定して、どこまでのカスタマイズをベース麻雀の枠組みでサポートするか、どこから先は独自開発に任せるかのラインを考えたいと思う。例えば、最近ネットで話題になった「治安の悪すぎる麻雀ゲーム『ゲームBB』」とかは明らかにスコープ外だと思う。でも、普通に見えるゲームでも、ベース麻雀の枠組みで実装するにも相当なカスタマイズが必要になりそうだ。それにあたって、例えば、メジャーな麻雀ゲームを数個選んで、著作権とかが問題にならないレベルにモザイクをかけて、ベース麻雀の中の作品にできるかを試して、できないことがあれば合理的な範囲でフレームワークのカスタマイズ性の拡張を考える、というアイデアがある。けっこうな作業になるかもしれないけど、どうかな。今回は作業しないでいい。

**Codex の回答要旨**　5製品を選び、異なる画面構成や演出を共通の対局処理につないで試すことを提案した。複数の作品に必要な機能と、作品に固有の処理を分けて評価する。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think this is an excellent next project, especially given Base Mahjong’s positioning as a **reference implementation for developing mahjong games**.

The question is how much individuality a game can have while retaining the benefits of the shared framework.

#### 1. Benchmark games

I would initially select five games with substantially different design philosophies.

| Game | What it would test |
|---|---|
| Game A | Minimal presentation, information density, competitive play |
| Game B | Character-driven presentation, reactions, cosmetics |
| Game F | Modern character UI, elaborate effects and customization |
| Game C | Arcade-style effects, commentary, dramatic presentation |
| Game D | Compact, traditional, mobile-oriented interface |

Game E and Game G would also be useful as more demanding secondary benchmarks.

I would create original experimental games inspired by their design characteristics, using original artwork, fictional characters and independent graphic designs. We could use mosaics or masking in private comparison materials where appropriate.

#### 2. Proposed architectural boundaries

I would distinguish four levels of customization.

| Level | Responsibility | Examples |
|---|---|---|
| **Core** | Framework | Rules, scoring, game progression, CPU, saved games |
| **Components** | Framework | Table rendering, character roster, statistics, settings, replay |
| **Presentation** | Individual game | Layout, artwork, animation, music, voices, characters |
| **Extensions** | Individual game through defined interfaces | Commentary, special effects, achievements, additional screens |

Individual games should be able to replace entire presentation components when necessary.

For example, a Game A-inspired game should be able to dispense with character portraits entirely. An arcade-inspired game should be able to introduce continuous commentary without modifying the mahjong engine.

#### 3. Where I would draw the line

| Feature | Recommended scope |
|---|---|
| Different table geometries and camera angles | Framework |
| Different tile materials and designs | Framework |
| Completely different title screens | Framework |
| Character portraits, dialogue and reactions | Framework |
| Game-specific winning animations | Framework |
| Optional live commentary | Extension |
| Story mode | Extension |
| Character progression | Extension |
| Online matchmaking and accounts | Separate subsystem |
| Gacha, currencies and monetization | Independent development |
| Walking around a mahjong parlor | Independent development |
| Physical cheating, fighting and environmental interaction | Independent development |

I agree that Game BB would be outside our intended scope. Its surrounding simulation would require a substantially different game architecture.

#### 4. How I would conduct the experiment

For each benchmark, I would prototype the following scenes.

- Title screen
- Match setup and character selection
- Ordinary gameplay
- Calls and riichi
- Winning and yakuman presentations
- Exhaustive draws
- Point transfers
- Final standings
- Statistics and character gallery
- Settings

Each prototype would use the actual Base Mahjong engine wherever practical.

Then I would classify every difficulty encountered.

- Already supported
- Achievable through game-specific configuration
- Requires a reusable framework extension
- Requires an individual implementation
- Outside the framework's intended scope

#### 5. Avoiding excessive abstraction

This is probably the most important part.

I would resist adding a framework feature simply because one benchmark needs it. A reasonable decision rule would be:

- **Two or more games need it:** consider a shared component.
- **One game needs it, but others could reasonably benefit:** consider an extension interface.
- **Only one game has a compelling reason to use it:** keep it within that game.

I would also measure how much game-specific code each prototype requires, how many changes it requires to existing shared code, and whether those changes introduce regressions in Base or Tsukikage.

#### 6. Long-term objective

Ideally, adding another game would eventually look something like this:

```text
src/games/
  base/
  tsukikage/
  new-game/
    game.js
    presentation.js
    roster.js
    dialogue.js
    music.js
    themes.js
    styles.css
    assets/
```

The developer of `new-game` should rarely need to edit files outside that directory.

I would consider that a much more meaningful measure of success than the number of customization options available.

**My recommendation is to pursue this as a dedicated framework development project**, keeping the experimental games separate from the publicly selectable works. We could publish the resulting architectural improvements, documentation and original examples once they have demonstrated their usefulness.

No work performed this time.

</details>

**編集注**　ここで挙げた四つの区分は、処理を誰が実装するかを整理したもの。[344](#turn-344)の二つのレベルは、作品を作るときに何を用意するかで分けている。

<a name="turn-343"></a>

## 343　同じ対局処理で5通りの画面を試す

**開発者**

> じゃあ、その方針で、まずはその5作品について、ベース麻雀の枠組みでどこまでできるか実際に試してみて。で、フレームワーク側で対応したほうがよさそうなところを洗い出して。今回はまだ公開しないでいい。

**Codex の回答要旨**　五つの試作で一局戦を行い、対局後に成績が残ることを確認した。既存の2作品のIDを借りたため、独立した作品の登録とバックアップの扱いが課題として残った。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I built and tested **five playable prototypes** using the actual Base Mahjong engine.

Open the interactive comparison · Offline comparison · Detailed findings

Five prototype title screens

| Reference | Prototype | Main experiment |
|---|---|---|
| Game A | 線譜 | Minimal presentation, parallel table, score differences |
| Game B | 花灯り | Character-focused presentation and stickers |
| Game F | 夜行零時 | Coordinated visual and music presets |
| Game C | 極点 | Arcade effects and live text commentary |
| Game D | すみれ卓 | Compact table and repositionable controls |

The comparison includes **195 screenshots**, covering desktop, portrait and selected landscape scenarios.

#### Recommended framework improvements

In priority order:

1. **Unified game registration.** Adding a third game currently requires changes across multiple shared modules, including the match worker.
2. **Optional character features.** Support games without portraits, dialogue or voice assets.
3. **Customizable table layouts.** Let games select projection and control placement while preserving shared layout invariants.
4. **Presentation and event interfaces.** Support replaceable animations, commentary and reactions with centralized timing management.
5. **Customizable result screens.** Retain shared scoring and statistics logic while allowing independent presentation.

I would keep story progression, commentary content and cosmetic collections within individual games.

#### Verification

- All 195 scene and interaction checks passed.
- All five prototypes completed fresh one-hand matches and recorded their results.
- All 259 existing unit tests passed.
- The experimental adapter required 17 runtime substitutions across seven shared files.

The prototypes reuse Base and Tsukikage assets and underlying game IDs. They are functional architectural experiments, with independent registration and backup compatibility still unresolved.

**Nothing was published.** The production implementation remains unchanged.

</details>

**編集注**　比較画面、報告書、試作の画像は手元で確認するための資料だった。返信では資料名のみを残した。[比較条件と結果](../research/game-customization.md)に検証した範囲と試作の制約をまとめた。

<a name="turn-344"></a>

## 344　静的な素材と設定で作れる範囲を決める

**開発者**

> こういうのを考えている。カスタマイズのレベルを2段階にする。レベル1では基本的に静的コンテンツの入れ替えに対応する。その範囲でできる限り柔軟に対応できるようにフレームワーク側で頑張っておく。例えば、画面のUIを全部画像にするとかも対応できるようにする。あと、山牌を表示するモードとかも用意してもいいかもしれない。あと、牌の開示とか含めて、いろいろ。ベースと月影はこの範囲。レベル2では、JavaScriptとかで、好きな効果を入れたり、大幅な改変ができるようにする。既存のゲームの模倣はこのレベルでできるようにする。この範囲を超えるゲームについては、ここのリポジトリ自体（ソースコードと各種文書）がリソースということにする。どうかな。今回は作業しないでいい。

**Codex の回答要旨**　ベースと月影を、個別のプログラムを必要としないレベル1の作例にする方針を提案した。レベル2では、独自の処理を加えたり、画面を丸ごと差し替えたりできるようにする。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think this is a very good architectural direction. It also gives Base Mahjong a clearer purpose as a reference implementation.

I would define the two levels as follows.

#### Level 1 — Declarative customization

**Someone without programming experience should be able to create a complete mahjong game.**

A game would consist primarily of images, audio, text and configuration files. The framework would provide the behavior.

| Category | Customizable elements |
|---|---|
| Title screen | Background, logo, button images, layout, transitions |
| Navigation | Menu structure, available screens, labels, icons |
| Characters | Portraits, expressions, illustrations, personalities, dialogue, voices |
| Table | Geometry, perspective, materials, rails, visible tile walls |
| Tiles | Faces, backs, materials, highlights, placement variation |
| Presentation | Riichi, calls, wins, yakuman, draws, point transfers |
| Information | Tile disclosure, waiting tiles, hints, discard assistance |
| Audio | Music pools, scene assignments, sound effects, voice timing |
| Statistics | Available statistics, charts, presentation |
| Rules | Supported rule combinations and defaults |

I particularly like your idea of supporting entirely image-based interfaces. For example, a designer could supply a complete illustrated title screen, define interactive regions, and provide images for normal, pressed, selected and disabled states.

The framework would still manage input, accessibility, responsive scaling and dynamic information.

I would make **Base and Tsukikage strict Level 1 implementations**. Neither should require game-specific JavaScript. Whenever either needs an exception, we should reconsider whether the framework is missing a generally useful capability.

#### Level 2 — Programmatic customization

Developers would have access to JavaScript interfaces for substantially greater freedom.

Examples include:

- Custom table rendering and camera behavior
- Original winning animations
- Live commentary systems
- Character-specific reactions
- Alternative match setup screens
- Custom result and statistics screens
- Story modes and progression systems
- Additional gameplay assistance

The framework would expose game state, events, presentation controls and player actions through documented interfaces.

I would retain shared responsibility for legal actions, scoring, game progression, information visibility and saved-game integrity.

A particularly important design decision is that **Level 2 should allow entire components to be replaced**. Having hundreds of narrowly defined customization options would still leave developers constrained by our original design assumptions.

#### Beyond Level 2 — Independent development

Games requiring fundamentally different mechanics or architectures could use the repository as a development resource.

This includes the source code, rendering techniques, research notes, design decisions, regression tests and accumulated implementation knowledge.

I would explicitly recognize this as a supported use of the project, without promising framework compatibility.

#### Applying this to our five benchmarks

| Reference | Level 1 target | Level 2 additions |
|---|---|---|
| Game A | Minimal interface, parallel projection, optional portraits, visible walls | Specialized competitive UI and replay analysis |
| Game B | Character presentation, cosmetics, illustrated menus | Interactive reactions and elaborate custom effects |
| Game F | Coordinated visual sets, character artwork, animated menus | Advanced character animation and presentation |
| Game C | Arcade styling, dramatic effects, sound assignments | Context-sensitive commentary and specialized effects |
| Game D | Compact layouts, image-based buttons, traditional table | Distinctive interaction and presentation behavior |

These would be architectural targets for comparable original games.

#### One principle I would emphasize

**Level 1 should remain genuinely declarative.**

It would be tempting to gradually introduce conditional expressions, variables, loops and increasingly complicated animation definitions into configuration files. Eventually, we would have invented a poorly documented programming language.

I would draw the boundary wherever custom logic becomes necessary. That is precisely what Level 2 is for.

#### How I would proceed

1. Define the responsibilities and guarantees of both levels in a design document.
2. Convert Base and Tsukikage into pure Level 1 games.
3. Revisit the five experimental games and measure how far Level 1 can accommodate each.
4. Introduce Level 2 interfaces where the experiments demonstrate a genuine need.
5. Publish a minimal Level 1 example and a representative Level 2 example, accompanied by developer documentation.

I particularly like that this gives us a practical criterion for deciding whether a new feature belongs in the framework. Features such as visible tile walls are reasonable Level 1 candidates. An elaborate contextual commentary system can remain a Level 2 implementation.

That should allow the framework to become quite capable without accumulating every individual game's design decisions.

No changes made this time.

</details>

<a name="turn-345"></a>

## 345　役満の演出だけにJavaScriptを使う場合

**開発者**

> そうだね。あと、言うまでもないけど、レベル1の2の間はシームレスで。ほぼレベル1で実装して、どうしてもちょっとだけ必要なところをレベル2でカスタマイズするとかもできるように。

**Codex の回答要旨**　一つの作品内で二つのレベルを併用する。作品全体のモード切り替えを設けず、場面ごとにイベントの通知を受け取る、標準の表示に効果を加える、表示を置き換えるという三つの方法を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

Absolutely. **The two levels should coexist within a single game.** There should be no explicit mode switch or migration process.

For example, a game could be entirely declarative except for a custom yakuman animation.

```text
my-game/
  game.json
  characters/
  images/
  music/
  voices/
  extensions/
    yakuman.js
```

I would support three ways of extending individual components.

| Method | Example |
|---|---|
| **Observe** | Trigger custom commentary when someone declares riichi. |
| **Augment** | Add a special visual effect to the standard winning animation. |
| **Replace** | Supply an entirely original point-transfer screen. |

Each component would independently support these approaches. Everything left unspecified would retain its Level 1 behavior.

I would also establish the following architectural requirements:

- Adding one extension must never require rewriting unrelated components.
- Extensions can reuse the framework's existing components and rendering functions.
- Removing an extension restores the standard behavior wherever a default exists.
- Framework updates should preserve compatibility with documented extension interfaces.
- Level 1 configuration remains available to Level 2 code.

Ideally, a game could be **99% Level 1 and 1% Level 2**, with that 1% consisting of just a few lines of JavaScript.

I'd make this a fundamental design principle of the framework.

</details>

---

[← 前章](047-statistics.md)　·　[会話の目次](README.md)　·　[次章 →](049-work-levels.md)
