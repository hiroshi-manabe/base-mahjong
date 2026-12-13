# 第9章　河の3段、牌の丸みと間隔、待ちごとの点数

2026年12月12〜13日（日本時間）　·　[← 前章](008-kogyoku.md)　·　[会話の目次](README.md)　·　[次章 →](010-timing-and-guide.md)

13枚目を置く場所、立体的に見せた牌の角、列の途中だけ広がる隙間を、画面を見ながら順に直した。待ち表示では、引いた牌によって役が変わる手を取り上げた。

関連資料　[立体表示の比較](../research/tile-rendering.md)・[待ちと和了点](../research/wait-previews.md)・[河の位置の検査](../../tests/river-stability.mjs)

<a name="turn-075"></a>

## 075　13枚目の捨て牌が2段目の右に出る条件

**開発者**

> 自分の捨て牌が3行目に行かずに右に行ってるのは仕様？

*編集注　添付1枚。自分の河で、2段目の右に少し間を空けて13枚目と14枚目が並んでいる。*

**Codex の回答要旨**　当時は捨て牌の大きさを優先し、高さが足りないと3段目に置く牌を2段目の右に並べていた。先に1段6枚を3段分確保し、横への延長は19枚目からにする案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, it’s intentional. I reproduced it at your screenshot’s dimensions.

The current layout prioritizes three things:

- Making discard tiles as large as possible.
- Keeping all four players’ tiles equally sized.
- Preventing tiles from moving or shrinking during play.

When vertical space is insufficient, the third row continues to the right.

However, **I think the conventional 6×3 arrangement should take priority.** I’d recommend calculating the maximum tile size that accommodates three rows from the beginning, and allowing horizontal continuation only from the 19th discard onward.

I haven’t changed anything yet.

</details>

