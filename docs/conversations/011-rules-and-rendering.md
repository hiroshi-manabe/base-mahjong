# 第11章　鳴かれた牌、立直の持ち点と和了牌の厚み

2026年12月13日（日本時間）　·　[← 前章](010-timing-and-guide.md)　·　[会話の目次](README.md)　·　[次章 →](012-seat-identity.md)

鳴かれた牌を河に残す設定をきっかけに、他作品をどう調べ、何を記録するかを決めた。既に動いている立直の点数条件についても根拠を調べ直した。

関連資料　[鳴かれた牌](../research/called-discards.md)・[立直の持ち点](../research/riichi-points.md)・[和了牌の厚み](../research/winning-tile-depth.md)

<a name="turn-090"></a>

## 090　鳴かれた牌を河に残す例

**開発者**

> そういえば、鳴かれた牌は残す実装もあるんじゃないかな。そのあたりを調べてみて。

**Codex の回答要旨**　鳴かれた牌を河から取り除く方式、色を変えて残す方式、履歴で確認する方式を比較した。ツモ切りした牌を鳴かれた場合に両方の情報を示す例も紹介した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. **Several mahjong games retain called discards in the river**, usually with a different color or reduced opacity. Some even make this configurable.

**Comparison**

| Game | Treatment of called discards |
|---|---|
| [AI 麻雀 Version 14](https://game.e-frontier.co.jp/ai/mahjong14/manual.pdf#page=24) | Retains the tile in its original position with a different color, preserving the turn on which it was called. |
| [みんなの麻雀](https://play.google.com/store/apps/details?id=jp.co.unbalance.android.mjminna&hl=ja) | Offers an explicit setting, 「鳴かれ牌表示」, to enable or disable this behavior. |
| [FFXIV ドマ式麻雀](https://jp.finalfantasyxiv.com/lodestone/topics/detail/064c7ea5033f95701d333f0d1bcf189ba13d9c0e/) | Distinguishes tsumogiri, called discards, and discards that are both. The official patch notes include visual examples. |
| [東方幻想麻雀, 2014 version](https://sahratann.jugem.jp/?month=201408) | Retained called tiles with blue shading. Tsumogiri was independently darkened. A player report documents this with screenshots. |
| [天鳳](https://tenhou.net/man/index.html) | Removes called tiles from the visible river while retaining their effect on furiten. |
| [紫煙の卓](https://amix-design.com/tl/tool-g-mahjong/about.html) | Includes called discards in a separate, accessible discard-history view. |

I couldn't establish comparable permanent display settings for 雀魂, MJ, 麻雀格闘倶楽部 or 雷神 from their official documentation.

Interestingly, KONAMI itself uses gray for called discards and red for called tsumogiri in its [麻雀格闘倶楽部 analytical diagrams](https://p.eagate.573.jp/game/mfc/20th/campaign/index.html). These are published hand records, so they don't establish the behavior of the live game.

**The practical difference**

Suppose your sixth discard is called, and you subsequently discard two more tiles.

**Physical-table style**

```text
① ② ③ ④ ⑤ ⑦
⑧
```

**History-preserving style**

```text
① ② ③ ④ ⑤ ⑥̸
⑦ ⑧
```

The latter has several advantages.

- The original discard order remains visible.
- Identifying furiten becomes easier.
- Players can reconstruct when an opponent called.
- The original riichi declaration tile remains identifiable.

The main disadvantage is that the same physical tile appears twice, once in the river and once in the exposed meld. This can create the impression that five copies of a tile exist.

The [developer of 電脳麻将](https://blog.kobalab.net/entry/2026/03/30/070404) describes a particularly relevant rendering approach with three display modes, including one that renders called tiles at **40% opacity**. This is a documented renderer design, although I couldn't confirm that the released application exposes all three modes.

**月影麻雀**

Our current implementation already supports both representations in different places.

- The main table removes called discards and fills their positions with subsequent discards.
- The expanded 「捨て牌」 view retains them in their original order with a 「鳴」 marker.
- Furiten calculations retain the complete discard history.
- Remaining-tile calculations count the physical tile only once.

**My recommendation**

I would add an optional setting under the existing assist preferences.

**鳴かれた捨て牌を表示**

| Setting | Behavior |
|---|---|
| Off — default | Current physical-table behavior |
| On | Retain called tiles in their original positions, with approximately 40–50% opacity and a subtle blue tint |

When enabled, I would also retain the original sideways riichi declaration tile. When disabled, the next surviving discard would continue to inherit the sideways orientation, consistent with [最高位戦’s competition rules](https://saikouisen.com/pdf/saikouisen_regulation.pdf#page=9).

The important point is that this can be implemented entirely in the presentation layer. The rules engine and tile-counting logic already have the necessary information.

No changes have been made yet.

</details>

<a name="turn-091"></a>

## 091　比較調査に製品名を記載するか

**開発者**

> ところで、こういう調査結果も残すのはどうかな。その場合、名指しで問題ないかな。今回は作業しないでいい。

**Codex の回答要旨**　製品名、版、確認日、資料の出所を記録し、実際に確認した挙動、公式説明、第三者の報告を区別する書き方を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think these research findings are worth preserving, particularly because they explain **why we chose one implementation over another**.

I would name the games explicitly. From an editorial standpoint, naming them makes the findings verifiable and useful to other developers.

I'd adopt the following principles.

- Describe observable behavior objectively.
- Include source URLs, versions and dates where available.
- Distinguish direct observations, official documentation and third-party reports.
- Avoid unsupported claims, subjective rankings and implications of endorsement.
- Link to third-party screenshots and videos by default.

**Suggested structure**

```text
docs/
  mahjong-game-design.md
  research/
    called-discards.md
    riichi-presentation.md
    table-layout.md
    music-and-sound.md
    ...
```

Each research document would contain:

1. 調査目的
2. 各製品の実装
3. 比較と考察
4. 月影麻雀での採用方針
5. 参考資料・調査日

The main design guide would summarize the conclusions and link to the corresponding research.

I'd also add a research maintenance policy to `AGENTS.md`, so future investigations accumulate systematically.

Over time, this could become a useful public reference on mahjong game development in its own right.

</details>

<a name="turn-092"></a>

## 092　過去の比較調査を整理して公開

**開発者**

> じゃあ、それで。今回の件と、これまでのログから復元できる分があったらそれもお願い。

**Codex の回答要旨**　鳴かれた牌の扱いなど、11件の調査記録を既存の5件とともに公開した。当時の記録から裏付けられなかった点は未確認と記した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published to [GitHub](https://github.com/hiroshi-manabe/tsukikage-mahjong/tree/main/docs/research).

The research archive contains **11 new reports and five existing studies**, including:

- [Called-away discards](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/called-discards.md)
- [Discard animations](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/discard-cues.md)
- [Table layout](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/table-layout.md)
- [Visual comparisons and typography](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/visual-review.md)

I included product names, sources, screenshots, measurements, and design decisions. Unverified historical findings are explicitly identified.

The README and design guide now link to the archive. AGENTS.md instructs future contributors to maintain it.

All 55 unit tests passed, along with the browser layout tests. Gameplay is unchanged.

</details>

関連する変更　[`9c55727`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/9c55727b8220a812f0ed482e2faab8eb43e2a1af)

<a name="turn-093"></a>

## 093　鳴かれた牌とツモ切りを別々に表示

**開発者**

> じゃあ、鳴かれた牌を河に残すかどうか、設定で選べるようにしてみて。デフォルトは今のままで。残す場合は、ツモ切りの表示とも区別できるようにして。

**Codex の回答要旨**　「鳴かれた牌を河に残す」を設定に追加し、初期値はオフとした。オンのときはツモ切りの表示と併用でき、鳴かれた立直宣言牌も横向きのまま残る。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published to [月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

Under **環境設定 → 鳴かれた牌を河に残す**, the new option defaults to off.

[Discard indicators](../design/called-shading.png)

From left to right, the first four tiles show:

- Normal discard
- Tsumogiri
- Called discard
- Called tsumogiri

When enabled, called riichi declarations retain their original sideways position. The setting is saved automatically.

Verified on the live site. All automated tests passed.

</details>

![左から通常の打牌、ツモ切り、鳴かれた牌、鳴かれたツモ切り牌](../design/called-shading.png)

関連する変更　[`bd0de71`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/bd0de7183a9b478b8c69eb3e1093047e425c58b3)

<a name="turn-094"></a>

## 094　対面のツモで一瞬だけ縮む手牌

**開発者**

> ありがとう。ところで、対面がツモったり牌を捨てたりする際に、一時的に牌が小さくなったりする現象があるんだよね。再現するかな。再現したら直して、「ゲーム中に牌の大きさが変わることがないようにする」というのを文書に残しておいて。

**Codex の回答要旨**　ツモ牌の場所を先に確保した。タブレット相当のブラウザでツモの前後に42、39、42ピクセルと変化していた牌幅は、42ピクセルで一定になった。

<details>
<summary>Codex の返信原文（英語）</summary>

Reproduced, fixed, and [published](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

The opponent’s hand was shrinking temporarily to accommodate the drawn tile. Space for that tile is now reserved in advance.

**Verified on the live game** using browser simulations.

| Viewport | Before | After |
|---|---|---|
| Desktop | 31 → 29 → 31 px | 31 px |
| iPad | 42 → 39 → 42 px | 42 px |
| Phone, portrait | 19 → 17 → 19 px | 19 px |
| Phone, landscape | 22 → 20 → 22 px | 22 px |

Regression tests passed across 30 viewport sizes in Chromium, Firefox, and WebKit.

I also recorded **「ゲーム中に牌の大きさが変わることがないようにする」** in the [design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md#対局中の牌の大きさ) and added the requirement to `AGENTS.md` for future development.

</details>

関連する変更　[`3b6d252`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/3b6d252a2058b8c859b3553e79f6717d133fb7fb)

<a name="turn-095"></a>

## 095　持ち点900点と1,000点での立直

**開発者**

> そういえば、飛びありの場合、点数が1000点未満だとリーチできないよね。この挙動は合ってると思うけど、調査されたうえでの選択かな。そうじゃなかったら、調査して決定として書いておいたほうがいいと思う。

**Codex の回答要旨**　比較の根拠が記録されていなかったため他作品の規定を調べた。飛びありは1,000点以上、飛びなしは0点以下でも立直可という設定を維持し、テストを追加した。

<details>
<summary>Codex の返信原文（英語）</summary>

The behavior was intentional and already tested, but I found no record of comparative research supporting it.

I’ve now checked the official rules.

| Game | Riichi at 900 | Riichi at 1,000 |
|---|---|---|
| [Tenhou](https://tenhou.net/man/) | No | Yes |
| [Mahjong Soul](https://mahjongsoul.com/news/46/) | No | Yes |
| [SEGA MJ](https://sega-mj.com/players/gameguide/manual/rule/rule_a/) | No | Yes |
| [Maru-Jan](https://www.maru-jan.com/game/rule.html) | No | No |
| [SEGA MJ, M-League mode](https://sega-mj.com/players/gameguide/manual/rule/rule_mleague/) | Yes | Yes |

**Decision: retain the current behavior.**

- **飛びあり** — Riichi requires at least 1,000 points. Zero points permits continued play.
- **飛びなし** — Riichi is permitted even with zero or negative points.

I published the [research and decision](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/riichi-points.md), updated the design guide, and expanded the regression tests. All 56 tests passed. No gameplay changes were necessary.

</details>

関連する変更　[`995a755`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/995a755e1ebc36ebe0a732f458dfdd88680154ad)

<a name="turn-096"></a>

## 096　和了牌を厚く見せる場面

**開発者**

> そういえば、和了時にエフェクトとして出る麻雀牌、現状は薄いけど、他のソフトではどうかな。実物の麻雀牌ってけっこう分厚いけど、ゲーム内では便宜的に薄く表示しているようなところがあって、エフェクトの中では実物に近いものが使われることもあるんじゃないかと疑っている。調べてみて。

**Codex の回答要旨**　麻雀ファイトガールなどの例を調べた。牌のモデル自体を替えているかは映像から判断できず、月影麻雀では和了直後に側面を見せ、役を読む間は正面に近づける案を示した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Your suspicion is supported, particularly by **Mahjong Fight Girl**. Some games give tiles considerably more visual depth during the winning animation.

**Comparison**

| Game | Winning effect |
|---|---|
| [Mahjong Fight Girl](https://eacache.s.konaminet.jp/game/mfg/1/images/howto/guide/play_guide3.png) | Strong perspective, substantial thickness and shading. Returns to nearly face-on tiles for scoring. |
| [Mahjong Soul](https://www.youtube.com/watch?v=un0WNEExzas&t=77s) | Emphasizes the winning discard with effects, then reveals the hand on the table. |
| [MJ](https://www.youtube.com/watch?v=Upf56Pwpf4s&t=3s) | Uses hand movements and lighting to emphasize the winning tile. |
| [Mahjong Fight Club Sp](https://www.youtube.com/watch?v=evIM2FZb2FU&t=205s) | Uses lightning, character artwork and a dragon effect while retaining the ordinary tile size. |
| [Raijin HD](https://www.youtube.com/watch?v=3nem7Jxgk1A&t=98s) | Darkens the table and strikes the winning discard with lightning. |
| [Janryumon 2](https://game.watch.impress.co.jp/img/gmw/docs/413/327/html/10.jpg.html) | Shows an enlarged winning tile held between fingers. |

Fight Girl is particularly instructive. I measured the visible side of a tile relative to its width.

- [Tsukikage’s current animation](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/995a755e1ebc36ebe0a732f458dfdd88680154ad/docs/win.webp) — approximately **17%**
- [Fight Girl’s winning animation](https://eacache.s.konaminet.jp/game/mfg/1/images/howto/guide/play_guide3.png) — approximately **50%**

That's roughly three times the apparent thickness.

**How thick should the tiles look?**

Real [AMOS SMART tiles](https://shop.taiyo-chemicals.co.jp/blog/?p=622) measure 28 × 21 × 16.5 mm. Their thickness is approximately 79% of their width.

Viewing angle makes a considerable difference. The following demonstration keeps those physical dimensions constant.

**My recommendation for Tsukikage** is to introduce a more three-dimensional winning animation at approximately 28–30°, with rounded edges, substantial side faces and natural shadows. The tiles would gradually return to a shallower angle for the yaku announcements and scoring.

The available footage cannot establish whether commercial games actually switch to thicker models.

I've recorded the findings in the [research notes](../research/winning-tile-depth.md) and updated the design guide. The game itself remains unchanged.

</details>

<a name="turn-097"></a>

## 097　和了から役の読み上げまでの角度

**開発者**

> じゃあ、その方針で和了時の演出を実装してみて。

**Codex の回答要旨**　ロン・ツモの直後は28度、読み上げ時は360ミリ秒かけて14度に戻す演出を実装した。点数の確認画面では従来どおり正面から見せる。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Implemented the new winning animation.

- **Ron and tsumo** — rounded 3D tiles appear at 28°, with deeper sides and natural shadows.
- **Yaku announcements** — the hand smoothly returns to 14° over 360 milliseconds for readability.
- **Scoring** — retains the existing front-facing layout.

Watch the 10-second preview (silent)

[New winning animation](../design/win-opening-28.webp)

All 56 unit tests passed, along with browser tests in Chromium, Firefox and WebKit. The design guide and research notes are updated.

The changes are local and haven't been published yet.

</details>

[和了時の手牌](../design/win-opening-28.webp)・[役の読み上げ](../design/win-reading-14.webp)・[精算](../score.webp)

*編集注　28度から14度に戻す動きは月影麻雀での提案だった。[第17章](017-winning-hand.md#turn-123)で麻雀ファイトガールの役満の映像を確認すると、斜めの牌列が背景に残り、その手前に別の牌列が現れていた。*

<a name="turn-098"></a>

## 098　和了演出を公開

**開発者**

> じゃあ、それで公開お願い。

**Codex の回答要旨**　新しい和了演出を公開した。保存しておいた局面を公開版で再開し、演出の切り替え、読み上げ、点数表示を確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published successfully.

**[Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/)**

The new 3D winning animation is live. I verified it on the public site using a saved winning hand, including the transition, narration and scoring.

All deployment checks passed. The [research notes](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/winning-tile-depth.md) are also published.

</details>

関連する変更　[`1fc4292`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/1fc429290009067ad4be7d1b64dfff5adca9d6f9)

---

[← 前章](010-timing-and-guide.md)　·　[会話の目次](README.md)　·　[次章 →](012-seat-identity.md)
