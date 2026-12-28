# 第60章　公開文書を頼りに作った6作品と三麻の再開

2026年12月27日（日本時間）　·　[← 前章](059-formats-and-profiles.md)　·　[会話の目次](README.md)　·　[次章 →](061-reference-size.md)

初めてフレームワークを使う作者の立場から、公開した文書だけでどこまで作れるかを試した。6作品での最初の検証後、入江三麻で山と他家の手牌が重なるという報告があった。ページを読み直すと消える不具合を、タイトルに戻って同じタブで再開する手順で切り分けた。

関連資料　[作品の作例](../game-author-example.md)・[最初の修正](https://github.com/hiroshi-manabe/base-mahjong/commit/2317d86)・[再開時の投影](../mahjong-game-design.md#山牌と手牌の間隔と対局再開)・[再現試験](../../tests/sanma-wall-layout.mjs)・[再開の修正](https://github.com/hiroshi-manabe/base-mahjong/commit/2e8f218)

<a name="turn-425"></a>

## 425　フレームワークの試験に使った15作品の偏り

**開発者**

> ありがとう。ところで、これまでフレームワークの動作テストに使ったゲームはまだ限られてるんじゃないかと思うけど、どうかな。

**Codex の回答要旨**　ベースと月影のほかにデモと試験用の作品が13本あり、うち12本は四人打ち専用だった。三人打ちや長期の育成、独自の画面遷移などを含む5〜8作品を選び、公開文書だけでどこまで作れるか別の作者に試してもらう案を出した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

Yes. I think the framework has fairly extensive **feature coverage**, but its **coverage of different kinds of games** is still limited.

I checked the current repository.

| Category | Games |
|---|---:|
| Fully developed games — Base and Tsukikage | 2 |
| [Public demonstration games](https://hiroshi-manabe.github.io/base-mahjong/demo/) | 5 |
| Additional internal test games | 8 |
| **Total** | **15** |

The original customization studies covered Game A, Game B, Game F, Game C and Game D. We subsequently explored Game A-style and Game C-style presentation in considerable depth.

However, most test games exercise particular features in isolation. Twelve of the thirteen demonstration and test games support only four-player mahjong.

###### Where I think coverage is weakest

- **Three-player mahjong with extensive customization.** I already found a potential compatibility issue. The visible-wall implementation assumes a four-player wall and counts kan replacements without accounting for North extractions.
- **Long-term progression.** Tournaments, leagues, campaigns, character development and persistent rewards.
- **Games with substantially different navigation.** Multiple modes, independent menus and transitions between gameplay and other activities.
- **Character-heavy games.** Extensive dialogue, animated portraits, relationships and character-specific presentation.
- **Independent authorship.** Every existing example was developed with knowledge of the framework's internals.

###### What I would do next

I'd conduct another round of framework validation using perhaps **five to eight substantially different game concepts**, including mobile-first games, three-player games and progression-oriented games.

This time, I would also have independent agents implement some of them using only the published authoring documentation. They would record every occasion where they needed to inspect or modify the framework itself.

That last exercise could be particularly valuable. We have spent considerable effort establishing what the framework *can* do. We know considerably less about how readily another developer can make it do those things.

</details>

<a name="turn-426"></a>

## 426　公開文書だけを頼りに6作品を別々に作る

**開発者**

> じゃあ、その方針で、タイプの違うゲームを5〜8作品ぐらい選んで、サブエージェントに公開されている文書だけを頼りに実装してもらってみて。画像そのものとか以外ではできるだけ忠実に。で、フレームワーク側で対応したほうがよさそうなところを洗い出して。今回はまだ公開しないでいい。

**Codex の回答要旨**　6つのサブエージェントが共通部分を変更せずに6作品を作った。三麻のルール表示と抜き北時の山の描画、ボタンの誤作動、名前のはみ出しを再現した。独自モードから対局に引き継ぐ情報の保存や、卓上での表示場所の確保を優先課題とした。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I completed the experiment with **six independent subagents, each developing a playable game using only the published framework documentation**. All six succeeded without modifying the framework.

Play the six prototypes · Read the detailed findings · Download the complete package, including source code

〔Six playable prototypes〕

##### 1. Games tested

I selected six distinctly different approaches to mahjong. Each prototype has original artwork and presentation, with the reference game's documented mechanics guiding development.

| Reference | Prototype | Features tested |
|---|---|---|
| [Game A](../research/sources.md#s002) | 入江三麻 | Three-player mahjong, visible walls, North extraction, custom standings |
| [Game B](../research/sources.md#s659) | 花便り麻雀 | Character relationships, gifts, greetings, unlocks |
| [Game D](../research/sources.md#s469) | 梟の麻雀 | 15 missions, 16 floors with six opponents each, conditional rewards |
| [Game C](../research/sources.md#s671) | 星峰杯 | Tournament progression, qualification, best-ten scoring |
| [Game J](../research/sources.md#s666) | 狐火麻雀 | Portrait-oriented play, touch controls, training, ranks |
| [Game I](../research/sources.md#s672) | 灯守麻雀 | Character abilities, tile exchange, redealing, information disclosure |

The gallery includes desktop, portrait and landscape screenshots, along with each author's independent report.

##### 2. Confirmed framework bugs

Four issues were reproducible in both Chromium and WebKit.

| Issue | Observed behavior |
|---|---|
| Sanma rule labels | The compact table display incorrectly reports disabled open tanyao and red fives. |
| Sanma wall rendering | North extraction removes a tile visually from the wrong end of the wall. The indicator position also needs adjustment. |
| Event handling | A custom mode's button can inadvertently activate a framework command when the mode redraws itself. |
| Character nameplates | Certain three- and four-character names overflow their allotted space by 16–50 CSS pixels. |

The sanma issues concern presentation. I found no corresponding error in the actual tile draws or settlement.

##### 3. Recommended framework extensions

These are the changes I would prioritize after fixing the bugs.

| Priority | Extension | Reason |
|---|---|---|
| High | Reserved space for game-specific table information | Ability counters, mission objectives and greetings compete with existing controls. |
| High | Persistent, game-defined match metadata | Modes need to pass character identities, objectives and progression information into a match and recover them after resuming. |
| High | Suspended-match management | Custom modes need an optional way to abandon or replace unfinished matches. |
| Medium | Progress-dependent title screens | Display the selected partner, current rank, unlocked content or tournament status. |
| Medium | Additional input customization | Separate discard confirmation buttons, North extraction button artwork and ordering. |
| Medium | Expanded declarative missions | Multiple simultaneous unlocks, first-clear rewards and repeat rewards. |
| Lower | Advanced ability management | Rechargeable abilities, variable costs and CPU-controlled activation. |

I would keep tournament formulas, relationship progression and individual campaign structures within each game's JavaScript.

##### 4. Documentation findings

The experiment also exposed several places where existing functionality was difficult to discover.

- Complete examples of extension subscriptions and their returned data.
- A compatibility table covering three- and four-player features.
- A self-contained example game demonstrating match launch, restoration and settlement.
- Instructions for testing touch layouts through the game's internal viewport.
- A standalone build procedure for game authors.

These improvements should be relatively inexpensive.

##### 5. Verification

- **12/12** combined-build launch and resume tests passed.
- All six games were checked on desktop Chromium and touch-emulated WebKit.
- All 111 mission definitions passed structural and progression validation.
- Character progression was verified across three- and four-player matches.
- All four character abilities and the ability-disabled table were tested.

The tournament's external competitors are simulated. I haven't completed every mission through actual play or tested on physical iPhones.

##### Overall assessment

The framework is already capable of supporting a surprisingly broad range of mahjong games. Five authors used custom JavaScript modes, while the remaining author needed JavaScript only for the final standings.

**The most valuable next improvement is the connection between custom modes and the mahjong table.** That is where independently developed games repeatedly encountered limitations.

The full Japanese report includes reproduction evidence, implementation recommendations and suggested regression tests.

Everything remains local. The main framework and public deployment are unchanged.

</details>

編集注　入江三麻はゲームA、花便り麻雀はゲームB、星峰杯はゲームC、梟の麻雀はゲームD、灯守麻雀はゲームI、狐火麻雀はゲームJを参照した。いずれも検証用で、[デモギャラリーの5作品](../demo-gallery.md)とは別の作品である。

<a name="turn-427"></a>

## 427　三麻の山や独自モードの操作を修正する

**開発者**

> ありがとう。じゃあ、問題への対応を全部お願い。

**Codex の回答要旨**　三麻の山と補充牌の扱い、名前の表示、独自画面と共通操作の競合を修正した。課題と報酬、中断した対局の破棄、四人打ちの特殊能力などにも対応した。共通部分を公開し、6作品は手元に残した。携帯端末の実機では未確認。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

All identified issues from the six-game trial have been addressed. The framework updates are [published and live](https://hiroshi-manabe.github.io/base-mahjong/).

###### Main improvements

- Corrected three-player wall rendering and replacement draws.
- Fixed nameplate clipping and custom UI event conflicts.
- Added configurable discard controls, in-game notices, and progress displays.
- Extended challenges, rewards, character unlocks, and safe match abandonment.
- Added optional special abilities for four-player scenarios.
- Expanded the [authoring documentation and examples](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/game-author-example.md).

###### Verification

All 596 local unit tests passed, along with all 12 browser trials across the six prototypes. [GitHub Actions](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/51979624991) passed, and both published games were verified in Chromium and WebKit.

The six experimental games remain private and local.

- Play the revised prototypes
- View the comparison report
- Download the complete package

Mobile testing used browser emulation. Physical-device verification remains outstanding.

</details>

編集注　初回の試験では、タイトルから同じタブで再開したときの重なりを見つけられなかった。[次の報告と再現条件](060-author-trials.md#turn-428)を参照。

<a name="turn-428"></a>

## 428　三麻の再開時に右の手牌と山が重なる

**開発者**

> いきなりだけど、最初の三麻のやつで山と手牌が重なってるな。かなり基本的な不変条件だと思うけど、これまでチェックがなかったのかな。いまChromeで開いてるけど、見れるかな。

**Codex の確認要旨**　入江三麻の画面を確認し、重なった相手を尋ねた。

**開発者**

> The wall and an opponent’s hand

**開発者**

> デバッグ開始とかで再現しなくなったっぽい。スクショ撮っておけばよかったけど、サボってしまった。

**Codex の回答要旨**　1209×656でタイトルから対局に戻ると、右の手牌と山が約16.6画素重なった。山を作り直しても画面寸法が変わらず、以前の配置を使っていた。従来の再開試験ではページを読み直すため発覚しなかった。捨て牌が3画素に縮む現象も別に確認した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

**I reproduced it.** No screenshot was needed after all.

At 1209 × 656, the right-hand opponent’s tiles overlap the wall by approximately **16.6 pixels**, in both Chromium and WebKit.

###### After returning to the title and resuming

〔Reproduced overlap〕

###### After resizing the window by one pixel and returning it to its original size

〔After layout recalculation〕

The cause is a cached layout. Resuming creates a new wall, but the layout calculation is skipped because the viewport dimensions haven't changed. Chrome also logged `Missing physical wall`.

There were existing collision tests for four-player games, but the three-player tests didn't cover this combination. The resume test also reloaded the entire page, inadvertently avoiding the bug.

I'd add three invariants:

- Walls must never overlap hands, melds, discards or extracted North tiles.
- A newly created table must recalculate its geometry even at unchanged dimensions.
- Resuming must preserve the rendering mode and geometry.

I also confirmed the separate problem of discards shrinking to just 3 pixels.

No changes have been made to the game yet.

</details>

<a name="turn-429"></a>

## 429　画面寸法が同じでも山の作り直しで再計算する

**開発者**

> じゃあ、対応お願い。

**Codex の回答要旨**　対局再開時に山を作り直したら配置を再計算するようにし、抜き北と河に割り当てるスペースも直した。山とほかの牌の間隔、再計算の条件、再開前後の描画の一貫性を明文化し、3種類のブラウザーで山の配置を258件検証して公開した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Fixed and published in [commit `2e8f218`](https://github.com/hiroshi-manabe/base-mahjong/commit/2e8f218).

The original overlap was caused by reusing cached layout calculations after the wall was recreated on resume. I also corrected the space allocated to extracted North tiles and discards.

Before · After

Added three documented invariants covering wall clearance, layout recalculation and consistent rendering after resume.

**Verification passed**
- 596 unit tests
- 258 wall-layout checks across Chromium, Firefox and WebKit
- Full GitHub Actions deployment and live-site checks

The [public site](https://hiroshi-manabe.github.io/base-mahjong/) is updated. The six experimental games remain local.

Reload the Inlet demo once to try the fix.

Updated demo ZIP · Comparison report

</details>

---

[← 前章](059-formats-and-profiles.md)　·　[会話の目次](README.md)　·　[次章 →](061-reference-size.md)
