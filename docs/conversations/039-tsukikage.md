# 第39章　作品「月影」と湖畔の宿の十六人

2026年12月21日（日本時間）　·　[← 前章](038-dialogue-and-orientation.md)　·　[会話の目次](README.md)　·　[次章 →](040-cpu.md)

[フリー対局を作ったとき](037-free-play.md#turn-271)は「月影」の人数が足りず、作品を「ベース」一つに絞った。紅狐、旅人、白鶴、夜梟の四人に十二人を加えて「月影」を戻すにあたり、一人の雀士の打ち方、口調、声をどう結びつけるかが課題になった。

関連資料　[月影を追加した変更](https://github.com/hiroshi-manabe/base-mahjong/commit/56e8a07087a9fab6d7dafacc2480ad5e5b7997d3)・[登場人物と打ち方](../tsukikage.md)・[席と声の対応](../mahjong-game-design.md#席と声の対応)・[対局中の台本](https://github.com/hiroshi-manabe/base-mahjong/blob/16e9947/src/games/tsukikage/dialogue-lines.js)・[セリフの比較調査](../research/character-dialogue.md)

<a name="turn-288"></a>

## 288　「月影」の人物と声をそろえる

**開発者**

> じゃあ、作品「月影」を作って。キャラクターを16体にして、声や性格の一貫性などもなるべく重視して。セリフとかも十分吟味して。全体的にテーマを一貫させて。

**Codex の回答要旨**　湖畔の宿を舞台にした「月影」を公開した。16人の打ち方、人物関係と口調を決め、9種類の音声を人物ごとに調整した。80枚の絵と624件の音声を用意し、「雀士帖」で確認できるようにした。作品ごとに対局と設定を保存する。

<details>
<summary>Codex の返信原文（英語）　·　試聴用音声は未収録</summary>

**月影麻雀 is complete and live.**

[Play 月影麻雀](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage) · Preview all 16 voices · [Character guide](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/tsukikage.md)

[Tsukikage title](../tsukikage-title.webp)

The setting is a moonlit lakeside inn where 16 guests gather to play mahjong.

- **16 distinct personalities**, with individual CPU strategies and relationships.
- **80 character illustrations** covering normal play, riichi, calls, wins, and yakuman.
- **624 spoken cues**, including 480 character-specific dialogue lines.
- **Four table themes** and independently configurable music.
- **雀士帖**, where you can explore every character’s artwork, playing tendencies, and voice samples.

[Character book](../tsukikage-book.webp)

I used nine [VOICEVOX Nemo](https://voicevox.hiroshiba.jp/nemo/) voice libraries, individually adjusting pitch, pacing, and expression for the 16 characters. The [generated artwork and prompts](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/tsukikage-art.md) are documented as well.

Base remains the initial default. Each game maintains separate saves and preferences.

**Verification passed** across 123 unit tests, 85 simulated hands, all four GitHub Actions suites, and live Chromium, WebKit, and Firefox checks. Mobile testing used emulated devices. The tablecloth loading issue discovered during deployment is fixed and covered by a regression test.

[GitHub repository](https://github.com/hiroshi-manabe/base-mahjong) · [Successful deployment](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50706817087)

</details>

**編集注**　実装では、湖畔の宿に集まる十六人にそれぞれの仕事やなじみの相手を設定した。例えば、渡し守の銀狼は鳴くときに「漕ぎ出すぞ」、和了すると「渡りきったな」と言うことがある。同じ立直を受けた局面で、銀狼が追っかけ立直し、夜回りの夜梟が現物を切る例を[テスト](../../tests/tsukikage.test.js)に残した。

![月影麻雀のタイトル。左上の「作品」でベースと月影を切り替える](../tsukikage-title.webp)

[セリフは他家だけにする決定](038-dialogue-and-orientation.md#turn-280)を引き継いだ。自分の席に選んだ人物もポンやロンなどの発声はする。「雀士帖」では、対局中にその人が話す機会を待たずに、場面を選んで絵と声を確認できる。

![雀士帖で白鶴を選んだ画面。通常の挨拶とダマテンを選ぶ傾向が表示されている](../tsukikage-book.webp)

公開時に見つかった卓の背景画像の読み込みの問題は、[参照先の修正と再発を調べるテスト](https://github.com/hiroshi-manabe/base-mahjong/commit/fcee8540a3fc45a62ec5d13a2126ca81bd818151)に記録がある。

---

[← 前章](038-dialogue-and-orientation.md)　·　[会話の目次](README.md)　·　[次章 →](040-cpu.md)
