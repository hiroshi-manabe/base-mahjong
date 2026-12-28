# 第55章　演出の選択、和了条件のある課題と特殊能力

2026年12月26日（日本時間）　·　[← 前章](054-story-and-match.md)　·　[会話の目次](README.md)　·　[次章 →](056-gallery-and-story.md)

複数の作品で見られた演出を、設定から選べるようにした。ゲームDの課題対局を例に、対局結果だけで判定できる条件と、対局中の進行に関わる条件を分けた。CPUが合法な操作を選ぶことと、作品のルールが操作や牌の状態を変えることも区別した。

関連資料　[演出と操作支援の比較](../research/level1-effects.md)・[特殊能力とルール](../research/mahjong-powers.md)・[課題対局](../game-challenges.md)・[CPUの差し替え](../game-cpu.md)

<a name="turn-394"></a>

## 394　複数の作品に共通する演出と操作支援を調べる

**開発者**

> さて、改めて、メジャーなゲームを調べて、複数のゲームで使われている効果や機能などを調べて。メジャーな効果（例えば落雷とか）は改めて実装しないでも簡単に選べるようになっているほうがいいかもしれないし、レベル1の範囲の拡張も考えてもいいかもしれない。今回は調査で、実装はしないでいい。これまでの調査結果も必要に応じて参照して。

**Codex の回答要旨**　11シリーズを調べ、和了時の落雷は4例、打点に応じた演出の強化は5例を確認した。和了できるときの予告と確定後の演出を分け、発動条件や点差表示、同牌の長押しによる強調などをレベル1で選べるようにする案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I reviewed **11 mahjong game series**, cross-checked the previous research, and compared the findings against the current, unpublished framework.

Full research report — Japanese, with 51 source links

My conclusion is that **Level 1 should be expanded considerably, especially for effects.**

##### 1. Recurring effects

These are documented examples, including historical versions. The counts represent confirmed examples rather than market-wide adoption rates.

| Effect | Confirmed examples | Priority |
|---|---|---|
| Lightning on winning | Game C, Game E, Game D, Game K | High |
| Stronger effects for expensive hands | Game B, Game F, Game G, Game D, Game K | High |
| Separate riichi and win effects | Game B, Game F, Game C, Game G, Game O | High |
| Custom riichi sticks | Game B, Game F, Game O, Game K | High |
| Character-specific call cut-ins | Game C, Game G | High |
| Special yakuman sequences | Game B, Game F | High |
| Dora indicator close-up | Game F, Game K (mobile) | Medium |
| High-value tenpai effects | Game C, Game G | Medium |
| Reactions to consecutive identical discards | Game B, Game F, Game K (mobile) | Medium |

###### Lightning is particularly interesting

