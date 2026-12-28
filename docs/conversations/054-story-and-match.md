# 第54章　星待麻雀で物語から対局を呼び出す

2026年12月24〜26日（日本時間）　·　[← 前章](053-authored-surfaces.md)　·　[会話の目次](README.md)　·　[次章 →](055-missions-and-powers.md)

物語の途中で指定した相手と打ち、結果によって行き先を変える。星待麻雀でこの往復を作り、保存と再開をどちらが担当するか、短い台本とJavaScriptをどう組み合わせるかを試した。書き換え後の分量と、仲間になった人物をほかのモードで使える条件も検討した。

関連資料　[独自モード](../game-modes.md)・[シナリオの書式](../game-scripting.md)・[星待麻雀の台本](../../tests/games/journey/journey.story)・[乗車券の処理](../../tests/games/journey/ticket.js)

<a name="turn-385"></a>

## 385　独自モードから対局を呼び出して物語に戻る

**開発者**

> ありがとう。あと、これはただのアイデアなんだけど、レベル2では、例えばストーリーモードみたいなのを実装するみたいなのもできてもいいかなと思っている。独自のモードを実装して、好きなところからリンクできて、その中ではスクリプトで好きなようにできて、必要に応じて設定したメンバーで試合をしたりできる、みたいな。どうかな。今回は実装しないでいい。

**Codex の回答要旨**　レベル2で作品独自の画面や進行をJavaScriptで書き、対局者などを指定して共通の対局を呼び出す案を示した。中断後も正しい章に戻り、報酬を二重に渡さずに済む仕組みが必要だとした。

<details>
<summary>Codex の返信原文（英語）</summary>

I think this is an excellent direction for Level 2. It would make Base Mahjong useful as a framework for developing entire mahjong games.

Currently, Level 2 primarily customizes existing screens and events. I would extend it with **custom game modes**.

##### Proposed architecture

| Responsibility | Framework | Game author |
|---|---|---|
| Mahjong rules and scoring | ✓ | |
| CPU opponents | ✓ | Configuration |
| Match presentation | ✓ | Customizable |
| Match lifecycle and restoration | ✓ | |
| Story progression | | ✓ |
| Dialogue and branching | | ✓ |
| Maps, inventories, relationships | | ✓ |
| Custom screens and interactions | | ✓ |

A game author could register a mode and link to it from the title screen, character profiles, match results, or another custom mode.

##### What a story mode might look like

```javascript
export default async function story({ ui, matches, save }) {
  await ui.scene('arrival');
  await ui.dialogue('fox', '待っていたよ。');

  const result = await matches.play({
    opponents: ['fox', 'crane', 'owl'],
    format: 'east',
    difficulty: 'strong',
    statistics: 'separate',
  });

  if (result.player.rank === 1) {
    await ui.scene('victory');
    await save.update({ chapter: 2 });
  } else {
    await ui.scene('defeat');
  }
}
```

This is illustrative. Authors should also be free to implement their own interfaces using HTML, CSS, Canvas, or other JavaScript libraries.

The framework would provide a few essential capabilities.

- **Navigation** — enter and exit custom modes from registered locations.
- **Match invocation** — specify participants, rules, difficulty, presentation and return destination.
- **Results** — receive final standings, scores, winning hands and other relevant records.
- **Persistence** — save arbitrary game-specific progression independently of free-play saves.
- **Lifecycle management** — handle interruptions, restoration, audio and cleanup.

One particularly important detail is restoration. If the browser closes halfway through a story match, resuming it should eventually return the player to the correct story chapter, without awarding the same reward twice.

##### Other possibilities

The same mechanism could support considerably more than story mode.

| Mode | Example |
|---|---|
| Tournament | 16 characters competing in elimination rounds |
| League | Cumulative standings over multiple matches |
| Character challenge | Defeat a particular opponent under specified conditions |
| Adventure | Explore locations and encounter opponents |
| Management | Recruit players and manage a mahjong club |
| Training | Complete objectives against particular CPU personalities |
| Daily challenge | Play a predetermined scenario |

