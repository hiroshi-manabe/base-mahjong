# 第57章　プレイヤーの名前、専用アバターと対戦相手

2026年12月26日（日本時間）　·　[← 前章](056-gallery-and-story.md)　·　[会話の目次](README.md)　·　[次章 →](058-sanma-engine.md)

自分の外見に選んだ雀士と同卓できるか。対戦相手には意味がある打ち筋の説明も、自分で牌を選ぶ席に表示すると意味が変わる。名前の保存先、文字盤と直接入力、自分専用の外見を作品ごとに決められるようにした。

関連資料　[人物の定義](../game-profiles.md)・[以前の名前の検討](038-dialogue-and-orientation.md#turn-274)・[名前入力の試験](../../tests/player-name.mjs)・[本編とデモの公開時の変更](https://github.com/hiroshi-manabe/base-mahjong/commit/9bacea0)

<a name="turn-404"></a>

## 404　フリー対局と物語での自分の名前を確かめる

**開発者**

> そうそう、プレイヤーの名前変更って対応してたっけ。

**Codex の回答要旨**　フリー対局で雀士を選んでも、物語で01を操作しても、対局中の名前は「あなた」に固定されていた。雀士の選択とは別に任意の名前を端末に保存する案を改めて示した。

<details>
<summary>Codex の返信原文（英語）</summary>

No, player name customization is currently unsupported.

We [discussed it previously](038-dialogue-and-orientation.md#turn-274), but never implemented it.

- **Free play:** You can choose your character, but your displayed name is always 「あなた」.
- **Story mode:** You play as 01, with 「あなた」 displayed during matches.

I’d still recommend an optional player name independent of character selection, defaulting to 「あなた」 and saved locally.

</details>

<a name="turn-405"></a>

## 405　プレイヤー名を作品ごとに設定する

**開発者**

> じゃあ、対応お願い。

**Codex の回答要旨**　環境設定またはフリー対局の自分の席から8文字までの名前を指定でき、空欄で「あなた」に戻せるようにした。名前は雀士の選択とは別に作品ごとに保存し、開始済みの対局と過去の記録には元の名前を残した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented player name customization in both Base and Tsukikage.

- Edit through **環境設定 → プレイヤー名** or **フリー対局 → 自分の席 → 名前変更**.
- Up to eight characters. Leave blank to restore 「あなた」.
- Names are saved separately for each game, independently of character selection.
- Existing matches and historical records retain their original names.

Name editor preview · In-game preview

All 479 unit tests passed, along with browser checks in Chromium, Firefox and WebKit.

Try the local build. I’ve kept this unpublished alongside the pending story and gallery changes.

</details>

<a name="turn-406"></a>

## 406　自分と同じ雀士を対戦相手にできるか

**開発者**

> 自分のキャラはアバターであって、同じキャラとも対戦できる、という感じになってたっけ。

**Codex の回答要旨**　ベースと月影では4人を別々にするため、着席済みの雀士を選ぶと席が入れ替わり、抽選でも自分の雀士が除かれていた。自分はアバターとして扱い、CPUの3人だけを重複させない案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Not currently. Both Base and Tsukikage require four distinct characters.

- **Manual selection:** Choosing an already seated character swaps their seats.
- **Random selection:** Your character is excluded from the opponent pool.

I think treating your character as an avatar makes more sense. You could play against the same character, while the three CPU opponents would remain distinct. Your display name would distinguish you from the CPU counterpart.

This would also make it possible to experience every character’s playing style without changing your own avatar.

</details>

<a name="turn-407"></a>

## 407　アバターから打ち筋を外して同じ雀士と対戦する

**開発者**

> じゃあ、その方針でお願い。自分を代表するアバターには何型とかないようにして。

**Codex の回答要旨**　ベースと月影で、自分のアバターは外見、声、演出だけを決め、打ち筋や傾向図を持たないようにした。同じ雀士を手動でも抽選でも相手にでき、CPUの3人は互いに異なる雀士で、それぞれの打ち筋を保つ。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented in both Base and Tsukikage.

- Your avatar determines your appearance, voice and animations. It has no playing style or tendency chart.
- You can face the same character as your avatar, through manual or random selection.
- The three CPU opponents remain distinct and retain their individual playing styles.

Base preview · Tsukikage preview

All 484 unit tests passed, along with browser checks in Chromium, Firefox and WebKit. Documentation has been updated.

Try the local build. These changes remain unpublished.

</details>

<a name="turn-408"></a>

## 408　文字盤で名前を選ぶ方式と直接入力を比べる

**開発者**

> あと、プレイヤー名の入力は、あえてテキスト入力欄を使わず、ソフトウェアキーボードで文字選択をさせたいかもしれない。既存のゲームではどうかな。もちろん、制約によってそうなっているケースもあるだろうけど、調べてみて。

**Codex の回答要旨**　旧作には文字盤の例があり、ゲームAの登録画面では8文字までの入力欄を確認した。近年のスマートフォン麻雀で文字盤が一般的かは不明とした。ベースと月影には文字盤を先に出し、漢字などを直接入力できる併用方式を勧めた。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think an **in-game character selection keyboard is a good fit for Base Mahjong**, particularly given the project's direction as a customizable game framework.

##### How existing games handle it

| Game | Name entry method |
|---|---|
| [Game Q (PC Engine) (p. 9)](../research/sources.md#s394) | On-screen character selection. Switches between katakana, Latin letters and hiragana. Six characters maximum. |
| [Game BU (SFC) (p. 8)](../research/sources.md#s702) | Similar character grid, with dedicated correction and completion controls. |
| [Game C (fourth arcade edition)](../research/sources.md#s395) | Arcade cabinets support kana and alphanumeric names. Game C (online services) additionally supports kanji and symbols. |
| [Game A (Web)](../research/sources.md#s396) | Standard text field with an eight-character limit. I verified the registration screen directly. |
| [Game B (p. 10)](../research/sources.md#s007) | The official guide shows a name field and confirmation button. I couldn't verify the keyboard that appears when tapped. |
| [Game BV (p. 7)](../research/sources.md#s703) | Touch-operated character grid with hiragana, katakana, alphabet and numeric/symbol tabs. |
| [Game BW](../research/sources.md#s704) | Six-character kana names. The traditional character selection interface is documented in the [community encyclopedia](../research/sources.md#s705). |

Game BW is particularly interesting. It supports [physical keyboard input for chat](../research/sources.md#s706), yet retains character-by-character selection for naming. This suggests that the traditional interface can remain a deliberate design choice even when hardware constraints have disappeared.

I found insufficient evidence to call custom keyboards common among modern smartphone mahjong games.

##### Advantages for Base Mahjong

- **Visual consistency.** The naming screen can share the artwork, typography and sound effects of each game.
- **Full control over layout.** The system keyboard won't unexpectedly cover the screen or complicate our simulated landscape mode.
- **Predictable typography.** Authors can guarantee that every selectable character exists in their custom font or graphical character set.
- **Gamepad compatibility.** The same interface can accommodate touch, mouse and directional controls.
- **Character creation experience.** Naming feels like part of entering the game.

The main disadvantage is Japanese kanji input. Reproducing a complete Japanese IME would be disproportionate to the task. A restricted character set would also be unfortunate for players who want names such as 雀鬼 or 月影.

##### My recommendation

I would support three configurations at Level 1.

| Mode | Behavior |
|---|---|
| `native` | Existing text input |
| `grid` | Exclusively in-game character selection |
| `hybrid` | In-game character selection with an optional direct-input button |

For both Base and 月影, I would initially choose **hybrid**, with the character grid as the default.

The naming screen could look something like this.

```text
          プレイヤー名

       [肖像]  ま は る ＿ ＿ ＿ ＿ ＿

    ひらがな   カタカナ   ABC   123   漢字

    あ か さ た な は ま や ら わ
    い き し ち に ひ み    り を
    う く す つ ぬ ふ む ゆ る ん
    え け せ て ね へ め    れ
    お こ そ と の ほ も よ ろ ー

       ゛    ゜   小文字   一字消す

    キーボード入力     戻る     決定
```

I'd also consider a curated kanji page containing characters useful for mahjong nicknames, such as 龍、虎、雀、神、王、天、月、影、風、雷. Each game could supply its own selection.

For narrow portrait screens, we would need to investigate whether a full gojūon grid remains comfortable enough to tap, especially on the iPhone SE.

The important architectural point is that authors should be able to eliminate native text entry completely if they want to. That would complement the framework's existing support for image-based interfaces.

No implementation changes made yet.

</details>

<a name="turn-409"></a>

## 409　画面の言語と名前入力の文字配列を分ける

**開発者**

> そうだね。あと、今はないけど、一応将来の国際化対応も見据えておきたい気はするな。今回は作業しないでいい。

**Codex の回答要旨**　英語の画面でも日本語の名前を付けられるよう、表示言語、文字配列、フォント、入力方式を独立させる案を示した。名前はUnicodeで保存し、見た目の文字単位で数える。翻訳は後に回し、配列をデータで差し替える方針とした。

<details>
<summary>Codex の返信原文（英語）</summary>

Agreed. Future internationalization is another good reason to keep the keyboard configurable.

I would separate four concerns.

| Component | Responsibility |
|---|---|
| UI language | Labels, messages, rules and explanations |
| Keyboard layout | Japanese kana, Latin alphabet, Hangul, etc. |
| Font resources | Characters that each game can display |
| Input policy | Grid, native or hybrid |

For example, an English-speaking player might still want a Japanese player name. The UI language and keyboard layout should therefore be independently selectable.

I'd also establish a few principles.

- Store names as Unicode and count user-perceived characters.
- Define keyboard layouts as replaceable data.
- Allow each game to provide its own character sets and graphical keyboards.
- Support fallback fonts for user-generated names.
- Keep native input available as an option for languages with complex input methods.

For now, I'd implement Japanese and Latin keyboards when we get to that task, while leaving the architecture open to additional languages.

**Internationalization readiness is worth incorporating early. Actual translation can wait.**

</details>

<a name="turn-410"></a>

## 410　自分専用のアバターと対局相手の候補を分ける

**開発者**

> あと、プレイヤーキャラクターだけど、選択可能なキャラクターとは別に用意したいとかいうことはないかな。既存のゲームではどうなっているかな。

**Codex の回答要旨**　既存作には自分専用の人物を用意する例と、対戦相手と共通の候補から選ぶ例があった。既存の設定で両者を併用できるため、ベースの00や月影の旅人を自分専用にし、雀士一覧や相手の候補から外す案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

Yes. There are several good precedents for having **player-exclusive characters separate from the opponent roster**, particularly in single-player mahjong games.

##### How existing games handle it

| Game | Player character design |
|---|---|
| [Game Q (PC Engine) (p. 10)](../research/sources.md#s394) | Players register their own name, gender and portrait. There are [21 separate opponents (p. 4)](../research/sources.md#s394). |
| [Game BX](../research/sources.md#s707) | 48 historical characters serve as opponents. A [secondary source](../research/sources.md#s708) describes independent player name, appearance and voice selection. |
| [Game BY](../research/sources.md#s709) | A designated protagonist in story mode, with 14 opponents available in free play. |
| [Game C (arcade)](../research/sources.md#s263) | A dedicated avatar system with 14 base appearances and customizable accessories. |
| [Game I](../research/sources.md#s255) | Players select their own character and their CPU opponents from the game's cast. |
| [Game AD (portable edition)](../research/sources.md#s261) | The player selects a character, followed by three CPU characters. |
| [Game B](../research/sources.md#s710) | Friend rooms can randomly assign CPU appearances from the player's owned characters and outfits. Whether identical appearances are guaranteed to be allowed remains unverified. |

Two other interesting approaches are worth mentioning.

- [Game E (mobile)](../research/sources.md#s491) has a companion character who supplies declaration voices and participates in effects.
- [Game L](../research/sources.md#s247) lets players select a supporting character who appears in private riichi, ron and tsumo cut-ins.

These demonstrate that player identity, appearance, voice and the character appearing in effects can all be independent concepts.

##### What Base Mahjong should support

I'd distinguish three configurations.

| Configuration | Player | Opponents |
|---|---|---|
| Shared roster | Characters 01–16 | Characters 01–16 |
| Separate roster | Dedicated avatars A–D | Characters 01–16 |
| Hybrid | Avatars A–D and characters 01–16 | Characters 01–16 |

**The hybrid configuration is particularly attractive.** Someone who wants to play as themselves can select a neutral avatar. Someone who likes a particular character can use that character's appearance and voice.

A story mode could independently designate its own protagonist.

##### Current framework support

Fortunately, our existing [character availability system](../game-modes.md#雀士の登場と解放) already supports these combinations through `playable` and `opponent` flags.

The remaining issue is presentation. The character gallery currently treats player-exclusive avatars as members of the general cast with a selection restriction. A dedicated avatar should be allowed to exist entirely outside 雀士一覧, without CPU playing tendencies, opponent statistics or conversational dialogue.

##### My recommendation

For **ベース**, I would consider introducing a dedicated `00` character alongside the existing `01–16` characters.

- The same gray, faceless visual style.
- A complete set of portraits, expressions, declarations and cut-ins.
- Available exclusively to the human player.
- Selected by default.
- Absent from the opponent selection and 雀士一覧.

The existing 16 characters would remain available as alternative player avatars.

For **月影**, a dedicated unnamed traveler who encounters the 16 existing characters could serve the same purpose and provide a natural protagonist for a future story mode.

This would also make the two games better reference implementations for authors who want to create character-driven mahjong games.

</details>

<a name="turn-411"></a>

## 411　専用アバターの00と旅の客、名前用の文字盤を加える

**開発者**

> じゃあ、その方針でお願い。あと、名前入力も。当面日本語前提で、多言語対応にもオープンな感じで。

**Codex の回答要旨**　ベースの初期アバターを00、月影を8種類の発声を持つ旅の客にした。通常の雀士も選べる。かな、漢字、英数字、記号の文字盤に直接入力を併設し、将来の多言語対応に向けて配列や表示文を変更できるようにした。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented both features in Base and 月影.

**Player-only avatars**
- Base defaults to **00**.
- 月影 defaults to **旅の客**, with original artwork, expressions and eight voiced declarations.
- Both remain exclusive to the player. You can still choose any regular character and play against that same character.

〔Base avatar selection〕
〔Tsukikage avatar selection〕

**Name entry**

The new keyboard supports hiragana, katakana, kanji, Latin letters, numbers and symbols. Direct entry remains available for arbitrary Unicode names. Keyboard layouts and labels are configurable for future languages.

〔Japanese name entry〕

All 490 unit tests and 19 additional test suites passed. Documentation is updated.

I kept this local because it depends on the larger unpublished framework update.

Try Base · Try 月影

</details>

編集注　対戦相手の指定とは別に、自分の外見と名前を決められる。以下は本編の画面例。

![ベースの自分専用アバターと雀士の候補](../base-personal-avatar.png)

![月影の名前入力用の文字盤](../tsukikage-name-grid.png)

<a name="turn-412"></a>

## 412　本編2作品とデモ5作品の名前入力を確かめて公開する

**開発者**

> じゃあ、名前とかの変更について他の作品についても簡単にチェックして、まとめて公開お願い。

**Codex の回答要旨**　デモ5作品で名前、アバター、保存データの互換性を確認し、碧岸の名前の固定と月影の背景画像の欠落を直した。本編は文字盤と直接入力を併用し、デモは直接入力を維持した。公開後にChromiumとWebKitで動作を確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published and verified successfully.

- [Play Base Mahjong and 月影](https://hiroshi-manabe.github.io/base-mahjong/)
- [Explore the five demo games](https://hiroshi-manabe.github.io/base-mahjong/demo/)
- [GitHub repository](https://github.com/hiroshi-manabe/base-mahjong)

I checked player names, avatar selection, and saved-game compatibility across all five demos. I also fixed a hardcoded player name in 碧岸 and missing background images in 月影.

The two main games use the Japanese on-screen keyboard with optional direct input. The demos retain native text entry.

**All 490 unit tests passed**, along with all four GitHub Actions test jobs. Live verification passed in both Chromium and WebKit.

[Deployment details](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/51932403334)

</details>

---

[← 前章](056-gallery-and-story.md)　·　[会話の目次](README.md)　·　[次章 →](058-sanma-engine.md)
