# 第8章　紅月の実装、カタカナと牌画の更新

2026年12月12日（日本時間）　·　[← 前章](007-visual-comparisons.md)　·　[会話の目次](README.md)　·　[次章 →](009-tile-geometry.md)

立直や和了の表示を新しい書体に替えた後も、役名のカタカナには古い書体が残っていた。別リポジトリで改訂される牌画には、変更の検出から公開までの手順を設けた。

関連資料　[書体の比較](../research/visual-review.md)・[牌画の更新手順](../../third_party/tiles.md)・[更新処理](../../.github/workflows/sync-tiles.yml)

<a name="turn-065"></a>

## 065　宣言と操作ボタンの仮名書体

**開発者**

> ありがとう。だいたいいい感じだけど、カナのフォントが弱いな。よさそうなフォントを比較して。

**Codex の回答要旨**　ゲーム画面で15の書体見本を比較した。大きな宣言にはKaisei Tokumin ExtraBold、小さなボタンには線を少し太くしたYuji Syukuを勧めた。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I compared 15 font samples against the actual game artwork. These six are the strongest candidates.

**My recommendation is [Kaisei Tokumin ExtraBold](https://github.com/google/fonts/tree/main/ofl/kaiseitokumin)** for large declarations. Both independent reviewers chose it. The sweeping ン and substantial strokes suit the painted artwork particularly well.

For smaller action buttons, I prefer a slightly thickened [Yuji Syuku](https://github.com/Kinutafontfactory/Yuji). Reggae One is also worth considering for a more aggressive arcade feel.

**Try all 16 styles in the actual mockup**

You can independently change the declaration and button fonts, compare against the current font, and check portrait layouts.

The original mockup and production game remain unchanged.

</details>

<a name="turn-066"></a>

## 066　紅月のモックでの書体の使い分け

**開発者**

> じゃあ、そのおすすめの組み合わせで紅月のモックに反映してみて。

**Codex の回答要旨**　試作画面の大きな仮名と操作ボタンに推奨書体を適用し、漢字の宣言にはYuji Bokuを残した。パソコンとスマートフォンの両方の配置で確認した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Open the updated 紅月 mockup

- **Large kana declarations** — Kaisei Tokumin ExtraBold
- **Action buttons** — Yuji Syuku with slightly thicker strokes
- **Kanji declarations** — Existing Yuji Boku

Updated ロン scene

Verified that the lettering matches the selected samples on desktop and mobile layouts. The production game remains unchanged.

</details>

<a name="turn-067"></a>

## 067　紅月のデザインを本体に実装

**開発者**

> いい感じだね。じゃあ、この紅月のモックをベースに、本家のほうに実装してみて。

**Codex の回答要旨**　タイトル、開局、卓、肖像、鳴き、和了、精算、最終成績に紅月のデザインを適用した。既存の保存局を引き継げるようにし、公開前に三つのブラウザで検証した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Implemented **紅月 in the main game**.

Play the updated game locally

The redesign covers the title screen, round introductions, table, character portraits, call animations, winning hands, scoring, and final standings. It includes the approved font combination and preserves existing saved games.

[Riichi animation](images/kogyoku-riichi.webp)

[Title screen](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/43168a725a97181f9589dea412e3aa96d5437d9a/docs/title.webp) · [Table](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/43168a725a97181f9589dea412e3aa96d5437d9a/docs/table.webp) · [Mobile](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/43168a725a97181f9589dea412e3aa96d5437d9a/docs/table-mobile.webp) · [Scoring](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/43168a725a97181f9589dea412e3aa96d5437d9a/docs/score.webp)

All 34 unit tests passed, along with browser checks in Chromium, Firefox, and WebKit covering 29 table layouts. Mobile testing used emulation.

The changes are local. GitHub Pages remains unchanged.

</details>

<a name="turn-068"></a>

## 068　役名に含まれるカタカナの指定漏れ

**開発者**

> カタカナのフォント、間抜けなやつじゃない？

**Codex の回答要旨**　実際に描画された文字を調べると、ロンやツモには新書体が使われ、ドラ・裏ドラ・ダブル立直の読み上げ画面には旧書体が残っていた。混在する役名でも文字種で書体を分ける案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, **the old font is still being used in some places.** I checked the actual rendered glyphs.

| Scene | Font |
|---|---|
| ロン・ツモ・ポン・チー・カン | Kaisei Tokumin ExtraBold ✓ |
| リーチ and other action buttons | Yuji Syuku ✓ |
| ドラ・裏ドラ・ダブル立直 during narration | Yuji Boku — the old font |

Here's the actual ドラ scene.

[Current Dora lettering](images/kogyoku-live-dora.png)

The thin, uneven katakana does look rather goofy here. I overlooked the katakana embedded in yaku names when implementing the approved font combination.

I'd use Kaisei Tokumin for all large katakana lettering, including mixed kanji–katakana yaku names, while retaining Yuji Boku for kanji.

</details>

<a name="turn-069"></a>

## 069　ドラ・裏ドラ・ダブル立直の書体修正

**開発者**

> じゃあ、それの更新お願い。

**Codex の回答要旨**　役名のカタカナにKaisei Tokumin ExtraBold、漢字にYuji Bokuを使うよう修正した。描画時の書体を確認する回帰テストも追加した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Updated the katakana lettering in the main game. **ドラ・赤ドラ・裏ドラ・ダブル立直** now use Kaisei Tokumin ExtraBold for katakana, while retaining Yuji Boku for kanji.

**Before**

[Before](images/kogyoku-live-dora.png)

**After**

[After](images/kogyoku-live-dora-after.png)

Updated mixed lettering

All 34 unit tests and browser tests passed, including a new regression test for the actual fonts rendered.

The update is available in the local preview. GitHub Pages remains unchanged.

</details>

| 変更前の「ドラ」 | 変更後の「ドラ」 |
| --- | --- |
| ![旧書体のドラ](images/kogyoku-live-dora.png) | ![新書体のドラ](images/kogyoku-live-dora-after.png) |

<a name="turn-070"></a>

## 070　紅月の公開と書体の確認

**開発者**

> じゃあ、それで公開お願い。

**Codex の回答要旨**　役名のカタカナを修正した紅月を公開した。自動テストの通過後、公開サイトでも絵と書体を確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published! The **紅月 update**, including the improved katakana lettering, is now live.

- [Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/)
- [GitHub repository](https://github.com/hiroshi-manabe/tsukikage-mahjong)

All automated checks passed. I also verified the new artwork and fonts directly on the published site.

</details>

関連する変更　[`43168a7`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/43168a725a97181f9589dea412e3aa96d5437d9a)

<a name="turn-071"></a>

## 071　彫り入りの一筒と二筒の更新

**開発者**

> 牌の更新にも追従して。

**Codex の回答要旨**　一筒と二筒の模様を太くした新版を取り込み、公開した。他の35種は変わらず、公開サイトでも更新を確認した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Updated and published the latest [engraved tile artwork](https://github.com/hiroshi-manabe/mahjong-tiles/commit/8f52595fea9261c1895af4cdec08c228cdc0b13b).

**一筒 and 二筒** now have bolder markings. The other 35 tiles remain unchanged.

Before and after comparison

All automated tests passed, and I verified the updated tiles on the live site.

[Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

</details>

関連する変更　[`2df802a`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/2df802a5bcd9fa374b851436f86447e4fd10ca51)

<a name="turn-072"></a>

## 072　流局時に自分の手牌を倒す順序

**開発者**

> 細かいところだけど、流局時に、自分の手は他家みたいに一旦倒してから開けたり倒したりするのではなく、プレイ中の状態そのままから倒したり開けたり（表が見えるように倒す）するようにして。

**Codex の回答要旨**　自分の宣言まで手牌を立てたままにし、そこから直接、テンパイなら表向き、ノーテンなら裏向きに倒すよう変更した。公開版で両方の動きを確認した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Updated and published.

Your hand now stays upright and visible until your declaration. It then tips directly **face up for tenpai** or **face down for noten**, without the intermediate flip.

Verified both outcomes on the live site.

Watch the 11-second preview · [Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

</details>

関連する変更　[`a6ba6dd`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/a6ba6dd712ecae0e301370efac3c2f303b4d19bb)

<a name="turn-073"></a>

## 073　牌画の更新を自動で取り込む条件

**開発者**

> 麻雀牌の更新に機械的に追従する仕組みを作るのはどうかな。今回は作業しないでいい。

**Codex の回答要旨**　彫り入りの牌画の変更を定期的に検出し、37種の検査と新旧の比較画像の作成を経て公開する仕組みを提案した。形式変更や牌の欠落があれば公開を止める方針とした。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, I think this is a good candidate for automation. The existing tile importer already does most of the work.

I'd implement a **GitHub Actions workflow** with the following behavior.

1. Check `mahjong-tiles` periodically for updates, with a manual trigger available.
2. Detect changes to the engraved artwork actually used by the game. Ignore unrelated changes, such as README edits.
3. Regenerate the embedded tile atlas and update the source revision in the credits.
4. Validate all 37 tiles, including the blank 白, undotted red fives, engraving and transparency.
5. Generate before-and-after comparison images at hand and discard sizes.
6. Run the existing browser tests and publish automatically if everything passes.

I'd also distinguish between two kinds of updates.

| Change | Handling |
|---|---|
| Artwork refinements | Automatically publish |
| New tile designs within the existing format | Automatically publish |
| Changes to SVG structure or dimensions | Require review |
| Missing tiles or rendering failures | Block publication |
| Documentation-only changes | Ignore |

The game would continue bundling its artwork locally, preserving its current loading reliability and offline behavior.

My recommendation is **automatic synchronization with validation and visual comparison records**. Since you control both repositories, routine artwork improvements should reach 月影麻雀 without requiring any intervention from either of us.

</details>

<a name="turn-074"></a>

## 074　牌画の定期同期と初回の更新

**開発者**

> じゃあ、その方針で実装して。

**Codex の回答要旨**　6時間ごとに牌画を確認し、検証に合格した変更を自動公開する処理を導入した。初回に16種を更新し、変更のない2回目は公開処理を省くことを確認した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Implemented and published automatic tile synchronization on [GitHub](https://github.com/hiroshi-manabe/tsukikage-mahjong/actions/workflows/sync-tiles.yml).

- Checks for updated engravings every six hours.
- Validates all 37 tiles, including blank 白 and undotted red fives.
- Generates before-and-after comparisons.
- Automatically publishes updates after all tests pass. Unexpected format changes stop publication for review.

**The first synchronization succeeded**, updating 16 tiles. All 40 unit tests and cross-browser tests passed. I verified the [live game](https://hiroshi-manabe.github.io/tsukikage-mahjong/) and confirmed that a second synchronization correctly skipped publication.

One caveat: GitHub may disable scheduled workflows after 60 days of repository inactivity, under its [scheduling rules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). The workflow can also be triggered manually.

</details>

関連する変更　[`7a00267`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/7a00267956dafa042daefd439e67939d7837c581)・[`8d314ea`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/8d314ea8ec0b08134a3d0bd76ec5fa9d6689e266)

---

[← 前章](007-visual-comparisons.md)　·　[会話の目次](README.md)　·　[次章 →](009-tile-geometry.md)
