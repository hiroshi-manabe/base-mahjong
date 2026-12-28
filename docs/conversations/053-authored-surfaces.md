# 第53章　牌の表裏、画像で作る操作部と会話の書体

2026年12月24日（日本時間）　·　[← 前章](052-render-and-results.md)　·　[会話の目次](README.md)　·　[次章 →](054-story-and-match.md)

作品の作者が、文字も含めたボタンの外見を一枚の画像として用意する場合を試した。名前やセリフには書体を指定し、操作には見た目と別に読み上げ用の名前を残す。設定の絵が状態の変化に追従するかも確認した。

関連資料　[卓上の表示](../game-table-display.md)・[画像と文字によるUI](../game-ui.md)・[作品別の材質](../../tests/game-materials.test.js)・[書体の検証](../../tests/ui-fonts.mjs)

<a name="turn-379"></a>

## 379　牌の地模様、牌柄、背面を別々に指定する案

**開発者**

> ところで、牌の表・裏をそれぞれ別のテクスチャにすることはサポートされてる？

**Codex の回答要旨**　表と裏の色は別にできるが、画像は個別に指定できず、牌柄も共通だった。レベル1で表面の地模様、赤五を含む37種類の牌柄、背面の模様、表裏の光沢を分けて指定する案を示した。視点ごとの画像を用意せずに済むよう照明や投影は描画側で計算する。

<details>
<summary>Codex の返信原文（英語）</summary>

**Separate colors are supported, but separate image textures are not yet supported.**

| Feature | Current support |
|---|---|
| Face material color | Yes, in the physical renderer |
| Back color | Yes, per game and theme |
| Face markings | Shared SVG artwork |
| Custom face texture | No |
| Custom back texture | No |
| Gloss and edge rounding | Configurable in the physical renderer |

The current renderer already treats the face and back as separate materials internally, so extending it is feasible.

I would make this a **Level 1 feature**, allowing authors to specify independently:

- Face material texture, such as ivory or marble
- Tile markings, including an alternative set of 37 designs
- Back texture, such as bamboo grain, a geometric pattern or a game emblem
- Face and back gloss

The renderer would continue to calculate lighting, reflections, rounded edges and perspective. This would let authors customize the tiles without having to prepare images for every viewing angle.

</details>

<a name="turn-380"></a>

## 380　牌の表裏の模様と光沢を作品やテーマごとに変える

**開発者**

> そうだね。それをやらないと多くのゲームを忠実に再現することは難しいと思う。じゃあ、お願い。

**Codex の回答要旨**　レベル1で表裏の画像と光沢、全37種類の牌柄を指定し、作品の設定をテーマごとに上書きできるようにした。碧岸の「真珠」と雷閃の「稲妻」で試した。遠近表示では画像の上に照明を計算し、従来方式では既存の陰影で光沢を近似する。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented separate tile textures as **Level 1 customization**, without requiring JavaScript.

- Independent front and back textures
- Replaceable markings for all 37 tile designs, including red fives
- Independent front and back gloss
- Per-game defaults and per-theme overrides

###### Local previews

| Example | Customization |
|---|---|
| 碧岸麻雀 — 真珠 | Pearlescent faces, patterned backs and custom markings |
| 雷閃麻雀 — 稲妻 | Frosted faces and lightning-patterned backs |

Use the theme dropdown to compare the same hand.

The perspective renderer calculates lighting over the textures. The classic renderer approximates gloss using its existing shading.

All 356 unit tests passed. Texture tests also passed in Chromium, WebKit and Firefox. Documentation is updated.

Base and Tsukikage retain their existing appearance. Everything remains local and unpublished.

</details>

<a name="turn-381"></a>

## 381　操作部を画像で組み、会話には書体を指定する案

**開発者**

> ところで、ゲーム内から完全に「テキスト」を排除することは可能かな。それは制作者によっては重要だと思う。

**開発者**

> そうそう、UIからね。もちろん、メッセージとかはテキストで。その場合も、外部フォントを利用できたりしたほうがいいけど。

**Codex の回答要旨**　固定のラベルには画像を使い、点数などの変動値は数字や記号の画像から組み立てる。会話や説明には外部の書体も使えるようにする。読み上げ用のラベルとキー操作を保ち、複数ロンや責任払いなどでも文字表示が残る箇所を検出する仕組みを提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. I think **a completely graphical UI, with actual text reserved for messages and other variable-length content**, is a worthwhile Level 1 capability.

The current framework supports this partially. I would extend it as follows.

| Element | Proposed rendering |
|---|---|
| Titles, menus, buttons | Individual images or complete artwork |
| Riichi, calls, yaku, score categories | Images, largely supported already |
| Scores, remaining tiles, point transfers | Custom digit and symbol sprites |
| Winds, round names, counters | Images or composed sprites |
| Settings and navigation | Custom graphical controls |
| Character dialogue, descriptions, help | Text with custom fonts |
| Player names | Custom fonts or predefined nameplate images |

###### Custom fonts

