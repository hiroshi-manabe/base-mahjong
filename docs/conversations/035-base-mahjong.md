# 第35章　リファレンス実装の範囲とベース麻雀への改名

2026年12月20日（日本時間）　·　[← 前章](034-backs.md)　·　[会話の目次](README.md)　·　[次章 →](036-reveal-center.md)

対戦相手を選べるフリー対局の検討から、他の開発者が実装の参考にする場合にどこまでの機能が必要かという話になった。プロジェクト名を「ベース麻雀」（Base Mahjong）に変え、従来の卓や登場人物を含む外観に「月影」（Tsukikage）というテーマ名を残すことにした。

関連資料　[改名と公開](https://github.com/hiroshi-manabe/base-mahjong/commit/20ddfd78b00918c9d62538b38285cff8c4ec59c1)・[改名前のREADME](https://github.com/hiroshi-manabe/base-mahjong/blob/3c48d9a97999848dabc5084d529662cd3a038455/README.md)・[ベース麻雀の概要](../../README.md)・[設計と検証](../mahjong-game-design.md)・[比較調査](../research/README.md)

<a name="turn-237"></a>

## 237　リファレンス実装とフリー対局

**開発者**

> ところで、このプロジェクトは、直接このゲームのプレイヤーを獲得するというよりも、麻雀のリファレンス実装という性格にする方向を考えている。そのうえで、そのリファレンス実装の中に、フリー対局モード（16〜32程度のキャラクターとランダム・あるいは選んで対局する）やキャラクターごとの打ち方の癖とか、そのあたりはスコープに入ると思うかな。

**Codex の回答要旨**　対戦相手の指名とランダム選択、人物ごとの打ち方も、遊べる麻雀ゲームの実装例に含める案を示した。まず16人に6〜8種類の雀風を割り当てる。強さと雀風を別に設定し、守備型の相手が実際に放銃を避けるかなどを自動対局で確かめる。

<details>
<summary>Codex の返信原文（英語）</summary>

I think **both free play and character-specific playing styles belong within the scope of a reference implementation**, provided we define that scope carefully.

The distinction I'd make is between a reference implementation of riichi mahjong rules and a reference implementation of a **complete riichi mahjong game**. 月影麻雀 has already developed considerably in the latter direction. Our work on tile rendering, responsive layouts, animation, sound, accessibility and game progression reflects that.

#### What I'd include

| Feature | Recommendation |
|---|---|
| Free play against randomly selected opponents | Core |
| Manual opponent selection | Core |
| Character-specific playing styles | Core |
| 16–32 selectable characters | Include as example content |
| Character-specific illustrations and voices | Include where practical |
| Difficulty settings | Include |
| Character profiles and statistics | Optional |
| Character progression and unlocks | Outside scope |
| Gacha, currencies and daily missions | Outside scope |
| Elaborate character stories | Outside scope |

#### Character-specific playing styles

I find this particularly interesting from a reference implementation perspective. There are several design problems worth demonstrating.

For example, we could implement configurable tendencies along these dimensions.

| Dimension | Possible tendencies |
|---|---|
| Calling | Closed-hand oriented ↔ aggressive calling |
| Riichi | Frequent riichi ↔ frequent damaten |
| Defense | Conservative ↔ aggressive pushing |
| Hand value | Speed ↔ high-value hands |
| Hand development | Flexible ↔ committed to particular yaku |
| Kan | Reluctant ↔ enthusiastic |
| Situational judgment | Individual hand value ↔ final placement |

I'd separate **playing strength** from **playing personality**. A defensive character can be strong or weak, as can an aggressive character.

I'd also separate the character definition from the AI implementation. For example, a character could be defined through a configuration file containing its appearance, voice, name, playing tendencies and AI parameters.

This would allow another developer to create an entirely different cast without modifying the game engine.

There are also some worthwhile engineering principles to document.

- Every character observes the same information available to a human player.
- Personality never overrides the rules of legal play.
- A neutral AI configuration remains available as a baseline.
- Decisions can be reproduced using fixed random seeds.
- Playing tendencies can be verified statistically through automated matches.

That last point would be particularly valuable. If a character is described as defensive, we should be able to demonstrate that behavior through actual gameplay statistics.

#### How many characters?

I'd initially aim for **16 characters with perhaps 6–8 underlying playing styles**, allowing individual variation within each style.

Sixteen is already enough to demonstrate character selection, random matchmaking without duplication, differentiation, resource loading and data-driven extensibility. Expanding to 32 later should be straightforward.

#### The broader direction

I'd propose the following definition of the project.

> 月影麻雀 is an open-source reference implementation of a complete, playable Japanese riichi mahjong game, covering rules, game progression, computer opponents, presentation, interaction and audiovisual design.

Under that definition, the criterion for adding a feature becomes fairly clear.

**Would implementing this feature help someone else understand how to build a good mahjong game?**

Free play and differentiated computer opponents both satisfy that criterion. In fact, I think character-specific AI could become one of the more distinctive and useful parts of this project, alongside the work we've already done on table rendering and game presentation.

</details>

<a name="turn-238"></a>

## 238　他のゲームの対戦相手と打ち方

**開発者**

> じゃあ、まずは他の麻雀ゲームで、フリー対局とか、キャラクターごとの打ち方の癖とかをどういうふうにしているか調べてみて。

**Codex の回答要旨**　「麻雀 雷神」の手役・鳴き・押し引きの3項目に立直傾向を加え、強さとは別に表示する案を示した。「AI麻雀」の雀風による相手選びや、「雀天」のCPU同士の対局で打ち方を検証する方法を紹介した。配牌やツモを操作せず、打牌や鳴きの判断で個性を出す。

<details>
<summary>Codex の返信原文（英語）</summary>

I investigated both modern online mahjong games and traditional single-player mahjong games. The latter turned out to be particularly relevant to what we're considering.

**A roster of 16–32 selectable opponents with individual playing tendencies has plenty of precedent.** Interestingly, I also found a browser-based mahjong game whose developer has published details of its AI implementation and testing methodology.

#### 1. Comparison of existing games

| Game | Opponent selection | Playing personality |
|---|---|---|
| [麻雀 雷神 -Rising-](https://majandofu.com/online-mahjong-majanrising) | Manual selection | Five strength levels and three personality dimensions |
| [本格AI搭載 銀星麻雀](https://www.silverstar.co.jp/02products/ai_gmahjong/) | 20 selectable opponents | Different strengths and tendencies, including a character who rarely calls |
| [みんなの麻雀](https://play.google.com/store/apps/details?hl=ja&id=jp.co.unbalance.android.mjminna) | 30 opponents across 10 mahjong parlors | Individual personalities and difficulty levels |
| [麻雀 昇龍神](https://media.jannavi.net/mahjong-shoryujin/) | Eight initial opponents, expandable to 24 according to the review | Three personality dimensions, each rated on five levels |
| [雀天](https://janten.net/) | 29 CPU characters, plus four neural-network opponents on desktop | Multiple decision profiles |
| [AI麻雀 Version 14](https://game.e-frontier.co.jp/ai/mahjong14/manual.pdf#page=13) | Manual, random, strength-based and style-based selection | Riichi, damaten, calling and hand-development preferences |
| [役満Wii](https://www.nintendo.co.jp/wii/wiiware/waqj/pdf/man_waqj.pdf#page=26) | Manual and random selection | Includes CPU replicas of actual players |
| [Wi-Fi対応 役満DS](https://www.nintendo.co.jp/ds/aykj/family/index.html) | Character-based opponents | Each character has a recognizable playing style |
| [カスタム麻雀](https://www.success-corp.co.jp/software/sl2500/custom_majan/index.html) | Selectable and editable CPU profiles | User-configurable decision tendencies |
| [麻雀格闘倶楽部](https://p.eagate.573.jp/game/mfc/playguide/contents/mode_beginner.html) | Dedicated matches against three professional-player CPUs | Multiple decision routines |
| [THE 麻雀](https://www.d3p.co.jp/switch/mahjong/) | Selectable difficulty in free play | Separate league mode features approximately 500 characters |

The roster sizes are documented product features. I haven't independently measured each game's AI behavior through statistical playtesting.

#### 2. 麻雀 雷神 — probably the best reference for us

雷神 has a particularly sensible design.

Its single-player mode is divided into two experiences.

- **フリー対局** — choose opponents and play freely.
- **雷神バトル** — progress through 96 challenges with different opponent combinations.

The developer's [Google Play listing](https://play.google.com/store/apps/details?hl=ja&id=am.ate.android.olmahjong) confirms these modes.

More importantly, according to an [illustrated review from 2022](https://majandofu.com/online-mahjong-majanrising), its CPU characters have five strength levels and three behavioral dimensions.

| Dimension | One extreme | Other extreme |
|---|---|---|
| 手役傾向 | Speed | Hand value |
| 鳴き傾向 | Frequent calls | Closed hands |
| 押し引き | Aggressive pushing | Conservative folding |

This is remarkably close to the direction we discussed.

I particularly like how understandable these three dimensions are. Even a relatively inexperienced player can anticipate what an opponent might do.

The distinction between strength and playing personality is also important. A player who frequently calls can be either highly competent or reckless.

#### 3. AI麻雀 — the most interesting free-play selection system

The Windows game AI麻雀 Version 14 has a feature I hadn't originally considered.

According to its [official manual, pages 13–14](https://game.e-frontier.co.jp/ai/mahjong14/manual.pdf#page=13), players can choose opponents using a variety of criteria.

| Selection | Behavior |
|---|---|
| 指名 | Choose individual opponents |
| おまかせ | Select opponents randomly |
| 接待 | Select weak opponents |
| 最強 | Select strong opponents |
| 絶好調 | Select opponents with good recent results |
| 落ち目 | Select opponents with poor recent results |
| 黙聴 | Select opponents who favor damaten |
| 美意識 | Select opponents who pursue better hands even after reaching tenpai |
| リーチ | Select frequent riichi players |
| 鳴き | Select frequent callers |

For certain categories, the game randomly chooses three of the four best-matching opponents.

This is an excellent idea for a reference implementation.

A player who wants to practice defending against aggressive riichi players can immediately create that environment. Someone who struggles against opponents who call frequently can do the same.

It also solves a usability problem that emerges when the roster becomes large. Players don't need to memorize everyone.

The game additionally provides a [CPU-only demonstration mode](https://game.e-frontier.co.jp/ai/mahjong14/manual.pdf#page=42), with the option to observe everyone's hands. That would be particularly useful for studying AI behavior.

#### 4. 役満シリーズ — modeling actual players

Nintendo's approach is also worth examining.

##### 役満DS

Nintendo explicitly describes different playing styles for its characters.

- [Mario](https://www.nintendo.co.jp/ds/aykj/family/index.html) — balanced attack and defense.
- [Peach](https://www.nintendo.co.jp/ds/aykj/beginner/index.html) — cautious, avoids dealing into opponents.
- [Luigi](https://www.nintendo.co.jp/ds/aykj/expert/index.html) — attacks through riichi.

These are immediately understandable character descriptions that require very little statistical knowledge.

##### 役満Wii

The [official manual, pages 26–28](https://www.nintendo.co.jp/wii/wiiware/waqj/pdf/man_waqj.pdf#page=26) describes the following sequence.

1. Select manual or automatic opponent selection.
2. Choose three opponents.
3. Confirm or reconsider the lineup.
4. Choose 東風戦 or 半荘戦.
5. Determine seating and the starting dealer separately.

It also has a fascinating feature called **分身**.

The game records other players' results and playing tendencies during network matches. Their CPU replicas can subsequently be selected as offline opponents, with the stored data influencing discards and calls.

Up to 100 opponent records, including built-in CPUs, can be stored.

I wouldn't introduce this immediately, but it's a particularly interesting research direction for an open-source implementation.

#### 5. 雀天 — the most useful engineering reference

[雀天](https://janten.net/) is a browser-based mahjong game. It supports manually selecting three opponents and introduced [random opponent selection in version 1.3.2](https://janten.net/changelog/1.3.2).

Its developers published a [technical article explaining their rule-based AI](https://aduce.jp/lab/rule-based-game-ai-mahjong) in April 2026.

They describe four basic personalities.

| Type | Characteristics |
|---|---|
| バランス型 | Adjusts attack and defense according to circumstances |
| 鉄壁型 | Prioritizes avoiding deal-ins |
| 速攻型 | Calls frequently and pursues early tenpai |
| 大物狙い | Favors expensive hands and flushes |

These personalities share a scoring algorithm parameterized by six values.

| Parameter | Purpose |
|---|---|
| Defense weight | Importance of tile safety |
| Attack weight | Importance of offensive progress |
| Pon threshold | Willingness to call pon |
| Riichi aggression | Willingness to declare riichi |
| Yaku bonus | Importance of developing particular yaku |
| Speed bonus | Importance of reaching tenpai quickly |

The implementation adjusts these preferences according to the circumstances, including the remaining tiles, point standings, final hand and threats from opponents.

The article predates the current 29-character roster, so the precise relationship between those four profiles and today's characters remains unclear.

##### Their testing methodology is especially relevant

The developers describe running thousands of simulated matches without rendering the game interface. They evaluated metrics including:

- Average placement
- Win rate
- Deal-in rate
- Average points

These results were used to tune the personalities.

This is very close to what I would like 月影麻雀 to demonstrate as a reference implementation.

#### 6. ぎゅわんぶらあ自己中心派 — how to make personalities recognizable

I found a particularly interesting [2018 interview with developer Yoichi Miyaji](https://news.denfaminicogamer.jp/interview/181024).

The original game evaluated potential hand-building strategies and applied character-specific adjustments to individual tile evaluations.

Some characters preferred particular kinds of hands. Others had distinctive attitudes toward dangerous tiles.

A later [developer interview](https://www.gamespark.jp/article/2026/08/21/171024.html) gives memorable examples of a character who hoards honor tiles and another who enthusiastically declares kans.

However, the developer also explains that ordinary evaluation adjustments sometimes produced differences that were too subtle for players to recognize. The original game therefore introduced biased draws for certain characters.

This raises an important design question for us.

**How strongly should a character's personality influence decisions before it becomes recognizable to a human player?**

It's entirely possible to create two statistically distinguishable opponents whose differences are almost imperceptible during an ordinary match.

I'd address this through distinctive decision preferences while maintaining strictly fair dealing.

#### 7. How the major online games differ

The major online titles generally have different priorities.

| Game | CPU experience |
|---|---|
| [雀魂](https://mahjongsoul.com/startguide/) | CPUs can fill empty seats in friendly matches. Difficulty settings are [documented in player guides](https://mahjong-portal.com/jong-tama/cpu/). |
| [麻雀一番街](https://kinmaweb.jp/game/mahjong-ichibangai) | CPUs can fill empty seats in private friendly matches. |
| [セガNET麻雀 MJ](https://sega-mj.com/players/gameguide/manual/mode/cpu_match/) | Untimed CPU practice, including offline play. |
| [天鳳](https://tenhou.net/man/index.html) | Test-play opponents simply discard their drawn tiles. |
| [麻雀格闘倶楽部](https://p.eagate.573.jp/game/mfc/playguide/contents/enjoy.html) | Multiple CPU decision routines, with explicit assurances of fair play. |

For the first three, I couldn't establish a comparable system of selectable, personality-driven CPU characters in their standard practice modes.

麻雀格闘倶楽部 is particularly useful for its explicit design commitments. Konami states that CPU players use their own hands and publicly available information, receive fair deals and never cooperate with one another.

I'd adopt those guarantees as invariants.

---

#### 8. What I recommend for 月影麻雀

Taking all these examples into account, I'd revise my earlier proposal slightly.

##### Roster

Start with **16 characters**, including the existing cast, and design the system to accommodate 32 or more.

I'd provide approximately eight recognizable playing archetypes, with individual variation within each.

##### Personality dimensions

I'd use 雷神 as the foundation and add one additional dimension.

| Dimension | Low | High |
|---|---|---|
| 手役傾向 | 速度重視 | 打点重視 |
| 鳴き傾向 | 門前派 | 鳴き派 |
| 押し引き | 守備型 | 攻撃型 |
| 立直傾向 | ダマ派 | リーチ派 |

Each could be displayed on a five-point scale.

Strength would be represented independently.

Internally, additional parameters could govern kan decisions, flush preferences, pair-based hands, dora retention and situational judgment. There is no need to expose every parameter in the ordinary interface.

##### Free-play selection

I'd offer the following choices.

| Japanese UI | Function |
|---|---|
| おまかせ | Randomly select three opponents |
| 相手を選ぶ | Manually select three opponents |
| 前回の面子 | Reuse the previous lineup |
| 雀風で選ぶ | Select opponents by playing style |

I'd also allow players to select one or two specific opponents and fill the remaining seats randomly. This is my own recommendation.

The starting dealer and seating order should ordinarily be randomized independently of opponent selection.

##### Additional reference implementation features

The following would make the project particularly useful to other developers.

- CPU-only demonstration matches.
- Optional open-hand observation.
- Reproducible AI simulations.
- Statistical summaries of each character's actual behavior.
- Documented character configuration files.
- Automated tests confirming personality differences and fair play.

##### Relationship to the existing implementation

I also checked our current code.

At present, [match.js](https://github.com/hiroshi-manabe/base-mahjong/blob/3c48d9a97999848dabc5084d529662cd3a038455/src/engine/match.js#L131) creates three instances of the same `@kobalab/majiang-ai` computer player without character-specific configuration. Character artwork is primarily associated with seats in [duel-art.js](https://github.com/hiroshi-manabe/base-mahjong/blob/3c48d9a97999848dabc5084d529662cd3a038455/src/duel-art.js).

The existing AI already has separate decision functions for calls, kans, discards and riichi. That gives us a promising starting point for introducing configurable playing tendencies.

I'd retain the current AI as the standard reference player.

#### Conclusion

The three strongest references for this project are:

- **麻雀 雷神** for presenting individual playing tendencies.
- **AI麻雀 Version 14** for free-play opponent selection.
- **雀天** for implementing and statistically validating different AI personalities.

I'd also draw on 麻雀格闘倶楽部 for fairness guarantees and ぎゅわんぶらあ自己中心派 for making personalities genuinely noticeable.

This investigation has made me more confident that character-specific playing styles belong within the project's scope. The opportunity to demonstrate how to implement, explain and verify different mahjong opponents could become one of 月影麻雀's most valuable contributions as a reference implementation.

No files have been changed or published.

</details>

**編集注**　相手の選び方とCPUの設定は、後の[フリー対局の比較](../research/free-play.md)と[打ち方の検証](../research/cpu-styles.md)にまとめた。

<a name="turn-239"></a>

## 239　実装例として公開している先例

**開発者**

> ところで、現状で、うちみたいなリファレンス実装という方向性でやっているところはないかな。

**Codex の回答要旨**　電脳麻将の部品ごとの実装と解説、Riichi Mahjong RSの強さと雀風の分離、Pomaxの開発過程を読める教材などを紹介した。月影麻雀では、設計の理由から、同じ局面を操作できる例、実装、回帰テストまでたどれるようにする案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. I found several projects with similar ambitions, including one that is surprisingly close to what we've been discussing.

However, I haven't found a project that combines all the aspects of 月影麻雀's current direction.

#### 1. 電脳麻将 — our closest predecessor

**[Website](https://kobalab.net/majiang/) · [GitHub](https://github.com/kobalab/Majiang) · [Development blog](https://blog.kobalab.net/)**

This is, of course, the project whose rules engine and AI we already use.

I hadn't fully appreciated how extensively its author, Satoshi Kobayashi, has documented the implementation.

The project provides independently reusable components.

| Component | Purpose |
|---|---|
| [majiang-core](https://github.com/kobalab/majiang-core) | Rules, scoring and game progression |
| [majiang-ai](https://github.com/kobalab/majiang-ai) | Computer players and AI development tools |
| [majiang-ui](https://github.com/kobalab/majiang-ui) | Table rendering, interaction and replay |
| [majiang-server](https://github.com/kobalab/majiang-server) | Network multiplayer |
| [majiang-analog](https://github.com/kobalab/majiang-analog) | Game record analysis |

The author has also published a book explaining the implementation, [対戦型麻雀ゲームAIのアルゴリズムと実装](https://www.hanmoto.com/bd/isbn/9784798067889).

##### Particularly interesting articles

Some of these address almost exactly the problems we've encountered.

- [電脳麻将UI 〜 設計思想](https://blog.kobalab.net/entry/2026/04/09/081902) — separation of presentation, game logic and interaction.
- [電脳麻将UI 〜 layout](https://blog.kobalab.net/entry/2026/04/01/200641) — responsive layouts for desktops, smartphones and tablets, explicitly considering iPhone SE and iPad Pro proportions.
- [麻雀アプリのデバッグに使える牌姿](https://blog.kobalab.net/entry/2022/04/17/174206) — difficult hand evaluations, including the nonexistent fifth-tile problem we encountered.
- [鳴かない麻雀の成績への影響をシミュレーションする](https://blog.kobalab.net/entry/2025/02/28/203123) — modifying AI behavior and comparing results using identical walls.

The repository's [development article index](https://github.com/kobalab/Majiang#ブログ記事) is worth reading in its entirety. It also covers sound, preloading, accessibility, meld rendering and discard placement.

電脳麻将 is already a substantial reference implementation in practice. 月影麻雀 itself demonstrates the value of that approach.

#### 2. Riichi Mahjong RS — remarkably close to our next steps

**[GitHub](https://github.com/h1g0/riichi_mahjong_rs) · [Play online](https://h1g0.itch.io/riichi-mahjong-rs) · [Japanese architecture guide](https://github.com/h1g0/riichi_mahjong_rs/blob/main/docs/architecture.ja.md)**

This was the most interesting new discovery for me.

It's an MIT-licensed Rust implementation supporting native desktop and browser execution, local and online multiplayer, three-player and four-player mahjong.

It provides:

- A documented architecture.
- A shared terminology glossary.
- Independent rules, game progression and presentation components.
- Reproducible CPU simulations.
- A contributor guide specifying how changes should be verified.
- Japanese and English documentation.

And, particularly relevant to our previous discussion, **it already implements independent CPU strength and personality settings.**

Its [actual personality definitions](https://github.com/h1g0/riichi_mahjong_rs/blob/main/crates/mahjong-server/src/cpu/personalities.rs) contain the following parameters.

| Parameter | Balanced | Speedy | High-value | Defensive |
|---|---:|---:|---:|---:|
| Calling aggression | 0.5 | 0.8 | 0.2 | 0.3 |
| Hand value | 0.5 | 0.2 | 0.9 | 0.3 |
| Speed | 0.5 | 0.9 | 0.3 | 0.4 |
| Retreat threshold | 0.5 | 0.3 | 0.4 | 0.7 |
| Riichi aggression | 0.6 | 0.4 | 0.9 | 0.5 |

Its three difficulty levels are configured separately.

The [contribution guidelines](https://github.com/h1g0/riichi_mahjong_rs/blob/main/CONTRIBUTING.md) also specify reproducible simulations for AI changes and before-and-after screenshots for UI changes.

There is considerable overlap with our proposed direction.

#### 3. Riichi Advanced — a reference for extensible rules

**[Website](https://riichiadvanced.com/) · [GitHub](https://github.com/EpicOrange/riichi_advanced)**

This project explores how far mahjong rules can be generalized.

It provides a dedicated language called MahjongScript, allowing developers and players to define new rulesets and modify existing ones.

Particularly interesting features include:

- Customizable rules and yaku.
- Multiple mahjong variants.
- User-authored interactive tutorials.
- Configurable walls for reproducing specific situations.
- Debugging tools for observing internal game state.

Its [contributor documentation](https://github.com/EpicOrange/riichi_advanced/blob/main/CONTRIBUTING.md#quality-assurance) explicitly encourages reproducing difficult rule situations through predetermined walls.

This is a valuable reference for making mahjong rules experimentally accessible.

#### 4. Salasasa — a reference for rendering and testing

**[GitHub](https://github.com/xelnagamiao/open_mahjong_unity) · [Japanese documentation](https://github.com/xelnagamiao/open_mahjong_unity/blob/master/other/readme/README.ja.md)**

This Chinese project is developing a customizable mahjong platform using Unity, Python and web technologies.

Two aspects caught my attention.

First, its [riichi rule definitions](https://github.com/xelnagamiao/open_mahjong_unity/blob/master/open_mahjong_server/docs/riichi-rule-presets.md) document differences between rulesets such as Tenhou, Mahjong Soul and M.League. It checks configuration consistency across multiple clients and the server.

Second, it provides a [dedicated table rendering demonstration](https://github.com/xelnagamiao/open_mahjong_unity/blob/master/open_mahjong_web/docs/game2d-table-demo.md) that:

- Reuses the actual game renderer.
- Supports predetermined discard and calling situations.
- Allows resizing without reconstructing the current position.
- Works independently of the multiplayer server.

That last feature is something I'd seriously consider introducing into 月影麻雀.

The project has separate licensing restrictions on some visual and other resources.

#### 5. Pomax's Mahjong — explicitly educational

**[Playable tutorial](https://pomax.github.io/mahjong/) · [GitHub](https://github.com/Pomax/mahjong)**

This project implements Chinese Classical and Cantonese mahjong, so its rules are less relevant to us.

Its philosophy, however, is very close.

The author explicitly presents the working game as a programming tutorial intended to demonstrate the development of substantial software, including failed approaches, architectural difficulties and changes of direction.

The game itself and the explanation of how to build it occupy the same website.

This is perhaps the closest project philosophically to our development conversation archive.

#### 6. Where 月影麻雀 fits

My assessment of the projects' primary areas of emphasis is as follows.

| Project | Particularly valuable as a reference for |
|---|---|
| 電脳麻将 | Reusable mahjong libraries, algorithms and implementation explanations |
| Riichi Mahjong RS | Software architecture, CPU personalities and reproducible evaluation |
| Riichi Advanced | Extensible rules and variant development |
| Salasasa | Cross-platform implementation and rendering demonstrations |
| Pomax's Mahjong | Teaching substantial software development |
| **月影麻雀** | **Game design decisions, presentation quality and systematic verification** |

What I find relatively unusual about 月影麻雀 is the combination of the following.

- [Comparative research into existing commercial games](https://github.com/hiroshi-manabe/base-mahjong/tree/main/docs/research).
- [A technical design guide explaining decisions and tradeoffs](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/mahjong-game-design.md).
- Explicit visual and behavioral invariants.
- Automated cross-browser verification of intermediate animation frames.
- Detailed consideration of typography, materials, lighting, sound and pronunciation.
- [An edited development conversation archive](https://hiroshi-manabe.github.io/base-mahjong/conversations/), including mistakes and changes of direction.
- Independently reusable resources such as the [mahjong tile collection](https://github.com/hiroshi-manabe/mahjong-tiles).

I haven't found another riichi project that systematically brings all of these together.

#### 7. What I'd like 月影麻雀 to become

After looking at these projects, I think we could define our direction more precisely.

> **An open-source, playable reference implementation of Japanese riichi mahjong that documents how to design, implement and verify a high-quality mahjong game.**

In particular, I'd eventually like to provide an interactive reference alongside the game.

For example, someone reading our explanation of kan placement could open a demonstration and experiment with:

- iPhone SE dimensions.
- Four direct kans.
- Different combinations of concealed and added kans.
- Twenty-seven discards.
- Tenpai and noten animations.
- Continuous viewport resizing.

Someone studying computer opponents could replay the same position with different personalities and examine the reasons for their decisions.

Each topic could connect four things.

**Design rationale → Interactive demonstration → Source code → Regression tests**

That would give developers something particularly useful that I haven't seen comprehensively implemented elsewhere.

I think there's room for 月影麻雀 to coexist quite naturally with 電脳麻将. Its author's work has already solved many fundamental problems for us. We can build on that foundation and concentrate on the accumulated knowledge required to turn a functioning mahjong engine into a polished, convincing game.

</details>

<a name="turn-240"></a>

## 240　電脳麻将との関係

**開発者**

> 実際のところ、このプロジェクトは電脳麻将のいい感じのUI付きという感じとして位置づけてもいいと思うんだよね。本家はそういう態度を歓迎しそうかな。

**Codex の回答要旨**　電脳麻将の作者は改変や再利用を認め、UIを簡潔に保つ意向を示していた。そこで、利用したエンジンとAIを明記し、異なる画面や演出を試す独立の実装例として紹介することを勧めた。本作に対する作者の意向は推測で、本人に確認したものではない。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. Based on what I've found, **I think the author of 電脳麻将 would probably welcome that direction.** There are several encouraging indications beyond the MIT license itself.

#### 1. He explicitly encourages reuse and modification

On the [official About page](https://kobalab.net/majiang/about.html), Satoshi Kobayashi writes:

> どなたでもそのまま利用、あるいは改造して利用いただけます。

He also publishes [tutorials on using the underlying library](https://qiita.com/kobalab/items/defd326e5d1d2ccf482a) and [developing alternative AI implementations](https://blog.kobalab.net/entry/2025/02/20/010020).

#### 2. His architectural philosophy is compatible with our approach

In his April 2026 article [電脳麻将UI 〜 設計思想](https://blog.kobalab.net/entry/2026/04/09/081902), he specifically discusses separating design from implementation and the possibility of integrating the game with independently designed HTML and CSS.

The separation of `majiang-core`, `majiang-ai` and `majiang-ui` makes projects like ours particularly natural.

#### 3. He deliberately prefers a simple UI

This was perhaps the most interesting discovery.

In [GitHub issue #119](https://github.com/kobalab/Majiang/issues/119#issuecomment-2962256962), a user requested several features familiar from commercial mahjong games, including graying out tiles that cannot be discarded and explaining why a player cannot win.

Kobayashi responded:

> UIをシンプルに保ちたいので修正するつもりはありません。

Some of those features are precisely the kinds of things we've implemented.

That suggests a complementary relationship is possible. He can maintain 電脳麻将's deliberately simple interface, while 月影麻雀 explores a richer presentation using the same foundation.

In another [discussion about accessibility](https://github.com/kobalab/Majiang/issues/89#issuecomment-800169542), he was also open to considering a separate fork and provided technical guidance to the developer.

#### How I'd position 月影麻雀

I'd make the relationship much more prominent in our README. Something along these lines:

> 月影麻雀は、小林聡氏のオープンソース麻雀ソフト「電脳麻将」の対局エンジンと麻雀AIを利用し、独自のユーザーインターフェースと演出を実装したブラウザ麻雀ゲームです。
>
> 電脳麻将の優れた実装を基盤として、麻雀ゲームの画面設計、操作性、牌の描画、音声、演出などについて研究し、その成果を再利用可能なリファレンス実装として公開することを目的としています。

I'd also prominently link to his game, repositories, technical articles and book.

We're already crediting him in the README, dependency notices and in-game credits, but we could give that relationship considerably more prominence.

I would avoid describing 月影麻雀 publicly as an *improved version* of 電脳麻将. His preference for simplicity is a legitimate design choice, and we have made some independent rule decisions as well.

**I think positioning 月影麻雀 as an independent reference implementation demonstrating what can be built with 電脳麻将 is both accurate and respectful.**

Of course, I haven't found a statement specifically endorsing our project, so his personal reaction remains an inference. I haven't contacted him.

</details>

**編集注**　本作は電脳麻将の `@kobalab/majiang-core` と `@kobalab/majiang-ai` を利用した独立のプロジェクトである。[対局の進行](../../src/engine/match.js)や[副露を含む待ち牌の判定](../../src/engine/core.js)には本作固有の処理がある。

<a name="turn-241"></a>

## 241　プロジェクト名に「月影」を残すか

**開発者**

> そういう感じにするとなると、将来的には「月影」というアイデンティティーも余計になってくるかもしれないな。「電脳」的なニュートラルなブランディングがいいかもしれない。

**Codex の回答要旨**　「電脳雀卓」などの名称を挙げた。プロジェクトに中立的な名前を付け、従来の絵や登場人物、音楽は「月影」というテーマにまとめる案も示した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think that's a natural direction, especially if the intended audience increasingly includes developers.

「月影麻雀」 was chosen when we were primarily trying to create an attractive standalone game. It gives the game a particular atmosphere and identity. A reference implementation has somewhat different branding requirements.

I'd favor something that feels **neutral, technical, enduring and reusable**.

Some possible directions:

| Name | Impression |
|---|---|
| **電脳麻雀卓** | A virtual mahjong table, closely associated with 電脳麻将 |
| **電脳雀卓** | Concise, technical and memorable |
| **麻雀工房** | A place for developing and experimenting with mahjong software |
| **麻雀研究室** | Emphasizes research and experimentation |
| **標準麻雀** | Suggests a conventional implementation, although possibly too authoritative |
| **Open Riichi Table** | International, descriptive and developer-oriented |
| **Riichi Mahjong Reference** | Explicitly communicates the project's purpose |

Personally, I quite like **電脳雀卓**. It suggests an interesting division of responsibilities.

- 電脳麻将 provides the mahjong engine and intelligence.
- 電脳雀卓 provides the environment in which the game is experienced.

Given the similarity of the names, though, I'd want to hear Kobayashi's thoughts before adopting it.

There is also another possibility that I find particularly attractive.

**Separate the identity of the project from the identity of the playable demonstration.**

For example:

| Component | Name |
|---|---|
| Project | Riichi Mahjong UI Reference |
| Default theme | 月影 |
| Alternative theme | Modern |
| Alternative theme | Classic |
| Alternative theme | Minimal |

The existing artwork, characters, music and visual atmosphere could remain together as the 月影 theme.

This would also demonstrate a useful architectural principle for developers. They could replace the visual identity of the game without changing the underlying implementation.

In fact, as the project develops into a reference implementation, demonstrating that separation might itself become worthwhile.

</details>

<a name="turn-242"></a>

## 242　「月影」をテーマ名にする案

**開発者**

> なるほど、月影はテーマ名として残すというのはいいアイデアだね。じゃあ、プロジェクト名のほうをもう少しいろいろ考えてみてくれるかな。

**Codex の回答要旨**　「雀卓」「仮想雀卓」「Riichi by Example」などを比較し、この時点では「雀卓 / Jantaku」を推した。「電脳麻将」に近い名前を付けると、公式の関連パッケージと誤解されるおそれがあるとした。

<details>
<summary>Codex の返信原文（英語）</summary>

I think retaining 月影 as a theme name gives us considerably more freedom in naming the project itself.

I'd aim for a name that would still feel appropriate ten years from now, even if the artwork, characters, implementation technology and presentation have all changed.

There are several directions worth exploring.

#### 1. Neutral Japanese names

These have something of the character of 電脳麻将. They sound like the names of software developed by someone interested in mahjong itself.

| Name | Reading | Impression |
|---|---|---|
| **雀卓** | じゃんたく | Extremely simple. The table itself. |
| **仮想雀卓** | かそうじゃんたく | A virtual mahjong table. Technically descriptive. |
| **電脳雀卓** | でんのうじゃんたく | A natural companion to 電脳麻将. |
| **電子雀卓** | でんしじゃんたく | Slightly retro, reminiscent of electronic equipment. |
| **卓上麻雀** | たくじょうまーじゃん | Traditional and unpretentious. |
| **四人麻雀** | よにんまーじゃん | Straightforward, although restrictive if we add sanma. |
| **一卓** | いったく | Minimal and memorable, with a little wordplay. |
| **四家** | スーチャ | Mahjong terminology with an understated identity. |

I particularly like **雀卓**. There's something appealing about a project whose aspiration is simply to provide a good mahjong table.

#### 2. Names emphasizing development and research

These would communicate the purpose of the repository more directly.

| Name | Impression |
|---|---|
| **雀卓工房** | Craftsmanship and continuous refinement |
| **雀卓研究室** | Technical investigation and experimentation |
| **雀卓設計室** | Deliberate design and engineering |
| **麻雀工房** | Approachable and broad |
| **麻雀ゲーム研究室** | Explicitly focused on mahjong software development |
| **麻雀実装研究所** | Technical and developer-oriented |
| **麻雀の設計図** | Educational, particularly suitable for documentation |
| **雀卓ラボ** | Modern and approachable |

**雀卓設計室** is quite interesting considering what we've actually been doing. We've spent a considerable amount of time designing the physical and behavioral characteristics of a virtual mahjong table.

#### 3. International open-source names

These would work particularly well as GitHub repository names.

| Project name | Repository candidate |
|---|---|
| **Jantaku** | `jantaku` |
| **Jantaku Lab** | `jantaku-lab` |
| **Riichi Table** | `riichi-table` |
| **Riichi Table Lab** | `riichi-table-lab` |
| **Riichi Reference** | `riichi-reference` |
| **Riichi by Example** | `riichi-by-example` |
| **Riichi Works** | `riichi-works` |
| **Mahjong by Example** | `mahjong-by-example` |
| **Mahjong UI Reference** | `mahjong-ui-reference` |
| **Riichi Mahjong Reference** | `riichi-mahjong-reference` |

**Riichi by Example** is especially attractive from an educational perspective. It suggests that developers can learn how mahjong software works through a complete working example.

However, **Jantaku** has the advantage of being short, distinctly Japanese and independent of any particular implementation philosophy.

#### 4. Names acknowledging 電脳麻将

If we want to emphasize our relationship with the upstream project, there are also these possibilities.

| Name | Impression |
|---|---|
| **電脳雀卓** | A companion project |
| **電脳麻将の卓** | A table built for 電脳麻将 |
| **Majiang Table** | Consistent with upstream package naming |
| **Majiang Frontend** | Technically descriptive |
| **Majiang UI Showcase** | Demonstrates interface possibilities |
| **Majiang Table Reference** | Explicitly educational |

I'd be somewhat cautious with this direction. Names such as `majiang-table` could easily be mistaken for another official package alongside `majiang-core`, `majiang-ai` and `majiang-ui`.

We could acknowledge the relationship prominently through a subtitle instead.

#### 5. My favorite candidates

| Rank | Name | Why |
|---:|---|---|
| 1 | **雀卓 / Jantaku** | Simple, timeless, neutral and Japanese |
| 2 | **仮想雀卓** | Accurately describes what we're building |
| 3 | **Riichi by Example** | Excellent expression of the educational purpose |
| 4 | **雀卓設計室** | Reflects our development philosophy |
| 5 | **Riichi Table** | Clear internationally |
| 6 | **電脳雀卓** | Particularly appealing if the upstream author likes the idea |

#### 6. How the branding could actually look

My current favorite would be something like this.

---

#### 雀卓　Jantaku

*A reference implementation of Japanese riichi mahjong.*

電脳麻将の対局エンジンと麻雀AIを利用した、リーチ麻雀ゲームのリファレンス実装。

麻雀ゲームの画面設計、操作性、牌の描画、音声、演出および検証方法を研究し、その成果を公開しています。

**[対局する]　[設計ガイド]　[比較調査]　[開発記録]**

##### Themes

| Theme | Description |
|---|---|
| 月影 — Tsukikage | Traditional Japanese atmosphere, natural materials and character illustrations |
| Standard | A possible neutral presentation |
| Minimal | A possible lightweight presentation |

Powered by 電脳麻将 · MIT License

---

The playable game itself could still display **月影麻雀** on its title screen when the 月影 theme is selected.

The relationship would be quite natural.

```text
電脳麻将
    ├── majiang-core
    └── majiang-ai
            │
            ▼
       雀卓 / Jantaku
            │
            ├── 月影
            ├── Standard
            └── Minimal
```

I increasingly like the idea of **雀卓** precisely because it is so ordinary. It leaves the personality to the individual themes, while giving the project a recognizable identity of its own.

These are naming candidates at this stage. I haven't checked repository availability, existing software names or potential naming conflicts yet.

</details>

<a name="turn-243"></a>

## 243　ベース麻雀という候補

**開発者**

> ベース麻雀とかはどうかな。

**Codex の回答要旨**　他の人が麻雀ゲームを作る土台になるという意図が伝わり、ゲーム名としても自然な「ベース麻雀」を第一候補とした。英語名は Base Mahjong、リポジトリ名は `base-mahjong` とする案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

I actually quite like **ベース麻雀**.

It communicates something that none of my previous candidates expressed quite as naturally — that this is a foundation upon which other people can build their own mahjong games.

| Name | Impression |
|---|---|
| 雀卓 | A virtual mahjong table |
| 電脳雀卓 | A companion to 電脳麻将 |
| ベース麻雀 | A foundation for mahjong games |
| 麻雀ベース | A platform or development infrastructure |
| 月影麻雀 | An individual game with its own identity |

I prefer ベース麻雀 over 麻雀ベース for this project. It still sounds like the name of a playable game.

The English name and repository name would also work nicely.

- **Japanese** — ベース麻雀
- **English** — Base Mahjong
- **GitHub** — `base-mahjong`
- **Default theme** — 月影

The README could open like this.

---

#### ベース麻雀 — Base Mahjong

**リーチ麻雀ゲームのリファレンス実装**

ベース麻雀は、電脳麻将の対局エンジンと麻雀AIを利用した、ブラウザで動作するオープンソースの麻雀ゲームです。

麻雀ゲームを開発する際のベースとして利用できることを目指しています。

---

My only slight reservation is that *Base* might suggest a bare-bones implementation. But the contrast between that modest name and the quality of the actual game could be rather appealing.

**I think this is now my favorite candidate.** It's unpretentious, independent of 電脳麻将's branding, and directly expresses the project's purpose.

</details>

<a name="turn-244"></a>

## 244　既存のゲームやプロジェクトとの名前の重複

**開発者**

> じゃあ、ベース麻雀（Base Mahjong）で、既存のゲームとかプロジェクトと名前がかぶらないか調べてみて。

**Codex の回答要旨**　調べた範囲で同名のゲームやプロジェクトは見つからなかった。英語の検索ではリーチ麻雀だと分かる説明を添える案を示した。商標の調査は含んでいない。

<details>
<summary>Codex の返信原文（英語）</summary>

I found **no existing game or software project with the exact name ベース麻雀 (Base Mahjong)**. I think we can proceed with it.

### Search results

| Platform | Result |
|---|---|
| Apple App Store (Japan, US and others) | No exact match |
| Google Play (Japan and US) | No exact match |
| Steam | No matches |
| itch.io, Vector, Freem!, unityroom | No exact match found |
| GitHub, GitLab | No exact repository name |
| npm, PyPI, crates.io | `base-mahjong` is unlisted |
| Your GitHub account | `hiroshi-manabe/base-mahjong` is unused |

I also checked spelling variations including ベースマージャン, ベース麻将, BASE麻雀 and BaseMahjong.

### Similar names

- [mahjong_base](https://github.com/jaegernaut/mahjong_base) — A JavaScript mahjong implementation supporting Chinese Classical and Cantonese rules. Probably the closest match.
- [Basic Mahjong](https://www.solitaire.org/basic-mahjong/) — A mahjong solitaire game.
- [Base Mahjong Rules](https://freemahjongplay.com/american-mahjong-rules/base-rules/) — A rules explanation using the phrase descriptively.

None of these seems particularly concerning for our project.

### My recommendation

| Purpose | Name |
|---|---|
| Japanese name | ベース麻雀 |
| English name | Base Mahjong |
| Repository | `base-mahjong` |
| Default theme | 月影 (Tsukikage) |
| English subtitle | A Reference Implementation of Riichi Mahjong |

The only meaningful drawback is that *Base Mahjong* is somewhat generic in English, which could affect search visibility. Including *Riichi Mahjong* in the subtitle and repository description should help.

Given the project's intended role as a reference implementation, I think the name is particularly appropriate.

This was a public naming search. Formal trademark clearance remains outside its scope.

</details>

<a name="turn-245"></a>

## 245　改名と今回の実装範囲

**開発者**

> じゃあ、ベース麻雀（Base Mahjong）に改名して、月影はテーマ名として残そうか。フリー対局のためのキャラクター作りとかは将来の課題として、現状は月影は唯一のテーマということにして。実装の参考にするための文書も、差し障りのない範囲で更新して。リポジトリ名もbase-mahjongに変更して、公開までお願い。

**Codex の回答要旨**　ゲームとリポジトリを改名し、「月影」を唯一のテーマとして公開した。移転前に保存した対局を新しいサイトで再開できることを確認した。フリー対局用の登場人物と打ち方は後に回した。

<details>
<summary>Codex の返信原文（英語）</summary>

**ベース麻雀 (Base Mahjong) is now live.**

[Play Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/) · [GitHub repository](https://github.com/hiroshi-manabe/base-mahjong)

![Published title screen and gameplay](images/turn-245-1.webp)

- Renamed the game and repository, preserving the Git history.
- Retained **月影 (Tsukikage)** as the sole visual theme.
- Updated the README, [design guide](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/mahjong-game-design.md), research notes and [development archive](https://hiroshi-manabe.github.io/base-mahjong/conversations/#turn-237).
- Left free-play characters and individual playing styles for future development.

All 100 unit tests and [GitHub Actions checks](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50584154834) passed. I also verified that a match saved before deployment resumed correctly on the new site.

**Please update your bookmark.** The old GitHub repository redirects automatically, but the old Pages address returns 404. The reciprocal links in the separate tile and voice repositories remain unchanged pending your preference.

</details>

**編集注**　[改名前のタイトル画面](https://github.com/hiroshi-manabe/base-mahjong/blob/3c48d9a97999848dabc5084d529662cd3a038455/docs/title.webp)と[改名後のタイトル画面](../title.webp)を参照。「月影」を「作品」と呼ぶようになった経緯は[記録251](037-free-play.md#turn-251)に続く。

---

[← 前章](034-backs.md)　·　[会話の目次](README.md)　·　[次章 →](036-reveal-center.md)
