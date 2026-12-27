# 第1章　初版の公開、打牌音と対局曲

2026年12月10日（日本時間）　·　[会話の目次](README.md)　·　[次章 →](002-tiles-and-rounds.md)

最初の依頼ではルール、発声、外観がまとめて挙がった。実際に遊んでからの注文は、読み込みを待つ間に何が見えるか、牌を切ったときにどんな音がするかに移る。

関連資料　[対局を始めるまでの比較](../research-commercial.md)・[鳴き設定](../call-controls.md)・[場面別の音楽](../research/music-and-sound.md)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-001"></a>

## 001　月影麻雀の初版公開

**開発者**

> /goal ブラウザで遊べる質の高い日本のリーチ麻雀ゲームを完成させて。ここで言う質の高いというのは、一般的に求められる外観（例えば、立体感のある牌、役の表示など）、自然な発声、食い替え禁止などの細かいところまでのルールの遵守、他のゲームで一般的なルール設定など、すべての面を含む。ベースとして既存のオープンソースのものを使ってもかまわない、というかむしろ推奨されるが、そこも判断は任せる。魅力的なゲームにするために、既存の商業・非商業を含むさまざまなものを参考にし、総合的に判断すること。どのようなものを人間が好むか、君が自主的に判断し、最終成果物まで作り上げること。GitHubで公開。

**Codex の回答要旨**　CPU 3人と一局戦・東風戦・半荘戦を遊べる初版を公開した。食い替えやフリテンの判定、4人の発声、点数の内訳表示と中断再開に対応した。

<details>
<summary>Codex の返信原文（英語）</summary>