**編集注**　[卓の再設計時の依頼](006-table-layout.md#turn-050)では、牌の追加で捨て牌を縮小しないことが先に決まっていた。

<a name="turn-076"></a>

## 076　捨て牌を一段6枚で三段確保

**開発者**

> そうだね。3行を確保するという前提の中で最大化したほうがいいと思う。じゃあ、お願い。

**Codex の回答要旨**　四席とも三段分を確保した上で捨て牌を最大化し、河に見える19枚目から横への延長を許すよう変更した。公開版を確認し、30通りの画面寸法で配置を検証した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Implemented and [published](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

- All four players now get **three aligned rows of six discards**.
- Tile size is maximized within that constraint.
- Horizontal continuation is allowed only from the 19th visible discard.
- Existing discards remain stationary throughout the hand.

I also adjusted the mobile score panel and landscape toolbar to preserve tile readability.

**Verified on the live game.** All 40 unit tests and browser layout tests across 30 viewport sizes passed.

Desktop preview · Portrait · Landscape

</details>

関連する変更　[`8300c94`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/8300c94fbea2edbe314b8e93b9ed3a56a912902e)

---

**12月13日**

<a name="turn-077"></a>

## 077　左右の手牌と副露牌の遠近感

**開発者**

> 斜めのときの上家と下家の牌と副露牌の表示が不自然な気がする。3D風表示をしている他の麻雀ゲームを研究して、どうするのが自然かを調べて適用してみて。

**Codex の回答要旨**　雷神・MJ・雀魂を比較し、左右の手牌が奥に向かって寄り、背が卓の中央を向くよう斜め表示を修正した。副露牌にも同じ遠近感を適用し、牌面の欠けを画像で検出するテストを追加した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Implemented and [published the update](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

I compared [Raijin](https://res.www.a-tm.co.jp/wp-content/uploads/2017/03/24100309/PR_raijin_02_graphics.jpg), [SEGA MJ](https://sega-mj.com/players/gameguide/manual/image/screenshot/5/02.jpg), and [Mahjong Soul](https://mahjongsoul.com/startguide/assets/img_tutorial_01.png). I chose a relatively subtle perspective inspired by Raijin and MJ.

[Before and after comparison](images/side-comparison.png)

- Standing tiles now show their amber backs facing the table center.
- Both side hands converge naturally toward the far end.
- Melds share the same perspective, with more natural thickness and proportions.
- Straight layouts remain unchanged.

View the full updated table

**Verification passed** in Chromium, Firefox and WebKit across 30 viewport sizes. I also added screenshot-based regression tests to catch disappearing tile surfaces. Device testing used browser emulation.

[GitHub changes](https://github.com/hiroshi-manabe/tsukikage-mahjong/compare/8300c94...dce0cbe)

</details>

![左右の手牌と副露牌。各席の左が変更前、右が変更後](images/side-comparison.png)

関連する変更　[`84e6c7d`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/84e6c7d8ddeb5575fd5045a240b85ecf38740ff8)・[`dce0cbe`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/dce0cbe1f8882ff311d91c6744360188b28121d0)

<a name="turn-078"></a>

## 078　牌の角に見える不要な境界線

**開発者**

> いい感じだね。ただ、実際の麻雀牌というのは、境界がそんなにはっきりしてないんだよね。3次元の角丸というか。今のやつでは、Afterでも、存在しない境界が見える気がする。このあたりも、参照元でどうなっているか確認してみてから調整してみて。

**Codex の回答要旨**　角を丸めた立体の牌を事前に描画し、角をまたいで光が連続するようにした。隣の牌との境目と彫り入りの絵柄を残し、不自然な暗い線を検出するテストを追加した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Updated and [published](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

After reviewing [Raijin](https://res.www.a-tm.co.jp/wp-content/uploads/2017/03/24100309/PR_raijin_02_graphics.jpg), [MJ](https://sega-mj.com/players/gameguide/manual/image/screenshot/110/03.jpg), and [Mahjong Soul](https://mahjongsoul.com/startguide/assets/img_tutorial_01.png), I replaced the individually drawn surfaces with **genuinely rounded 3D tile bodies**, rendered in advance.

[Before and after](../design/rounded-comparison.png)

The highlights now wrap around each corner, eliminating artificial seams while preserving the separation between neighboring tiles. The engraved artwork remains unchanged.

View the full updated table

All three browser engines passed the layout tests at 30 viewport sizes, including new checks for unwanted dark seams. The live deployment is verified.

</details>

[角を丸めたときの陰影の比較](../design/rounded-comparison.png)

関連する変更　[`0e234ed`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0e234edf5639b3df71d058d81092004a2d0c0052)

<a name="turn-079"></a>

## 079　対面・自分の手牌と河への立体表現の適用

**開発者**

> いい感じだね。じゃあ、このやり方で、対面の牌とか、自分の手牌とか、捨て牌とかも確認して。

**Codex の回答要旨**　角を丸めた立体表現を対面と自分の手牌、捨て牌、副露牌、ドラ表示牌にも適用した。河では牌の大きさと位置を維持しながら縁の重なりを修正した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

The [live game](https://hiroshi-manabe.github.io/tsukikage-mahjong/) has been updated.

I applied the same continuous, rounded 3D treatment to the opposite hand, your own hand, discards, melds and dora indicators. I also corrected overlapping discard edges while preserving tile sizes and positions.

Before and after comparison

**Verification passed** across Chromium, Firefox and WebKit at 30 viewport sizes. The published version also matched the local build exactly at five screen sizes, including emulated phones and tablets.

Desktop screenshot · Mobile screenshot · [GitHub commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/071c1c0af59bbe284eba331093f971af3dfd3984)

</details>

関連する変更　[`071c1c0`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/071c1c0af59bbe284eba331093f971af3dfd3984)

<a name="turn-080"></a>

## 080　牌の大きさと間隔をそろえる方針

**開発者**

> ありがとう。だいぶよくなったと思う。ところで、Afterのほうでも、左から5枚目と6枚目の間にギャップがあるよね。牌を並べる際に、決められた領域を埋めることよりも、すべての牌が同じ形で等間隔で並ぶことを優先させたほうがいいんじゃないかな。今回は作業しないでいい。

**Codex の回答要旨**　同じ列の牌を同寸法・等間隔で並べ、余りを列の両端に置く方針を提案した。ツモ牌や副露の区切りには意図した間隔を残すことにした。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. Consistent tile dimensions and spacing should take priority over filling the available area.

I’d adopt these principles throughout the game:

- **Uniform dimensions** — every tile in a row has exactly the same shape and size.
- **Uniform spacing** — avoid distributing fractional pixels unevenly between tiles.
- **Center alignment** — absorb leftover space at the ends of each row.
- **Intentional gaps only** — preserve the separation of the drawn tile and individual melds.

This should make the tiles feel more like physical objects placed together on a table.

I’ll leave the implementation unchanged for now.

</details>

<a name="turn-081"></a>

## 081　牌列の端数処理と表示倍率

**開発者**

> じゃあ、それでお願い。

**Codex の回答要旨**　手牌・副露牌・捨て牌・ドラ表示牌の間隔をそろえた。比較画像の10枚はすべて幅58ピクセル、間隔2ピクセルで、表示倍率によっては物理画素で1画素の差が残り得ると説明した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Updated and published to the [live game](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

[Before and after](../design/tile-spacing.png)

All ten tiles in the updated comparison are **58 pixels wide, with identical 2-pixel gaps**.

The same principle now applies to hands, melds, discards and dora indicators. Remaining space goes to the ends of each row. Intentional gaps and fixed discard positions are preserved.

All three browser engines passed testing across 30 viewport sizes. Fractional display scaling can still introduce a one-physical-pixel difference.

Desktop · Mobile · [GitHub commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/abc367c77923ffcf774ae2b2ecbf66e05f0d62aa)

</details>

[途中だけ広かった隙間の修正前後](../design/tile-spacing.png)

関連する変更　[`abc367c`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/abc367c77923ffcf774ae2b2ecbf66e05f0d62aa)

<a name="turn-082"></a>

## 082　待ち牌ごとにロンとツモの点数を示す案

**開発者**

> ところで、麻雀ゲームでは、これを捨てたらテンパイというときに、何待ちでそれぞれロンは何点ツモは何点とか出るゲームもあるんじゃないかな。まずは研究してみて。

**Codex の回答要旨**　雷神の高目表示とAI麻雀の待ち別表示を比較した。二索で三色同順が付き、五索では付かない例を挙げ、待ちごとにロン点とツモの支払額を示す案を勧めた。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. **Raijin already has something very close to what you're describing.** I found several interesting approaches, including one that provides even more detailed information.

**1. How existing games handle it**

| Game | Waits | Remaining copies | Score preview |
|---|---|---|---|
| 麻雀 雷神 | ✓ | ✓ | Ron and tsumo, highest possible score |
| AI麻雀 Version 14 | ✓ | ✓ | Individual scores and yaku for each wait |
| セガNET麻雀 MJ | ✓ | ✓ | Confirmed and potential yaku |
| 麻雀格闘倶楽部Sp | ✓ | ✓ | Yaku assistance |
| 雀魂 | ✓ | ✓ | Yaku eligibility and furiten |
| 月影麻雀 (current) | ✓ | ✓ | Ron eligibility and furiten |

For MJ, Fight Club and Mahjong Soul, I couldn't verify numerical score previews during discard selection.

**麻雀 雷神**

I examined two historical screenshots showing the actual interface.

- [Single-wait screenshot](https://majandofu.com/wp-content/uploads/2022/04/riginonline7.jpg) — 八萬, three remaining, tsumo 8,000 and ron 5,200.
- [Multiple-wait screenshot](https://itamiwake.com/wp/wp-content/uploads/2013/02/03.jpg) — 三筒・六筒・九筒, two remaining each, with ツモ高目 8,000点 and ロン高目 5,200点.

Both screenshots show the preview **before the discard is committed**, during riichi selection.

The interesting detail is that Raijin summarizes multiple waits using their highest possible scores. This saves considerable screen space, although it can obscure the difference between high-value and low-value waits.

Sources include [麻雀豆腐](https://majandofu.com/online-mahjong-majanrising) and [いたみわけ.com](https://itamiwake.com/mahjong-rising/).

**AI麻雀 Version 14**

This is the closest match to your proposal. Its hint screen updates as the player selects different discard candidates and displays:

- Each winning tile
- Remaining copies
- Winning score
- Applicable yaku

The player can switch between ron and tsumo, enable or disable riichi, and even simulate ippatsu.

[Official product page](https://www.e-frontier.com/wp/ai-majan-v14/) · [Official manual, section 3.5.3](https://game.e-frontier.co.jp/ai/mahjong14/manual.pdf#page=34)

**Other references**

[SEGA MJ's official guide](https://sega-mj.com/players/gameguide/manual/operation/assist/) documents a particularly good interaction model. Selecting a discard once reveals the waits, remaining copies and yaku information. A separate button recalls the waits after tenpai.

[麻雀格闘倶楽部Sp](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/taikyoku_kinou/index.html) places remaining counts directly alongside the waiting tiles.

[雀カク](https://jankaku.com/tools/wait), a calculation tool, goes further and provides four score values per wait, covering ron and tsumo both with and without riichi.

**2. What I recommend for 月影麻雀**

I'd combine Raijin's compact presentation with AI麻雀's individual calculations.

For example, I tested the following closed hand using our actual scoring engine, assuming the East round, South seat and no relevant dora.

**234567萬　234筒　34索　東東**

The following is how I would present the preview.

**打 北　→　聴牌**

| 待ち牌 | 残り | ロン | ツモ |
|---|---:|---:|---:|
| 二索 | 4枚 | 2,600 | 1,000 / 2,000 |
| 五索 | 3枚 | 役なし | 300 / 500 |
| 赤五索 | 1枚 | 役なし | 500 / 1,000 |

After pressing the riichi button, the same panel would immediately change.

**打 北　→　リーチ**

| 待ち牌 | 残り | ロン | ツモ |
|---|---:|---:|---:|
| 二索 | 4枚 | 5,200 | 2,000 / 3,900 |
| 五索 | 3枚 | 1,300 | 500 / 1,000 |
| 赤五索 | 1枚 | 2,600 | 1,000 / 2,000 |

The example assumes all eight winning tiles are unseen. The scores exclude ippatsu, ura-dora and other situational bonuses.

This demonstrates why **individual scores for each wait are particularly valuable**. 二索 completes 三色同順, while 五索 does not.

**3. Display and calculation policy**

I'd recommend the following.

- Show the preview during ordinary discard selection, including open hands.
- Automatically switch to riichi scores when selecting a riichi declaration tile.
- Distinguish red fives whenever they change the score.
- Display `フリテン` and `役なし` separately. Keep valid tsumo scores visible.
- Include confirmed dora and kan-dora. Exclude unknown ura-dora, ippatsu and other contingent bonuses.
- Display base hand values separately from honba and riichi deposits.
- Keep the preview accessible after reaching tenpai.
- Allow disabling score previews independently in settings.

For unusually large waits, such as 九蓮宝燈 or 国士無双十三面待ち, group tiles with identical scores to conserve space.

**4. Implementation feasibility**

Our existing implementation already calculates possible waits, visible remaining copies, furiten and ron eligibility for each discard candidate. The scoring engine can calculate all the additional values accurately.

The main challenge is **presenting the information attractively without obscuring the table**, particularly on phones.

I think this would be a worthwhile addition to 月影麻雀. It would also give the game a useful distinguishing feature compared with several mainstream online mahjong games.

No implementation changes have been made yet.

</details>

<a name="turn-083"></a>

## 083　打牌前とテンパイ後の点数表示

**開発者**

> じゃあ、お願い。

**Codex の回答要旨**　待ち別の残り枚数、ロン点、ツモの支払額を表示し、赤五や立直の選択に応じて点数を切り替えるようにした。テンパイ後も「待ち」から再表示でき、点数表示は設定で切れる。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published to [月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

The tenpai preview now shows:

- Each winning tile, remaining count, ron score and tsumo payments.
- Separate values for red fives.
- Updated scores when selecting riichi or double riichi.
- Furiten and no-yaku warnings.
- A **待ち** button to reopen the preview after reaching tenpai.

**Screenshots**

[Before riichi](../design/wait-before-riichi.png) · [After selecting riichi](../design/wait-riichi.png) · [Thirteen-sided wait](../design/wait-kokushi.png)

Scores exclude unpredictable bonuses, honba and riichi deposits. You can disable score previews independently in settings.

All 50 unit tests passed, along with browser tests across 11 screen sizes in Chromium, Firefox and WebKit. I also verified the deployed version using mobile browser emulation.

</details>

[立直前](../design/wait-before-riichi.png)・[立直選択後](../design/wait-riichi.png)・[国士無双の十三面待ち](../design/wait-kokushi.png)

関連する変更　[`482a56b`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/482a56b3803c4f8fe85d3cf5269fc22679f82b45)

---

[← 前章](008-kogyoku.md)　·　[会話の目次](README.md)　·　[次章 →](010-timing-and-guide.md)
