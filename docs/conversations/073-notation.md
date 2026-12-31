# 第73章　対局者のセリフと、作品ごとの用字と役名

2026年12月30日（日本時間）　·　[← 前章](072-dialogue-scenes.md)　·　[会話の目次](README.md)　·　[次章 →](074-character-voices.md)

ドラポンなどに対するセリフの実装に続いて、作品の作者が対局画面や役一覧の用字をどこまで指定するかを検討した。語の中にある字を変える指定と、役の名前そのものを変える指定を分けた。

関連資料　[対局者のセリフ](../mahjong-game-design.md#対局者のセリフ)・[用字と役名](../game-notation.md)・[表示と読み上げ](../mahjong-game-design.md#役名の表示と読み上げ)

<a name="turn-492"></a>

## 492　ドラポンや槓を区別して二作品に反映する

**開発者**

> じゃあ、その方針で、ベースと月影の両方に実装して。今回の4つも不変条件に加えて、テストもお願い。月影は音声も含めて、公開までお願い。

**Codex の回答要旨**

ベースと月影の両方で、ドラポン、槓の種類、追いかけ立直など20場面を区別した。他家の鳴きが確定した場合は打牌への反応より鳴いた側を優先する。月影には新たに208件の音声を加えた。[実装](https://github.com/hiroshi-manabe/base-mahjong/commit/8b9970a)・[台詞の照合](https://github.com/hiroshi-manabe/base-mahjong/commit/efab3de)

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published in both [Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/?game=base) and [Tsukikage](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage).

Both games now support **20 dialogue situations**, including dora pon, all three kan types, competing riichi, newly revealed kan dora, and repeated North extraction.

- **Base** has 972 dialogue lines.
- **Tsukikage** has 688 voiced dialogue lines, including 208 new ones.

Post-riichi dora discards receive occasional reactions at a 25% probability. Claims take priority over discard commentary.

The four [dialogue invariants](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/mahjong-game-design.md#対局者のセリフ) are documented and covered by regression tests.

**Verification passed.** All 820 unit tests and all seven Pages build jobs succeeded. I also verified both live games and all 16 deployed voice tracks.

[Release and test results](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/52678802177)

</details>

<a name="turn-493"></a>

## 493　翻と飜、么と幺を選べるようにする案

**開発者**

> そういえば、細かいけど、「翻」と「飜」、「么」と「幺」を選べるようにしてもいいかもしれないな。今回は作業しないでいい。

**Codex の回答要旨**

二組の字をそれぞれ選べる案。役一覧、説明文、和了明細で表記をそろえ、得点計算や発声は維持する。この時点ではプレイヤーの設定にする案もあった。

<details>
<summary>Codex の返信原文（英語）</summary>

I think that would fit Base Mahjong’s role as a reference implementation.

I’d support two independent display preferences.

| Preference | Default | Alternative |
|---|---|---|
| Han notation | 翻 | 飜 |
| Yao notation | 么 | 幺 |

These could be Level 1 settings defined by each game, with optional player-facing controls.

The conversion should apply consistently to results, yaku lists, rule explanations, and hand descriptions. Internal identifiers, scoring logic, and pronunciation would remain unchanged.

I’d also keep these settings separate from visual themes, since they’re editorial preferences that a game author may want to maintain across all themes.

</details>

<a name="turn-494"></a>

## 494　作品の作者が用字を決める

**開発者**

> 環境設定ではなく作者が好みで選ぶ感じがいいかもしれないな。たぶんプレイヤーはそこまで考えないはず。

**Codex の回答要旨**

作品のレベル1の指定に絞る。テーマを切り替えても同じ用字を使い、ベースと月影の標準は維持する。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. This feels like an editorial decision for the game author.

I’d make it a Level 1 configuration in each game's definition.

```json
"notation": {
  "han": "翻",
  "yao": "么"
}
```

- Authors can choose either variant independently.
- Base and Tsukikage retain their current notation.
- The choice applies across all visual themes within a game.
- No additional player-facing settings.

This also leaves room for future author-controlled terminology preferences, such as 立直 versus リーチ.

</details>

<a name="turn-495"></a>

## 495　役ごとに略称を指定する

**開発者**

> そういえばそうだね。その他に、チャンタはチャンタと表示するみたいな（あまり一般的でない）好みもあるかもしれない。

**Codex の回答要旨**

「混全帯么九」を「チャンタ」と書くなど、作品ごとに役名の一部を指定する案。指定のない役は標準の表記を使い、読みと識別子は分けて扱う。

<details>
<summary>Codex の返信原文（英語）</summary>

Exactly. I’d generalize this into an **author-defined terminology system** at Level 1.

```json
"notation": {
  "han": "翻",
  "yao": "么",
  "yaku": {
    "chanta": "チャンタ",
    "ittsuu": "一通",
    "tanyao": "タンヤオ",
    "riichi": "リーチ"
  }
}
```

Authors could override individual yaku names while retaining the defaults for everything else.

Other potential customization targets include:

| Default | Alternative |
|---|---|
| 混一色 | ホンイツ |
| 清一色 | チンイツ |
| 七対子 | チートイツ |
| 場風 東 | 場風牌 東 |
| 和了 | アガリ |
| 流局 | 荒牌流局 |
| 聴牌 | テンパイ |

I'd keep display names, pronunciation, and internal identifiers independent. This would also provide a useful foundation for future localization without committing to full multilingual support yet.

</details>

<a name="turn-496"></a>

## 496　語中の字をそろえてから役名を適用する

**開発者**

> その場合でも、単漢字はちょっと別の扱いになるね。単語の中に出てきたりするし。適用順は単漢字→役名等かな。

**Codex の回答要旨**

標準文中の字をそろえた後、作者が明記した表記をそのまま使う。セリフ、人物名、物語は自動置換の対象から外す。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, I’d use that order.

1. **Character-level substitutions** — applied throughout the framework’s default terminology.
2. **Term-level overrides** — applied using stable internal identifiers, with the author's exact wording taking precedence.

For example, given:

```json
"notation": {
  "characters": {
    "翻": "飜",
    "么": "幺"
  },
  "yaku": {
    "chanta": "チャンタ"
  }
}
```

The results would be:

| Default | Displayed |
|---|---|
| 3翻 | 3飜 |
| 断么九 | 断幺九 |
| 混全帯么九 | チャンタ |
| 純全帯么九 | 純全帯幺九 |
| 么九牌 | 幺九牌 |

I'd also exclude author-supplied dialogue, character names, and story text from automatic substitutions. Authors already have complete control over those.

</details>

編集注　494・495の `han` と `yao` は検討中の案。実装では496の `notation.characters` にまとめ、役名は `notation.yaku`、和了などの用語は `notation.terms` で指定する。ベースと月影は指定を省略している。

---

[← 前章](072-dialogue-scenes.md)　·　[会話の目次](README.md)　·　[次章 →](074-character-voices.md)
