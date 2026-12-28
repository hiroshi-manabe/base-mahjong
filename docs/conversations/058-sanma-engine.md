# 第58章　三人打ちの牌数、北抜きと空席

2026年12月26日（日本時間）　·　[← 前章](057-player-identity.md)　·　[会話の目次](README.md)　·　[次章 →](059-formats-and-profiles.md)

二人のCPUと遊べる三人打ちを調べた。公開実装で局進行と和了判定の分け方を確認し、牌の総数、北抜きとロンの順序、ツモの支払いなどを決めてから対局を試した。卓の比較では、空席と抜いた北の表示位置に注目した。

関連資料　[三人打ちのルール比較](../research/sanma-rules.md)・[採用した規則](../sanma-rules.md)・[20例のテスト](../../tests/sanma-cases.test.js)・[空席と北の表示](../research/sanma-ui.md)

<a name="turn-413"></a>

## 413　2人のCPUを相手に三人打ちができる作品を探す

**開発者**

> ところで、これまで意識的に避けてきた点が二つある。ひとつは前も言った通りに対人戦だけど、もうひとつは三人麻雀だ。これはぼくがやらないからという理由だけなんだけど、既存のゲームでのサポート状況はどんな感じかな。対人戦じゃないほうで。テキストだけでわかることが多いと思うし、軽く調べてみて。

**Codex の回答要旨**　ゲームBの対局室やゲームCのCPU戦など、1人でも三人打ちができる例を確認した。北の扱いやツモ損には違いがある。共通の仕組みで三人打ちと四人打ちを支え、作品ごとに採用する形式を選ぶ案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

**Three-player mahjong (三麻) is fairly common even in single-player games.** It is well established independently of multiplayer support.

##### Support in existing games

I looked specifically for modes where one human can play against two CPUs.

