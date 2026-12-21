# 第23章　東風戦と半荘戦の連荘、南入・西入

2026年12月16日（日本時間）　·　[← 前章](022-meld-layout.md)　·　[会話の目次](README.md)　·　[次章 →](024-presentation-effects.md)

[第2章](002-tiles-and-rounds.md#turn-010)では、東風戦で南入したことに気付かなかったため、局名の表示を見直した。今回は東四局で親がテンパイして流局したとき、もう一度東四局を行うか、南一局に進むか、そこで終局するかを比較した。

関連資料　[連荘と延長の比較調査](../research/round-rules.md)・[ルール設定の境界条件](../mahjong-game-design.md#ルール設定の境界条件)・[変更前の卓のルール](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/d642ff4469a5ccf9401243ba0290ca4548e4dd5b/src/dialogs.js#L30-L53)

<a name="turn-151"></a>

## 151　東風戦で親がテンパイしていても親番が移るか

**開発者**

> 東風戦って流局親テンパイ流れにしてること多くないかな。調べて。

**Codex の回答要旨**　四人打ちの荒牌流局について、アガリ連荘とテンパイ連荘を比較した。MJ は東風戦ではアガリ連荘、半荘戦ではテンパイ連荘を採用している。月影麻雀で東一局に親だけがテンパイした例では、どちらの方式でも親の受け取りは3,000点だった。次局はアガリ連荘なら東二局一本場、テンパイ連荘なら東一局一本場になる。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. **アガリ連荘 is quite common in 東風戦**, particularly among arcade-style mahjong games. Your impression is well supported.

I checked the published rules for the following games, focusing on ordinary exhaustive draws (荒牌流局).

| Game | 東風戦 | 半荘戦 |
|---|---|---|
| [麻雀雷神](https://play.google.com/store/apps/details?hl=ja&id=am.ate.android.olmahjong) | **アガリ連荘** | — |
| [セガNET麻雀 MJ](https://sega-mj.com/players/gameguide/manual/rule/rule_a/) | **アガリ連荘** | テンパイ連荘 |
| [MJ ARCADE](https://www.sega-mj.com/arcade/howto/play/rule/four.html) | **アガリ連荘** | テンパイ連荘 |
| [麻雀格闘倶楽部](https://p.eagate.573.jp/game/mfc/playguide/contents/rule01.html) | **アガリ連荘** | アガリ連荘 |
| 麻雀格闘倶楽部Sp [東風](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/mode/ton/index.html)・[半荘](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/mode/han/index.html) | **アガリ連荘** | アガリ連荘 |
| [麻雀LIVE](https://www.mahjonglive.jp/about/about03.html) | **アガリ連荘** | — |
| [雀魂（段位戦）](https://mahjongsoul.com/news/46/) | テンパイ連荘 | テンパイ連荘 |
| [天鳳](https://tenhou.net/man/) | テンパイ連荘 | テンパイ連荘 |
| [Maru-Jan](https://www.maru-jan.com/game/rule.html) | テンパイ連荘 | テンパイ連荘 |
| 月影麻雀（current） | テンパイ連荘 | テンパイ連荘 |

The sample is insufficient to establish an overall majority, but the distinction between arcade-oriented and online ranked games is interesting.

**MJ is particularly relevant.** It explicitly changes the continuation rule according to match length.

### Current implementation

I tested the existing engine with an exhaustive draw in 東一局 where only the dealer was in tenpai.

| | Current rule | アガリ連荘 |
|---|---|---|
| Dealer's payment | +3,000 | +3,000 |
| Next hand | 東一局 一本場 | 東二局 一本場 |
| Dealer | Retained | Rotated |

The underlying engine already supports both rules. The noten payments and honba progression remain intact.

### My recommendation

I would adopt MJ's approach for 月影麻雀.

| Match format | Default |
|---|---|
| 一局戦 | 連荘なし |
| 東風戦 | アガリ連荘 |
| 半荘戦 | テンパイ連荘 |

I would also make the continuation rule configurable under 卓のルール, allowing players accustomed to 雀魂 or 天鳳 to retain their preferred behavior.

This would help 東風戦 serve its purpose as a shorter match while preserving the strategic importance of dealer tenpai in 半荘戦.

No repository changes have been made.

</details>

*編集注　各作品の通常卓と段位戦を中心に調べた。九種九牌などの途中流局は別の規定による。MJ と MJ ARCADE のように同じシリーズの複数の版を含むため、表の件数から採用率は推定できない。*

<a name="turn-152"></a>

## 152　東四局で親が流れた後に南入するか

**開発者**

> あと、南入・西入についても、東風戦と半荘戦で調べてみて。

**Codex の回答要旨**　雀魂と天鳳の四人打ち段位戦には南入・西入があり、天鳳の雀荘戦ではどちらもない。東四局で親がテンパイし、聴牌料の精算後に首位が29,900点なら、アガリ連荘でも延長があれば南一局に進む。東風戦を短くするため、東風戦はアガリ連荘・延長なし、半荘戦はテンパイ連荘・延長ありを初期値とし、二つの条件を個別に選べるようにする案を出した。

<details>
<summary>Codex の返信原文（英語）</summary>

I found a fairly clear distinction between ranked online mahjong and arcade-style games. Interestingly, **most games I checked apply the same extension policy to both 東風戦 and 半荘戦.**

### Comparison

Four-player standard rules, excluding special events and custom tables.

| Game | 東風戦 → 南入 | 半荘戦 → 西入 |
|---|---|---|
| [雀魂・段位戦](https://mahjongsoul.com/news/46/) | Yes | Yes |
| [天鳳・段位戦](https://tenhou.net/man/) | Yes | Yes |
| [天鳳・雀荘戦](https://tenhou.net/man/) | No | No |
| [セガNET麻雀 MJ](https://sega-mj.com/players/gameguide/manual/rule/rule_a/) | No* | No* |
| [MJ ARCADE](https://www.sega-mj.com/arcade/howto/play/rule/four.html) | No* | No* |
| [麻雀格闘倶楽部](https://p.eagate.573.jp/game/mfc/playguide/contents/rule01.html) | No* | No* |
| [雀賢荘](https://jankenso.net/about_rule.html) | No | No |
| [麻雀雷神](https://play.google.com/store/apps/details?hl=ja&id=am.ate.android.olmahjong) | Unconfirmed | — |
| [Mリーグ](https://m-league.jp/about/) | — | No |
| **月影麻雀（current）** | **Yes** | **Yes** |

\* Supported by [community rule comparisons](https://w.atwiki.jp/mahjlocal/pages/337.html) and older [East-only](https://majan.blog.jp/archives/1003024319.html) and [half-game](https://majandofu.com/enter-the-westside) explanations. The current official manuals do not explicitly address extensions.

### 雀魂 and 天鳳 differ slightly

Both use a 30,000-point threshold and allow at most one additional wind.

| Condition | 雀魂 | 天鳳 | 月影麻雀 |
|---|---|---|---|
| Leader has 29,900 when the scheduled final dealer passes | Extend | Extend | Extend |
| Leader has 30,000 when the scheduled final dealer passes | End | End | End |
| Maximum extension in 東風戦 | 南四局 | 南四局 | 南四局 |
| Maximum extension in 半荘戦 | 西四局 | 西四局 | 西四局 |
| Dealer continuation during sudden death | Special exception for double ron | Prioritized | Score threshold prioritized |

Sources: [雀魂 ranked rules](https://mahjongsoul.com/news/46/) and [天鳳 manual](https://tenhou.net/man/).

I also verified 月影麻雀's actual engine behavior for both formats.

### Interaction with the previous discussion

There is an important consequence of adopting アガリ連荘 for 東風戦.

Suppose 東四局 ends in an exhaustive draw, the dealer is in tenpai, and the leader has 29,900 points after settlement.

| Continuation rule | Extension rule | Next state |
|---|---|---|
| テンパイ連荘 | Enabled | 東四局一本場 |
| テンパイ連荘 | Disabled | 東四局一本場 |
| アガリ連荘 | Enabled | 南一局一本場 |
| アガリ連荘 | Disabled | Match ends |

This means adopting アガリ連荘 alone doesn't necessarily produce a substantially shorter game.

### My recommendation

Given the two investigations, I would suggest the following defaults for 月影麻雀.

| Setting | 東風戦 | 半荘戦 |
|---|---|---|
| 連荘 | アガリ連荘 | テンパイ連荘 |
| 延長 | **なし** | **あり** |
| 延長条件 | — | 30,000点未満 |
| 延長上限 | — | 西四局 |

Both settings should be independently configurable.

This combination is my design recommendation for differentiating a short match from a full match. I haven't established it as an industry-standard combination.

The underlying engine already supports all four combinations, as well as 連荘優先サドンデス. No implementation changes have been made.

</details>

*編集注　「No\*」は二次資料による。麻雀雷神は公開資料から南入の有無を確認できなかった。151・152の表で「current」と記した月影麻雀は、[この変更の前](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/d642ff4469a5ccf9401243ba0290ca4548e4dd5b/src/engine/rules.js)の初期設定。東風戦・半荘戦ともテンパイ連荘で、延長があった。*

<a name="turn-153"></a>

## 153　対局形式別の初期値と個別設定を実装

**開発者**

> じゃあ、それでお願い。公開まで。

**Codex の回答要旨**　東風戦の初期値をアガリ連荘・南入なし、半荘戦をテンパイ連荘・西入ありとした。連荘と延長は対局形式ごとに別々に変更できる。保存済みの対局には開始時のルールを残し、公開版で終局や再開の動作を確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and [published to GitHub Pages](https://hiroshi-manabe.github.io/base-mahjong/).

| Format | Default 連荘 | Default extension |
|---|---|---|
| 一局戦 | None | None |
| 東風戦 | アガリ連荘 | None |
| 半荘戦 | テンパイ連荘 | 西入あり |

Both settings can be changed independently for each format under **卓のルール**. Existing saved matches retain their original rules.

I also corrected the dealer’s tenpai display, updated the [research notes](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/round-rules.md), [design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md), and [conversation archive](https://hiroshi-manabe.github.io/base-mahjong/conversations/#ch-23).

All 83 unit tests passed. I verified seven end-of-match scenarios on the live site, including 南入, 西入, and legacy save recovery.

[Commit 6a95687](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/6a9568722e06a127ed5e976f2c55ccb8a7f80a4f) · [Successful deployment](https://github.com/hiroshi-manabe/tsukikage-mahjong/actions/runs/49711125210)

</details>

*編集注　[対局形式別の初期値を設定した変更](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/6a9568722e06a127ed5e976f2c55ccb8a7f80a4f)と、採用理由や検証方法を記した[設計ガイド](../mahjong-game-design.md#ルール設定の境界条件)・[比較調査](../research/round-rules.md#ベース麻雀での採用方針)を参照。*

---

[← 前章](022-meld-layout.md)　·　[会話の目次](README.md)　·　[次章 →](024-presentation-effects.md)
