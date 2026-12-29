# 第67章　リーグ戦、能力対局、独自CPUの3作品で再検証

2026年12月29日（日本時間）　·　[← 前章](066-new-author-trials.md)　·　[会話の目次](README.md)　·　[次章 →](068-replay.md)

[前回の試作](066-new-author-trials.md#turn-463)を受けて作品単位の検査と文書を改めた。今回は別の3作品を作り、文書だけで実装できるか、作品が意図どおりに動いたことをどこまで検査できるかを確認した。各作品はローカルでの試作である。

関連資料　[試作に使った公開版](https://github.com/hiroshi-manabe/base-mahjong/commit/bb0606a)・[作品の検査](../first-game.md#自分の作品を検査する)・[卓上の操作](../game-control-layout.md)・[独自CPU](../game-cpu.md#検証)・[課題対局](../game-challenges.md)

<a name="turn-464"></a>

## 464　対局が進むことと、作者が指定した処理が動くことを分けて確認する

**開発者**

> ありがとう。じゃあ、もう一度、これまでのやりとりを知らないサブエージェントに、今回とは違うタイプのゲームを3〜4作品ぐらい作ってもらって、フレームワークや文書の問題点を洗い出してみて。今回はまだ公開しないでいい。

**Codex の回答要旨**

3人とも共通コードや試験の実装を読まずに作品を作れたと報告した。試作後に共通側の挙動を調べると、操作ボタンと名札の重なり、点数と能力残量の欠け、課題の報酬表示など9項目に改善の余地があった。作品を検査する `check-game` では、メニュー内から正常に再開できる対局を失敗と判定する一方、全席の独自CPUが停止しても代替の判断で対局が進むため成功と判定していた。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Three fresh agents built three playable games using only the public author documentation. All succeeded without modifying the framework.

**Open the local demo gallery**

〔Three new games〕

| Game | Features tested |
|---|---|
| 潮風リーグ | Three-match seasons, rotating opponents, standings and persistent progress |
| 燐竜の天秤 | Special abilities, limited resources, challenges and unlocks |
| 偏愛麻雀研究部 | Four custom CPU strategies in both three- and four-player mahjong |

**Findings**

I identified **nine improvement opportunities**.

| Priority | Finding |
|---|---|
| High | Controls positioned according to a documentation example can cover opponents and trigger unintended suspension or autoplay. |
| High | Score and ability indicators overflow player badges on narrow screens. |
| High | The ability gauge can render with zero width, even on desktop. |
| High | `check-game` fails when the resume button is inside a collapsed menu. |
| High | `check-game` can pass despite every custom CPU falling back to the standard engine. |
| Medium | Custom commentary cannot detect CPU fallback. |
| Medium | Failed challenges display potentially misleading reward text. |
| Medium | CPU documentation lacks examples of discard and meld data structures. |
| Low | The error for a missing mandatory free-play entrance is unclear. |

The encouraging result is that **all three authors completed their games without consulting internal implementation or test code**. The previous documentation improvements appear to have helped.

I verified the games in Chromium and WebKit, including simulated mobile layouts. All 75 relevant existing unit tests passed. Physical devices remain untested.

Detailed Japanese report with reproduction evidence · Source ZIP · Local restart launcher

Everything remains local. The main repository is unchanged, and nothing has been published.

</details>

編集注　修正前の作例では、375 × 502 の上家の名札中央をタップすると対局を中断し、1024 × 768 で同じ名札中央をクリックすると代走が有効になった。[操作試験](../../tests/game-controls.mjs)では表示と入力を確認する。独自CPUの試験では、思考関数名を `decide` から `choose` に変えて代替動作を起こした。[検査の試験](../../tests/game-deployment.mjs)では、この場合に作者へエンジンと席を報告する。

---

[← 前章](066-new-author-trials.md)　·　[会話の目次](README.md)　·　[次章 →](068-replay.md)
