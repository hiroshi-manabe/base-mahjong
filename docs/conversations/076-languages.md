# 第76章　作品ごとに対応言語を選び、字幕と音声を別々に指定する

2027年1月1日（日本時間）　·　[← 前章](075-call-selection.md)　·　[会話の目次](README.md)

作品の作者が対応言語を決める場合に、麻雀用語や操作画面の訳をどこまで共通にできるかを検討した。人物のセリフや録音がそろわない言語を加えるときの扱いも話し合った。

関連資料　[作品ごとの多言語対応](../game-languages.md)・[役名と用字の指定](../game-notation.md)・[ベースの設定](../../src/games/base/game.json)・[月影の設定](../../src/games/tsukikage/game.json)・[言語設定の試験](../../tests/languages.test.js)

<a name="turn-507"></a>

## 507　共通の翻訳を使う言語と作者が翻訳を用意する言語

**開発者**

> ベース麻雀システムの多言語対応をそろそろ検討しようと思う。開発者は対応言語を選べる、システム側では主要言語の用語等のリソースを用意しておく、それに入らない言語もユーザーが用意したら追加できる、みたいな感じかな。

**Codex の回答要旨**

日本語、英語、中国語の簡体字と繁体字、韓国語を最初の候補とした。操作画面や役名の訳は共通で用意し、作品側で訳を変更したり、別の言語の訳を一式追加したりできるようにする案を示した。ドラの集計や音声の選択には日本語の文字列を使っている箇所があり、表示を翻訳しても対局や牌譜の再生結果が変わらないようにする必要がある。

<details>
<summary>Codex の返信原文（英語）</summary>

I think this is a natural next step for Base Mahjong as a reference implementation and game development framework.

I'd propose **framework-provided language packs, with each game author controlling which languages to support and how to customize them.**

### 1. Framework-provided languages

I would initially target these five.

| Language | Locale | Priority |
|---|---|---|
| Japanese | `ja` | Original |
| English | `en` | First |
| Simplified Chinese | `zh-Hans` | Second |
| Traditional Chinese | `zh-Hant` | Second |
| Korean | `ko` | Second |

Other languages could be added through exactly the same mechanism, without modifying the framework.

### 2. Division of responsibility

| Content | Framework | Game author |
|---|---|---|
| Mahjong terminology and yaku | Default translations | Overrides |
| Buttons, menus and settings | Default translations | Overrides |
| Rules and instructions | Default translations | Additional explanations |
| Statistics, replays and practice | Default translations | Overrides |
| Character names and profiles | | Translations |
| Dialogue and stories | | Translations |
| Images containing text | Text fallback | Localized artwork |
| Voice recordings | Playback mechanism | Language-specific recordings |
| Fonts | System defaults | Custom fonts |

A simple game without characters or stories could become multilingual almost entirely through configuration.

### 3. Level 1 configuration

For example, a game could declare the following in `game.json`.

```json
{
  "languages": {
    "default": "ja",
    "supported": {
      "ja": {},
      "en": {
        "content": "./locales/en.json"
      },
      "fr": {
        "pack": "./locales/fr-framework.json",
        "content": "./locales/fr.json"
      }
    }
  }
}
```

Here, French is supplied entirely by the author. English uses the framework's built-in resources alongside the game's translations.

Level 2 extensions would have access to the same translation and formatting functions.

### 4. Mahjong-specific considerations

One particularly interesting aspect is that **language and terminology preferences are independent**.

For example, an English-language game could reasonably use any of these conventions.

| Japanese | Romanized | Descriptive English |
|---|---|---|
| 立直 | Riichi | Ready |
| 平和 | Pinfu | All Sequences |
| 断么九 | Tanyao | All Simples |
| 混全帯么九 | Chanta | Half Outside Hand |
| 一気通貫 | Ittsuu | Pure Straight |

I'd support both conventions through author-level overrides. This naturally extends the existing [notation system](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/game-notation.md).

I'd also provide separate short and long labels. A button, a result screen and a yaku explanation have very different space requirements.

### 5. Language, voice and keyboard

These should remain independently configurable.

For example, Tsukikage could offer English menus, English subtitles, Japanese character voices and native keyboard input. Authors could subsequently add English recordings without changing the translation system.