##### Where I would draw the line

I would keep the framework deliberately neutral about storytelling. There is little reason to build a proprietary dialogue scripting language, quest system, or inventory system into Base Mahjong itself.

Instead, **the framework should allow an independently written JavaScript application to invoke a fully functional mahjong match and then regain control when it finishes.**

That also preserves the seamless relationship between the two customization levels. A creator could build nearly everything with Level 1, add a single JavaScript story mode, and continue using the standard match interface throughout.

I would consider this one of the most valuable remaining extensions to Level 2.

</details>

<a name="turn-386"></a>

## 386　独自モードの設計案と検証手順をまとめる

**開発者**

> じゃあ、その方針について、まずは文書化しておいて。

**Codex の回答要旨**　独自画面への入口、対局の設定と結果の受け取り、フリー対局から独立した保存や成績、中断からの復帰を文書化した。最初の動作確認には全2章の物語を使う案を記した。

<details>
<summary>Codex の返信原文（英語）</summary>

Documented the proposed Level 2 custom mode framework in [docs/game-modes.md](../game-modes.md).

It covers custom navigation, scripted progression, configurable matches, result handling, independent saves and statistics, and recovery after interruptions.

I also defined a two-chapter story mode as the first proposed implementation test and linked the document from the existing framework guides.

All documentation links were verified. No implementation or publication was performed.

</details>

---

**12月26日**

<a name="turn-387"></a>

## 387　星待麻雀で物語と六つの課題対局を試す

**開発者**

> じゃあ、その方針でフレームワークを拡張して。

**Codex の回答要旨**　タイトルや雀士一覧、最終順位から独自モードに入れるようにし、星待麻雀に全2章の物語、課題対局、旅の手帳を用意した。確定した結果を渡して呼び出し元を開き直し、再読み込み後も物語が二重に進まないようにした。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented the Level 2 custom-mode framework.

**Play the local demo — 星待麻雀**

〔Story mode preview〕

The framework now supports:

- Custom JavaScript screens, navigation and nested modes.
- Entry points from the title, character gallery and final standings.
- Matches with specified characters, rules, difficulty and themes.
- Branching based on match results.
- Independent progress, suspended matches, statistics and backups.

The demo includes a two-chapter story, six character challenges and a travel notebook.

I used a reload-safe mechanism that reopens the calling mode with the confirmed result, so interrupted matches and failed saves can recover without advancing the story twice.

**Verification:** All 379 unit tests passed. Browser tests passed in Chromium, WebKit and Firefox, including recovery and separation from free play.

[Framework documentation](../game-modes.md) · Example implementation

Everything remains local and unpublished. Base and Tsukikage retain their existing menus.

</details>

<a name="turn-388"></a>

## 388　対局前の保存と順位による分岐をInkで試す

**開発者**

> ありがとう。ストーリーモードだけど、簡単なスクリプトのサポートも入れてもいいんじゃないかな。NScripterとか。問題がなければそのまま入れてもいいかも。調べてみて。

**Codex の回答要旨**　既存のシナリオ用処理系を比較し、Inkに麻雀用の命令を加える案を勧めた。日本語の会話や選択肢、対局直前の保存と復帰、全順位の分岐を3種類のブラウザーで確認した。仮の順位を与えて試したため、対局エンジンとの接続は未検証だった。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think adding scripting support is worthwhile. **My recommendation is to adopt Ink as the scripting engine and provide a small set of mahjong-specific commands.** This would allow authors to create story modes without writing JavaScript.

##### Comparison of existing engines