The older [Game K (PC, second edition) review](../research/sources.md#s422) describes lightning whose size depends on the winning hand's value. A mangan tsumo cracks the table, while larger wins can summon a dragon or phoenix.

[Game D (HD)](../research/sources.md#s166) also used lightning on tiles for high-value wins.

[Game C](../research/sources.md#s418) distinguishes three moments.

1. The winning tile appears and its surroundings darken.
2. The win button lights up.
3. The player confirms the win and lightning strikes the tile.

That distinction is valuable for framework design.

Interestingly, [Game C (arcade)](../research/sources.md#s057) also uses lightning for a good starting hand and a draw that improves shanten.

##### 2. What Level 1 should support

The encouraging discovery is that Base Mahjong already has some of these effects internally, including lightning. Their activation conditions are currently hardcoded in [table-effects.js](../../src/table-effects.js).

I would expose the following choices.

| Setting | Proposed options |
|---|---|
| Winning-tile effect | None, outline, halo, lightning, directional beam |
| Win availability | Button glow, spotlight, notification sound |
| Effect intensity | Fixed, hand-value based, situational |
| Character cut-in | None, seat-local, horizontal banner, full screen |
| Activation threshold | Every win, mangan+, specified points, yakuman |
| Riichi stick | Custom image, placement animation, glow |
| Dora reveal | In-place flip, enlarged reveal, gold frame |
| Sound effects | Independently replaceable by event |
| Audience | Everyone, self only, opponents only |
| Simplification | Full, reduced, minimal |

Authors should also be able to supply separate assets for ordinary wins, expensive wins and yakuman.

[Game G](../research/sources.md#s249) is a particularly good precedent for this separation.

##### 3. Recurring gameplay features

Several features deserve shared implementation independently of the visual effects.

| Feature | Current framework | Recommendation |
|---|---|---|
| Score differences | Level 2 prototypes | Promote to Level 1 |
| Touch-and-hold matching tiles | Desktop hover supported | Extend to touch |
| Wait tiles during exhaustive draws | Available in result details | Optional inline display |
| Animated score transfers | Limited presentation | Add selectable styles |
| Safe tile indicators | Limited | Add optional assistance |
| Detailed call filtering | Partial | Investigate separately |
| Situation-specific BGM | Substantial support | Extend self/opponent distinctions |

Score differences are especially compelling. [Game C](../research/sources.md#s430), [Game E (mobile)](../research/sources.md#s021), [Game G](../research/sources.md#s691) and [Game B](../research/sources.md#s432) all provide examples. Both 線譜 and 碧岸 independently needed JavaScript for this functionality in our prototypes.

##### 4. Where I would draw the boundary

**Level 1**

- Reusable visual effects and their activation conditions
- Character artwork, lettering, animations and sounds
- Common information displays and interaction options
- Effect previews using reproducible game situations

**Level 2**

- Bespoke animated hands and cinematic sequences
- Original character choreography
- Dynamic commentary
- Unusual combinations of effects and custom interactions

An author should be able to select lightning with one setting, customize its color and intensity if desired, and replace just that effect with JavaScript if necessary.

I would also include an **effect preview tool**. Game C already provides previews with sound for its [win and tenpai effects](../research/sources.md#s058). For a reference implementation intended for game creators, this would be especially useful.

No game code or repository files were changed. Nothing was published.

</details>

<a name="turn-395"></a>

## 395　彩光麻雀でレベル1の演出を切り替えて試す

**開発者**

> じゃあ、その方針でレベル1の範囲を拡張して。今回も公開はしないでいい。

**Codex の回答要旨**　落雷などの和了演出、人物の見せ方、立直棒、ドラ表示、点差や安全牌の表示などをレベル1に加えた。彩光麻雀で同じ局面の演出を切り替えて再生できるようにし、ベースと月影の初期設定は維持した。スマートフォンはブラウザーでの模擬確認にとどまる。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented the Level 1 expansion locally. **Nothing has been published.**

###### New configurable features

| Area | Options |
|---|---|
| Winning effects | Lightning, beams, halos, outlines, separate mangan and yakuman effects |
| Character cut-ins | Seat-side, banner, full-screen, independent declaration text |
| Table effects | Riichi stick artwork and motion, enlarged dora reveals |
| Audio | Event-specific sound effects, separate music for your own and opponents’ riichi |
| Playing assists | Score differences, long-press tile matching, riichi safety markers |
| Results | Revealed waits, animated balances, payment directions |

I created **彩光麻雀** as a development-only example using these features entirely through Level 1 settings and assets.

〔Level 1 winning effect〕

###### Local previews

- Lightning on a riichi declaration tile
- Robbed kan
- Yakuman
- Exhaustive draw and payments

The preview toolbar lets you switch effects and replay the same hand.

[Configuration guide](../game-effects.md) · [Research findings](../research/level1-effects.md)

All **428 automated tests passed**, along with the relevant browser checks and production build. Mobile checks used browser emulation. Base and 月影 retain their existing presentation defaults.

</details>

<a name="turn-396"></a>

## 396　指定した役やドラの数で課題の達成を判定する

**開発者**

> そういえば、ゲームDでは課題戦みたいな特別なモードがあったよね。あれについて調べて、あれは今の枠組みで実現できるか調べて。特に、「〇〇をアガれ」的なのとかあったよね。

**Codex の回答要旨**　ゲームDの全96戦のモードには、ドラ2以上で和了する課題があるとの利用者報告があった。具体的な役の指定は確認できなかった。ベースと月影の計18例で局ごとの結果を使う判定などを試し、先に進む条件と星を得る追加課題を分ける案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

Yes, the mode you remember is **the challenge mode in Game D**. It is a particularly good example of what Base Mahjong's Level 2 framework should support.

I investigated the original game and tested the relevant conditions against our current implementation. **The essential gameplay is already achievable without modifying the mahjong engine.**

##### 1. How Game D’s challenge mode works

According to [the publisher’s original announcement](../research/sources.md#s469) and [a gameplay guide](../research/sources.md#s692), the mode has the following structure.

| Feature | Implementation |
|---|---|
| Progression | 16 levels, with six battles per level |
| Total battles | 96 |
| Opponents | Three predetermined CPU opponents |
| Playing styles | 攻撃型・守備型・スタンダード・速度重視・鳴き派・門前派 |
| Boss battles | Introduced from level 2 |
| Boss missions | Additional objectives assigned during boss battles |
| Rewards | Items and playable characters |
| Replayability | Individual stages retain completion and star records |

The actual stage selection screen is particularly relevant.

- [Stage selection screenshot](../research/sources.md#s693)
- [Star collection and rewards screenshot](../research/sources.md#s694)

A stage can display CLEAR while having only one of its two stars. This suggests that progressing through the campaign and completing every objective are separate goals.

There were also limited-time encounters with special opponents. For example, defeating each of the three event opponents three times unlocked them as playable characters. [2014 seasonal event announcement](../research/sources.md#s695)

The original stamina system was abolished in version 6.0.0 in December 2014. The [current App Store listing](../research/sources.md#s358) still advertises all 96 battles.

##### 2. The 「〇〇をアガれ」 missions

I found evidence supporting your recollection.

An [App Store review dated August 16, 2020](../research/sources.md#s696) specifically mentions the following mission.

> ドラ2以上であがれ

The reviewer complains that a winning hand containing three dora failed to satisfy the objective. Their explanation of the underlying condition is speculative, but the reported mission itself is useful evidence.

The publisher also explicitly describes these additional challenges as **additional boss objectives**.

I couldn't verify the complete mission list or find reliable primary evidence for specific named-yaku missions. The following are therefore examples of what we could support, rather than confirmed objectives in Game D’s challenge mode.

##### 3. What Base Mahjong can already support

| Example objective | Current support |
|---|:---:|
| 三色同順をアガれ | ✅ |
| 一気通貫をアガれ | ✅ |
| ドラ2以上でアガれ | ✅ |
| 満貫以上をアガれ | ✅ |
| 門前でアガれ | ✅ |
| 鳴いてアガれ | ✅ |
| ツモでアガれ | ✅ |
| 立直一発でアガれ | ✅ |
| 6巡以内にアガれ | ✅ |
| 指定した相手からロンしろ | ✅ |
| 放銃せずにトップを取れ | ✅ |
| 半荘中に3回アガれ | ✅ |
| 特定の相手に3回勝て | ✅ |
| 条件達成時にキャラクターを解放 | ✅ |
| 特定の配牌からスタート | Requires extension |
| 条件達成直後に対局を強制終了 | Requires extension |
| 対局中に残りの課題を常時表示 | Small extension recommended |

The important part is that our existing [match result API](../../src/games/mode-session.js) already returns detailed records for every hand, including each winner's yaku, points, han and winning method.

For example, a story script could implement a challenge like this.

```text
*challenge
今回の課題は「三色同順をアガれ」です。@
match east

js {
  progress.clear = result.hands.some(h =>
    h.wins.some(w =>
      w.winner === 0 &&
      w.yaku.some(y => y.name === '三色同順')
    )
  );
}

if progress.clear == true goto *success
課題未達成。@
select "再挑戦", *challenge

*success
課題達成！@
unlock rin
end
```

The existing framework handles saving, resuming, retrying and unlocking characters.

##### 4. Verification

I ran 18 in-memory scenarios across Base and Tsukikage through the actual scoring engine, public match-result API and story runner.

| Test | Result |
|---|---|
| 一気通貫 by tsumo | Pass |
| 一気通貫 by ron | Pass |
| Winning without the required yaku | Pass |
| Two dora already in the hand, winning on another tile | Pass |
| Exhaustive draw | Pass |
| Restoring a completed challenge without duplicating rewards | Pass |

I also verified double-ron handling separately. The player's objective is evaluated against their own winning hand, even when they are the second winner.

##### 5. What I would add to the framework

I think this is a good candidate for another **Level 1 extension**.

Currently, authors need a small amount of JavaScript to evaluate each objective. Common objectives could be offered as declarative settings.

For example, a hypothetical definition might look like this.

```json
{
  "id": "challenge-03",
  "title": "三色への道",
  "format": "east",
  "opponents": ["03", "07", "12"],
  "objectives": [
    {
      "type": "rank",
      "max": 2
    },
    {
      "type": "win",
      "yaku": ["三色同順"]
    },
    {
      "type": "win",
      "minimumDora": 2
    }
  ],
  "clearCondition": "first",
  "reward": {
    "unlock": "09"
  }
}
```

I would divide responsibility as follows.

| Level | Responsibility |
|---|---|
| Level 1 | Common objectives, stage selection, stars, prerequisites, rewards, retries, progress display |
| Level 2 | Custom objective predicates, branching campaigns, special encounters, original presentation |
| Engine extension | Prescribed deals, unusual match termination, intervention during play |

One particularly important design decision would be to **separate stage completion from optional objectives**. A player could advance by finishing first, then return later to earn additional stars by completing difficult yaku challenges.

This also avoids making campaign progression excessively dependent on receiving suitable tiles.

My recommendation would be to introduce a shared **Challenge Mode（課題対局）** framework, with campaigns like those in Game D as one possible application. It would also support tutorials, character-specific challenges, achievement collections and practice campaigns.

No repository files were changed or published.

</details>

編集注　資料で確認できた課題の例と、ベース麻雀で判定できる条件の例を区別している。実装後の指定方法は[課題対局の仕様](../game-challenges.md)を参照。

<a name="turn-397"></a>

## 397　作品ごとにCPUの思考部分を差し替える案

**開発者**

> そうだね。あと、思考エンジンの差し替えとかいま対応してるかな。もちろんルールの範囲で。

**Codex の回答要旨**　当時は打ち筋を調整できても思考エンジンは固定だった。CPUには自分の手牌と公開情報を渡して合法な手から選ばせ、裁定や精算は共通側に残す案を示した。中断時の局面を再現するにはCPUの選択も記録する必要があるとした。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

**Currently, game authors cannot replace the CPU decision engine**, even at Level 2. However, the underlying architecture is already well suited to supporting it.

##### Current capabilities

| Customization | Supported |
|---|---|
| Character-specific calling tendency | ✅ |
| Preference for high-value hands | ✅ |
| Defensive tendency | ✅ |
| Riichi tendency | ✅ |
| Speed preference | ✅ |
| Special tendencies such as flushes, pairs and dora | ✅ |
| Match-wide difficulty | ✅ |
| Different difficulty for each opponent | ❌ |
| Custom decision algorithms | ❌ |
| External AI models | ❌ |

New matches always instantiate the same [`MatchPlayer`](../../src/engine/cpu/player.js) implementation.

Interestingly, our [CPU benchmarking system](../../scripts/cpu-league.mjs) already supports switching between several implementations, including the original Game M AI and Mortal-S42. This capability hasn't been exposed to game authors.

##### How I would extend it

###### Level 1 — Configuration

Allow individual characters to select a built-in engine, difficulty and personality parameters independently.

###### Level 2 — Custom algorithms

Allow authors to implement their own decision function. Conceptually, something like this.

```js
export function decide(context) {
  const { hand, opponents, scores, legalActions } = context;

  return legalActions
    .map(action => ({
      action,
      value: evaluate(action, context)
    }))
    .sort((a, b) => b.value - a.value)[0].action;
}
```

The framework would retain responsibility for:

- Generating legal actions and validating the selected action.
- Restricting information to the CPU's own hand and publicly observable information.
- Resolving simultaneous calls and wins.
- Enforcing furiten, kuikae, riichi restrictions and other rules.
- Scoring and settlement.
- Handling timeouts and invalid responses.

One important technical issue is **save compatibility**. Currently, interrupted matches are reconstructed from the original wall and the human player's decisions. Custom algorithms could produce different decisions upon restoration. I would therefore record CPU decisions as well when using replaceable engines.

##### Why this is worth supporting

This would enable considerably more distinctive opponents than the current personality parameters allow.

- A character who actively pursues rare yaku.
- A boss who specializes in exceptionally defensive play.
- A character who adjusts strategy according to story objectives.
- A beginner-oriented opponent who deliberately makes plausible mistakes.
- An independently developed machine-learning AI.

I think this belongs squarely within Level 2. The distinction between **the referee and the player** is fundamental here. Authors should have considerable freedom over how their characters play, while the shared framework guarantees that every move follows the rules.

No files have been changed.

</details>

<a name="turn-398"></a>

## 398　課題や思考エンジンと特殊能力を切り分ける

**開発者**

> そうだね。ただ、イカサマ麻雀の需要もあるかもしれない。フレームワークで（レベル2でも）対応するべきかどうかはわからないけど。ゲームBZみたいなのはサポートしないでいいと思うけど（2人打ちだし）、調べてみて。

**Codex の回答要旨**　四人打ちの特殊能力を調べ、練習にも使える配牌や山の指定、情報開示から対応する案を示した。通常のロン見送りでは同巡フリテンになるため、フリテンを伴わないロンの無効化など裁定を変える機能は個別開発に委ねるとした。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think **limited support for イカサマ麻雀 is worth including in the framework**, particularly because some of the underlying mechanisms would also be useful for tutorials, challenges and story modes.

There are considerably more precedents in four-player mahjong than I initially expected.

##### 1. Existing games

| Game | Special mechanics |
|---|---|
| [Game I](../research/sources.md#s475) | Character-specific powers, manipulated draws, ron protection, red dora creation, point theft, forced tenpai |
| [Game AD (console edition)](../research/sources.md#s472) | Character abilities, favorable starting hands and draws, character development, challenge objectives |
| [Game BR](../research/sources.md#s697) | Opponent hand visibility, increased probability of drawing particular tiles, tile substitution |
| [Game BS](../research/sources.md#s698) | Danger detection, favorable draws, character-specific powers, two-versus-two battles |
| [Game BT](../research/sources.md#s699) | Physical cheating techniques, execution failures, detecting opponents' cheating |
| [Game D](../research/sources.md#s470) | Opponent hand visibility and match retries as assistance items |
| [Game AE](../research/sources.md#s473) | Five-stage browser campaign, special abilities, manipulated deals, tile exchanges, cheat items |
| [Game T](../research/sources.md#s090) | Tile substitution, observation, accusations, bluffing and penalties |

Game BR ended service in March 2026, but its implementation remains a useful reference. [Service closure announcement](../research/sources.md#s700)

I couldn't find reliable figures isolating demand for these modes. Nevertheless, the variety of commercial and independent implementations demonstrates an established genre.

##### 2. The most relevant reference is Game I

Its architecture, from the player's perspective, is remarkably close to what I would recommend for Base Mahjong.

- Ordinary tables with standard mahjong rules.
- Special tables with character abilities.
- An option to disable abilities.
- A resource gauge charged by drawing tiles.
- Explicit ability activation opportunities.
- Visible status indicators showing affected players and remaining duration.

[Official gameplay manual](../research/sources.md#s701)

Game AD (console edition) is also particularly relevant to our previous discussion. Its official documentation explicitly describes objectives such as **「特定の役で和了れ！」**, alongside independently configurable character abilities and CPU settings.

This supports treating challenge objectives, CPU intelligence and special abilities as three independent systems.

##### 3. Where the implementation becomes difficult

There is an instructive example in Game I.

One character has an ability that prevents opponents from declaring ron against their discards for several turns. The affected opponents explicitly do not become furiten. [Official ability descriptions](../research/sources.md#s475)

I tested the equivalent situation in our current engine. Forcing the player to pass on an ordinary winning tile produces 同巡フリテン, as expected under normal rules.

Consequently, implementing that ability would require intervention in the referee itself.

Another particularly interesting example comes from the game's [official version 1.0.4 patch notes](../research/sources.md#s476).

The developers had to fix problems involving:

- Hidden discards revealing their identity through dora effects and sounds.
- Disguised discards producing effects for the original tile.
- A call-prevention ability failing before the first draw.
- A combination of special powers and kan causing the game to stop progressing.

We would encounter very similar problems. Our own [discard effects](../../src/table-effects.js) and [character dialogue](../../src/games/dialogue.js) independently inspect discarded tiles for dora.

This is a good illustration of the maintenance cost involved.

##### 4. Where I would draw the framework boundary

| Feature | Recommendation |
|---|---|
| Prescribed starting hands | Support |
| Favorable starting hands | Support |
| Prescribed wall arrangements | Support |
| Revealing opponents' hands | Support |
| Revealing opponents' waits | Support |
| Revealing upcoming draws | Support |
| Redealing | Support |
| Increasing the probability of particular draws | Consider supporting |
| Exchanging a hand tile with a wall tile | Consider supporting |
| Guaranteed ippatsu tsumo | Consider supporting |
| Character ability gauges and activation effects | Level 2 |
| Boss HP, items and rewards | Existing Level 2 |
| Preventing ron without causing furiten | Independent development |
| Disguising discarded tiles | Independent development |
| Changing the number or identity of tiles during play | Independent development |
| Arbitrary scoring modifications | Independent development |
| Cheating detection and accusation minigames | Independent development |
| Two-player mahjong | Out of scope |

The supported mechanisms would have substantial applications outside cheating games.

For example, prescribing a starting hand would allow an author to create a 三色同順 tutorial, a difficult defensive exercise, or a story chapter in which the protagonist receives an unusually promising hand.

##### 5. Proposed architecture

I would keep the existing two customization levels and introduce three independent facilities within them.

| Facility | Responsibility |
|---|---|
| **Challenge** | Objectives, progression, rewards and unlocks |
| **CPU** | Decision-making using information available to the player |
| **Scenario** | Explicitly authorized variations in dealing, drawing and information disclosure |

I prefer the general name **Scenario** over Cheat because of its broader applications.

The framework should maintain several invariants even when scenario features are enabled.

- Ordinary matches remain completely unaffected.
- Players are informed when special rules or abilities are enabled.
- Special matches have separate statistics.
- The configured 136-tile inventory is preserved.
- The referee retains control over legal actions, scoring and settlement.
- Every intervention is reproducible after saving and restoring a match.
- A CPU receives additional information only when an explicitly activated ability grants it.

Our current engine already has some useful foundations. The [checkpoint implementation](../../src/engine/match.js) validates the complete tile inventory, and our [test fixtures](../../tests/fixtures/pacing.mjs) demonstrate arranging particular hands and future draws while retaining a physically valid wall.

##### 6. My recommendation for Base Mahjong

I would pursue the following order.

1. Replaceable CPU decision engines.
2. Declarative challenge objectives.
3. Scenario-controlled initial deals and walls.
4. Configurable information disclosure.
5. Limited interventions during play, if concrete use cases justify them.

That would accommodate a substantial portion of Game D-style campaigns, educational mahjong, and character-driven ability mahjong while keeping the standard game a trustworthy reference implementation.

I would leave the more elaborate Game I-style rule modifications to authors willing to modify the underlying engine. That seems like a reasonable point at which the repository itself becomes the development resource, consistent with our earlier discussion of the framework's scope.

No files were changed or published.

</details>

<a name="turn-399"></a>

## 399　思考エンジンの差し替えと課題対局を実装する

**開発者**

> じゃあ、その方針で全部実装お願い。

**Codex の回答要旨**　雀士や席ごとのCPU指定、課題と報酬、配牌やツモ順の指定、手牌や待ちの開示、牌の交換などに対応した。星待麻雀に三色同順や守備の練習を含む5題を用意した。特殊対局でも136枚の牌の内訳を保ち、成績は通常対局と分けた。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented all five parts of the framework extension.

| Feature | Support |
|---|---|
| Replaceable CPU engines | Per-character and per-seat settings, custom JavaScript algorithms, timeout fallback |
| Challenge mode | Objectives, stars, prerequisites, retries and character unlocks |
| Scenario-controlled deals | Prescribed hands, partial hands, draw sequences and complete walls |
| Information disclosure | Opponents’ hands, waits and upcoming draws |
| Special abilities | Probabilistic draw assistance, ippatsu assistance, tile exchanges and redeals |

###### Playable demonstration

Open 星待麻雀 locally and select **課題対局**.

〔Challenge selection〕

I created five challenges demonstrating the new capabilities, including a 三色同順 exercise and a defensive exercise.

〔Challenge completion〕

###### Verification

- All **462 unit tests passed**.
- Challenge play and restoration passed in Chromium and WebKit.
- Existing CPU, scoring and free-play checks passed in all three browser engines.
- Both production and framework builds succeeded.

Normal matches retain their existing rules. Special matches preserve the 136-tile inventory and use separate statistics.

I also added author documentation for [Challenges](../game-challenges.md), [CPU engines](../game-cpu.md) and [Scenarios](../game-scenario.md).

The changes remain local alongside the preceding unpublished framework work.

</details>

---

[← 前章](054-story-and-match.md)　·　[会話の目次](README.md)　·　[次章 →](056-gallery-and-story.md)
