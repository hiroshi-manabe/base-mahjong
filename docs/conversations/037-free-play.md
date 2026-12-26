# 第37章　作品とテーマ、16人のフリー対局

2026年12月20日（日本時間）　·　[← 前章](036-reveal-center.md)　·　[会話の目次](README.md)　·　[次章 →](038-dialogue-and-orientation.md)

[改名時](035-base-mahjong.md#turn-245)に「テーマ」と呼んでいたものを、登場人物や音楽をまとめる「作品」と、作品内で卓や牌の外観を選ぶ「テーマ」に分けた。新しい作品「ベース」の対局者は番号の付いた灰色の人物にした。01の絵を場面ごとに試し、16人の打ち方やセリフを含めてフリー対局を実装した。

関連資料　[フリー対局の比較](../research/free-play.md)・[場面ごとの音楽](../base-music.md)・[対局者の画像の描画](https://github.com/hiroshi-manabe/base-mahjong/blob/16e9947/src/games/base/art.js)・[16人の設定](https://github.com/hiroshi-manabe/base-mahjong/blob/16e9947/src/games/base/roster.js)・[CPUの打ち筋の比較](../research/cpu-styles.md)・[セリフを入れる場面の比較](../research/character-dialogue.md)・[対局者のセリフ](../mahjong-game-design.md#対局者のセリフ)

<a name="turn-250"></a>

## 250　テーマで変える範囲と対局中の雑談

**開発者**

> ところで、テーマを変えるとしたら、何を変える対象にするかというのを考えるために調査して。まあ、テーマ変更をサポートしているゲームはあまりないかもしれないけど、どういうところが変わるべきかという感じで。パッと思いつくのはタイトル画面とか音楽とか対戦相手のセットとかだけど。あと、どういうところでキャラクターがどういうアクションをするべきかとか。例えば、98の麻雀大会ではキャラがいろいろ雑談っぽいセリフをしゃべっていたけど、最近のゲームではどうなのかとか。

**Codex の回答要旨**　卓や音楽の着せ替えのほか、「麻雀大会」「偉人雀荘」「麻雀ファイトガール」などで対局者が会話する場面を調べた。雑談は公開情報に基づき、進行を止めず、リーチなどの発声とは別に切れるようにする案を示した。

<details>
<summary>Codex の返信原文（英語）　·　別紙は未収録</summary>

I think a theme in Base Mahjong should represent **the place where you play mahjong, the people you meet there, and the atmosphere of the game.**

The research also turned up some surprisingly close modern equivalents of the PC-98 麻雀大会.

Full research report — 34 references and a proposed character behavior design

#### 1. What existing games customize

| Game | Customizable elements |
|---|---|
| [雀魂](https://mahjongsoul.com/news/265) | Characters, costumes, backgrounds and named decoration presets |
| [麻雀一番街](https://www.mahjong-jp.com/act/news/r9BK3o5U1w526k7os9mn3yik9bSKSdQE) | Coordinated sets of animated tabletops, rails, sticks, tiles, lobby scenes and music |
| [麻雀格闘倶楽部Sp](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/arrange/index.html) | Table, tiles, action buttons, riichi sticks, player panels and situational BGM |
| [麻雀ファイトガール](https://www.famitsu.com/news/202303/30297105.html) | Characters, costumes, tiles, rivers, cut-ins and riichi songs |
| [セガNET麻雀MJ](https://sega-mj.com/players/gameguide/manual/item/character/) | Coordinated character appearances, voices, costumes and animations |
| [天鳳](https://tenhou.net/man/) | Background, tile-back color and platform-dependent sound customization |
| [東方幻想麻雀](https://thmj.dna-softwares.com/manpage/ja/mypage.html) | Music playlists for individual tables and situations |

I found plenty of support for coordinated customization. A single theme selector that also changes the entire opponent roster appears less common.

#### 2. Do modern characters still engage in small talk?

**Yes. Some games take it considerably further than I expected.**

##### 麻雀大会 — the original inspiration

The 1987 PC-9801 version featured 15 selectable opponents, speech balloons next to portraits and changing facial expressions. [This illustrated retrospective](https://akiba-pc.watch.impress.co.jp/docs/column/retrosoft/2060873.html) is particularly interesting.

The [Nintendo DS version](https://www.nintendo.co.jp/ds/software/amaj/index.html) explicitly advertised casual conversation alongside individual playing styles.

##### 偉人雀荘 — the closest modern equivalent

[Official website, including screenshots and video](https://sheepsoft.mntside.net/ijin-janso/)

Released in July 2026, this game features:

- 25 characters, from whom you select three opponents.
- Conversations determined by character relationships.
- Changing expressions and individual voices.
- Exchanges between winners and losers.

For example, historical rivals recognize each other when seated together. This makes selecting opponents interesting in itself.

##### 麻雀ファイトガール — conversation during play

[KONAMI officially confirms character-to-character conversations](https://www.konami.com/videonews/movie_view.html?movie_url=6323564048112). Its [voice catalog](https://p.eagate.573.jp/game/mfg/1/campaign/voicegacha/index.html) includes reactions to:

- Drawing and discarding tiles
- Tsumogiri
- Discarding dora
- Safe and dangerous tiles
- Riichi
- Final placement

[Player accounts](https://note.com/reioe/n/n280059d32573) also describe unrelated small talk and discussions of mahjong strategy. A [community voice catalog](https://w.atwiki.jp/mfgkonami/pages/45.html) even records characters humming.

Importantly, [Famitsu's review](https://www.famitsu.com/news/202303/30297105.html) reports that conversation continues without stopping gameplay.

##### Other interesting approaches

- [ぎゅわんぶらあ自己中心派](https://gyuwanjiko.success-corp.co.jp/drump-wakarase/) deliberately communicates aspects of each CPU's strategy through dialogue.
- [FFXIV's Doman Mahjong](https://jp.finalfantasyxiv.com/lodestone/playguide/contentsguide/goldsaucer/doman-mahjong/playing_with_character_voices/) lets you choose a separate character who supports you during matches.
- [麻雀格闘倶楽部Sp](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2025/0626/update/index.html) offers **シンプル** and **ワイワイ** voice settings.

#### 3. What I would make theme-dependent in Base Mahjong

| Element | Recommendation |
|---|---|
| Title screen and lobby | Fully theme-dependent |
| Host character | Theme-dependent |
| Opponent roster | Theme-provided defaults, individually selectable |
| Table surface and wooden rails | Theme-dependent |
| Menu design, typography and decorative elements | Theme-dependent |
| Loading and seating screens | Theme-dependent |
| Riichi, calls and winning effects | Theme-dependent artwork |
| Results and rankings | Theme-dependent presentation |
| BGM and musical cues | Fully theme-dependent |
| Character voices and dialogue | Character-dependent |
| Tile faces and physical appearance | Shared initially |
| Rules, camera, dimensions and interaction | Shared |
| AI playing styles | Independently configurable |

I would preserve our existing engraved tiles, bamboo backing, projection calculations and layout constraints across themes. We've invested considerable effort in getting those right.

#### 4. When characters should act

For 月影, I would start with the following.

| Situation | Character behavior |
|---|---|
| Title | 紅狐 welcomes the player |
| Opponent selection | Individual introduction and expression |
| Seating | Occasional conversation between familiar characters |
| Ordinary play | Mostly quiet, occasional small talk |
| Chi, pon, kan | Existing declaration with a characteristic expression |
| Someone skips their turn through a call | Mild reaction |
| Dora discard | Occasional remark |
| Riichi | Dedicated expression and cut-in |
| Counter-riichi | First declarer reacts |
| Ron | Winner and discarder react |
| Tsumo | Winner celebrates, opponents react |
| Exhaustive draw | Existing declarations, followed by reactions to settlement |
| Final rankings | Placement-specific expressions and closing remarks |

For example, an original exchange between two 月影 characters could be:

> **夜梟**「今夜も長くなるかな。」\
> **旅人**「始発には間に合うさ。」

And after the match:

> **旅人**「まだ終電、あるな。」

This kind of continuity would give characters a sense of familiarity.

#### 5. Important constraints

For a reference implementation, I would establish four principles.

- **Characters must never accidentally disclose concealed information.** Expressions, speech and timing should follow publicly observable events.
- **Optional conversation must never delay gameplay.** Formal declarations and scoring narration take priority.
- **Players must be able to disable chatter independently of normal voices.**
- **Changing themes must preserve saved matches, opponent identities and gameplay preferences.**

The existing implementation also needs some preparation for this. Portraits currently depend partly on seat order and saved names, and declaration recordings are associated with seats. Eventually, these should belong to persistent character identities.

#### My recommendation

I'd first develop **月影 as a complete example of a character-driven theme**, with a small amount of optional conversation, individual expressions and a few relationships between characters.

Then I'd create a deliberately contrasting second theme to test the architecture. A sunlit café with understated piano music, contemporary characters and a lighter table would be an interesting candidate.

That would demonstrate how extensively Base Mahjong can change its atmosphere while retaining the same underlying mahjong implementation.

No game files have been changed.

</details>

<a name="turn-251"></a>

## 251　登場人物を替えることと卓の色を替えること

**開発者**

> ぼくの考えはこういうものだ。まず、このゲームでの「テーマ」は通常のゲームのテーマとは違い、キャラクターセットなどを含め、一般的な基準で言えば、完全に別ゲームと言えるようなものにしたい。その下のレベルとして、一般的な意味でのテーマとして、麻雀牌の色とかテーブルの色とか、そういうところをカスタマイズできるようにするというのがいいんじゃないかな。上のレベルの「テーマ」には別の用語が必要になるかもしれない。

**Codex の回答要旨**　ルールや描画などを共通の「基盤」、登場人物や音楽、会話、演出などをまとめたものを「作品 / Game」、各作品の中で選べる卓の色や牌の背などを「テーマ」と呼ぶ案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

I like that distinction. It also fits the idea of Base Mahjong as a reference implementation very well.

I'd organize it into three levels.

| Level | Japanese | English | Responsibility |
|---|---|---|---|
| 1 | 基盤 | Core | Mahjong rules, game engine, AI framework, rendering and shared functionality |
| 2 | 作品 | Game | Characters, world, visual identity, music, dialogue and presentation |
| 3 | テーマ | Theme | Table colors, tile backs, backgrounds and cosmetic variations |

Under this model, two works built on Base Mahjong could look and feel as different as two independently developed commercial games.

#### What belongs to a 作品?

I would give each work considerable freedom.

- Title screen, logo and opening sequence
- Character roster, personalities and relationships
- Character artwork, voices and dialogue
- Individual playing styles
- Music and sound design
- Riichi, winning and other special effects
- Menu design and typography
- Match selection and progression systems
- Available cosmetic themes

Even the game modes could differ between works.

#### Possible examples

| | 月影 | A hypothetical second work | A hypothetical third work |
|---|---|---|---|
| Setting | Traditional Japanese fantasy | Contemporary mahjong café | Historical comedy |
| Characters | Animals and travelers | Regular customers | Historical figures |
| Music | Japanese instrumental | Jazz and lounge | Orchestral |
| Conversation | Restrained | Friendly | Frequent banter |
| Presentation | Atmospheric | Clean and modern | Exaggerated |
| Game modes | Free matches | Free matches and leagues | Tournaments and campaigns |

Each could independently offer green, blue or burgundy tables, different tile backs and other cosmetic choices.

#### Terminology

There are several reasonable candidates for the upper level.

| Japanese | English | Impression |
|---|---|---|
| **作品** | **Game** | Neutral, accommodates completely different games |
| タイトル | Title | Natural commercial game terminology |
| ワールド | World | Particularly suitable for character-driven games |
| エディション | Edition | Suggests variations of the same game |
| パッケージ | Package | Suitable for developers |
| ゲームセット | Game Set | Descriptive, slightly technical |

My preference is **作品** in Japanese and **Game** in English. Internally, `game` or `gamePackage` would work well.

This also opens up an interesting possibility: restoring **月影麻雀** as the name of the first individual work.

```text
Base Mahjong（ベース麻雀）
├── 月影麻雀
│   ├── Characters
│   ├── Music
│   ├── Presentation
│   └── Themes
│       ├── 深緑
│       ├── 紺碧
│       └── 紅葉
└── Another Game
    ├── Characters
    ├── Music
    ├── Presentation
    └── Themes
```

Base Mahjong would remain the project and framework name.

I particularly like this direction because another developer could eventually create a completely original mahjong game by replacing the upper-level package, while benefiting from all the work we've done on rules, tile rendering, responsive layouts, accessibility and animation. That would make the distinction between the reference implementation and the individual creative work very clear.

</details>

<a name="turn-252"></a>

## 252　「作品／Game」と番号付きの対局者

**開発者**

> そうだね。じゃあ、「作品/Game」で、これまでやってきた「月影麻雀」とは別に、「ベース麻雀」それ自体の「作品」も作るのはどうかなと思っている。キャラクターは灰色アイコンに頭に1〜16って書いたやつとかで、タイトルとかもほとんど無地な感じにするとか。

**Codex の回答要旨**　番号付きの灰色の人物を16人用意し、席や風が変わっても番号で識別できるようにする案を示した。この時点では会話を省き、初期設定では曲を流さず、リーチも文字で演出する想定だった。

<details>
<summary>Codex の返信原文（英語）</summary>

I think that's an excellent direction for a reference implementation. **Base Mahjong itself could serve as the minimal, neutral example of a complete game.** 月影麻雀 would demonstrate how far developers can take the same framework creatively.

#### The two initial games

| | ベース麻雀 | 月影麻雀 |
|---|---|---|
| Purpose | Reference implementation | Fully art-directed game |
| Title screen | Plain background and typography | Illustrated landscape |
| Characters | 16 numbered gray silhouettes | Original characters |
| Voices | Neutral Japanese declarations | Character-specific voices |
| Conversation | None | Optional |
| BGM | None by default | Scene-specific music |
| Riichi | Clear typographic animation | Character cut-in |
| Winning | Restrained presentation | Dramatic presentation |
| Table | Conventional green felt | Themed artwork |
| Tiles | Realistic 3D-style tiles | Same underlying renderer |
| Typography | Standard Japanese fonts | Distinctive display fonts |

I'd retain the high-quality tile rendering, physical animations, sound effects and carefully designed layouts in both games. The neutral version should still feel like a finished product.

#### Numbered characters

The numbered silhouettes are particularly useful because they allow us to implement and demonstrate the entire character system without requiring 16 sets of artwork.

Each character could have:

- A permanent identifier from 1 to 16
- A gray silhouette with the number on its forehead
- A selectable AI profile, eventually
- Individual match statistics, eventually

The number would identify the character throughout the match, independently of seat position and wind.

#### Architectural implications

Ideally, the two games would have exactly the same status within the framework.

```text
base-mahjong/
├── core/
├── games/
│   ├── base/
│   └── tsukikage/
└── themes/
```

Both would use the same public interfaces. The core should contain no assumptions about foxes, owls, moonlight or numbered silhouettes.

There's also a useful architectural test here. **If we cannot remove 月影麻雀 entirely and still have a complete, polished, playable game, the separation is incomplete.**

I would also consider making ベース麻雀 the default public entry point eventually, with 月影麻雀 available as a separate, prominently featured game.

That would make the project's purpose immediately understandable to developers visiting GitHub.

</details>

<a name="turn-253"></a>

## 253　控えめな外観でも演出や個性は残す

**開発者**

> ちょっと考えが違うところもあるな。ぼくの考えでは、キャラクターは額に1〜16の数字がついた灰色の人間だけど、それぞれ「リーチ」「鳴き」「和了」等の画像を全部別に持っておきたい。音楽もありで、それぞれの個性（鳴き重視とか。未実装だけど）も設定して、会話もそれぞれ個性を設定したものを用意しておきたい。要するに、目を引かないというだけで、要素は揃えるという感じ。

**Codex の回答要旨**　控えめな外観にするという意図を、機能を減らすことだと取り違えていた。番号付きの人物にも打ち方やセリフの違いを持たせ、リーチ・鳴き・和了の絵や場面別の音楽も用意する案に改めた。

<details>
<summary>Codex の返信原文（英語）</summary>

I understand now. I had conflated visual neutrality with feature minimalism.

Your idea makes more sense for a reference implementation. **ベース麻雀 should demonstrate every supported feature while maintaining a deliberately neutral visual identity.**

#### Revised concept

| Element | ベース麻雀 | 月影麻雀 |
|---|---|---|
| Characters | 16 numbered gray humans | Original illustrated characters |
| Portraits | Individual poses | Individual illustrations |
| Riichi | Dedicated artwork per character | Dedicated artwork per character |
| Calls | Dedicated artwork per character | Dedicated artwork per character |
| Winning | Dedicated artwork per character | Dedicated artwork per character |
| Playing styles | Individual | Individual |
| Dialogue | Individual personalities | Individual personalities |
| Voices | Individual | Individual |
| Music | Complete scene-specific soundtrack | Complete scene-specific soundtrack |
| Visual identity | Neutral and understated | Atmospheric and expressive |

#### Numbered characters can still have personality

For example, even with identical gray bodies, their poses and behavior could convey distinct identities.

| Character | Playing style | Riichi pose | Example dialogue |
|---|---|---|---|
| 01 | Balanced | Calmly extending one hand | 「では、リーチです。」 |
| 02 | Aggressive | Leaning forward | 「ここは勝負だ！」 |
| 03 | Defensive | Arms folded | 「そろそろ行きましょうか。」 |
| 04 | Frequent caller | Reaching across the table | 「それ、いただきます。」 |
| 05 | High-value hands | Slowly raising one hand | 「ようやく揃いましたね。」 |

The artwork could use smooth, matte gray human figures with minimal facial features, expressive body language and clearly legible forehead numbers.

#### Why this is valuable

A developer creating a new game could copy the entire `games/base/` directory and find a working example of every asset, configuration and behavior they might want to replace.

It would also give us a useful development principle:

**Every general-purpose feature introduced into the framework should have a complete, working example in ベース麻雀.**

That includes features that future works might choose to disable.

I would therefore treat ベース麻雀 as the canonical reference game, and 月影麻雀 as the first example of an independently art-directed game built on the same foundation.

</details>

<a name="turn-254"></a>

## 254　通常時、リーチ、鳴き、和了の試作

**開発者**

> じゃあ、まずはベース麻雀のキャラクターがどんな感じになるか、何人かについて、通常時・リーチ・鳴き・和了の画像を試しに作ってみてくれるかな。

**編集注**　この依頼と[次の画風についての補足](#turn-255)に対する返信は、記録255にまとめて収録した。

<a name="turn-255"></a>

## 255　灰色の人物の画風

**開発者**

> もうちょっと漫画っぽいほうがいいな。日本のツイッターとかでよく言われる「白ハゲ」の灰色版みたいな。

**Codex の回答要旨**　バランス型の01、攻撃型の02、守備型の12について、灰色の人物を漫画風に描き、各4場面の計12枚を比較できるようにした。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は未収録</summary>

I tried the gray 「白ハゲ」 manga style with three personalities.

- **01 — Balanced:** calm and composed.
- **02 — Aggressive:** energetic and competitive.
- **12 — Defensive:** analytical and reserved.

Open the interactive comparison of all 12 illustrations

I think this direction suits Base Mahjong particularly well. The characters remain visually neutral, yet their personalities come through in surprisingly few lines.

These are previews only. The game remains unchanged.

</details>

<a name="turn-256"></a>

## 256　月影の紅狐との比較

**開発者**

> 現状の月影の、例えば紅狐の各画像を見せて。

**Codex の回答要旨**　当時の紅狐には通常・リーチ・鳴きと和了兼用・タイトルの4枚があった。鳴きと和了の絵は対局開始と最終結果にも使い、リーチ専用の絵があるのは紅狐だけだった。

<details>
<summary>Codex の返信原文（英語）</summary>

紅狐 currently has **four distinct illustrations** in 月影麻雀.

#### 1. Normal portrait — 通常
160 × 160

![紅狐 通常](images/turn-256-1.webp)

#### 2. Riichi — リーチ
1983 × 793

![紅狐 リーチ](images/turn-256-2.webp)

#### 3. Calls and winning — 鳴き・和了
768 × 512

![紅狐 鳴き・和了](images/turn-256-3.webp)

This illustration is also used for the opening lineup and final victory screen.

#### 4. Title screen — タイトル
1672 × 941

![紅狐 タイトル](images/turn-256-4.webp)

Interestingly, the current implementation shares the same illustration across several scenes. Only 紅狐 has dedicated riichi artwork. The other three characters reuse their general-purpose illustration for riichi as well.

</details>

<a name="turn-257"></a>

## 257　01のリーチ

**開発者**

> 1個ずつやろうか。まず、リーチだけど、頭に01がある白ハゲの、目鼻口がないやつが、同じような構図でリーチしている画像を仮に作ってみて。

**Codex の回答要旨**　額に01と書いた人物がリーチ棒を置く場面を試作した。

<details>
<summary>Codex の返信原文（英語）</summary>

**01 — Riichi**

![01 Riichi preview](images/turn-257-1.webp)

</details>

<a name="turn-258"></a>

## 258　鳴きと和了で同じ絵を使うか

**開発者**

> いい感じだね。ところで、鳴きと和了は分けるのと分けないのとどちらがいいかな。調査結果あったっけ。

**Codex の回答要旨**　「麻雀ファイトガール」や「MJ ARCADE」の例を挙げ、表情を描かない人物の動作を区別するため、鳴きと和了を描き分けることを勧めた。チー・ポン・カンは1枚を共用し、ロンとツモも1枚を共用する。

<details>
<summary>Codex の返信原文（英語）</summary>

**I’d recommend separate illustrations for calls and wins.** We actually documented relevant findings in our [previous research](../research/presentation-effects.md).

| Game | Treatment |
|---|---|
| 麻雀ファイトガール | Four distinct illustrations for calls, riichi, low-scoring wins and high-scoring wins. [4Gamer](https://www.4gamer.net/games/660/G066032/20230320020/) |
| MJ ARCADE | Separate cut-in settings for calls, riichi and wins. [Official guide](https://www.sega-mj.com/arcade/howto/custom/effect.html) |
| 雀龍門M | Special manga-style effects for major wins. [AppMedia](https://appmedia.jp/preceding-play/5243185) |
| 月影麻雀 | Currently shares the same illustration for calls and wins. Only 紅狐 has dedicated riichi artwork. |

For **Base Mahjong**, I'd adopt four illustrations per character.

| Scene | Suggested pose |
|---|---|
| Normal | Neutral seated posture |
| Riichi | Placing the riichi stick, as in our preview |
| Call | Reaching forward decisively to claim a tile |
| Win | A dramatic, triumphant gesture |

Since these characters have no facial features, their body language carries almost all their personality. That makes separate illustrations particularly worthwhile.

I'd initially share the call illustration across チー・ポン・カン and the win illustration across ロン・ツモ. We could distinguish those through typography, motion and sound.

That gives us **16 characters × 4 illustrations = 64 images**, with room for future extensions.

</details>

<a name="turn-259"></a>

## 259　役満を5つ目の場面にする

**開発者**

> じゃあ、分けることにしよう。あと、役満はまた別にいるんじゃないかな。

**Codex の回答要旨**　三倍満までは通常の和了の絵を使い、役満には大きな動きの専用の絵を用意する案を示した。通常・リーチ・鳴き・和了・役満の5場面で、16人分なら計80枚となる。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. **Yakuman deserves its own illustration.** Its rarity makes a distinct visual reward worthwhile.

I'd settle on five illustrations per character.

| Scene | Direction |
|---|---|
| 通常 | Neutral, characteristic posture |
| リーチ | Focused, placing the riichi stick |
| 鳴き | Quick, decisive movement |
| 和了 | Triumphant gesture |
| 役満 | Exaggerated, spectacular victory pose |

For yakuman, we could deliberately break the usual visual restraint of the gray characters with dramatic lighting, manga-style impact lines and an extraordinary pose, while retaining their blank faces and forehead numbers.

I'd keep ordinary wins through sanbaiman together, varying the surrounding effects according to the score. Multiple yakuman could share the yakuman illustration with progressively stronger effects.

That makes **16 characters × 5 illustrations = 80 images** for the initial set.

</details>

<a name="turn-260"></a>

## 260　リーチと同じ画風で鳴きを試す

**開発者**

> じゃあ、次は鳴きだね。さっきの01で、リーチと同じような画風で作ってみて。

**Codex の回答要旨**　チー・ポン・カンに共通して使う絵として、01が手を伸ばして牌を取る姿を試作した。

<details>
<summary>Codex の返信原文（英語）　·　試作画像は未収録</summary>

**01 — 鳴き (Call)**

The same manga style, with a more dynamic reaching pose designed for チー・ポン・カン.

</details>

**編集注**　記録260・262・263・267の試作画像は収録していない。和了の構図を変えた後の画面は[記録264](#turn-264)、通常時のアイコンの比較は[記録268](#turn-268)を参照。

<a name="turn-261"></a>

## 261　鳴きの横幅への指摘

**開発者**

> 鳴きは横幅が違うんじゃなかったっけ。

**Codex の回答要旨**　鳴きの絵を誤ってリーチ用の横長の比率で作っていた。紅狐の絵を確認すると、リーチは約2.5対1、各席に出す鳴きは3対2だった。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, you're right. I used the riichi aspect ratio by mistake.

| | Riichi | Call |
|---|---:|---:|
| Current 紅狐 artwork | 1983 × 793 | 768 × 512 |
| Aspect ratio | 2.5:1 | 1.5:1 |
| In-game presentation | Wide banner | Compact, seat-specific cut-in |

The call illustration should use **3:2**, with the character and hand composed more tightly to accommodate the in-game crop.

</details>

<a name="turn-262"></a>

## 262　鳴きの絵の比率を修正

**開発者**

> じゃあ、それでお願い。

**Codex の回答要旨**　鳴きの絵を1536 × 1024の3対2に直し、左側に発声の文字を出せる余白を取った。

<details>
<summary>Codex の返信原文（英語）　·　試作画像は未収録</summary>

**01 — 鳴き (Call)**

Recomposed at 1536 × 1024 (3:2), matching the existing call artwork’s aspect ratio. The left side is reserved for the declaration text.

</details>

**編集注**　[対局画面の描画](https://github.com/hiroshi-manabe/base-mahjong/blob/16e9947/src/games/base/art.js)ではリーチに横長の画像（1983 × 793）、鳴き・和了・役満に3対2の画像（1536 × 1024）を使う。

<a name="turn-263"></a>

## 263　和了の縦横比を確認

**開発者**

> じゃあ、次は和了だね。同じ01で、画風も合わせて、今の和了時の画像の縦横比を確認したうえで作ってみて。

**Codex の回答要旨**　和了も従来の3対2で試作した。ロンとツモで共用し、役満との差が出るよう喜び方を控えめにした。

<details>
<summary>Codex の返信原文（英語）　·　試作画像は未収録</summary>

**01 — 和了 (Win)**

1536 × 1024 (3:2), matching the existing win artwork. A restrained victory pose for both ロン and ツモ, leaving room for a more dramatic 役満 illustration.

The tile faces are illustrative placeholders.

</details>

<a name="turn-264"></a>

## 264　紅狐の構図に寄せ、牌は側面を見せる

**開発者**

> これも、今の紅狐の構図に寄せたほうがいいな。あと、牌は目立たせず、側面が見えている感じがいい。それで、実際の和了で使われるとどんな感じになるか見せて。

**Codex の回答要旨**　拳を上げる姿から、紅狐と同じように低い位置から和了牌を置く手を見る構図に変えた。絵の中の牌は側面を見せ、額の01が切れないように調整し、PCとiPhone SE 3相当の画面に重ねた。

<details>
<summary>Codex の返信原文（英語）</summary>

I’ve matched 紅狐’s low-angle composition, with 01 placing the winning tile and the illustrated tiles seen mostly from the side.

#### Desktop — ロン

![Desktop win preview](images/turn-264-1.webp)

#### Desktop — Yaku announcement

![Desktop yaku preview](images/turn-264-2.webp)

#### iPhone SE 3

![Mobile win preview](images/turn-264-3.webp)

I think this works better than the fist-pump version. The character’s gesture connects naturally with the game's actual winning hand.

These are previews using the existing game renderer, with a small crop adjustment to keep “01” visible. No production changes have been made.

</details>

<a name="turn-265"></a>

## 265　通常の和了と役満の描き分け

**開発者**

> いい感じだね。じゃあ、次は役満だね。同じ01で、画風は合わせつつ、テンションの高さを表現してみて。これも実際の和了画面でどうなるか見せて。

**Codex の回答要旨**　両方の拳を突き上げる01に金色の雷と紙吹雪を加え、国士無双32,000点の和了画面で試した。

<details>
<summary>Codex の返信原文（英語）</summary>

**01 — 役満 (Yakuman)**

I’ve pushed the celebration further with a double fist pump, exaggerated perspective, golden lightning and confetti, while keeping the same faceless manga style.

#### Desktop — 国士無双

![Desktop yakuman preview](images/turn-265-1.webp)

#### iPhone SE 3

| Ron | Yakuman announcement |
|---|---|
| ![Ron](images/turn-265-2.webp) | ![Yakuman](images/turn-265-3.webp) |

The preview uses the existing win renderer with a 32,000-point 国士無双 hand.

I particularly like the contrast with the restrained ordinary win. Despite having no facial features, 01 looks genuinely ecstatic.

No production changes yet.

</details>

<a name="turn-266"></a>

## 266　役満の絵から雷と余分な牌を除く

**開発者**

> そうだね。でも、雷はいらないかな。あと、牌は明らかに多すぎるから、なくすか13+1枚にするかにしてみて。

**Codex の回答要旨**　雷と絵の中の牌をすべて取り除き、金色の紙吹雪と集中線を残した。和了画面に出る牌はゲームが描くものだけになった。

<details>
<summary>Codex の返信原文（英語）</summary>

I removed the lightning and all illustrated tiles, keeping the gold confetti and manga speed lines. The game now supplies the only visible tiles.

#### Desktop

![Desktop yakuman preview](images/turn-266-1.webp)

#### iPhone SE 3

![Mobile yakuman preview](images/turn-266-2.webp)

I think the simpler background works better. The celebration still feels special, and the winning hand is easier to read.

</details>

<a name="turn-267"></a>

## 267　通常時は標準的なアイコンに近づける

**開発者**

> いい感じだね。じゃあ、最後は通常時だね。これはちょっと画風を変えて、デフォルトアイコン風を強めにしてもいいと思う。

**Codex の回答要旨**　通常時には小さくても番号を読めるように太い数字を使った。席によって人物の絵を左右反転する既存の処理を使うと、番号まで反転することを指摘した。

<details>
<summary>Codex の返信原文（英語）　·　試作画像は未収録</summary>

**01 — Normal portrait**

A deliberately neutral default-avatar design, with a bold number for readability at small sizes.

One implementation detail worth remembering: the current game mirrors some portraits depending on the seat. We'll need to disable that for numbered characters so that “01” never appears reversed.

That completes all five illustrations for 01.

</details>

<a name="turn-268"></a>

## 268　図形と文字で描く案

**開発者**

> これは画像生成でなく、機械的に描画する感じでいいんじゃないかな。世間一般の灰色アイコンをいろいろ調べて、無難そうなのをいくつか描画してみて。

**Codex の回答要旨**　一般的な人物アイコンを比較し、図形と文字だけで描けるSVGを4案作った。頭部が大きく、小さな表示でも数字を読み取りやすいC案を勧めた。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I agree that programmatic rendering is a better fit for normal portraits. I compared common avatar conventions from [Gravatar](https://docs.gravatar.com/sdk/images/), [Material UI](https://mui.com/material-ui/react-avatar/), [Bootstrap Icons](https://icons.getbootstrap.com/icons/person-circle/) and [Lucide](https://lucide.dev/icons/circle-user-round/).

I drew four original SVG variants.

![Four gray avatar designs](images/turn-268-1.webp)

| Variant | Character |
|---|---|
| **A** | Familiar, neutral default avatar |
| **B** | Conventional gray silhouette |
| **C** | Larger head for number readability |
| **D** | Outlined silhouette, closer to the manga illustrations |

**My recommendation is C.** It retains the generic avatar appearance while making the numbers easier to distinguish on small screens. D is also appealing if we prioritize visual continuity with the action illustrations.

- Interactive comparison — switch between 01–16
- Download all 64 SVG variants

All four are generated entirely from geometric shapes and text. No image generation was used.

</details>

<a name="turn-269"></a>

## 269　番号を小さくして上に寄せる試作

**開発者**

> Cはいい感じだと思うけど、もうちょっと数字がおでこのほうにあったほうがいいな。もう少し小さめで。

**Codex の回答要旨**　C案の数字を16%小さくして額の上のほうへ移した。ほかの場面の絵に番号の位置が近づいたので、修正版を勧めた。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は静止画を収録</summary>

I reduced the number size by 16% and moved it higher onto the forehead.

![Original C on the left, revised C on the right](images/turn-269-1.webp)

I prefer the revised version. The blank face is more distinct, and the number placement matches the action illustrations better.

Interactive comparison for 01–16

</details>

<a name="turn-270"></a>

## 270　元のC案を採用

**開発者**

> いや、思ったより元のままのほうがよかった。じゃあ、Cの元バージョンにしよう。

**Codex の回答要旨**　16人とも元のC案を使い、数字の大きさと位置を元に戻すことにした。これで01の5場面の絵の方針が決まった。

<details>
<summary>Codex の返信原文（英語）</summary>

Agreed. We'll use **the original C** for all 16 normal portraits, retaining the larger numbers and their original placement.

That completes the visual direction for character 01 across all five scenes.

</details>

<a name="turn-271"></a>

## 271　16人のフリー対局、作品ごとの音楽と卓のテーマ

**開発者**

> じゃあ、今回はけっこう重めのタスクをやってほしい。一般的な麻雀ゲームのUIを参考にしつつ、ベースのテーマでフリー対局（ランダム選択とかもあったほうがいいと思う。そのへんも一般的なゲームを参考にして）を実装するまでやってほしい。タイトルとかもベースのテーマで作ってほしい。対戦開始とかのボタンのレイアウトとかも「作品」ごとにカスタマイズできる感じで。で、ベースのテーマでは、他のテーマを選べるというのがわかりやすいレイアウトにして。
>
> で、キャラクターを16人作って、それぞれに性格を設定する。リーチとかの画像はそれぞれ生成して。額の数字を変えるだけでもいいし、バリエーションをつけてもいい。で、性格付けについても、他のゲームを参考に、鳴き志向とか高目狙いとかオリがちとか、そのへんを設定して。エンジンも、それに対応したものを探すか、独自開発するか、どちらでもいいけど対応して。で、性格に対応させたセリフを多めに用意して。ランダムなセリフ、リーチ、なかなか有効牌が来ないとき、ドラ切り、和了とか、このへんも既存のゲームの発声タイミングを調べて。で、キャラごとの特徴はチャートにするとか（それに限らず、よさげな実装を調べて）、そういうのも考えて。
>
> そうなると、作品としての月影はキャラ数とかが足りないから、一旦作品集から外して、「ベース」が唯一の作品となる感じで。音楽は、個々の作品ごとに音楽のプールがあって、その中にデフォルトがあって、別のを選択することもできる感じで。リーチ後とか、オーラスとか、それぞれ選択できるように。で、「ベース」の音楽プールは月影からコピーしてくるということで。「作品」を超えたデータのプールは持たない方向で行こうかな。もちろん、牌の動きとか、そういうところは共通なわけだけど。で、テーマはそれぞれの作品ごとが複数持てる感じで、卓の模様とか牌の色とか、いろいろなものを複数持てる。これも、どういうものをテーマの対象とするかは他の作品を調べて。で、「ベース」の作品でも、複数のテーマを選べるように用意しといて。
>
> 全体として、「16人の対局者と自由に遊べる作品」としての完成度を追求して、他のゲームと比較してもそれが十分になったと思えるところまでやって。あと、現状ではプレイ時のキャラのアイコンの表示があまり目立たないと思うから、レイアウトが許す限り（場合によっては、レイアウトを多少調整してでも）頑張ってやって。アイコンの表示方法についても、他のゲームと比較して、いい感じにして。

**Codex の回答要旨**　16人から自分と相手を選べるフリー対局を公開した。打ち方を5軸で示し、7種類の場面に計448件のセリフを用意した。作品ごとにタイトル画面や曲を持たせ、「ベース」では卓のテーマを4種類、曲を選べる場面を11種類にした。

<details>
<summary>Codex の返信原文（英語）</summary>

**[Play Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/)**

The new free-play edition is complete and published.

![Base Mahjong title screen](../base-title.webp)

##### What’s included

- **16 characters** with distinct CPU strategies, numbered portraits, and five-axis playing-style charts.
- Manual selection, random opponents, seat swapping, and saved lineups.
- **448 personality-specific lines** across seven situations, including riichi, calls, consecutive unsuccessful draws, and wins.
- Separate illustrations for riichi, calls, wins, and yakuman.
- Four selectable table themes with independently customizable tile backs.
- Customizable music for 11 situations, including riichi, chasing riichi, and the final hand.
- Larger character portraits and responsive layouts.

![Character selection](../base-pick.webp)

![Riichi presentation](../base-riichi.webp)

Base is now the only selectable Game. Tsukikage remains available for resuming older saves. The new architecture allows each future Game to define its own title screen, controls, characters, artwork, music, and themes.

The characters share four original action illustrations with individually rendered forehead numbers. Personality dialogue uses captions, while standard mahjong declarations retain their existing voices.

##### Verification

All 113 unit tests and all four GitHub Actions suites passed. I also tested 16 complete East–South matches covering 172 hands, and verified the published game in Chromium, Firefox, and WebKit. Mobile checks used emulated viewports.

- [Source code](https://github.com/hiroshi-manabe/base-mahjong)
- [Comparative research](https://github.com/hiroshi-manabe/base-mahjong/tree/main/docs/research)
- [CPU design and implementation](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/base-cpu.md)
- [Successful deployment](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50622345227)

</details>

**編集注**　通常時は[記録270](#turn-270)で選んだC案をSVGで描く。リーチ・鳴き・和了・役満にはそれぞれ[場面ごとの絵に各人の番号を重ねる方法](https://github.com/hiroshi-manabe/base-mahjong/blob/16e9947/src/games/base/art.js)を採用した。

---

[← 前章](036-reveal-center.md)　·　[会話の目次](README.md)　·　[次章 →](038-dialogue-and-orientation.md)