The player would choose among the languages enabled by the author. The initial selection could follow the browser language, with the author's default as fallback.

### 6. Current implementation concerns

I inspected the existing code. There are several things to address before translating.

- Some statistics and replay logic identifies dora through the Japanese suffix `ドラ`.
- Some voice recordings are selected by matching the displayed dialogue.
- Some image-based buttons are selected by matching Japanese text.
- Round names, scores and dates are assembled using Japanese-specific formatting.

These should be separated from their translated representations.

I'd establish a new invariant that **changing the display language must never affect game mechanics, CPU decisions, available actions, scoring, saved games, replay results or character progression.**

### 7. Recommended implementation order

1. Establish language packs, stable identifiers and translation validation.
2. Extract Japanese framework resources while preserving the current appearance.
3. Implement English throughout the framework and Base Mahjong.
4. Localize Tsukikage, retaining its Japanese voices initially.
5. Add Simplified Chinese, Traditional Chinese and Korean.
6. Have an independent author implement another language using only the public documentation.

I'd also include automated checks for missing translations, incorrect placeholders, untranslated interface elements and text overflow on narrow screens.

The most important design goal is that **a third party should be able to add a completely new language at Level 1**, including the framework's own interface, without maintaining a fork of Base Mahjong.

No implementation changes yet.

</details>

<a name="turn-508"></a>

## 508　人物の声がない言語で、どの発声を残すか

**開発者**

> 対話とか音声とかは準備するのが面倒なところだから、持っていない言語では、しゃべらない・この言語ではこの言語で代わりにするみたいなのを設定できたほうがいいかもしれないな。

**Codex の回答要旨**

英語の字幕と日本語の音声を組み合わせる例と、雑談を止めてリーチやロンなどの発声だけを日本語で残す例を示した。字幕、人物の声、宣言、物語について、それぞれ代わりに使う言語と順序を指定できるようにする。録音がない場合は再生を待たずに対局を進める。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. I'd make **language fallback policies configurable at Level 1**, independently for each category of content.

For example, Tsukikage might use the following configuration.

```json
{
  "languages": {
    "default": "ja",
    "supported": {
      "ja": {},
      "en": {
        "dialogue": "en",
        "dialogueVoice": "ja",
        "announcements": "ja",
        "story": "en"
      },
      "fr": {
        "dialogue": false,
        "dialogueVoice": false,
        "announcements": "ja",
        "story": "en"
      }
    }
  }
}
```

This would produce the following behavior.

| Content | Japanese | English | French |
|---|---|---|---|
| System UI | Japanese | English | French |
| Character dialogue | Japanese | English | Disabled |
| Character voices | Japanese | Japanese | Disabled |
| Formal calls (Ron, Pon, etc.) | Japanese | Japanese | Japanese |
| Story | Japanese | English | English |

I would distinguish at least these categories.

- **System UI** — Framework translations, including rules and statistics.
- **Character profiles** — Names, biographies and descriptions.
- **Dialogue** — Optional conversational subtitles.
- **Dialogue voices** — Recordings corresponding to those subtitles.
- **Formal announcements** — Riichi, Ron, yaku, points, etc.
- **Story** — Narrative text and choices.
- **Artwork** — Images containing language-specific text.

For story modes, authors should also be able to hide the entire mode in unsupported languages.

I'd support ordered fallback lists as well. For example, a Traditional Chinese version could use `"dialogue": ["zh-Hant", "zh-Hans", false]`.

This would substantially lower the cost of adding languages. An author could release a game in five languages while preparing character dialogue and recordings in only one, then gradually expand coverage.

One important invariant would be that **optional dialogue and voice availability must never affect game progression or timing requirements**. A missing recording should never cause an unnecessary pause or prevent the game from advancing.

</details>

編集注　返信中の設定例は検討時の案で、言語の選び方に関係する部分を示している。実際にフランス語を追加するときは、507の例のように共通表示の訳も用意する。[字幕と音声の選び方](../game-languages.md#字幕と音声の選び方)に設定をまとめた。

---

[← 前章](075-call-selection.md)　·　[会話の目次](README.md)
