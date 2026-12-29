# 第66章　開発の経緯を知らない作者が作った三麻、物語、アーケードの3作品

2026年12月29日（日本時間）　·　[← 前章](065-screen-flow.md)　·　[会話の目次](README.md)　·　[次章 →](067-author-checks.md)

[第60章の6作品](060-author-trials.md#turn-426)に続き、今回は3つのサブエージェントにそれぞれ異なる制作課題を渡し、使う機能は任せた。公開文書から着手し、作例や共通コードを読まないと分からなかった箇所を記録した。3作品とも手元での試作である。

関連資料　[試作に使った公開版](https://github.com/hiroshi-manabe/base-mahjong/commit/94a2d29)・[作品ごとの表示と操作の検証](../mahjong-game-design.md#作品ごとの表示と操作の検証)・[三人打ちの最小例](../game-formats.md#対局人数)・[自分の作品を検査する](../first-game.md#自分の作品を検査する)

<a name="turn-462"></a>

## 462　作者を替えて初めての制作で困る点を調べる

**開発者**

> ところで、別スレッドでちょっとゲームを作ってもらったらたくさんイシューが出てきたわけだよね。こちらでも、何も知らない？ エージェントにゲームを作ってもらうというのを何回かやってみてもいいんじゃないかな。今回は作業しないでいい。

**Codex の回答要旨**　これまでの経緯を知らない担当に、遊び方の異なる課題を渡す案を出した。使う機能を教えず、文書から見つけにくい設定や、独自のコードが必要になった箇所を記録する。一度つまずいた人は次から回避できるため、改善後は別の担当に試してもらう。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. I think this should become a recurring part of framework development.

Our previous experiments focused on whether the framework could reproduce particular games. This would address a different question: **Can an independent developer actually build a game using Base Mahjong comfortably?**

I'd propose the following approach.

###### 1. Give fresh agents realistic assignments

Each agent starts with no conversation history, access to the public repository, and a game concept.

For example:

| Assignment | What it exercises |
|---|---|
| Minimalist Japanese mahjong | Getting started, defaults, Level 1 |
| Fantasy RPG mahjong | Story mode, progression, character unlocks |
| Retro arcade mahjong | Fixed resolution, image-based UI, effects |
| Realistic mahjong simulation | Physical rendering, walls, discard animations |
| Three-player character mahjong | Sanma, CPU personalities, dialogue |
| Mahjong training game | Custom modes, hints, engine extensions |
| Mobile-first casual mahjong | Portrait layout, accessibility, touch controls |

###### 2. Give them genuine freedom

I would deliberately avoid telling them which framework features to use. Discoverability is part of what we're testing.

They should be allowed to read the source code, develop workarounds, and propose framework changes. Initially, however, they should keep their game independent of modifications to the framework itself.

###### 3. Record the friction

Each agent should report:

- Bugs encountered.
- Missing or misleading documentation.
- Features that were difficult to discover.
- Unnecessarily complicated implementations.
- Dependencies on internal DOM structures.
- Features requiring Level 2 that could reasonably belong in Level 1.
- Requirements that genuinely justify independent development.

I'd also measure implementation time, token consumption, and the amount of custom JavaScript required.

###### 4. Repeat after improvements

The important part is to use **different fresh agents for each iteration**. An agent that already struggled through a problem has learned how to avoid it, which makes subsequent evaluations less representative.

I'd start with three or four assignments per round, improve the framework, and repeat for several rounds.

This could become particularly valuable given Base Mahjong's positioning as a reference implementation. The experience of developing a new game is itself one of the project's most important deliverables.

</details>

<a name="turn-463"></a>

## 463　北抜きの練習、二つの路線、固定解像度の卓を作る

**開発者**

> じゃあ、その方針で、まずはタイプの違う3〜4作品ぐらいを、これまでのやりとりを知らないサブエージェントに作ってもらってみて。で、フレームワーク側や文書の問題点を洗い出して。今回はまだ公開しないでいい。

**Codex の回答要旨**　3作品とも共通コードを変えずに対局と再開まで進めた。縦画面での三麻のメニューの見切れ、タイトルに戻っても残る読み上げ用の通知、同梱素材とクレジットの対応に問題があった。三麻専用の作品は登録とビルドに成功しても、四麻の中断局を使う公開サイト向けの試験で失敗した。実機での操作は未確認。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Three independent agents built three playable games without access to our conversation history. All three used the same published framework, without modifying its shared code.

**Open the local gallery · Read the detailed findings · Download all three games’ source files**

〔Three independently developed mahjong games〕

| Game | Design | Custom runtime JS |
|---|---|---:|
| かもめ三麻 | Mobile-first three-player mahjong with North extraction lessons | 0 lines |
| 星切手の夜行便 | Railway fantasy with two routes, four endings and character unlocks | 60 lines |
| 星環麻雀 NEON ORBIT | Arcade-style mahjong with walls, custom HUD and animated effects | 102 lines |

###### Main findings

I identified nine areas for improvement. The highest priorities are:

- **Mobile layout.** The standard three-player toolbar clips the menu button at several common screen widths.
- **Accessibility.** Announcements from a previous match remain in the accessibility tree after returning to the title.
- **Credits.** Some acknowledgements are hardcoded, while others require manual additions despite the corresponding assets being bundled.
- **Author testing.** A valid three-player game passes registration and builds successfully but fails the existing browser smoke test.
- **Customization documentation.** All three authors needed to inspect framework source code to resolve questions about rendering or configuration.

The framework itself proved quite capable. I would prioritize improving its defaults, documentation and author-facing tests before adding substantial new extension APIs.

I verified gameplay and save/resume behavior across browser engines. Physical-device testing remains outstanding.

Everything remains local. Nothing was committed or published. If the gallery server stops, launch it again here.

</details>

編集注　作品固有のJavaScriptの行数には空行とコメントを含み、作画用コードや試験は含まない。かもめ三麻は独自のJavaScriptを加えず、組み込みの命令で書いた台本40行とCSSの18行を使った。試作は各課題につき1作品で、消費トークンの比較は行っていない。

---

[← 前章](065-screen-flow.md)　·　[会話の目次](README.md)　·　[次章 →](067-author-checks.md)
