# 第47章　対局成績の集計単位と記録の範囲

2026年12月23日（日本時間）　·　[← 前章](046-pao.md)　·　[会話の目次](README.md)　·　[次章 →](048-customization.md)

前章で扱った責任払いは、失点額だけでは放銃を判定できない例でもある。成績を保存するにあたり、対局・局・和了のどれを集計単位とするかを検討した。

関連資料　[成績機能の比較](../research/statistics.md)・[集計方法](../mahjong-game-design.md#対局成績の集計単位)・[集計のテスト](../../tests/statistics.test.js)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-338"></a>

## 338　成績画面にどこまで含めるか

**開発者**

> さて、次は成績について。メジャーな麻雀ソフトについて調べて、一般的にサポートされる範囲をまとめて。

**Codex の回答要旨**　主要製品の集計項目を比較した。順位や和了率などの基本成績、立直や副露時の内訳、役や対戦相手ごとの記録までを提案した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think **成績 (player statistics)** deserves a fairly substantial implementation in Base Mahjong. Even games primarily designed for casual CPU play often provide surprisingly detailed statistics.

I investigated the following games, including their official manuals and published screenshots where available.

#### 1. Comparison of existing games

| Game | Characteristics |
|---|---|
| **Game B** | Overall statistics, recent performance graphs, playing-style chart, placement distribution, high-scoring hands and match records. [Screen examples](../research/sources.md#s347) |
| **Game A** | Compact, numerical statistics with explicitly defined calculation methods. Separate records for different game modes and private rooms. [Official manual](../research/sources.md#s002) |
| **Game E mobile** | Overall and table-specific statistics, recent 15/30/50-match performance, playing-style analysis, yaku collection and opponent records. [Official guide](../research/sources.md#s348) |
| **Game C arcade** | Daily and monthly performance, five-level evaluations of four playing characteristics, detailed statistics and national comparisons through Game C companion service. [Official guide](../research/sources.md#s349) |
| **Game K mobile** | Playing-style radar charts by match format, six player archetypes and performance history. [Official guide](../research/sources.md#s350) |
| **Game S** | Basic and detailed statistics, yaku frequencies, average winning score, dora counts and graphs covering the last ten matches. [Official guide](../research/sources.md#s351) |
| **Game D** | Match history is supported. I could not establish the complete set of individual statistics from the available material. [Product review](../research/sources.md#s067) |
| **Game H** | Extremely detailed statistical analysis. Its 2026 update alone added 428 statistics through combinations of 63 metrics, periods and table types. [Official announcement](../research/sources.md#s352) |

For our purposes, I find **Game A, Game E mobile and Game S** particularly useful as references.

#### 2. What is generally supported?

I would divide the features into four levels. These are my assessments of their prevalence and usefulness, rather than an exact count of products supporting each item.

##### Level 1 — Essential statistics

These are what I would expect from a reasonably complete mahjong game.

| Japanese label | Meaning |
|---|---|
| 対局数 | Number of completed matches |
| 対局局数 | Number of hands played |
| 1位率 | First-place rate |
| 2位率 | Second-place rate |
| 3位率 | Third-place rate |
| 4位率 | Fourth-place rate |
| 平均順位 | Average placement |
| 平均得点 | Average match score |
| 累計得点 | Cumulative match score |
| 和了率 | Hand win rate |
| 放銃率 | Deal-in rate |
| 副露率 | Open-hand rate |
| 立直率 | Riichi declaration rate |

Game A is a particularly good reference for these definitions. Its manual even specifies how double ron, concealed kans and responsibility payments affect the statistics. [Game A manual](../research/sources.md#s002)

##### Level 2 — Common detailed statistics

These help players understand their own playing style.

| Category | Statistics |
|---|---|
| 順位 | 連対率、ラス回避率、飛び率 |
| 和了 | 平均和了点、ツモ率、ロン率、平均和了巡目 |
| 放銃 | 平均放銃点 |
| 立直 | 立直成功率、平均立直巡目、立直時放銃率 |
| 副露 | 副露時和了率、副露時放銃率 |
| 流局 | 流局率、流局時テンパイ率 |
| 打点 | 満貫以上率、平均翻数、平均ドラ枚数 |
| 収支 | 平均局収支、最高持ち点 |

These statistics are useful because two players with identical average placements can have very different strategies.

##### Level 3 — Records and collections

These are particularly valuable in a casual, single-player game.

| Category | Examples |
|---|---|
| 役別成績 | Number and frequency of every completed yaku |
| 役満記録 | Completed yakuman, date, hand and score |
| 最高記録 | Highest-scoring hand, highest final score |
| 連続記録 | Consecutive first places, consecutive top-two finishes |
| 対局履歴 | Previous matches and their results |
| 成績推移 | Recent placements and cumulative score graphs |
| 対戦相手別成績 | Results against individual opponents |

Game S and Game E mobile both provide useful precedents for yaku records. The latter also records encounters with professional players. [Game S](../research/sources.md#s351) · [Game E mobile](../research/sources.md#s348)

##### Level 4 — Advanced analysis

These appear in more elaborate statistical systems and external analysis services.

- First riichi versus chasing riichi
- Riichi versus dama-ten performance
- Winning rates by hand progression
- Performance against opponents' riichi
- Dealer and non-dealer performance
- Performance by starting position
- All-last comeback rates
- Average shanten at the initial deal
- Tile efficiency and defensive decision analysis
- Estimated stable rank
- Complete replay and AI-assisted review

Game H illustrates how extensive this category can become. I would treat it as a separate future project.

#### 3. How statistics are presented

There are several established approaches.

##### A. Numerical tables — Game A

Compact and precise. This is particularly suitable for Base Mahjong's role as a reference implementation.

##### B. Playing-style charts — Game B、Game C、Game K mobile

These make statistics more immediately understandable.

| Game | Chart dimensions |
|---|---|
| Game B | 攻・防・速・運 |
| Game C arcade | アガリ率・打点・スピード・フリコミ |
| Game K mobile | 和門・和翻・防御・流聴・和巡 |

Sources include the [Game B screen analysis](../research/sources.md#s347), [Game C official manual](../research/sources.md#s349) and [Game K mobile official manual](../research/sources.md#s350).

For Base Mahjong, I would consider these five dimensions.

- **打点** — Average winning score
- **速度** — Average winning turn
- **守備** — Inverse deal-in rate
- **和了** — Winning rate
- **門前** — Closed-hand preference

I would leave luck out of the main chart. It is interesting, but difficult to interpret as a characteristic of the player.

##### C. Performance graphs

Two graphs would be especially useful.

- **順位推移** — A line graph with first place at the top and fourth place at the bottom.
- **累計成績** — Cumulative match points, including oka and uma.

I would support recent 10, 50 and 100 matches as well as lifetime statistics.

##### D. Yaku collection

A grid showing every available yaku, with completed counts and visually subdued entries for those never achieved.

For yakuman, selecting an entry could display the actual winning hand. This would also give us another opportunity to use the existing winning-hand presentation and character illustrations.

#### 4. Should CPU matches count?

Existing games take different approaches.

- **Game E mobile** includes ordinary CPU matches in some aggregate statistics and allows separate viewing by table type.
- **Game K mobile** excludes AI practice matches from its competitive records.
- **Game S** provides extensive statistics alongside its single-player functionality.

[提供元](../research/sources.md#s348) · [Game Kの提供元](../research/sources.md#s350) · [Game S](../research/sources.md#s351)

Since CPU matches are the principal activity in Base Mahjong, I would absolutely record them.

However, I would provide filters.

| Filter | Options |
|---|---|
| 作品 | Separate storage for ベース and 月影 |
| 対局形式 | 東風戦・半荘戦・一局戦 |
| CPUの強さ | 入門・標準・強い |
| 集計期間 | 通算・直近10戦・50戦・100戦 |
| 対戦相手 | Individual characters |

I would keep 一局戦 separate from the default placement statistics. Its strategic incentives differ significantly from those of a complete match.

I would also record the applicable rules with each match, since starting points, return points and uma affect the interpretation of cumulative scores.

#### 5. A particularly important issue for a reference implementation

**The definitions of statistics should be explicit.**

For example, Game A documents the following conventions.

- A double ron counts as two wins and one deal-in.
- A responsibility payment alone does not count as a deal-in.
- A concealed kan does not count as opening the hand.
- Win rate and deal-in rate use the number of hands dealt as their denominator.

[Game A's statistical definitions](../research/sources.md#s002)

The responsibility-payment case we just implemented demonstrates why this matters.

| Player | Change | 和了 | 放銃 | 責任払い |
|---|---:|---:|---:|---:|
| East | +96,300 | 1 | 0 | 0 |
| South | −64,100 | 0 | 0 | 1 |
| West | −16,100 | 0 | 0 | 0 |
| North | −16,100 | 0 | 0 | 0 |

Inferring a player's actions from point changes would produce incorrect statistics.

I would document every statistical definition in the repository and make it accessible from the statistics screen through a small help button.

#### 6. Current state of Base Mahjong

I checked the current implementation.

- The previous match's final standings are retained.
- The final screen displays placement, accumulated table points and adjusted match points.
- The current match has a journal containing up to 160 events.
- The two games maintain separate saved data.
- There is no persistent lifetime statistical database yet.

The existing journal is primarily a human-readable event log. A proper statistical system would need structured records generated directly from the game engine.

#### 7. My recommendation

I would replace the existing **「前回の成績」** title-screen button with **「成績」**, opening a dedicated screen with five sections.

| Section | Content |
|---|---|
| **総合成績** | Main statistics, placement distribution and playing-style chart |
| **詳細成績** | Winning, defensive, riichi, meld and draw statistics |
| **成績推移** | Placement and cumulative score graphs |
| **役別記録** | Yaku collection, yakuman history and personal records |
| **対局履歴** | Individual match results and per-hand summaries |

Additionally, I would support character-specific results through the opponent selection screen.

For the first implementation, I would aim to cover **Levels 1–3 comprehensively**, including structured local storage, data export and import, and protection against counting resumed matches twice.

I would defer complete replay, AI evaluation, online rankings and competitive rating systems.

That would give Base Mahjong a statistical system comparable to a well-developed commercial single-player mahjong game while providing useful reference code for other developers.

No implementation changes made.

</details>


<a name="turn-339"></a>

## 339　両作品で集計と保存を共通にする

**開発者**

> じゃあ、その方針で、レベル1〜3まで実装してみて。ベースと月影の両方で、公開までお願い。

> 実装のほとんどは共通にして、作品ごとの違いはプレゼンテーションのカスタマイズという感じで。

**Codex の回答要旨**　成績を総合・詳細・推移・役別・対局履歴の5画面に分けた。集計と保存の処理を共用し、成績は作品ごとに分けた。対戦相手などによる絞り込みと、JSON形式での書き出し・読み込みにも対応した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published Levels 1–3 in both [Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/?game=base) and [Tsukikage](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage).

The **「成績」** button opens five sections.

| Section | Features |
|---|---|
| 総合成績 | Placement distribution, averages, playing-style radar chart |
| 詳細成績 | Win, deal-in, riichi, meld and draw statistics |
| 成績推移 | Placement and cumulative score graphs |
| 役別記録 | Yaku collection, yakuman hands and personal records |
| 対局履歴 | Match results and individual hand summaries |

Both games share the calculation, storage and interface implementation, with customized presentation and separate records.

Statistics support opponent, difficulty, match format and recent-match filters, plus JSON export and import. Records are stored locally and start accumulating with this release.

**Verification completed.** All 259 unit tests and GitHub Actions checks passed. Both deployed games were verified in desktop Chromium and mobile-sized WebKit.

[Commit](https://github.com/hiroshi-manabe/base-mahjong/commit/56666ead02efb27d275ea4fc9477a24050784e2c) · [Statistical definitions](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/mahjong-game-design.md#対局成績の集計単位) · [Comparison research](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/research/statistics.md)

</details>

---

[← 前章](046-pao.md)　·　[会話の目次](README.md)　·　[次章 →](048-customization.md)
