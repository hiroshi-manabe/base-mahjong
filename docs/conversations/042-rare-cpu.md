# 第42章　四風連打を避ける第一打と九種九牌

2026年12月21日（日本時間、発言時刻は不明）　·　[← 前章](041-figure-mahjong.md)　·　[会話の目次](README.md)

[第40章](040-cpu.md)で実装したCPUについて、後で手牌を公開した場合に理由の分かる打ち方を検討した。公開時の検査時間を先に見直し、その後に四風連打と九種九牌の判断に戻った。当初は「強い」だけに適用したが、打ち方の納得感と強さは別という指摘を受け、他の段階にも広げた。

関連資料　[出現頻度の低い局面の検査](../mahjong-game-design.md#出現頻度の低い局面の検査)・[途中流局と続行の比較](../base-cpu.md#途中流局と続行の比較)・[対戦の再現手順](../../scripts/cpu-lab/README.md#南四局の途中流局と続行)

<a name="turn-305"></a>

## 305　手が良ければ四風連打を避ける

**開発者**

> ありがとう。まあ、世界最強を目指してるような機械学習モデルとかには勝てなくてもしょうがないね。ただ、納得性の高い行動をすることを目指したほうがいいと思っている。統計的には表れにくいところだけど、例えば手が良かったら四風子連打を避けるとか、点差が大きかったら九種九牌じゃなくて国士狙いで行くとか、そのへんはどうかな。

**Codex の回答要旨**　三人が北を切った後、大三元の手で北を切って流局させた例と、白が4枚とも見えているのに国士無双を目指した例を調べた。通常の対戦成績とは別に、配牌と公開情報を固定して流局と続行を比較する試験を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think **making decisions that experienced mahjong players find convincing** is an important goal in its own right. I investigated both examples, and the current Strong CPU has weaknesses in both.

##### 1. Four winds abortive draw（四風連打）

The CPU [recognizes this situation](https://github.com/hiroshi-manabe/base-mahjong/blob/1bf9603/src/engine/cpu/search.js#L319-L369), but it undervalues temporarily sacrificing hand efficiency to avoid the draw.

I found a particularly striking example. Imagine the first three players have all discarded North, and you have:

**34萬 55筒 白白白 發發發 中中中**　Draw **北**

The current Strong CPU discards North, aborting a hand with three completed dragon triplets.

I tested this position in South 4, starting in fourth place with 4,000 points, across 512 simulated deals.

| Decision | Escaped fourth place |
|---|---:|
| Discard North and redeal | 1.2% |
| Discard 3萬 and continue | **58.6%** |

Even with a more ordinary good hand, a separate 1,024-deal experiment found that continuing gained approximately 2,950 points on average during that hand.

This clearly needs improvement.

##### 2. Nine terminals and honors（九種九牌）

The [current implementation](https://github.com/hiroshi-manabe/base-mahjong/blob/1bf9603/src/engine/cpu/player.js#L78-L87) essentially uses a four-shanten threshold. In ordinary East-only and South matches, the score gap does not influence this decision.

I tested another South 4 situation with 4,000 points against opponents holding 51,000, 26,000 and 19,000.

| Starting hand | Current decision | Escaped fourth by continuing |
|---|---|---:|
| Nine distinct types, no pair | Abort | 4.5% |
| Eleven distinct types | Continue | 30.9% |
| Twelve types, missing an exhausted tile | Continue | 0.4% |
| Fresh deal after aborting | — | 1.2% |

The last example is especially revealing. All four White Dragons were publicly visible, making kokushi impossible, yet the CPU continued because it evaluated the hand as one-shanten.

These are controlled simulations of specific positions, with 512 deals per case and Strong controlling all four seats. They illustrate weaknesses rather than establish universal decision thresholds.

##### 3. What I would improve

I'd introduce a dedicated set of **situational decision tests**, alongside the existing statistical benchmarks.

| Situation | Expected reasoning |
|---|---|
| 四風連打 | Preserve a valuable hand even if it temporarily loses efficiency. |
| 九種九牌 | Consider placement, remaining opportunities, kokushi prospects and publicly visible tiles. |
| 四開槓 | Consider whether ending the hand benefits the player. |
| 四家立直 | Consider whether accepting the abort is preferable to playing silently. |
| オーラス | Distinguish between escaping last place, improving placement and winning outright. |
| 役満手 | Recognize when preserving exceptional potential justifies sacrificing speed. |
| 流し満貫 | Recognize viable opportunities before the final few turns. |

Some of these already have partial support.

The important principle is that **an abortive draw has the value of a fresh deal under the resulting match conditions**. The CPU should compare that value against continuing its current hand.

I'd make these hand-crafted scenarios a permanent part of the CPU quality criteria. Otherwise, even hundreds of thousands of ordinary simulated games could conceal decisions that immediately make a human player distrust the CPU.

No implementation changes or publication yet.

</details>

**編集注**　当時は大三元が確定していても、聴牌に取れる打牌が四風連打になると流局を選ぶ例があった。九種九牌では逆に、白が4枚とも見えていても国士無双の1向聴として続行する例があった。[308](#turn-308)で両方の判断を変更した。初回の比較では三萬を切った。変更後のCPUが四萬を切った[再試験](../base-cpu.md#途中流局と続行の比較)とは条件が異なる。

<a name="turn-306"></a>

## 306　先に公開時のテスト時間を見直す

**開発者**

> その方針でいいと思う。主に、後で手の公開とかを実装した場合の納得感とかそういうのが主眼だけど。ただ、その前に、またテストの時間の問題を再訪したいと思う。作品を増やしたことで、かかる時間が増えたと思う。それ自体は避けがたいところもあるけど、プログラムやテストをリファクタリングすることで、更新と関係のない部分のテストを避けたりする余裕があったりしないかと思っている。そこを考えてみてくれるかな。今回は実装しないでいい。

**Codex の回答要旨**　「月影」追加前後で公開時間の差は8秒だった。最も長いのは槓と副露の配置を調べる検査だった。変更箇所に応じて検査を選び、依存関係が不明なときはすべて実行する方法を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. There is considerable room for improvement, and I think this is a good time to revisit the testing architecture before adding more games.

##### 1. Where the time actually goes

I examined recent GitHub Actions runs. The [latest release](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50801169314) took **15 minutes 34 seconds**.

| Job | Time |
|---|---:|
| Game, audio and presentation | 6m 47s |
| River layout | 7m 42s |
| Table layout | 8m 38s |
| Kan and meld layout | 14m 50s |
| Deployment | 26s |

These jobs run concurrently, consuming approximately 38 runner-minutes altogether.

Interestingly, adding Tsukikage had a relatively modest effect.

| Measurement | Before Tsukikage | Current |
|---|---:|---:|
| Game job | 6m 14s | 6m 47s |
| Entire release | 15m 26s | 15m 34s |

I also ran the same three representative WebKit kan-layout scenarios locally against both versions. Both averaged approximately 17 seconds.

The biggest bottleneck remains the exhaustive layout testing. The kan test alone renders 1,140 full tables per browser, each containing 108 discarded tiles, before its additional checks.

##### 2. Select tests according to the change

This would be my primary recommendation.

Currently, every push runs essentially the same test suite. I'd introduce a shared test selection mechanism for local development and GitHub Actions.

| Changed component | Tests to run |
|---|---|
| Documentation | Build, archive generation, link checks |
| CPU strategy | Unit tests, CPU replay, match and save recovery |
| Character dialogue | Dialogue, relevant voices and character presentation |
| Tsukikage artwork | Tsukikage assets and presentation |
| Music | Playback, loading, interruption and recovery |
| Title screen | Navigation, selection, settings and responsive layout |
| Scoring rules | Engine, settlement, CPU and result presentation |
| River geometry | Full relevant layout and animation tests |
| Tile rendering | Full visual regression suite |
| Shared infrastructure or uncertain dependencies | Everything |

All game-code releases would retain the inexpensive unit tests, production build and a short smoke test covering both games.

###### A concrete example

The recent [Tsukikage cloth URL fix](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50706817087) took 12m 24s to publish. Its dedicated Tsukikage browser test took approximately 17 seconds.

The three exhaustive layout jobs consumed nearly 29 runner-minutes checking geometry that the change did not affect.

##### 3. Refactor the game to make selective testing safe

There are currently several hidden dependencies.

- Both games' title-screen modules are imported together.
- Base defines some CSS and fonts used by Tsukikage.
- Tsukikage's title-screen stylesheet also controls in-game portraits.
- Both games reference some identical music files.
- The CPU worker imports both character rosters.

Consequently, simply filtering tests by directory would be unsafe.

I'd separate shared rendering, game-specific presentation, character data and resource manifests more explicitly. Ideally, adding a third game would add its own content checks and a small number of integration tests, while the exhaustive shared layout suite would continue running only once.

##### 4. Improve the tests themselves

There is also an opportunity to improve coverage while reducing execution time.

For example, the existing [CPU browser replay test](https://github.com/hiroshi-manabe/base-mahjong/blob/main/tests/cpu-browser.mjs) is currently absent from the release workflow.

I ran it locally:

- Nine matches covering both games
- 25 hands and 947 draws per runtime
- Identical decisions and results across Node.js, Chromium, Firefox and WebKit
- **12.8 seconds total**

This is particularly valuable for the upcoming CPU improvements. Some lengthy existing presentation tests use legacy version 1 checkpoints and therefore exercise the previous CPU implementation.

I'd also separate exhaustive asset validation from ordinary gameplay tests, and independent geometry cases from tests that genuinely require continuous resizing or animation.

##### 5. Prevent accidental coverage loss

I'd introduce the following safeguards.

- Determine changes relative to the last successfully verified release, accounting for canceled and failed runs.
- Run the full suite whenever the dependency classification is uncertain.
- Retain a manually triggered full test suite and periodic comprehensive verification.
- Test the selection logic itself.
- Initially calculate and report which tests would have been skipped while continuing to run everything.

That last step would let us validate the mechanism before relying on it.

##### 6. Expected release times

These are provisional targets based on the measurements, pending implementation.

| Change | Target |
|---|---:|
| Documentation | 1–2 min |
| CPU strategy | 2–4 min |
| Character or artwork | 2–4 min |
| Music or presentation | 3–6 min |
| Shared layout or rendering | 10–15 min initially |

I'd prioritize **making ordinary changes inexpensive to verify**, then optimize the remaining exhaustive layout tests separately.

For a reference implementation intended to support multiple independent games, this separation would also improve the architecture of the software itself.

No files were changed or published.

</details>

<a name="turn-307"></a>

## 307　変更範囲に合わせた検査

**開発者**

> なるほど、作品を増やしたことの影響は少ないんだね。じゃあ、君のおすすめの通りにお願い。

**Codex の回答要旨**　前回成功した公開以降の変更から検査を選ぶようにした。全件を実行した公開は21分27秒、文書だけの公開は1分56秒だった。CPUの手順のブラウザ間比較と両作品での中断・再開も検査に加えた。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published to [GitHub](https://github.com/hiroshi-manabe/base-mahjong) and [GitHub Pages](https://hiroshi-manabe.github.io/base-mahjong/).

###### Results

| Verification | Time |
|---|---:|
| [Full release audit](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50810453030) | 21m 27s |
| [Documentation-only release](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50814357852) | **1m 56s** |
| CPU-only browser checks | **41s** excluding setup and build |

###### Changes

- Automatic test selection based on changes since the last successful release.
- Separation of game-specific styles, shared UI and media validation.
- Strong CPU replay verification across all three browsers.
- Save and recovery tests for both games.
- Weekly full verification and automatic fallback to full coverage for uncertain changes.

All 180 Node tests and the full browser suite passed. I also verified the live game in Chromium, Firefox and WebKit.

Full layout testing remains expensive, particularly in WebKit. Ordinary CPU, content and documentation changes can now avoid that cost.

The new workflow is documented in the [README](https://github.com/hiroshi-manabe/base-mahjong#testing-a-change) and design guide. Your unrelated drafts were preserved and excluded from publication.

</details>

**編集注**　[変更内容から検査を選ぶ処理](https://github.com/hiroshi-manabe/base-mahjong/commit/a3987c79f195356a5344af615ada664ef0ea354f)を追加した。CPUを変更した場合は、両作品で対局の中断と再開を試し、同じ牌山で3種類のブラウザとNode.jsの手順を比較する。[作品ごとの変更と共通の回帰テスト](../mahjong-game-design.md#作品ごとの変更と共通の回帰テスト)に判断の根拠を残した。

<a name="turn-308"></a>

## 308　親が西と白のどちらを切ってもよい場合

**開発者**

> じゃあ、さっきのCPUの話に戻ろうか。四風連打とか九種九牌とか、そういう統計的には表れにくい場面でも納得感のある打ち方をするように、さっきの方針で実装して。テストにも追加して、公開までお願い。

**開発者（実装中）**

> 四風連打については、例えば、親にめっちゃいい手が入ってて、西と白のどちらを捨ててもいいみたいな状況でも、白を優先して捨てるみたいな、統計的にはほとんどないかもしれないけど、念のためみたいな思考でやっておいて。

**Codex の回答要旨**　「強い」で四風連打、九種九牌、四開槓、四家立直、流し満貫の判断を調整して公開した。西と白の例は両作品の全32人で試した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and [published on GitHub Pages](https://hiroshi-manabe.github.io/base-mahjong/).

The **Strong CPU** now handles these rare situations more deliberately.

- **四風連打** — With an excellent opening hand, it prefers White over West when both are comparable. It can also temporarily break tenpai to preserve a valuable hand.
- **九種九牌** — It considers placement, score gaps and remaining tiles before pursuing kokushi.
- **四開槓・四家立直** — It compares continuing with the consequences of a redeal.
- **流し満貫** — It recognizes opportunities several turns earlier.

All 32 characters passed the West–White example. All 197 automated tests passed, and the deployed game was verified in Chromium, Firefox and WebKit.

The decisions remain heuristic. I documented the reasoning and results from 512 paired simulations per scenario in the [CPU guide](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/base-cpu.md).

[Commit 94dc955](https://github.com/hiroshi-manabe/base-mahjong/commit/94dc9556d7d3343c566e3ee4c76336f24f3e6391)

The conversation archive update remains a local draft because its preceding chapter is still unpublished.

</details>

**編集注**　[310](#turn-310)で「標準」と「入門」にも適用した。「強い」で、親の好手から西と白のどちらを切っても受け入れが24枚の局面を試した。白を先に切り、白がドラなら西を切る。北家がすでに三人の第一打を見た場合には、流局と一巡待って風牌を処理する手順を別々に評価する。

関連する変更　[途中流局の判断と固定局面での試験](https://github.com/hiroshi-manabe/base-mahjong/commit/94dc9556d7d3343c566e3ee4c76336f24f3e6391)

<a name="turn-309"></a>

## 309　打ち方の納得感と強さを分ける

**開発者**

> ところで、今回の変更は「強い」だけなんだね。納得感というのは強さとはちょっと別の話だから、標準とか入門にも適用したほうがいいと思う。もちろん、初心者で四風連打に気づかずうっかり流しちゃったとかいう設定はありうるかもしれないけど、それより単なる思考ルーチンの不備のように受け取られる可能性のほうを減らしたいな。今回は作業しないでいい。

**Codex の回答要旨**　好手を不用意に流すと、難易度にかかわらず不具合に見える。途中流局や待ち牌の枯れを判断する条件は共通にし、通常の先読みや守備、打点と順位の見積もりに差をつける方針を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think that’s a better design principle. **Decision credibility should be independent of playing strength.**

I initially limited these improvements to Strong because they involved more sophisticated situational evaluation. But a player who sees an opponent abandon a nearly completed yakuman will probably suspect a bug, regardless of difficulty.

I’d separate the CPU into two layers.

**Shared judgment across all difficulty levels**
- Avoid four-winds draws when holding an excellent hand.
- Consider kokushi when desperately behind.
- Recognize exhausted winning tiles.
- Preserve promising yakuman opportunities.
- Understand abortive draws and nagashi mangan.

**Difficulty-dependent judgment**

| | Beginner | Standard | Strong |
|---|---|---|---|
| Tile efficiency | Basic | Good | Lookahead |
| Defense | Limited | Situational | Detailed |
| Hand valuation | Approximate | Balanced | Expected value |
| Placement strategy | Obvious opportunities | Score-aware | Detailed settlement analysis |

Beginner should make understandable mistakes through limited foresight and imperfect judgment. Deliberately overlooking obvious situations risks undermining confidence in the implementation.

For Base Mahjong as a reference implementation, I would make this a documented design principle and add regression tests covering all three difficulty levels.

No changes made this time.

</details>

**編集注**　[310](#turn-310)でこの方針を適用した。

<a name="turn-310"></a>

## 310　標準と入門にも適用する

**開発者**

> じゃあ、その方針で、標準と入門にも適用して。納得感と強さは別ということも文書に残して、テスト・公開までお願い。

**Codex の回答要旨**　「標準」「入門」にも適用し、打ち方の納得感と対戦の強さを別々に評価する方針を文書に残した。両作品の32人、3段階の強さで4通りの第一打を試し、公開後の卓でも確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and [published to GitHub Pages](https://hiroshi-manabe.github.io/base-mahjong/).

All three CPU levels now share situational judgment for 四風連打, 九種九牌, 国士無双, 四開槓, 四家立直 and 流し満貫. Their search depth, defensive judgment and general playing strength remain distinct.

The principle that **credible decisions and playing strength are separate concerns** is documented in the [design guide](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/mahjong-game-design.md#出現頻度の低い局面の検査).

Verification passed.

- 243 automated tests
- 384 opening decisions across all 32 characters and three difficulty levels
- Live-site checks in Chromium, Firefox and WebKit

[Commit df2f08d](https://github.com/hiroshi-manabe/base-mahjong/commit/df2f08df6f7fe6a60df182eef4888973f0210ec3)

The conversation archive update remains a local draft because its preceding chapter is still unpublished.

</details>

**編集注**　「入門」では向聴数と受け入れを優先するため、点数相当の評価を圧縮していた。好手の基準と比較する際に圧縮前の値を使い、西と白の例を全段階で検査した。役満が確定する待ちで立直する場合も見つかり、[大三元と小三元の両方がある待ち](../../tests/cpu-search.test.js)と分けて検査した。

返信にあるアーカイブの下書きは、[第41章](041-figure-mahjong.md)と本章を指す。

関連する変更　[まれな局面での判断を全段階で共有する](https://github.com/hiroshi-manabe/base-mahjong/commit/df2f08df6f7fe6a60df182eef4888973f0210ec3)

---

[← 前章](041-figure-mahjong.md)　·　[会話の目次](README.md)
