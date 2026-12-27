# 第4章　発声辞典の範囲とアクセントの記法

2026年12月11日（日本時間）　·　[← 前章](003-mobile-and-draws.md)　·　[会話の目次](README.md)　·　[次章 →](005-listening.md)

三色同順の読みを例に、かな、発音、アクセントをどう記録するかを決めた。「だいみんかん」を口にする場面があるか、という質問から収録範囲も変わった。

関連資料　[発声辞典](https://github.com/hiroshi-manabe/riichi-voice-lexicon)・[編集用の原稿](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/entries.txt)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-025"></a>

## 025　麻雀の発声辞典を別リポジトリで公開

**開発者**

> 麻雀で発声されうる声を網羅したデータベースを作って。バリエーションも網羅して。カナ表記と音声表記、アクセントも。例えば三色同順なら「さんしょく/サ]ンショク」「さんしょくどうじゅん/サ]ンショク ド[ージュン」みたいな。ただ、ぼくは一般的なアクセント付き日本語の音声表記法を知らないから、一般的な表記法があったらそれを採用して。また、それらの中で一般的なものを暫定的に決めて。例えば、「ちゃんたいやお」と「ちゃんた」なら明らかに後者だよね。そうそう、「幺」じゃなくて「么」の字のほうを使って。「満貫」とか「東○局」とか、読まれうるものは網羅して。ただ、「千・二千」とか「ザンク」とかは今回はいらない。音声表記は調べるのが難しいと思うけど、わからなくてもとりあえず暫定的に埋めておいて。で、この麻雀本体のリポジトリとは別のリポジトリをいい感じの名前で作って、日本語と英語でREADMEを作って、permissiveなライセンスで公開して。中身を作る際には積極的にネット検索して。

**Codex の回答要旨**　526項目、965通りの読みを収めた辞典を公開した。アクセントの推定値には暫定の印を付け、点数そのものの読み上げは対象外とした。

<details>
<summary>Codex の返信原文（英語）</summary>

Published **Riichi Voice Lexicon** as a separate public repository. It contains **526 entries and 965 pronunciation variants**, covering player calls, yaku and yakuman, draws, score tiers such as 満貫, and round announcements from 東一局 through 北四局. Point-total calls such as 「千・二千」 and 「ザンク」 are outside its scope. Headwords use **么**. [GitHub repository](https://github.com/hiroshi-manabe/riichi-voice-lexicon)

| Entry | Reading | Pronunciation with pitch drop | Status |
|---|---|---|---|
| 三色同順 | さんしょく | サꜜンショク | Preferred |
| 三色同順 | さんしょくどうじゅん | サꜜンショク ドꜜージュン | Alternative |
| 混全帯么九 | ちゃんた | チャꜜンタ | Preferred |
| 混全帯么九 | ちゃんたいやお | チャンタꜜイヤオ | Alternative |

Each variant includes kana, broad IPA, and a mora-numbered accent nucleus. **ꜜ** marks where the pitch falls. The preferred readings are editorial choices for game speech. Accent estimates are explicitly marked provisional, separately from the references for names and readings. I also checked that the database covers all 94 of Tsukikage Mahjong’s current announcer cues. [Notation reference](https://www.jpf.go.jp/j/project/japanese/teach/tsushin/research/202503.html) · [Source index](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/sources.json)

[日本語 README](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/README.md) · [English README](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/README.en.md) · [JSON](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.json) · [TSV](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.tsv)

The data are **CC0**, and the generator and documentation are **MIT**.

</details>

<a name="turn-026"></a>

## 026　風牌を単独で読む項目

**開発者**

> 単独の東西南北ある？ 風牌の。

**Codex の回答要旨**　東・南・西・北には、トン・ナン・シャー・ペーという単独の項目がある。自風や局名の項目と分け、アクセント核は暫定でいずれも1とした。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. All four wind tiles have standalone entries under `tile`:

| Tile | ID | Reading |
|---|---|---|
| 東 | `east` | トン |
| 南 | `south` | ナン |
| 西 | `west` | シャー |
| 北 | `north` | ペー |

Each currently has a provisional accent nucleus of **1**. Seat names, round names, and yakuhai announcements have separate entries. [View the TSV](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.tsv)

</details>

<a name="turn-027"></a>

## 027　手入力の項目と生成後の一覧

**開発者**

> entries.txt見てた。これとは違うんだね。

**Codex の回答要旨**　entries.txt は手で編集する項目を収める。風牌の単独読み、局名、助数詞の付く読みは生成時に加わるため、一覧は出力後のTSVで確認できる。

<details>
<summary>Codex の返信原文（英語）</summary>

Right. `entries.txt` contains the hand-edited entries. The generator adds the standalone wind tiles, round names, and counters when it builds `lexicon.json` and `lexicon.tsv`. The TSV is the place to browse the complete database. [View the TSV](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.tsv)

</details>

<a name="turn-028"></a>

## 028　アクセント例の出所を示す記号

**開発者**

> \~promptってのは？

**Codex の回答要旨**　「~prompt」は、依頼文に示された三色同順のアクセント例2件を区別する印と説明した。この時点では後半の上がり位置を読み違えていた。

<details>
<summary>Codex の返信原文（英語）</summary>

`~prompt` is a source marker in `entries.txt`. It marks the two 三色同順 accent examples you supplied, 「サꜜンショク」 and 「サꜜンショク ドꜜージュン」. The generator exports those as `pitch_status: "prompt_example"`. Untagged accents are exported as `"provisional"`.

</details>

**編集注**　この説明の「ドージュン」の下がり位置は、次のやり取りで訂正された。

<a name="turn-029"></a>

## 029　「ドージュン」の上がり位置と平板型

**開発者**

> ぼくの表記ではド[ージュンは上がり位置ね。これは書かないことが多いけど。だから実際には平板。

**Codex の回答要旨**　「[」を下がり位置と誤読していた。ドの後で上がる平板型に直し、「サꜜンショク ドージュン」のアクセント核を順に1、0として再公開した。

<details>
<summary>Codex の返信原文（英語）</summary>

I misread `[` as a pitch drop. In your notation, `ド[ージュン` rises after ド and stays high. I corrected the entry to **サꜜンショク ドージュン**, with accent nuclei **1, 0** and `LHHH` for ドージュン. The updated exports and both READMEs are on GitHub. [Updated TSV](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.tsv)

</details>

<a name="turn-030"></a>

## 030　辞書のかな読みと発音表記の使い分け

**開発者**

> かな読みはいらないと思う？ 一般的に。さんしょくどうじゅんみたいな。

**Codex の回答要旨**　検索や振り仮名には「さんしょくどうじゅん」を残し、収録台本には長音と下がり位置を示した「サꜜンショク ドージュン」を使う案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

I’d keep **さんしょくどうじゅん** as the dictionary reading. It’s useful for search, furigana, and text-to-speech dictionaries. **サꜜンショク ドージュン** serves a different purpose. It tells a speaker how to pronounce and phrase it.

For this database, I’d keep the kana reading in the data and show it alongside the pronunciation in dictionary views. In a recording script, I’d show just the pronunciation. Where the kana reading is only a script conversion, such as `どーじゅん` generated from `ドージュン`, I’d prefer to record the conventional reading `どうじゅん` explicitly.

</details>

<a name="turn-031"></a>

## 031　全候補にひらがなの読みを追加

**開発者**

> じゃあ、全部につけておいて。

**Codex の回答要旨**　自動生成する局名や助数詞の付く読みを含め、965通りすべてに発音表記とは別のひらがな欄を設け、TSVとJSONを更新した。

<details>
<summary>Codex の返信原文（英語）</summary>

All **965 variants** now have a separate hiragana reading, including generated round names and counters. For example, `さんしょくどうじゅん` is the dictionary reading, and `サꜜンショク ドージュン` is the pronunciation with pitch marked.

The updated exports are live. [TSV](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.tsv) · [JSON](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.json)

</details>

<a name="turn-032"></a>

## 032　読みを修正するファイルと記法

**開発者**

> 修正したければentries.txtをベースにしたらいいかな。

**Codex の回答要旨**　個別の語は entries.txt で先頭を優先候補とし、平板を「@0」、かなの指定を「>」で記す。自動生成する項目は生成スクリプトで直す手順を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. For an individual term or pronunciation, edit [`data/entries.txt`](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/entries.txt). The first variant is preferred, `@0` marks a flat accent, and `>さんしょくどうじゅん` sets an explicit hiragana reading.

Standalone wind tiles, round names, and counters are generated, so edit [`tools/build.py`](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/tools/build.py) for those. Then run `python3 tools/build.py` to regenerate the JSON and TSV.

</details>

<a name="turn-033"></a>

## 033　「大明槓」を発声する場面

**開発者**

> だいみんかん　とか言うタイミングあるかな。

**Codex の回答要旨**　打ち手の発声は「カン」で、槓の種類を言い分けるのは主に実況や解説だと説明した。この時点では「だいみんかん」を実況用に残す案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, mostly in commentary or instruction. The player says **「カン」** when claiming the discard. A commentator might say **「白を大明槓しました」** to specify which kind of kan it was. The same distinction applies to 暗槓 and 加槓. [M.League rules](https://m-league.jp/about/)

So I’d keep **だいみんかん** in the lexicon as a commentary term and use **カン** for the player’s voice clip.

</details>

<a name="turn-034"></a>

## 034　辞典の対象をゲーム内の発声に限定

**開発者**

> ここでのスコープはゲーム内で発声するものに限定したいな。

**Codex の回答要旨**　大明槓・暗槓・加槓などの解説用語を外し、対局中と結果画面で発声する438項目、819通りに絞った。月影麻雀の発声94件はすべて残った。

<details>
<summary>Codex の返信原文（英語）</summary>

The lexicon now covers **in-game speech only**: player calls and announcements a game can play during the match or on the results screen. I removed glossary and commentary terms such as 大明槓, 暗槓, and 加槓. The player call for all three is 「カン」.

The updated database has **438 entries and 819 variants**. All 94 of Tsukikage Mahjong’s current announcer cues are still covered. [Updated TSV](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.tsv)

</details>

<a name="turn-035"></a>

## 035　十三不靠・十三無靠と十三不塔

**開発者**

> 十三不靠とかほんとにある？ 検索すると十三無靠はあるけど、どちらにしてもほとんど使われないような。

**Codex の回答要旨**　十三不靠と十三無靠は対局中の発声例や読みを確認できず、両方を削除した。別の役である十三不塔は、ゲームでの採用例があり残した。

<details>
<summary>Codex の返信原文（英語）　·　参照情報を匿名化</summary>

**十三不靠** does appear as an alternate name for the obscure local hand **十三無靠**. I couldn’t verify either name being announced in a riichi game, or substantiate the reading 「シーサンプーティー」, so I removed both from the in-game lexicon. [Local-hand reference](../research/sources.md#s029) · [Updated TSV](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.tsv)

I kept **十三不塔（シーサンプーター）**. It’s a different hand with one pair, and Game S explicitly lists it as an optional yaku. [Game S’s game listing](../research/sources.md#s030)

</details>

---

[← 前章](003-mobile-and-draws.md)　·　[会話の目次](README.md)　·　[次章 →](005-listening.md)
