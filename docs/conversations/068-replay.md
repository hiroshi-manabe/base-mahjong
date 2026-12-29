# 第68章　牌譜を巻き戻し、同じ局面から打ち直す

2026年12月29日（日本時間）　·　[← 前章](067-author-checks.md)　·　[会話の目次](README.md)

同じ南四局で、CPUの強さや打ち筋を変えると、捨てる牌はどう変わるか。ある一打を後から調べる場合を例に、実戦の手順をたどる機能と、途中の席を引き継いで打つ機能を検討した。この時点では構想であり、返信中のコードは操作方法の一例である。

関連資料　[対局中の表示と再開用のデータ](../mahjong-game-design.md#実装を参照する際の注意点)・[同じ局面を使った画面比較](062-matched-play.md#turn-443)・[電脳麻将との関係](035-base-mahjong.md#turn-240)・[電脳麻将（Majiang）](https://github.com/kobalab/Majiang)・[対局ライブラリ majiang-core](https://github.com/kobalab/majiang-core)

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

---

[← 前章](067-author-checks.md)　·　[会話の目次](README.md)