Each game should be able to supply its own WOFF2 fonts and assign them independently to dialogue, names, descriptions, and other text. I would support locally bundled fonts and optionally remote web fonts, with fallback fonts for unavailable glyphs.

###### Framework design

I would introduce a shared rendering mechanism that lets authors choose between three representations for each UI element:

- **Text** — using an assigned font.
- **Artwork** — using a supplied image.
- **Sprite composition** — assembling variable values from individual glyph images.

The underlying controls would retain their accessible labels, keyboard navigation, and interaction logic.

One important addition would be an **artwork coverage checker**. Authors could run it to identify every UI element that still relies on default text, including uncommon situations such as multiple ron, liability payments, and unusual draws.

That would make a fully graphical presentation a verifiable design goal rather than something authors have to discover through exhaustive playtesting.

I would consider all of this Level 1 functionality. Level 2 would remain available for bespoke animation and rendering behavior.

</details>

<a name="turn-382"></a>

## 382　両作の21場面で画面に残る文字を調べる

**開発者**

> じゃあ、その方針でフレームワークを拡張して、碧岸と雷閃で実際にどこまでUIからテキストを排除できるかやってみて。今回はまだ公開しないでいい。

**Codex の回答要旨**　ラベル画像、得点や名前を組み立てる文字画像、外部フォントをレベル1で指定できるようにした。検査対象の文字表示は碧岸947件、雷閃984件からともに0件になった。会話や説明、標準の選択メニュー、読み上げ用のラベルなどは残した。低い画素密度では小さな文字画像がややぼやける。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented locally. **Level 1 alone can now replace virtually all visible UI text with artwork.**

###### Before and after

- 碧岸 — Match setup
- 雷閃 — Winning screen

The viewer includes all 21 scenes for both games and both customization levels.

###### Audit results

| Game | Original UI text occurrences | Remaining |
|---|---:|---:|
| 碧岸 | 947 | 0 |
| 雷閃 | 984 | 0 |

The framework now supports individual label images, graphical character sheets for dynamic scores and names, and custom WOFF/WOFF2 fonts, including externally hosted fonts.

Dialogue and explanatory prose remain text. Native dropdown menus, accessibility labels, and fallback text are intentionally preserved.

Some small graphical lettering still looks slightly softer than native typography, especially at low pixel densities.

All 361 unit tests passed, along with browser checks in Chromium, WebKit, and Firefox. The [implementation guide](../game-ui.md) and [coverage report](../ui-coverage.md) are updated.

**Nothing has been published.**

</details>

<a name="turn-383"></a>

## 383　設定や音量などのアイコンも作品別にする提案

**開発者**

> 設定とかのアイコンについてはどうかな。

**Codex の回答要旨**　両作で共通の22種類のSVGアイコンは、まだレベル1では変えられなかった。単色とカラー、通常時や押下時などの状態別の画像、背景を含むボタン全体の絵を設定できるようにし、指定がないときは標準のアイコンを使う案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

The icons are already graphical, but **they aren't customizable at Level 1 yet.**

Both 碧岸 and 雷閃 currently share 22 SVG icons from Lucide, including settings, sound, fullscreen, statistics, and navigation. They are defined in [src/icons.js](../../src/icons.js).

I’d extend Level 1 with an optional `ui.icons` setting.

```json
{
  "icons": {
    "settings": "./icons/settings.svg",
    "soundOn": "./icons/sound-on.png",
    "soundOff": "./icons/sound-off.png",
    "close": "./icons/close.svg"
  }
}
```

I would also support:

- Full-color images and monochrome icons that inherit UI colors.
- Normal, pressed, selected, and disabled states.
- Complete button artwork, including the background and decoration.
- Automatic fallback to the standard icons.

For 碧岸, I’d try understated, thin-lined icons. For 雷閃, bold, angular, full-color icons.

This is a genuine gap in the current customization framework. It belongs in Level 1.

</details>

<a name="turn-384"></a>

## 384　22種類のアイコンを操作状態ごとに差し替える

**開発者**

> じゃあ、それもお願い。

**Codex の回答要旨**　碧岸には控えめな単色、雷閃には角張ったカラーのアイコンを用意した。レベル1で通常、押下、選択、無効の各状態やボタン全体の絵を指定でき、未指定なら標準の絵を使う。両作の84画面で表示された延べ310か所を確認した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented Level 1 icon customization in both games.

〔Icon comparison〕

- **碧岸** uses understated monochrome icons.
- **雷閃** uses angular, full-color icons.
- All 22 icon types support replacement, including normal, pressed, selected, and disabled states.
- Complete button artwork and automatic fallback are supported.

Interactive icon gallery · Before-and-after comparison

All 310 visible icon placements across 84 screens passed inspection. All 362 unit tests passed, along with browser tests in Chromium, WebKit, and Firefox.

Updated the documentation. Everything remains local and unpublished.

</details>

---

[← 前章](052-render-and-results.md)　·　[会話の目次](README.md)　·　[次章 →](054-story-and-match.md)
