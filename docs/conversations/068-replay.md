# 第68章　牌譜を巻き戻し、同じ局面から打ち直す

2026年12月29日（日本時間）　·　[← 前章](067-author-checks.md)　·　[会話の目次](README.md)　·　[次章 →](069-tile-materials.md)

同じ南四局で、CPUの強さや打ち筋を変えると、捨てる牌はどう変わるか。ある一打を後から調べる場合を例に、実戦の手順をたどる機能と、途中の席を引き継いで打つ機能を検討した。465のコードは構想時の例。466で牌譜機能を公開した後、鳴きでツモ番が変わる場合と、上下二段の山を開くと卓の配置が変わる場合を検討した。469では、牌譜と練習で卓と山を並べる機能を公開した。

関連資料　[牌譜と局面の再現](../mahjong-game-design.md#牌譜と局面の再現)・[山の開示と残り枚数の比較](../research/replay-wall.md)・[同じ局面を使った画面比較](062-matched-play.md#turn-443)・[電脳麻将との関係](035-base-mahjong.md#turn-240)・[電脳麻将（Majiang）](https://github.com/kobalab/Majiang)・[対局ライブラリ majiang-core](https://github.com/kobalab/majiang-core)

<a name="turn-465"></a>

## 465　CPUの判断をそのまま再生する場合と、別の打ち方を試す場合

**開発者**

> ところで、局面再現とか牌譜リプレイとかはうちでやる意味ありそうかな。既存のものもあると思うけど。考えてみて。今回は作業しないでいい。

**Codex の回答要旨**

対局時の選択を記録しておけば、CPUの実装が変わった後でも元の打牌をたどれる。そこから別の選択を試せるようにすると、不具合の再現や作品間の比較に加え、何切る問題や逆転を狙う練習にも使える。対局の経過を記す牌譜、ある時点の局面、目標や制約を加えた課題を区別し、三麻と四麻の共通機能と作品ごとの操作や演出の分担を提案した。外部の牌譜には残りの牌山を確定できないものもあり、対応する形式は今後の検討とした。

<details>
<summary>Codex の返信原文（英語）</summary>

I think **both are worth supporting, particularly because Base Mahjong is a reference implementation**. They would also share much of their underlying infrastructure.

However, I would give them slightly different priorities.

#### 1. What would be worth implementing?

| Feature | Value to Base Mahjong | Priority |
|---|---|---|
| Replay a completed match | High | High |
| Jump to a particular turn | Very high | High |
| Reveal all players’ hands | High | High |
| Resume play from a recorded position | Very high | High |
| Construct an arbitrary position | Very high | High |
| Import external game records | Moderate | Medium |
| Export and share game records | High | Medium |
| AI-assisted post-game analysis | Moderate | Low |
| Online game record database | Low | Out of scope |

Existing mahjong software already covers conventional replay and analysis reasonably well. I think our particular opportunity lies in connecting replay with **game development, experimentation and customization**.

#### 2. Why this fits our project particularly well

##### Reproducing bugs

We have encountered quite a few situations where a screenshot alone was insufficient.

- A discarded tile briefly obscures another tile.
- An opponent makes an inexplicable decision.
- A particular combination of kans causes a layout problem.
- A wait preview disappears unexpectedly.
- An unusual liability payment produces an incorrect result.

Being able to save the exact game record, rewind a few turns and reproduce the event would considerably improve our development workflow.

It would also make GitHub issues much easier to investigate.

##### Comparing different implementations

Imagine loading the same game record into:

- Base Mahjong
- Tsukikage
- A third-party game
- A development version of the framework

We could compare animations, layout, effects, dialogue and presentation under identical circumstances. This would be particularly useful for the framework customization experiments we've been doing.

##### Evaluating CPU decisions

This is one of the most interesting applications to me.

Suppose a CPU discarded a particular tile in South 4. We could return to that position and compare the decisions made by different strength settings, personalities or replacement engines.

We could also let the player take over from that position.

##### Supporting new game modes

Position construction would provide infrastructure for several other features.

- 何切る problems
- Defense exercises
- Yaku tutorials
- Endgame comeback challenges
- Story scenarios with predetermined starting hands
- Replaying memorable matches

These are all reasonable applications of a mahjong framework.

#### 3. How I would design it

I would distinguish three kinds of data.

| Data | Purpose |
|---|---|
| **Game record** | Initial conditions and the sequence of events that actually occurred |
| **Position** | The complete game state at a particular point |
| **Scenario** | A position together with objectives, restrictions and presentation settings |

The underlying framework would support operations along these lines.

```javascript
replay.load(record);
replay.seek({ hand: 3, event: 42 });
replay.play({ speed: 0.5 });

const position = replay.snapshot();

game.startFrom(position, {
  playerSeat: 2,
  opponents: "strong",
});
```

The important distinction is that replay should reproduce recorded decisions exactly, even after the CPU algorithm changes. Resuming play would create a new branch in which subsequent decisions can differ.

I'd also investigate how much of 電脳麻将's existing record infrastructure we can reuse before designing our own format.

#### 4. Framework and individual games

This fits quite naturally into our existing customization model.

**Framework**
- Recording, playback, seeking and branching
- Position validation
- Visibility of concealed information
- Three-player and four-player support
- Import and export interfaces

**Level 1**
- Enable or disable replay
- Playback control appearance and placement
- Available playback speeds
- Hand visibility and camera options
- Availability of position takeover

**Level 2**
- Custom analysis tools
- Interactive tutorials
- Scenario editors
- Annotated replays
- Alternative CPU comparisons

Individual works would be free to omit the entire replay interface.

#### 5. What I would leave out initially

I would avoid committing to compatibility with every major game's record format. External records may lack information necessary to reconstruct the remaining wall, reproduce hidden information or continue play faithfully.

I would also keep advanced statistical analysis and machine-learning evaluation outside the core framework.

#### My recommendation

I would approach this as a single project in five stages.

1. **Game recording and deterministic replay**
2. **Replay viewer with seeking and hand revelation**
3. **Position extraction and playable branching**
4. **Visual position editor**
5. **External format compatibility and scenario integration**

The first three would be particularly valuable.

In fact, even if we ultimately decided that ordinary players had little interest in replay, I think the development and testing benefits alone would justify the underlying infrastructure. It could become one of the more distinctive strengths of Base Mahjong as a reference implementation.

</details>

<a name="turn-466"></a>

## 466　牌譜の保存・再生と練習局の作成

**開発者**

> じゃあ、既存のものを調査したうえで、上記すべてについて、君がいいと思う形で実装して公開するところまでやって。

**Codex の回答要旨**

両作品の三人打ちと四人打ちに、対局の記録、視点を変えた再生、途中からの打ち直し、局面の編集、練習問題の作成と共有を実装した。電脳麻将の対応形式を取り込む場合、記録から復元できない山を補ったことを表示する。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented and published all five stages for both [Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/?game=base) and [Tsukikage](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage), supporting three- and four-player mahjong.

Open **牌譜** on the title screen to try them.

- **Recording** — Automatic recording and manual position saves.
- **Replay** — Seeking, playback speeds, seat switching and concealed-hand revelation.
- **Branching** — Take over any seat at a decision and try another strategy.
- **Position editor** — Configure hands, draws, scores and legal action sequences.
- **Practice and exchange** — Create exercises with win, score or yaku objectives, and import/export JSON records.

The implementation draws on the [電脳麻将 editor](https://blog.kobalab.net/entry/2024/10/28/000539) and other replay systems. Compatible 電脳麻将 records are supported, with reconstructed hidden wall information explicitly marked as estimated.

Replay viewer preview · Mobile editor preview

Framework customization, research findings and implementation guidance are also documented.

**Verification:** All 775 Node tests and seven GitHub Actions verification jobs passed. Both published games passed live Chromium and WebKit checks.

[Documentation](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/replay.md) · [Research](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/research/replay.md) · [Commit 39ec041](https://github.com/hiroshi-manabe/base-mahjong/commit/39ec041)

</details>

<a name="turn-467"></a>

## 467　引いた順序と残り枚数を調べる

**開発者**

> この目的では、オープンな山があったほうがいいんじゃないかな。ちょっと調べてみて。実装はしないでいい。

**Codex の回答要旨**

牌譜で山を開ける4作品を調べた。誰がどの牌を引いたかを記録から追う場合と、その後に鳴きがなければ誰が引くかを調べる場合を区別した。練習で人が山を開いても、CPUが使える情報は通常の対局と同じにする案を出した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

Yes. I think an **open wall (牌山の開示)** would be particularly valuable for our replay and position-reproduction features. It also has considerably more precedent than I expected.

#### Existing games

| Game | Replay wall functionality |
|---|---|
| [Game A](../research/sources.md#s002) | Supports wall and wait displays in its Windows, Web, mobile and Desktop4K clients. |
| [Game B](../research/sources.md#s712) | A separate 「山」 control shows the original deal, draw order and dead wall, including dora and ura-dora. |
| [Game C](../research/sources.md#s713) | Allows opening and closing the wall. Highlights the selected player's scheduled draws and dora indicators. Also provides a separate remaining-tile count display. |
| [Game AB](../research/sources.md#s714) | Displays the entire wall in the center of the screen, reproducing its physical arrangement from the opening dice roll and deal. |

The Game C implementation is particularly interesting for studying alternative decisions.

#### What I would implement

I would support three complementary views.

| View | Purpose |
|---|---|
| **Closed wall** | Review decisions using the information originally available. |
| **Open wall** | Inspect the actual tile sequence, replacement draws and dead wall. |
| **Remaining tile counts** | Quickly determine how many copies of each tile actually remain in the live wall. |

For the open wall, I would include:

- Already drawn tiles dimmed.
- The next draw clearly marked.
- Upcoming draws for the selected player highlighted.
- Separate identification of rinshan tiles, dora and ura-dora indicators.
- Synchronization with seeking and playback.

For perspective tables that already display a physical wall, turning the tiles face-up would be attractive. For Base and Tsukikage, which normally omit the physical wall, I would offer a dedicated panel resembling Game B's approach.

#### Application to Base Mahjong

Fortunately, our [native replay format](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/replay.md) already preserves the complete wall for both three- and four-player games. The underlying information is available.

There are two important considerations.

- **Calls change the draw sequence.** Scheduled draws must be recalculated when someone calls, declares a kan or extracts North. It would be useful to distinguish what actually happened from what would happen without further calls.
- **Imported records can contain reconstructed tiles.** Unknown portions of an imported wall should be visually distinguished from verified tiles.

I would also introduce an optional open-wall mode for playable practice branches. That would make it possible to construct puzzles and investigate specific decisions while keeping CPU access restricted to its ordinary information.

#### Recommendation

Make wall disclosure a standard Level 1 capability, independently configurable from hand revelation. Expose the permitted wall information through Level 2 for custom analysis tools.

For Base and Tsukikage, I would enable the feature in replays and practice, with the wall initially closed. Ordinary free matches would remain unchanged.

No implementation changes made.

</details>

<a name="turn-468"></a>

## 468　山の開示と卓の配置を分ける

**開発者**

> 元々山がない作品で山を表示するとレイアウトがちょっと変わるけどね。山があるやつでも表二段になるとちょっと変わるかな。

**Codex の回答要旨**

卓上で上下二段を開く案、山を開くときだけ卓を組み替える案、別のパネルを開く案を比較した。実戦で起きた表示の問題を追えるよう、通常の再生は元の卓の配置に合わせ、山を開閉するだけで手順が変わらないようにする方針を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

Exactly. Even games that already display the wall have a problem when revealing it. The upper tiles physically conceal the lower ones.

I would distinguish three approaches.

| Approach | Advantage | Drawback |
|---|---|---|
| Reveal the wall in place | Preserves the relationship between the wall and the table | Requires separating the two layers |
| Switch to a dedicated open-wall layout | Can show everything simultaneously | Changes the geometry of the original scene |
| Display a separate wall panel | Preserves the original table layout | Less physically intuitive |

For Base Mahjong, I would favor the third approach as the default, with the second available to individual works.

There is an important reason for this. One purpose of replay is to reproduce visual problems encountered during actual play. Changing the table geometry when entering replay could make those problems disappear.

I would therefore establish two design principles.

- **Ordinary replay should preserve the original gameplay geometry.**
- **Opening the wall should be an explicit inspection operation.** A temporary layout change is acceptable, provided closing it restores the original geometry and replay position exactly.

For works with physical walls, I would also consider highlighting the corresponding physical stack when hovering over a tile in the separate wall panel. That would preserve the spatial relationship without compromising readability.

</details>

<a name="turn-469"></a>

## 469　牌譜と練習で元の卓と牌山を並べる

**開発者**

> じゃあ、その感じで実装して、公開までお願い。

**Codex の回答要旨**

「ベース」と「月影」の三麻と四麻で、牌譜の再生中と練習中に山を開けるようにした。「卓と並べる」で卓の配置を保ったまま、ツモの順序、残り枚数、嶺上牌、ドラと裏ドラの表示牌を確認できる。読み込んだ牌譜で不明な牌は「?」で示す。通常の対局とCPUが参照できる情報の範囲は変えていない。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published the open-wall inspector in both [Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/?game=base) and [Tsukikage](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage).

- **牌山** shows the draw sequence, remaining tile counts, replacement tiles, and dora and ura-dora indicators.
- **卓と並べる** displays the wall alongside the original table while preserving its geometry.
- Replay and practice support both three- and four-player games. Ordinary matches and CPU access remain unchanged.
- Unknown tiles in imported records appear as `?`.

The feature is also available to game authors through Level 1 configuration and Level 2 extensions.

All 792 unit tests and seven GitHub Actions jobs passed. I verified both published games in Chromium and WebKit.

[Documentation](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/replay.md) · [Release commit](https://github.com/hiroshi-manabe/base-mahjong/commit/f95bc0651b3ea1f5d15a7eb4d19c154eb9fe3b09)

</details>

関連資料　[牌譜で山を開くときの表示と情報の範囲](../mahjong-game-design.md#牌譜で山を開くときの表示と情報の範囲)

---

[← 前章](067-author-checks.md)　·　[会話の目次](README.md)　·　[次章 →](069-tile-materials.md)