**月影麻雀 v1.0.0 is live. [Play in your browser](https://hiroshi-manabe.github.io/base-mahjong/) · [GitHub repository](https://github.com/hiroshi-manabe/tsukikage-mahjong) · [Download the release](https://github.com/hiroshi-manabe/tsukikage-mahjong/releases/tag/v1.0.0)**

Play Japanese riichi mahjong against three CPU opponents in a single hand, East-only match, or hanchan. The table features dimensional tiles, four distinct Japanese voices, and a score sheet showing the winning hand, yaku, han, fu, and each player’s payment.

The game enforces kuikae and furiten. You can configure red fives, open tanyao, double ron, ippatsu, ura-dora, and kiriage mangan. Progress saves automatically and resumes in the same browser.

All 15 engine tests passed. Chromium, Firefox, and WebKit each completed a hand on the published site and verified scoring and refresh recovery. Total build and verification time was about 21 minutes.

</details>

![初版の卓。右に対局者と持ち点、中央に局名と残り枚数がある](images/initial-table.webp)

初版のリポジトリに収録された対局画面。

関連する変更　[`f912479`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/f912479687d1122f01a5d9e9826ed6908b856b3e)・[`28676fe`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/28676fea73b0fde0f0698acdee6852d5a01b4732)

<a name="turn-002"></a>

## 002　タイトル画面から卓の選択と対局再開へ

*Codex からの報告。直前に独立した依頼文は記録されていない。*

**Codex の回答要旨**　15作品を比較し、紅狐が迎えるタイトル画面と3種類の卓の選択画面を追加した。初版の保存局を再開できることも確認した。

<details>
<summary>Codex の返信原文（英語）　·　参照情報を匿名化</summary>

**[Play 月影麻雀 v1.1.0](https://hiroshi-manabe.github.io/base-mahjong/)** · [GitHub release](https://github.com/hiroshi-manabe/tsukikage-mahjong/releases/tag/v1.1.0)

The game now opens in a moonlit mahjong salon, where 紅狐 welcomes you to the table. Choose **対局をはじめる** to browse three illustrated tables for 一局戦, 東風戦, and 半荘戦. If you have a saved hand, **つづきから** shows the round and takes you straight back to your tiles.

I studied 15 mahjong game experiences, including Game B, Game C, Game E, and Game A. The comparison informed the title composition, table choices, and return flow. [Commercial games study](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/v1.1.0/docs/research-commercial.md) · [Browser and console study](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/v1.1.0/docs/research-other.md)

The published version passed play-through tests in Chromium, Firefox, and WebKit, including exact recovery of a v1.0 hand. Development and verification took about 20 minutes.

</details>

関連する変更　[`0ea8547`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0ea8547a35ec12c286e6d4c0dd98f7d521a769b3)

<a name="turn-003"></a>

## 003　捨て牌の拡大と立直・和了の演出

*Codex からの報告。直前に独立した依頼文は記録されていない。*

**Codex の回答要旨**　1440 × 900 の画面で自分の捨て牌を24 × 34から47 × 59ピクセルに拡大した。各家の立直演出と和了時の役の読み上げも追加した。

<details>
<summary>Codex の返信原文（英語）</summary>

**[Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/base-mahjong/)** · [GitHub source](https://github.com/hiroshi-manabe/tsukikage-mahjong) · [Download v1.2.1](https://github.com/hiroshi-manabe/tsukikage-mahjong/releases/tag/v1.2.1)

A complete Japanese riichi mahjong game against three CPU opponents, with single-hand, East-only, and East–South matches. Progress saves automatically in your browser.

- **Larger, dimensional tiles.** Opponents’ racks, walls, discards, and exposed sets show depth. At 1440 × 900, a near-side discard grew from 24 × 34 to 47 × 59 pixels. On phones, tap any seat to inspect its discards in order. [Desktop and mobile screenshots](https://github.com/hiroshi-manabe/tsukikage-mahjong#遊び方)
- **Voiced riichi and wins.** Each seat has its own illustrated riichi cut-in and Japanese voice. On a win, each yaku appears in brush lettering and is read aloud before the score breakdown. You can skip or replay the sequence.
- **Configurable rules.** The game enforces kuikae and furiten. Settings include red fives, open tanyao, double ron, kiriage mangan, bust termination, and dealer agari-yame.

All 19 automated rules and audio tests passed. I also verified gameplay in Chromium, Firefox, and WebKit across eight viewport sizes. One hosted mobile cold start timed out during concurrent downloads and passed on retry. A seven-yaku hand played every announcement in order at 32 KiB/s.

Elapsed time was approximately 46 minutes.

</details>

関連する変更　[`8d11709`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/8d11709fedbbb6af9f3da9272e5f491812ad2c70)・[`2ad54f0`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/2ad54f0a4dfc2457df8e0f67660f39c52e7a1a0e)・[`16f3b4c`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/16f3b4c70d2ca66635f592fce46ad0b430edf980)

<a name="turn-004"></a>

## 004　読み込み表示、打牌音、BGMと鳴無

**開発者**

> まあ、いい感じだね。ただ、時間がかかるのはいいけど、ユーザーにロード中だとわかりやすいようにして。あと、好みの問題だけど、打牌の音はバシッて感じにして。ピッて感じじゃなく。あと、BGMもあったほうがいいけど、作る方法がないか調べて。無理ならいいけど。あと、多くの麻雀ゲームには「鳴無」みたいなのがあるんじゃないかな。そういった面でも他の麻雀ゲームを研究してベンチマーキングして。

**Codex の回答要旨**　配牌や音声の読み込み状況を表示し、実際の牌を録音した打牌音と自作曲「水面の月」を追加した。「鳴無」でもロンとツモは選べるようにした。

<details>
<summary>Codex の返信原文（英語）　·　参照情報を匿名化</summary>

**[Play 月影麻雀 v1.3.0](https://hiroshi-manabe.github.io/base-mahjong/?release=v1.3.0)** · [GitHub release and download](https://github.com/hiroshi-manabe/tsukikage-mahjong/releases/tag/v1.3.0)

- **Loading is visible from the first frame.** The game shows when it is dealing, restoring a saved hand, or waiting for a yaku recording. You can skip straight to the score while audio loads.
- **Discards now land with a sharp crack and a short table thump.** Three variations come from a recording of real mahjong tiles striking cork. Drawing a tile uses a softer sound. [Original recording](https://freesound.org/people/Detective_Lemons/sounds/785585/)
- **The table has original BGM.** 「水面の月」 is a 72-second piece for plucked strings and flute. It plays by default, lowers during speech, and has its own switch and volume slider in 「環境設定」.
- **Tap 「鳴有」 to switch to 「鳴無」.** Ron and tsumo remain available. The table menu also offers 「役鳴」 for value-honor calls, and 「自動和了」 works independently. [Comparison of Game C, Game B, and Game M](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/v1.3.0/docs/call-controls.md)

Verified in Chromium, Firefox, and WebKit. On the public site, a cold-cache winning hand played both declarations and all seven yaku in order. Audio checks used browser output rather than a physical-speaker listening test.

</details>

関連する変更　[`bdbe044`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/bdbe0443882b480001eaf7dddb23cbbe9adc8200)・[`793537a`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/793537a5d575f105b44887422ee4831158aac811)

<a name="turn-005"></a>

## 005　自作曲から既存の録音への切り替え

**開発者**

> 音楽は正直ひどいな。既存の何かを探してくれないかな。著作権の切れた古い音楽とかでも何でも。音源を直接探しても、楽譜から演奏するのでもいいけど。

**Codex の回答要旨**　対局曲を PeriTune の「Oboro」とバッハの「ゴルトベルク変奏曲」のアリアに差し替えた。初期設定は「Oboro」とし、対局中にも選曲できるようにした。

<details>
<summary>Codex の返信原文（英語）</summary>

**[Play 月影麻雀 v1.4.0](https://hiroshi-manabe.github.io/base-mahjong/?release=v1.4.0)**

I replaced the BGM with two existing recordings. You can listen to either before opening the game.

- **“Oboro” by PeriTune** is the default. It’s a quiet, 2:21 shakuhachi-and-koto arrangement, using the composer’s own loop. [Listen](https://hiroshi-manabe.github.io/base-mahjong/audio/music/table.mp3) · [Composer’s page](https://peritune.com/blog/2019/04/08/oboro/)
- **Bach’s Aria from the *Goldberg Variations*** is the piano option. Kimiko Ishizaka’s complete five-minute performance was released into the public domain. [Listen](https://github.com/hiroshi-manabe/base-mahjong/blob/c15082d60f4f1c701750aee95a0274438c6e62cf/public/audio/music/aria.mp3) · [Recording project](https://opengoldbergvariations.org/)

Switch tracks during a hand under **環境設定 → 楽曲**. The game remembers your choice. I matched their playback levels, kept the music ducking during speech, and verified both recordings on the public site. [GitHub release](https://github.com/hiroshi-manabe/tsukikage-mahjong/releases/tag/v1.4.0)

</details>

関連する変更　[`c15082d`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/c15082d60f4f1c701750aee95a0274438c6e62cf)・[`eebe0eb`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/eebe0eb185625950e52a8b6108d9ec38fc25b612)

---

[会話の目次](README.md)　·　[次章 →](002-tiles-and-rounds.md)