| Engine | Browser support | License | Suitability |
|---|---|---|---|
| [NScripter](../research/sources.md#s682) | No official browser runtime found | Proprietary terms | Excellent reference for syntax |
| [OnscripterYuri](../research/sources.md#s683) | WebAssembly | GPL-2.0 | Possible, but substantial integration work |
| [TyranoScript](../research/sources.md#s684) | Native browser support | [Engine redistribution restricted](../research/sources.md#s685) | Good reference for presentation |
| [SKYNovel](../research/sources.md#s686) | PixiJS/WebGL | MIT | Good for full visual novels |
| [Monogatari](../research/sources.md#s687) | Native browser support | MIT | More functionality than we currently need |
| **[Ink / inkjs](../research/sources.md#s688)** | JavaScript | MIT | **Best fit** |

Interestingly, NScripter's original author [explicitly permits independent implementations of its scripting syntax and file formats](../research/sources.md#s689), including commercial ones. Developing our own compatible subset is therefore also a reasonable option.

##### I actually tested Ink

I downloaded inkjs 2.4.1 into a temporary directory and tested it independently of the repository.

The following Japanese scenario compiled and ran successfully.

```ink
VAR rank = 0

澪「朝凪行きの切符、あと一枚だよ」 # speaker mio

+ [卓につく] -> duel
+ [駅に戻る] -> leave

=== duel ===

澪「一局、勝負しよう」 # match last_train

{rank == 1:
    澪「おめでとう。窓側、空いてるよ」 # scene dawn
- else:
    澪「もう一局、間に合うよ」 # scene retry
}

-> END

=== leave ===

改札を離れた。
-> END
```

I simulated the match interruption by saving the story at `# match last_train`, destroying the browser page, restoring it in a new page, and supplying each possible finishing rank.

| Test | Chromium | WebKit | Firefox |
|---|---|---|---|
| Japanese dialogue | ✓ | ✓ | ✓ |
| Choices | ✓ | ✓ | ✓ |
| Match command detection | ✓ | ✓ | ✓ |
| Save and restore | ✓ | ✓ | ✓ |
| Branching for all four ranks | ✓ | ✓ | ✓ |

The runtime is also reasonably small.

| Component | Measured size |
|---|---:|
| Runtime, gzip-compressed | 30.6 KiB |
| Runtime and compiler, gzip-compressed | 59.4 KiB |
| Compiled example scenario | 899 bytes |
| Example save state | 487 bytes |

The compiler could run during the build, with the runtime loaded only when a game actually uses it.

Ink also has an existing free editor, [Inky](../research/sources.md#s690), for writing and testing branching scenarios.

##### How I would integrate it

Ink would handle dialogue, choices, variables, conditions and branching. Base Mahjong would provide a presentation layer and interpret additional tags.

For example, the following would be our own supported commands.

| Proposed command | Purpose |
|---|---|
| `# bg station` | Change background |
| `# show mio left` | Display a standing portrait |
| `# face mio happy` | Change expression |
| `# speaker mio` | Set the speaker |
| `# voice greeting01` | Play a voice clip |
| `# bgm evening` | Change music |
| `# se door` | Play a sound effect |
| `# fade 500` | Transition over 500 ms |
| `# match last_train` | Start a predefined match |
| `# mode notebook` | Open another custom mode |

Match definitions would remain in the game's configuration. The script could access the resulting rank, score, opponents' rankings and other public results.

The existing custom-mode framework already provides most of the infrastructure needed for this.

##### Where it belongs in our customization model

I would preserve the existing two-level structure.

- **Level 1:** Static configuration, artwork, music and ordinary UI customization.
- **Optional scripting:** Authors can create complete stories using text files, without JavaScript.
- **Level 2:** Authors can extend the scripting commands, replace the presentation layer or implement completely independent modes.

Scripting would bridge the two levels naturally.

I would also provide standard visual-novel components such as text reveal, dialogue history, automatic progression, skipping previously read dialogue, portraits, choices and save/load. Their appearance should be customizable per game.

**My preference is to use Ink substantially as supplied**, retaining its MIT notices, rather than maintaining another scripting language ourselves. NScripter and TyranoScript would be valuable references for the Japanese authoring experience and visual presentation.

The experiment used simulated match results. Full integration with the mahjong engine remains to be tested. I haven't changed the repository or installed any project dependencies.

</details>

編集注　Inkはこの時点の候補。星待麻雀で採用したのは、[台本とJavaScriptを組み合わせる方式](054-story-and-match.md#turn-390)だった。

<a name="turn-389"></a>

## 389　短いシナリオにJavaScriptを組み込む

**開発者**

> そうだね。もっとも、今は誰でもJavaScriptを書くのは難しくなくなってるから、どちらかというとトークン節約の手段という感じかもしれない。NScripter的なスクリプトをベースに、JavaScriptのミックスインも容易にできるようにしたほうがよさそうだ。元々開発者は何でもできるから、セキュリティーとかはそんなに重視しなくていいだろう。

**Codex の回答要旨**　記述量を減らす目的から、会話や分岐にはNScripterを参考にした簡潔な独自構文を使い、複雑な処理はJavaScriptで書く案に改めた。実行途中の状態は保存しにくいため、対局には復帰可能な専用命令を設けるとした。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. That changes my recommendation somewhat. If the primary objective is **conciseness and efficient development, including AI-assisted development**, a small NScripter-inspired language with seamless JavaScript integration may be preferable to Ink.

For example, I would like an author to be able to write something like this.

```text
*station
bg station
bgm evening
show mio left

澪「朝凪行きの切符、あと一枚だよ」@
澪「一局、勝負していかない？」@

select "勝負する", *duel, "帰る", *leave

*duel
match last_train
if rank == 1 goto *win
goto *lose

*win
face mio happy
澪「おめでとう。窓側、空いてるよ」@
goto *chapter2

*lose
face mio sad
澪「残念。もう一局どう？」@
```

And whenever more complicated logic becomes necessary, JavaScript could be inserted directly.

```text
*reward

js {
    const bonus = calculateBonus(result);
    progress.money += bonus;
    progress.reputation += result.player.rank === 1 ? 10 : 2;

    if (progress.reputation >= 50)
        unlockCharacter("rin");
}

澪「これ、今日の賞金だよ」@
```

Authors could also register their own commands.

```javascript
commands.weather = async (ctx, type) => {
    await ctx.effects.changeWeather(type);
};
```

Which would then become available naturally in the scenario.

```text
weather rain
bg station_night
se thunder
澪「降ってきちゃったね」@
```

##### Design principles

- **Keep ordinary scenarios extremely concise.** Dialogue, backgrounds, expressions and music should require minimal syntax.
- **Use JavaScript for complex logic.** Avoid developing our own general-purpose programming language.
- **Allow commands to be extended and overridden.** Individual games should be able to define their own vocabulary.
- **Compile scripts at build time.** Report errors with original filenames and line numbers.
- **Support automatic saving and restoration.** Treat dialogue, choices and matches as natural checkpoints.

Regarding security, I agree that a sandbox would be unnecessary for trusted game authors who already have access to Level 2 JavaScript. I would retain the distinction between trusted source files and external data such as imported saves, which should never be executed as code.

The more important engineering challenge is **resumption**. Arbitrary JavaScript execution cannot generally be serialized, so JavaScript blocks should have well-defined completion boundaries. Matches and other operations that can survive reloading should use dedicated resumable commands.

Given these objectives, I would now favor a small, independently implemented NScripter-inspired interpreter with JavaScript integration. Ink would remain a viable alternative for individual game authors who prefer its narrative tools.

</details>

<a name="turn-390"></a>

## 390　星待麻雀の物語を独自の書式で書き直す

**開発者**

> じゃあ、その方針で実装してみて。星待麻雀のストーリーモードも、JavaScriptのミックスインも含めて、そのやり方で書き直してみて。文書化もお願い。今回はまだ公開しないでいい。

**Codex の回答要旨**　会話、選択肢、分岐、対局、絵と音の切り替え、自動保存と再開に対応する.story形式を実装した。星待麻雀でJavaScriptとの併用を試し、実際の対局や保存失敗からの復帰を確認した。従来のJavaScriptだけのモードも使える。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented locally, including the rewrite of 星待麻雀.

**Try 星待麻雀** — select 「物語」.

〔星待麻雀 story mode〕

###### Story scripting

The new `.story` format supports dialogue, choices, branching, matches, backgrounds, portraits, music, and automatic save/resume. JavaScript can be mixed in wherever needed.

```text
*duel
match train
js {
  progress.rank = rank;
  progress.score = result.player.score;
}
if rank != 1 goto *retry
goto *cleared
```

It takes inspiration from NScripter while using its own syntax. Existing JavaScript-only modes remain supported.

###### Documentation and examples

- [Author guide](../game-scripting.md)
- [Minimal example without JavaScript](../../tests/games/journey/short.story)
- [星待麻雀 story script](../../tests/games/journey/journey.story)
- [JavaScript mix-in and custom presentation](../../tests/games/journey/ticket.js)

All 394 unit tests passed. Browser tests passed in Chromium, WebKit, and Firefox, including actual matches, interrupted sessions, and recovery from failed saves.

**Nothing has been published.**

</details>

<a name="turn-391"></a>

## 391　書き直しで増えたトークン数を調べる

**開発者**

> ありがとう。ところで、今回の星待麻雀の書き直しで、実際のところ、JavaScriptだけで書いてたときと比べてどれぐらいスクリプトの量を減らせたかな。別の作者が書いたときのトークン削減につながるかはわからないけど。

**Codex の回答要旨**　星待麻雀の物語部分をo200k_baseで数えると、旧版の1,444トークンから2,044へ41.6％増えた。切符を模した画面用のJavaScriptが約半分を占め、機能をおおむねそろえても16.5％増だった。長編での削減効果は未確認とした。

<details>
<summary>Codex の返信原文（英語）</summary>

Interestingly, **the rewrite actually increased the total token count.**

I recovered the original JavaScript implementation and measured both versions using `tiktoken` with `o200k_base`.

| Implementation | Lines | Tokens |
|---|---:|---:|
| Original `story.js` | 98 | 1,444 |
| New `journey.story` | 103 | 1,023 |
| New `ticket.js` | 86 | 1,021 |
| **New total** | **189** | **2,044** |

That's a **41.6% increase**.

Even after adjusting for the new features, the result is somewhat disappointing.

| Comparison | Tokens | Change |
|---|---:|---:|
| Original | 1,444 | — |
| Current implementation | 2,044 | +41.6% |
| Excluding new conversations | 1,799 | +24.6% |
| Approximately matching the original functionality | 1,682 | +16.5% |

The main reason is that 星待麻雀 retains its custom ticket-shaped interface. The JavaScript required for that presentation accounts for approximately half the new implementation.

###### Where the scripting approach could pay off

The [minimal example](../../tests/games/journey/short.story), which uses the framework's standard presentation, requires only **175 tokens**.

I would expect the scripting approach to become more economical as a story grows, particularly when adding:

- Additional conversations and branching choices
- More chapters using existing presentation components
- Character appearances, expressions, and music changes
- Matches with different victory conditions

The custom presentation has a relatively large fixed cost, while additional scenes can reuse it.

My assessment is that **the current implementation demonstrates improved separation of responsibilities and readability, but has yet to demonstrate token efficiency.** A comparison using a substantially longer story would be worthwhile before drawing conclusions about that.

</details>

<a name="turn-392"></a>

## 392　物語の仲間とフリー対局での解放を分ける

**開発者**

> なるほど。まあ、それは選択肢だから、結果的にみんなJavaScriptで書くことになったとしても特に問題はないかな。ところで、ストーリーモード中のプレイアブルキャラクター追加とかは必要になってくるんじゃないかと思うけど、そのあたりはどうかな。

**Codex の回答要旨**　対局ごとに主人公を指定できる一方、登録した全員が最初からフリー対局と雀士一覧に出ていた。各雀士の見せ方、自分で選べるか、相手にできるかを別々に指定し、物語内の一時参加と作品全体での解放を分ける案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. I think **character unlocking belongs in the framework**, especially now that we support story modes.

There are several distinct situations worth supporting.

| Situation | Example |
|---|---|
| Story-specific protagonist | Chapter 2 is played from another character's perspective. |
| Temporary guest | A character is playable for one particular match. |
| Party recruitment | A defeated opponent joins the protagonist's group. |
| Permanent unlock | Completing a chapter makes a character available in free play. |
| Hidden character | A secret opponent appears only after certain conditions are met. |

###### What already works

The current framework allows a story to specify any registered character as the player or an opponent for each match.

However, **all registered characters are currently available in free play and the character gallery from the beginning**. There is no shared unlocking mechanism.

###### My proposed design

I would register every character in advance in `game.json`, with three independently configurable properties.

- **Visibility** — hidden, silhouette, or fully revealed.
- **Playability** — whether the player can select them.
- **Opponent availability** — whether they can appear in free play, including random selection.

Story modes could then change these through simple commands.

```text
*encounter
reveal rin
凛「私に勝てたら、旅に付き合ってあげる」@
match rin_duel
if rank != 1 goto *retry

unlock rin
凛が仲間になった。@
```

The equivalent JavaScript would be equally straightforward.

```js
ctx.roster.unlock('rin');
```

I would also distinguish two scopes of progress.

- **Story progress** — recruitment, temporary availability, chapter-specific restrictions. Resetting the story can reset these.
- **Game-wide progress** — permanent unlocks shared by free play and other modes within the same Game. These survive restarting the story.

###### Framework boundaries

The framework should handle availability, persistence, character selection, random selection, and gallery presentation. The author should decide the conditions for unlocking characters.

I would avoid supporting arbitrary new character definitions created at runtime for now. Pre-registering characters keeps artwork, voices, CPU personalities, statistics, and saved matches consistent.

For 星待麻雀, we already have a convenient test case. We could start with the four first-chapter characters available, introduce 凛 and 岳 in the second chapter, and unlock them for free play through story progression.

That would make 星待麻雀 a considerably more useful reference implementation, too.

</details>

<a name="turn-393"></a>

## 393　星待麻雀の第2章で主人公を選び雀士を解放する

**開発者**

> じゃあ、それをお願い。

**Codex の回答要旨**　雀士の表示と自分用・相手用の解放を個別に制御できるようにした。第2章では湊か凛を選べる。1位で凛と岳がフリー対局に加わり、物語をやり直しても使える。報酬の検証では1位の結果を模擬した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented character recruitment and unlocks in the shared framework.

- Characters can be hidden, shown as silhouettes, or fully revealed.
- Playable characters and available opponents can be unlocked independently.
- Temporary story companions remain separate from permanent unlocks.
- Both story scripts and JavaScript can control these features.

###### 星待麻雀

Chapter 2 now lets you switch between 湊 and 凛. Finishing first unlocks both 凛 and 岳 for free play, even after restarting the story.

〔Chapter 2 character selection〕

Try 星待麻雀 locally · [Author guide](../game-modes.md#雀士の登場と解放)

All **406 unit tests passed**, along with browser tests in Chromium, WebKit and Firefox. The unlock tests use a simulated first-place result to exercise the reward path reliably.

Everything remains local and unpublished.

</details>

---

[← 前章](053-authored-surfaces.md)　·　[会話の目次](README.md)　·　[次章 →](055-missions-and-powers.md)
