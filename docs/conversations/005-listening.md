# 第5章　試聴で分かった原稿の違いと連風牌の発声

2026年12月12日（日本時間）　·　[← 前章](004-lexicon.md)　·　[会話の目次](README.md)　·　[次章 →](006-table-layout.md)

「テンパイ」が平板に聞こえた理由を、試聴に使った原稿まで戻って確かめた。次に、ダブ東で点数の根拠を2行に残しながら、どう聞かせるかを決めた。

関連資料　[役牌の表示と読み上げ](../research/yaku-voices.md)・[ゲームで使う発声辞典](../../README.md#発声辞典)

<a name="turn-036"></a>

## 036　手書きのアクセントと一〜八本場の整形案

**開発者**

> ダウンロードフォルダのentries.txtと(1)に自分のアクセントを書いた。「f」はそれを先頭に持ってくるという記号。＠とか適当に省略してるからいい感じに整形して。知らないやつは削除した。ぼくが知ってる範囲にしよう。あと、「いっぽんば3」「にほんば2」「さんほんば3」「よんほんば3」「ごほんば2」「ろくほんば3」「ななほんば3」「はちほんば3」は個別にいるんじゃないかな。それ以上は諦めるとか？ とりあえず、更新前に整形したのを見せて。

**Codex の回答要旨**　「f」の付いた6候補を先頭に移し、一〜八本場を個別に加えた確認案を提示した。2つの原稿で重なる発声は短い方を優先し、公開版の更新は保留した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Here’s the draft. I haven’t changed the repository.

- Normalized entries.txt
- Review TSV with kana readings and pitch drops

I used `entries (1).txt` as the base and took the overlapping call entries from the shorter `entries.txt`. I also included 「見送り」 from the shorter file. I moved all six `f`-marked variants to first place, standardized the `@` and separators, and collapsed the duplicate 裏ドラ and 槓ドラ variants. Entries you deleted stayed out of the draft.

For 本場, I added eight individual entries using your exact readings and accent numbers:

| | Reading | Accent |
|---|---|---:|
| 1本場 | いっぽんば | 3 |
| 2本場 | にほんば | 2 |
| 3本場 | さんほんば | 3 |
| 4本場 | よんほんば | 3 |
| 5本場 | ごほんば | 2 |
| 6本場 | ろくほんば | 3 |
| 7本場 | ななほんば | 3 |
| 8本場 | はちほんば | 3 |

The draft stops at eight individual 本場 entries. The existing generic 「本場」 entry is still there.

</details>

<a name="turn-037"></a>

## 037　新旧の原稿を統合した際の誤り

**開発者**

> 直接更新した。ちょっとぼくの古いやつと新しいやつの扱いが適当だったから。

**Codex の回答要旨**　重複箇所で短い原稿を優先した判断が誤りだったと認めた。以後は依頼者が直接修正した版を基準にすると答えた。

<details>
<summary>Codex の返信原文（英語）</summary>

I assumed the shorter file should take precedence where the two overlapped. That was my mistake. I’ll use your direct update as the source of truth for future edits.

</details>

<a name="turn-038"></a>

## 038　アクセント付きの通し試聴

**開発者**

> 一旦流しで聞いてみようかな。これ合成できる？ アクセント付きで。

**Codex の回答要旨**　VOICEVOX Nemoで優先読みだけの音声と全候補の音声を合成した。初回の試聴には、後に旧版と判明する原稿と一〜八本場の指定を使った。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I made two continuous listening tracks with **VOICEVOX Nemo** using the accents in `entries (1).txt` and the eight 本場 readings you supplied.

- Preferred readings only · 4:13
- All variants · 6:12
- Timestamped cue sheet

The full reading of 三色同順 starts at **1:08** in the all-variants track. For `@0`, the engine places its accent marker at the final mora, approximating a flat reading with no drop inside the phrase.

</details>

<a name="turn-039"></a>

## 039　単独の「テンパイ」が平板に聞こえた理由

**開発者**

> テンパイが平板に聞こえるな。何かの癖かな。

**Codex の回答要旨**　初回の合成に使った原稿では単独のテンパイが「@0」、「全員テンパイ」の後半が「@1」だった。修正済みの原稿との差にはまだ気づいていなかった。

<details>
<summary>Codex の返信原文（英語）</summary>

That one is flat by design. The standalone 「テンパイ」 in `entries (1).txt` is marked `@0`, so the synthesis has no pitch drop inside the word. It isn’t a quirk of the voice.

Your 「全員テンパイ」 entry marks テンパイ as `@1`, which gives **テꜜンパイ**. That’s a useful comparison if you’re deciding which accent you want for the standalone call.

</details>

**編集注**　この試聴に使った原稿が古かったことが、次のやり取りで判明する。

<a name="turn-040"></a>

## 040　修正済みの「テンパイ」で再合成

**開発者**

> あ、さっき直接更新したといったのは、君が見せてくれたやつを更新したということね。見てみて。

**Codex の回答要旨**　依頼者が直した整形案には「テンパイ@1」とあり、初回に旧版を使ったことが分かった。両方の試聴音声を作り直し、冒頭7秒の位置で「テꜜンパイ」を確認できるようにした。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Your edited draft already says `テンパイ@1` (**テꜜンパイ**). I used the older Downloads copy for the first recording, which is why you heard it flat.

I regenerated both tracks from your edited draft. You can hear the corrected 「テンパイ」 at **0:07**.

- Preferred readings · 4:15
- All variants · 6:13
- Timestamped cue sheet

</details>

<a name="turn-041"></a>

## 041　修正稿の正式採用とゲームとの相互リンク

**開発者**

> じゃあ、ぼくが修正したほうの entries.txt を正式版にして、JSONとTSVも再生成してGitHubに反映して。で、本家のほうと相互リンクしといて。

**Codex の回答要旨**　修正済みの entries.txt を正式版とし、JSONとTSVを再生成して404項目、708通りを確認した。辞典と月影麻雀のREADMEから相互にリンクした。

<details>
<summary>Codex の返信原文（英語）</summary>

Your edited `entries.txt` is now the official source on GitHub. I copied it verbatim, regenerated the JSON and TSV, and verified that the exports contain **404 entries and 708 variants**, including **テꜜンパイ** and your individual readings for **1–8本場**. [entries.txt](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/entries.txt) · [JSON](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.json) · [TSV](https://github.com/hiroshi-manabe/riichi-voice-lexicon/blob/main/data/lexicon.tsv)

The lexicon and Tsukikage Mahjong now link to each other from their READMEs. [Lexicon](https://github.com/hiroshi-manabe/riichi-voice-lexicon) · [Tsukikage Mahjong](https://github.com/hiroshi-manabe/tsukikage-mahjong)

</details>

関連する変更　[`5478a80`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/5478a80349dbcbba0d8dcd2ea449726d27688302)

<a name="turn-042"></a>

## 042　役牌の内訳とダブ東の表示

**開発者**

> ところで、役牌系の読みをどうするかというのはひとつの選択なんだよね。「白」「東」と読む流儀もあるし、白発中をまとめたり、「場風」とか読んだりとか、いろいろなパターンが考えられる。読みの前に、本家のほうで、まずは表示を決めようか。他の麻雀ゲームを詳しく調べてみて。

**Codex の回答要旨**　ダブ東で「場風 東」「自風 東」が各1翻になることを実際の手で確認した。2翻の根拠が分かるよう、2行に分けた現行表示を維持する案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

For Tsukikage Mahjong, I’d keep **one row per scoring contribution** and show the actual tile in every row. That means **「役牌 白」「役牌 發」「役牌 中」** for dragons and **「場風 東」「自風 南」** for winds. For ダブ東, I’d show **「場風 東　1翻」 and 「自風 東　1翻」**. The two rows explain why one set of East tiles earns two han.

**What other games do**

| Game | What I could verify |
|---|---|
| **Tenhou** | Its official yaku statistics use tile-specific labels such as 「場風 東」「自風 東」「役牌 發」. Its replay format also uses separate IDs for seat winds, round winds, and each dragon. The rules guide groups them by category. [Official statistics](https://tenhou.net/sc/2026/06/prof.html) · [Replay format analysis](https://blog.kobalab.net/entry/20170720/1500479235) · [Official rules](https://tenhou.net/man/) |
| **Mahjong Soul** | The official FAQ and in-game yaku guide use the umbrella labels 「役牌：自風牌」「役牌：場風牌」「役牌：三元牌」. Replay evidence shows that wind labels omit the specific tile. The documented game data distinguish 「役牌白」「役牌發」「役牌中」 individually. The guide’s umbrella label and the individual scoring entries serve different purposes. [Official FAQ](https://mahjongsoul.com/faq/) · [In-game guide captures](https://nekomimi.ws/~nikukyu/jantama/jt_yakumain.html) · [Replay comparison](https://lions.blue/07761#toc5) · [Game data reference](https://wikiwiki.jp/majsoul-api/%E5%AE%9A%E6%95%B0%E4%B8%80%E8%A6%A7%E3%81%AB%E3%82%83) |
| **MJ卓** | Its official yaku list gives each dragon its own heading, 「役牌 白」「役牌 發」「役牌 中」, and uses the category headings 「自風牌」「場風牌」 for winds. Its published scoring example also uses 「役牌 中」. [Official yaku list](https://mjtaku.app/iphone-app/yaku-list.html) · [Published scoring example](https://www.nitter.gq/mjtakuapp/status/2128517262286184668) |
| **Sega NET Mahjong MJ** | Sega’s JanQ mode documents the short labels 「白」「發」「中」「東」. That mode fixes the round to East and has no seat wind, so its labels don’t tell us how normal MJ displays double winds. I couldn’t verify the standard four-player result labels from Sega’s public material. [Sega’s JanQ manual](https://pl.sega-mj.com/help/v8/Casino/JanQ) |

**What I’d use in Tsukikage**

- **Result list.** Keep 「役牌 白」 and 「役牌 發」 on separate 1翻 rows when both score. This also makes the breakdown of 小三元 easy to follow.
- **Double wind.** Keep the two 1翻 rows. 「ダブ東」 is a useful shorthand, but the breakdown is where the player should be able to see exactly why the hand scored two han.
- **Yaku guide.** Keep one umbrella entry 「役牌」 that explains dragons, seat wind, round wind, and how they add up.

I checked the current engine with a double-East hand. It already returns 「場風 東」 and 「自風 東」 as separate 1翻 entries, and the result screen already displays the individual dragon names. **My recommendation is to keep the current result labels.** I left the game and voice lexicon unchanged.

</details>

<a name="turn-043"></a>

## 043　役牌と連風牌の読み上げ方の比較

**開発者**

> じゃあ表示は今のままでいいね。次は読み上げだけど、白・發・中や場風・自風、ダブ東のときに他のゲームが実際にどう発声してるか調べてみて。

**Codex の回答要旨**　雀魂に「ダブトン」の専用音声があることを確認したが、再生順は確認できなかった。月影麻雀では1回だけ読み、場風と自風の2行を同時に光らせる案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

**Mahjong Soul is the clearest precedent for tile-name narration.** Its recorded yaku clips use **ハク・ハツ・チュン** for dragons and **トン・ナン・シャー・ペー** for winds. The same wind-name clip serves for seat wind and round wind. There’s a dedicated **ダブトン** clip. A player reference reports that the double-wind clip is assigned to the round-wind entry, but I couldn’t verify the exact playback order or whether the ordinary トン clip also plays in a double-East result. I checked the shipped clips against the Japanese voice archive. One character-specific variation is that 一姫 says **ニャン** for South, while 二階堂美樹 and the other characters I checked use **ナン**. [二階堂美樹’s playable clips](https://vg-mjg.github.io/MajsoulData/jp/characters/200002/) · [一姫’s playable clips](https://vg-mjg.github.io/MajsoulData/jp/characters/200001/) · [Double-wind behavior](https://wikiwiki.jp/nya/用語集#ダブ東ダブ南ダブ西ダブ北)

| Game | What the narration evidence shows |
|---|---|
| **Mahjong Fight Girl** | Player reports describe **ハク・ハツ・チュン** individually, but **バカゼハイ・ジカゼハイ** for winds. For double East, the two wind roles are reportedly read separately. I couldn’t independently verify those clips. [Dragon and wind narration](https://note.com/gun_thousand/n/nc63d7990158f) · [Double-wind example](https://note.com/shinzoabe1919/n/n9994cd8db1ff) |
| **Sega NET Mahjong MJ** | A community reference reports that the narrator uses **ヤクハイ** even when the result displays a tile name or 「ダブ東」. Sega confirms that 役姫 can take over the reading, so I’d treat the generic reading as a report about the standard narration. I couldn’t verify the number of repeats when several yakuhai score. [Reported wording](https://w.atwiki.jp/mfgkonami/pages/39.html) · [Sega’s narration guide](https://pl.sega-mj.com/help/v8/free/yakuhime_01) |

For **Tsukikage**, I’d use **ハク・ハツ・チュン** and the individual wind names for ordinary yakuhai. For double East, I’d say **ダブトン once** and highlight both existing 1翻 rows together. The voice can stay short because the screen already explains which wind roles scored. I left the game and lexicon unchanged.

</details>

<a name="turn-044"></a>

## 044　連風牌の発声と表示を同期

**開発者**

> じゃあ、その方針で本家に反映して。表示は今のままで、白・發・中はハク・ハツ・チュン、風牌はトン・ナン・シャー・ペー。ダブ東はダブトンと一度だけ読んで、場風と自風の2行を同時に光らせて。ダブ南とかも同じ扱いで。他のやつも合わせて、最新のアクセントで合成し直して。

**Codex の回答要旨**　三元牌と風牌は牌名で読み、東南西北の連風牌は1回の発声で2行を同時に強調するよう変更した。最新のアクセントで和了時の98件と打ち手の32件を再合成し、公開した。

<details>
<summary>Codex の返信原文（英語）</summary>

The narration update is live in [Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/).

- 白・發・中 are read as **ハク・ハツ・チュン**. Single winds are read as **トン・ナン・シャー・ペー**.
- Double East is read once as **ダブトン**, while 「場風 東」 and 「自風 東」 light up together. Double South, West, and North work the same way. The result labels and individual 1翻 values are unchanged.
- I regenerated **98 scoring clips and 32 player-call clips**, including the draw declarations, using your latest readings and accents. [Lexicon revision used](https://github.com/hiroshi-manabe/riichi-voice-lexicon/tree/8614683)

All release checks passed. I also replayed a double-East win on the published game at phone width and verified that both rows lit together and only one narration cue played.

</details>

[連風牌の表示と発声の対応](../research/yaku-voices.md)

関連する変更　[`d9c2452`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/d9c245201f92ffe313b11650db2cc146b8bd0d60)

---

[← 前章](004-lexicon.md)　·　[会話の目次](README.md)　·　[次章 →](006-table-layout.md)