| Game | Solo sanma | Implementation |
|---|---|---|
| [Game B](../research/sources.md#s197) | Yes | Create a three-player room and add two CPUs |
| [Game C](../research/sources.md#s199) | Yes | Free CPU mode, including [documented sanma gameplay](../research/sources.md#s615) |
| [Game E (mobile)](../research/sources.md#s581) | Yes | Dedicated CPU table, 50 units of in-game currency per match |
| [Game Y](../research/sources.md#s616) | Yes | Browser game with five CPU strength levels and rank progression |
| [Game Y (3D)](../research/sources.md#s617) | Yes | Free play, promotion matches, side bets and other modes |
| [Game BM](../research/sources.md#s618) | Yes | Single-player Switch game supporting both formats |
| [Game BN](../research/sources.md#s619) | Yes | Sanma-exclusive offline game with ten CPU levels |
| [Game A](../research/sources.md#s002) | Limited | Test CPUs simply discard drawn tiles |
| [Game D](../research/sources.md#s015) | Unconfirmed | Published solo rules describe four-player mahjong |
| Game F | Unconfirmed | Could not verify solo sanma support |

Interestingly, Game BM originally supported sanma back in **2000**. This is hardly a recent trend.

##### Rules differ considerably

Even among CPU-based implementations, there is considerable variation.

| Rule | Game Y | Game E (mobile) | Game BN |
|---|---|---|---|
| Remove 2–8萬 | Yes | Yes | Yes |
| Chi | Disabled | Disabled | Disabled |
| North | Always yakuhai | — | Extractable dora |
| Tsumo loss | Yes | — | Yes |
| Starting points | — | 20,000 | — |

Sources: [Game Y rules](../research/sources.md#s616), [Game E rules](../research/sources.md#s550), [Game BN](../research/sources.md#s619). Dashes indicate unverified details.

##### My assessment for Base Mahjong

Given the project's direction as a reference implementation, I think sanma deserves serious consideration.

- **Framework** — Support both three-player and four-player mahjong, with configurable sanma rules.
- **Individual games** — Let authors decide which formats to offer.
- **Base Mahjong** — Offer both as reference examples.
- **月影麻雀** — Four-player only would remain a reasonable choice.

The closest precedent for our project is probably **Game Y**. It demonstrates that sanma fits naturally into a single-player browser game with CPU difficulty settings and progression.

I would still treat sanma as a separate development project. The implications for scoring, CPU strategy, table geometry, statistics, and existing invariants are substantial. Its value to the framework, though, seems considerably greater than I initially expected.

</details>

<a name="turn-414"></a>

## 414　電脳麻将の三人打ち対応とベースの改修規模

**開発者**

> ところで、電脳麻将は三人麻雀に対応してるのかな。そのあたりも含めて、現状のベース麻雀で三人麻雀に対応するにはどのぐらいの改修が必要になりそうか、ちょっと調べてみて。今回はまだ実装しないでいい。

**Codex の回答要旨**　電脳麻将と依存ライブラリは四人打ちを前提とし、3人で開始すると4人目への通知で失敗した。描画や手牌処理を共有しつつ対局エンジンを分ける案を示した。1人での開発なら公開水準まで累計6〜10週、CPUの強さをそろえる段階まで10〜16週との概算だった。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

**電脳麻将 does not currently support three-player mahjong.** Supporting it in Base Mahjong would be a substantial project, but considerably smaller than building another mahjong game from scratch.

##### 1. Upstream support

I checked the current upstream repositories, released packages, and installed dependencies.

| Component | Current version | Sanma support |
|---|---|---|
| [電脳麻将](../research/sources.md#s201) | 2.5.4 | No |
| [majiang-core](https://github.com/kobalab/majiang-core) | 1.4.1 | No |
| [majiang-ai](https://github.com/kobalab/majiang-ai) | 1.3.0 | No |

The four-player assumption runs quite deep. I also ran a few read-only experiments against our installed dependencies.

| Experiment | Actual result |
|---|---|
| Start a game with three players | Crashes while contacting the fourth player |
| Generate a wall | 136 tiles |
| Determine the dora for 一萬 | 二萬 |
| Calculate rankings for three players | Returns four positions |
| Initialize the CPU with three players | Invalid seat assignments or an exception |

These assumptions are embedded in the upstream [game progression](https://github.com/kobalab/majiang-core/blob/master/lib/game.js), [board management](https://github.com/kobalab/majiang-core/blob/master/lib/board.js), [scoring](https://github.com/kobalab/majiang-core/blob/master/lib/hule.js), and [AI tile accounting](https://github.com/kobalab/majiang-ai/blob/master/lib/suanpai.js).

##### 2. Interestingly, there are already precedents

I found two particularly relevant projects.

###### [Game BO](../research/sources.md#s620)

This project uses majiang-core 1.4.1, the same version we use.

It reuses the hand representation, shanten calculation and scoring functions while implementing its own [three-player game controller](../research/sources.md#s621).

###### [Game BP](../research/sources.md#s622)

This project also uses majiang-core 1.4.1 for four-player mahjong. For sanma, it adopts a separate engine derived from [Game BQ](../research/sources.md#s623), with additional handling for furiten, multiple ron and other rules.

Both approaches are worth investigating further. Neither project establishes that we could simply import a complete, sufficiently tested sanma implementation.

##### 3. How much of Base Mahjong would need to change?

| Area | Effort | Main work |
|---|---|---|
| Tile graphics and materials | Very small | Existing assets remain usable |
| Hand representation and shanten | Small | Exclude unavailable tiles from candidates |
| Yaku detection | Small–medium | Sanma-specific rules and North handling |
| Wall and game progression | **Large** | 108 tiles, three seats, replacement draws, calls |
| Scoring | **Large** | Tsumo payments, honba, liability, settlement |
| CPU strategy | **Very large** | Tile accounting, hand evaluation, defense, placement |
| Table layout | Medium | Two opponents, three rivers, central score display |
| North extraction | Medium | Action, animation, indicator, sound and rules |
| Character system | Small | Select two opponents |
| Save and resume | Medium | Three-player validation and replay |
| Statistics | Medium | Separate records, rankings and charts |
| Story and challenge framework | Medium | Variable participant counts |
| Regression tests | **Large** | Verify both formats independently |

###### The CPU is probably the biggest undertaking

Our current CPU improvements build on `majiang-ai`. Even our custom implementation inherits its four-player assumptions.

Additionally, the Strong difficulty's learned evaluation coefficients were derived from four-player Mortal games, as documented in [the CPU design notes](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/base-cpu.md).

Sanma has substantially different strategic characteristics.

- More frequent flushes and expensive hands
- Different effective tile counts
- Different defensive considerations
- North extraction decisions
- Different placement incentives
- Different values for tsumo and ron

I would expect achieving the same level of convincing CPU behavior to take considerable experimentation.

###### The UI is less problematic than I expected

Our existing rendering system already separates much of the tile rendering from the physical seat positions.

We could use the existing bottom, left and right positions, leaving the opposite seat empty. The tile materials, perspective projection, discard animations, meld rendering and most character artwork could be retained.

There would also be more available table space, particularly on portrait phones.

One important architectural distinction would be separating **logical player numbers from physical seat positions**. A three-player game can have three logical players while still using a square table with four possible viewing directions.

##### 4. Recommended architecture

I would preserve the current four-player engine and introduce a second engine behind a common interface.

```text
Base Mahjong
├── Shared game framework
│   ├── Characters and presentation
│   ├── Tile rendering and animation
│   ├── Sound and music
│   ├── Game customization
│   └── Save and statistics interfaces
│
├── Four-player engine
│   ├── majiang-core
│   └── Current CPU
│
└── Three-player engine
    ├── Shared hand and yaku utilities
    ├── Sanma game progression
    ├── Sanma scoring
    └── Sanma CPU
```

This would protect existing four-player behavior and saved games while allowing sanma-specific development to proceed independently.

##### 5. Rough development estimate

These are conventional single-developer effort estimates, assuming we can reuse existing libraries.

| Milestone | Cumulative effort |
|---|---:|
| Playable engine prototype with basic CPUs | 1–2 weeks |
| Playable free matches with existing graphics | 3–5 weeks |
| Release-quality rules, UI, saves and statistics | 6–10 weeks |
| Comparable CPU quality and framework integration | 10–16 weeks |

The largest uncertainty is CPU quality. These estimates are preliminary and exclude extensive alternative regional rules.

##### 6. Is it worth doing?

Given Base Mahjong's current identity as a **reference implementation and customizable game framework**, I think it is.

I would initially limit the scope to:

- Standard Japanese online-style sanma with North extraction
- Free matches
- Existing characters and themes
- Separate statistics
- Existing four-player games remaining fully compatible

Story support, alternative sanma rules and advanced CPU optimization could follow.

I would also investigate the two existing open-source approaches more thoroughly before committing to an engine architecture. There is a reasonable possibility of reducing the development effort substantially.

No implementation changes were made.

</details>

<a name="turn-415"></a>

## 415　公開された実装2例から三人打ちの設計を考える

**開発者**

> じゃあ、まずはその2つのオープンソースの実装についてもう少し詳しく調べて、ベース麻雀ではどういう方針で三麻に対応するのがよさそうか考えてみて。今回はまだ実装しないでいい。

**Codex の回答要旨**　一方は独自ルールが多く、もう一方では赤五が配牌に偏ることや、鳴かれた捨て牌がフリテン判定から漏れることが懸念された。いずれもソースを読んだ段階で実動作は未確認。手牌処理や役判定を再利用し、山、進行、支払い、CPUを三人打ち用に作る案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

My recommendation is to **develop a dedicated three-player engine within Base Mahjong, following Game BO's approach to reusing majiang-core and Game BP's approach to separating game engines.**

Both projects are valuable references. After examining their source code more closely, I would be reluctant to adopt either engine wholesale.

##### 1. Comparison of the two projects

I reviewed the source code and tests at specific revisions of both repositories, including the original engine from which Game BP derives its sanma implementation.

| | [Game BO](../research/sources.md#s624) | [Game BP](../research/sources.md#s625) |
|---|---|---|
| Primary purpose | Specialized sanma variant | General Japanese mahjong |
| Four-player support | No | Yes |
| Sanma engine | Original | Modified third-party engine |
| Relationship with majiang-core | Reuses its hand and scoring functions | Uses it for four-player games |
| CPU | Custom heuristics | Relatively simple heuristics |
| Compatibility with our intended rules | Low | Relatively high |
| Architectural relevance | Very high | High |
| License | MIT | MIT |

##### 2. Game BO — the more interesting architectural precedent

###### How it extends majiang-core

This project uses exactly the same version of `majiang-core` as Base Mahjong, 1.4.1.

It retains several useful components while implementing the three-player game progression independently.

| Component | Implementation |
|---|---|
| Hand representation | `Majiang.Shoupai` |
| Discards | `Majiang.He` |
| Shanten calculation | `Majiang.Util.xiangting` with extensions |
| Winning hand evaluation | `Majiang.Util.hule` with extensions |
| Wall | Original `Shan3` |
| Game progression | Original `Game3` |
| Payments | Original calculation |
| CPU | Original implementation |

Sources: [Game3](../research/sources.md#s626), [winning hand evaluation](../research/sources.md#s627), [settlement](../research/sources.md#s628).

This is encouraging. It demonstrates that majiang-core's four-player assumptions do not prevent substantial reuse.

###### Why I wouldn't simply adopt it

The current implementation has accumulated extensive house rules.

For example:

- Its default tile set contains 116 tiles, including eight flower tiles.
- It uses 七萬 and 九萬 in the default variant.
- Even Game BO’s preset named after Game A contains 116 tiles.
- Four extracted North tiles can be worth eight han.
- Its tsumo calculation includes additional payments.
- It supports special tiles, fever states and unusual seven-pairs interpretations.

These are deliberate features of that particular game. They are deeply integrated into the implementation.

Sources: [Wall configuration tests](../research/sources.md#s629), [wait calculation](../research/sources.md#s630), [North scoring](../research/sources.md#s631).

###### Particularly useful ideas

I liked its handling of North extraction and its testing strategy.

- Announce the extraction.
- Allow opponents to respond.
- Commit the extraction after resolving reactions.
- Record the replacement draw for replay.
- Check tile conservation throughout CPU matches.

The project even has an automated inventory test that plays 100 games normally or 1,000 in its extended configuration.

[North extraction implementation](../research/sources.md#s632) · [Inventory tests](../research/sources.md#s633)

These are excellent ideas for a reference implementation.

##### 3. Game BP — closer to our desired game

Game BP takes a different approach. It switches between two game sessions, with a shared presentation layer.

Its four-player engine is based on majiang-core 1.4.1. Its three-player engine derives from [Game BQ](../research/sources.md#s623).

It already implements many of the features we would want.

- 108 tiles
- 35,000 starting points
- North extraction and winning on an extracted North
- Eight replacement tiles
- Tsumo loss
- Double ron
- Liability payments
- Nagashi mangan
- Riichi restrictions on concealed kans
- South 3 and West extension

Its [sanma test suite](../research/sources.md#s634) contains 25 tests, including a complete match simulation.

###### The underlying engine needed considerable modification

I compared its vendored engine with the original revision it identifies.

Of the 14 TypeScript source files, five have been modified, including the game progression, wall and winning hand evaluation.

One particularly important example concerns wall construction.

| | Original engine | Game BP |
|---|---:|---:|
| Total tiles | 108 | 108 |
| Initial hands | 39 | 39 |
| Dead wall | 14 | 18 |
| Remaining draws | 55 | 51 |
| Fixed replacement capacity | Insufficiently constrained | 8 |

[Original wall implementation](../research/sources.md#s635) · [Modified wall implementation](../research/sources.md#s636)

###### Potential problems I found

Several details would require correction or independent verification before we could trust this implementation.

**Red-five distribution**

The [wall generator](../research/sources.md#s637) shuffles ordinary tiles and then marks the first occurrence of each eligible five as red.

This introduces a substantial distribution bias.

For a particular red five, the probability that it appears somewhere in the initial hands is approximately:

| Method | Probability |
|---|---:|
| Uniformly shuffled physical red tile | 36.1% |
| First occurrence marked red | 83.9% |

That is a rather significant difference for a reference implementation.

**Furiten after a called discard**

The engine removes a called tile from the discard array. Its permanent furiten calculation subsequently consults that same array.

This creates a risk of forgetting that a player previously discarded one of their winning tiles.

[Discard removal](../research/sources.md#s638) · [Furiten calculation](../research/sources.md#s639)

**Liability payments**

Its implementation uses a table-wide responsibility field, and its allocation of honba during a responsibility-payment ron differs from Base Mahjong's existing rules.

We have already invested considerable effort in handling responsibility separately for each yakuman. I would preserve that design.

[Settlement implementation](../research/sources.md#s640)

**CPU strength**

The CPU generally prioritizes tsumo, North extraction, concealed kan, added kan, riichi and finally the discard producing the lowest shanten.

Its call decisions are similarly straightforward. Although its upstream repository is an AI project, Game BP does not include a trained sanma model.

[CPU discard decisions](../research/sources.md#s641) · [Call decisions](../research/sources.md#s642)

These findings come from static source inspection. I have not executed either third-party game or reproduced the suspected gameplay defects interactively.

##### 4. Recommended architecture for Base Mahjong

I considered four approaches.

| Approach | Initial effort | Maintenance | Recommendation |
|---|---|---|---|
| Modify majiang-core throughout to support variable player counts | High | Difficult upstream updates | Poor |
| Adopt Game BO's engine | Medium–high | Extensive house-rule cleanup | Poor |
| Adopt Game BP's engine | Medium | Two substantially different rule systems | Possible |
| Develop our own sanma controller using majiang-core's reusable components | Medium–high | Good | **Recommended** |

I would structure Base Mahjong approximately as follows.

```text
Base Mahjong
├── Shared framework
│   ├── Games, themes and characters
│   ├── Rendering and animation
│   ├── Sound and presentation
│   ├── Save and statistics
│   └── Match interface
│
├── Shared mahjong components
│   ├── Tile representation
│   ├── Hand manipulation
│   ├── Hand decomposition
│   ├── Shanten calculation
│   ├── Yaku evaluation
│   └── CPU evaluation utilities
│
├── Four-player implementation
│   ├── Existing majiang-core referee
│   ├── Existing scoring
│   └── Existing CPU
│
└── Three-player implementation
    ├── Sanma referee
    ├── Sanma wall
    ├── Sanma scoring
    └── Sanma CPU
```

Our existing [worker interface](https://github.com/hiroshi-manabe/base-mahjong/blob/main/src/engine/index.js) is already a useful separation point.

I would introduce the choice of referee behind that interface. Existing games and their presentation scripts could continue receiving essentially the same kinds of events.

###### Scoring deserves particular care

majiang-core's `Util.hule` combines hand interpretation, yaku evaluation, point calculation and selection of the highest-scoring interpretation.

Simply recalculating payments after obtaining its result can become problematic when variant-specific bonuses and payment rules affect the evaluation.

I would initially investigate extracting a small, independently tested portion of the MIT-licensed hand evaluator, preserving its provenance and comparing it against upstream. That would allow the two formats to share hand interpretation while independently calculating payments.

[Upstream scoring implementation](https://github.com/kobalab/majiang-core/blob/master/lib/hule.js)

##### 5. Recommended initial rules

I would use [Game A's ranked sanma rules](../research/sources.md#s002) as the primary reference for the first implementation.

| Rule | Proposed default |
|---|---|
| Starting / return points | 35,000 / 40,000 |
| Uma | +20 / 0 / −20 |
| Match lengths | Single hand, East, South |
| Tiles | 108 |
| Removed tiles | 二萬–八萬 |
| Red fives | One each in pinzu and souzu |
| Chi | Disabled |
| North | Optional extraction |
| North retained in hand | Ordinary non-value wind |
| Winning on extracted North | Allowed with a valid winning hand |
| Replacement tiles | 8 |
| Tsumo loss | Enabled |
| Double ron | Enabled |

Some of these are proposed Base Mahjong defaults. I would conduct a dedicated rules comparison before fixing all the less common cases.

In particular, North extraction deserves its own specification covering ippatsu, riichi, rinshan, furiten, replacement draws, the final draw, and multiple simultaneous winning claims.

##### 6. New invariants worth introducing

Our previous development experience suggests several conditions that should be established from the beginning.

- **Physical tile conservation.** All 108 tiles must remain accounted for throughout play.
- **Uniform physical shuffling.** Red tiles must have their identity before shuffling.
- **Discard history and displayed rivers are independent.** A called discard remains relevant to furiten.
- **North extraction is a separate action.** It must preserve closed-hand status and have independent reaction and replacement handling.
- **Point conservation.** Three balances and outstanding riichi deposits must equal three times the initial score.
- **Consistent evaluation.** The referee, wait preview and CPU must agree on available tiles, yaku and payments.
- **Independent statistics.** Three-player and four-player results must remain distinguishable.
- **Backward compatibility.** Existing four-player saves must replay identically.

I would also adopt Game BO's CPU simulation approach for detecting violations of these conditions.

##### 7. Suggested development sequence

| Phase | Deliverable |
|---|---|
| 1 | Detailed sanma rules specification and reference test cases |
| 2 | Independent game progression, wall and scoring |
| 3 | Headless CPU games and automated invariant checks |
| 4 | Integration with free matches, rendering and animations |
| 5 | Save, statistics and customization support |
| 6 | CPU optimization, difficulty and personality tuning |
| 7 | Full regression testing and documentation |

For the first release, I would support sanma in free matches and allow each game author to decide whether to enable it. Existing story modes could remain four-player.

---

**My overall conclusion is that the independent implementation approach is justified.** We have enough reusable functionality in majiang-core and Base Mahjong to make it practical. The existing sanma projects provide valuable precedents and test cases, but importing either wholesale would introduce considerable verification and maintenance work.

I would also retain the previous broad development estimate. Neither project provides a sufficiently complete CPU and rules implementation to justify substantially reducing it.

No files were changed.

</details>

編集注　ここでの比較は調査当時の版に対するもの。ゲームBPの四人打ちについて挙げた 1.4.1 は、電脳麻将のライブラリ majiang-core の版を指す。三人打ちでの採用規則と手順は[次の検討](058-sanma-engine.md#turn-416)で決めた。

<a name="turn-416"></a>

## 416　北抜きの手順と三人打ちの精算を決める

**開発者**

> じゃあ、その方針で、まずは三麻のルールについて、ゲームAやゲームBなどのメジャーなゲームを詳しく調べて、ベース麻雀でのルールを決めて文書化して。特に北抜きまわりとか、細かいところもお願い。コアなところをデフォルトにして、設定可能なところもそんなに積極的に増やしたくはないな。今回はまだ実装しないでいい。

**Codex の回答要旨**　5作品を比べ、ゲームAとゲームBに共通する任意の北抜きとツモ損を採用した。35,000点持ち40,000点返しで、選べるのは対局の長さだけとした。北を抜いても門前は保つが一発は消え、他家は別に役があればロンできる。検証用に20例を記した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I’ve documented the proposed sanma rules for Base Mahjong, including **20 specific scenarios for future regression tests**.

- [Sanma rules specification](../sanma-rules.md)
- [Comparison research and sources](../research/sanma-rules.md)

Both are linked from the README and design guide.

##### Research findings

I compared five major games. Their treatment of North varies considerably.

| Game | North | Tsumo loss |
|---|---|---|
| [Game A](../research/sources.md#s002) | Optional extraction | Yes |
| [Game B](../research/sources.md#s008) | Optional extraction | Yes |
| [Game C](../research/sources.md#s536) | Value wind for everyone | No |
| [Game H](../research/sources.md#s537) | Permanent dora | Yes |
| [Game E](../research/sources.md#s135) | Ordinary guest wind | No |

##### Adopted rules

I chose the common ground between Game A and Game B, with Game A as the basis for settlement.

| Rule | Decision |
|---|---|
| Starting / return points | 35,000 / 40,000 |
| Uma | +20 / 0 / −20 |
| Tiles | 108, excluding 2–8 manzu |
| Red fives | One each in pinzu and souzu |
| Chi | Disabled |
| North | Optional extraction |
| Tsumo loss | Enabled |
| Honba | 200 points |
| Noten payment | 2,000 points total |
| Double ron | Enabled |
| Dealer continuation | Win or tenpai |
| Extension | One additional wind, 40,000-point threshold |

**The only selectable rule will be match length.** Everything else will use a single standard ruleset.

##### North extraction

The specification covers the following details.

- Extraction preserves menzen but interrupts ippatsu and first-turn privileges.
- Opponents can ron an extracted North with an independent yaku. Chankan itself is not awarded.
- After riichi, only a newly drawn North can be extracted.
- Extracting North does not create discard furiten.
- Winning on the replacement draw awards rinshan kaihou.
- A West indicator increases the value of extracted North, including ura-dora.
- Kans and North extractions share eight replacement tiles while maintaining a 14-tile dead wall.
- Extraction immediately after pon or with zero remaining draws is prohibited.

I also documented interactions with four kans, pending kan-dora indicators, temporary furiten, double ron and responsibility payments.

Some obscure cases lack definitive official documentation. I’ve distinguished product observations, secondary evidence and our own decisions throughout the research notes.

All 37 relevant existing regression tests passed. I also checked the example hands, settlement arithmetic and 25 combinations of kan and North-extraction counts.

**Documentation only.** No game code was changed, and nothing was published.

</details>

<a name="turn-417"></a>

## 417　三人打ちの進行と支払いをCPU対局で検証する

**開発者**

> じゃあ、その方針で、まずは三麻のエンジン部分を実装してみて。そこまで強くならなくてもいい。今回の20ケースもテストに入れておいて。今回はまだ公開しないでいい。

**Codex の回答要旨**　北抜き、連続する補充、ダブロン、責任払い、延長と精算、簡易CPUを実装した。仕様の20例を含む三人打ちの58件が通り、CPU対局100戦663局で供託を含む総点105,000点を保った。画面、保存、成績は次の段階に残した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented the [three-player mahjong engine](../../src/engine/sanma/index.js) locally, following the agreed rules.

- Complete match progression, including extensions and final settlement.
- North extraction, consecutive replacements, furiten, riichi, kans, double ron and responsibility payments.
- A lightweight CPU that considers hand efficiency, visible tiles, dora and defensive play.

**Verification passed.**

| Check | Result |
|---|---:|
| Documented scenarios | 20/20 |
| New sanma tests | 58/58 |
| Full unit test suite | 548/548 |
| CPU simulations | 100 matches, 663 hands |

Every simulated match preserved the 105,000-point total, including deposits.

I also updated the [rules and engine documentation](../sanma-rules.md).

The engine is playable programmatically. Browser UI integration, saved games, statistics and advanced CPU personalities remain for later stages.

Nothing has been published.

</details>

<a name="turn-418"></a>

## 418　三人卓の空席と抜いた北の置き場所を比べる

**開発者**

> じゃあ、次は三麻のUIだね。まずは、ゲームAやゲームBなどのメジャーなゲームで、三麻のときの卓のレイアウトとか、抜いた北をどこに置くかとか、そのあたりを調べてみて。今回はまだ実装しないでいい。

**Codex の回答要旨**　調べた6作品は四角い卓を使い、ゲームAとゲームBでは空席の位置が一定ではなかった。ベースでは対面を空け、各席に最初から抜き北の場所を取り、広い画面では1枚ずつ並べ、狭い画面では北1枚と枚数で示す案を勧めた。ロンの受付中は確定枚数に加えない。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I looked at six major mahjong games, including actual gameplay, replays and published screenshots. I also opened a Game A replay and checked the same hand at desktop size, 375 × 502 and 502 × 375.

My recommendation is to **retain the square table, leave the opposite seat vacant, and use different North displays depending on available space.**

##### 1. Table layout

| Game | Vacant seat | Scores | Extracted Norths |
|---|---|---|---|
| [Game A](../research/sources.md#s555) | Varies by seating | Center | One tile with ×n |
| [Game B](../research/sources.md#s557) | Varies by seating | Center | Individual tiles |
| [Game F](../research/sources.md#s643) | Opposite in the example | Center | Individual tiles |
| [Game C](../research/sources.md#s561) | Opposite in the example | Center | No extraction |
| [Game E (mobile)](../research/sources.md#s644) | Opposite in the replay | Center | No extraction shown |
| [Game H](../research/sources.md#s645) | Opposite in the example | Outer rails | No extraction |

All six retain a four-sided table. I found no examples among these games that rearrange the players into a triangle.

The last three are useful layout references, although their North rules differ from ours. [Game C rules](../research/sources.md#s536) make North a value wind, while [Game H](../research/sources.md#s537) always counts it as dora.

###### An interesting difference

Game A and Game B don't necessarily leave the opposite seat vacant.

Game B examples show all three possibilities.

- [Opposite vacant](../research/sources.md#s557)
- [Left vacant](../research/sources.md#s646)
- [Right vacant](../research/sources.md#s647)

The corresponding side of the central score display is also left empty.

For Base Mahjong, I would always leave the opposite seat vacant. Since we're playing against CPUs, we can prioritize visual balance and make better use of the available space. This also simplifies the meaning of 上家 and 下家.

##### 2. Where extracted Norths go

There are two particularly useful approaches.

###### A. Game A — one tile and a counter

[Portrait example showing all four extracted Norths](../research/sources.md#s555)

Game A reserves a position at the right end of each player's rack, as viewed by its owner.

| Player | Screen position |
|---|---|
| Self | Bottom right |
| 上家 | Bottom left |
| 下家 | Top right |
| Opposite, when occupied | Top left |

Additional extractions update the counter without consuming additional space.

These examples illustrate the progression particularly well.

[北 ×1](../research/sources.md#s648) · [北 ×2](../research/sources.md#s649) · [北 ×3](../research/sources.md#s650)

The arrangement also works alongside exposed melds, as seen in [this gameplay recording at 7:29](../research/sources.md#s554).

###### B. Game B and Game F — individual tiles

Each extracted North is placed face up in a separate row, slightly inward from the player's melds.

- [Game B — two Norths per opponent, alongside two pons](../research/sources.md#s557)
- [Game B — three Norths belonging to the player](../research/sources.md#s646)
- [Game F — two Norths, three opposing pons and a riichi](../research/sources.md#s643)

I prefer this approach visually. It preserves the physical character of mahjong, and the number of extracted tiles is immediately apparent.

The disadvantage is the space required, particularly when combined with our two-tier kan layout.

##### 3. North extraction controls and effects

| Situation | Observed presentation |
|---|---|
| Extraction available | Game A displays 「抜く」 near the hand. Game B offers 「北抜き」 and 「スキップ」. |
| Extraction declared | Game A briefly displays 「キタ」. Game B uses a character cut-in with 「北抜き」. |
| Consecutive extractions | A new decision is offered after each replacement draw. |
| Winning hand | Game B lists 「抜きドラ」 separately from ordinary and ura dora. |

Useful examples include [Game A's consecutive extractions at 6:52](../research/sources.md#s554), [Game B's selection prompt](../research/sources.md#s651), [a ron on North extraction](../research/sources.md#s559) and [the resulting scoring presentation](../research/sources.md#s652).

Game B also provides an [automatic extraction option](../research/sources.md#s544). I would retain our earlier decision to make extraction manual.

##### 4. Recommended layout for Base Mahjong

The basic arrangement would be as follows.

```text
┌──────────────────────────────────────┐
│           Dora indicators       北北 │
│                                      │
│ H                                H   │
│ A       River          River     A   │
│ N            ┌────────┐          N   │
│ D            │ Scores │          D   │
│              └────────┘              │
│               River                  │
│ 北北                                 │
│                              北北北  │
├──────────────────────────────────────┤
│             Player's hand            │
└──────────────────────────────────────┘
```

The North groups illustrate possible placement independently. There are only four North tiles in total.

| Element | Desktop / landscape | Portrait |
|---|---|---|
| Projection | Existing perspective | Existing parallel projection |
| Opponents | Left and right | Left and right |
| Extracted Norths | Individual tiles where space permits | 北 ×n |
| Dora indicators | Above the central display | Above the central display |
| Scores | Three central scores | Three central scores |
| Player portraits | Beside their respective racks | Beside racks or near their upper ends |

Moving the dora indicators toward the vacant seat is particularly attractive. Game A's compact display and Game E (mobile) both demonstrate how this space can be used effectively. It would also free up the upper corners for character portraits on small screens.

I would move the central display slightly upward and use the recovered space to improve river readability, while retaining some open felt.

##### 5. Additional design invariants

I would introduce the following conditions when implementing sanma.

- Extracted Norths remain visually distinct from discards, melds and dora indicators.
- The extraction display has reserved space from the beginning of the hand.
- Extracting another North never moves or resizes existing melds, hands or discards.
- The display method stays consistent throughout a hand at a given viewport size.
- A declared North remains identifiable during the opportunity to ron. The confirmed extraction count increases only after that opportunity passes.
- The extraction count represents physical tiles. For example, when 西 is the dora indicator, two extracted Norths still display **北 ×2**, even though they contribute four dora.
- The vacant seat has no score, turn indicator, river, portrait or riichi stick.
- River capacity is calculated separately for three-player mahjong. Our existing 27-discard reservation was derived specifically for four players.

The existing sanma engine already provides the information needed for these displays, including the pending extraction state.

**My preferred direction is the physical presentation of Game B and Game F, combined with Game A's compact representation whenever space is limited.** I would compare these in mockups before settling on the precise breakpoint, especially with four kans and on the iPhone SE 3.

No implementation or repository changes were made.

</details>

編集注　抜いた北の現物を示す配置と、牌1枚に枚数を添える配置を区別した。[三人卓の比較表](../research/sanma-ui.md)に端末と観察条件を記載した。

---

[← 前章](057-player-identity.md)　·　[会話の目次](README.md)　·　[次章 →](059-formats-and-profiles.md)
