# 第7章　立直演出の比較から「紅月」の試作へ

2026年12月12日（日本時間）　·　[← 前章](006-table-layout.md)　·　[会話の目次](README.md)　·　[次章 →](008-kogyoku.md)

タイトルから精算まで同じ場面を複数の画風で試した。比較では、商業作品を見分けられるかと、どちらの画面を高く評価するかを分けて調べた。

関連資料　[比較条件と集計](../research/visual-review.md)・[商業作品と比べた72組の記録](../research/visual-comparisons.csv)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-057"></a>

## 057　対局中の演出を見直す順序

**開発者**

> さて、ここらへんで、この麻雀のキャッチー化プロジェクトを始めたい。そのために、既存のゲームを研究してほしい。メジャーどころのゲームBとか、ゲームEとか、古いけどぼくが好きなゲームD（今でも更新されてる）とか、その他、君が調べてメジャーだと思われる麻雀ゲームを、そのゲームの効果などについて徹底的に研究して、ここでの実装計画を立ててほしい。

**Codex の回答要旨**　ゲームDの卓、ゲームCの進行と設定、ゲームBの宣言演出を参考に、まずロン・ツモ・ポンの操作、対象牌の強調、点数移動を試作する案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

For 月影麻雀, I’d make **Game D the primary reference for the table, Game C the reference for pacing and settings, and Game B the reference for giving declarations character**. The first release should focus on three moments the player sees every match: **spotting a call or win, seeing where it happened, and understanding who paid whom**. I’d build those before spending time on bespoke yakuman sequences.

**What the benchmarks do well**

I compared your Game D screenshots and gameplay notes with official guides, storefront materials, and published effect previews. The sources establish which effects exist and what triggers them. Exact durations and default behavior across versions still need frame-by-frame gameplay capture. The timings below are proposed budgets for 月影麻雀.

| Game | What stood out | What to take into 月影麻雀 |
|---|---|---|
| **Game D HD** | In your captures, a gold **チー** prompt appears near the action, while the large red **アガリ** button has a distinct shape and visual weight. The four scores stay at the center, and the result shows signed changes at the players’ positions. Your gameplay notes also describe seeing the difference between 手出し and ツモ切り during the discard. | Make a winning opportunity unmistakable at a glance. Keep the source tile and affected seats in view. Use explicit **ロン** and **ツモ** labels, and show payments where players already look for scores. [Official iPad listing](../research/sources.md#s019) · [Publisher’s 3D redesign announcement](../research/sources.md#s052) |
| **Game B** | Official previews treat **立直演出** and **和了演出** as separate categories, with different artwork and themes for each. The same public event can have several visual treatments. | Give riichi and wins distinct motion and sound. Pair them with the game’s existing portraits and voices so the seat and declaration are identifiable even in a short sequence. [Official effects preview](../research/sources.md#s053) · [Official decoration announcement](../research/sources.md#s054) |
| **Game E mobile** | The publisher documents a dedicated **アガリ雷演出** that is disabled in low-load mode. Its customization guide also shows that small objects, including the riichi stick, carry visual identity. | Give the win one decisive audiovisual accent. Make the effect optional and make the riichi stick itself readable after the animation ends. [Official low-load settings](../research/sources.md#s055) · [Official customization guide](../research/sources.md#s056) |
| **Game C** | The arcade guide distinguishes call, riichi, deal-in, and win cut-ins, as well as hand-improvement effects and an audible win prompt. It also offers a **標準／シンプル** switch. The app lets players preview a win button and its sound, including its normal and yakuman variants. | Treat an available action, a confirmed declaration, and a result as three separate events. Give each a clear cue, with one setting to shorten or suppress decorative effects. [Arcade effect settings](../research/sources.md#s057) · [App win effects and previews](../research/sources.md#s058) |
| **Game F** | Official examples give individual yakuman, including 大三元 and 九蓮宝燈, their own sequences. This is the clearest reference for making a rare result feel specific to the hand. | Start with one strong yakuman sequence. Add hand-specific artwork after the shared flow works well and the player can skip it immediately. [大三元](../research/sources.md#s059) · [九蓮宝燈](../research/sources.md#s060) |
| **Game A** | The official guide is a useful competitive reference for replay and information visibility. It explicitly recognizes that sound can reveal information about a hand. | Review effects from each seat’s perspective. Opponent effects should depend only on what the local player can see or hear. Keep the settled table legible in simplified mode. [Official manual](../research/sources.md#s002) |

**Implementation plan**

**1. Make the tap obvious and the outcome traceable**

- Give **ロン／ツモ** the strongest button treatment, with one short entrance and a stable position above the hand. Put **ポン／チー／カン／リーチ** in the same action area at lower emphasis. Keep **見送り** easy to reach. Use a steady outline on the relevant discard so the player can see what they’re responding to.
- On a confirmed call, briefly mark the acting seat and claimed discard, then show the completed meld. Aim for **200–350 ms** of motion that can overlap normal progression. For ordinary discards, keep the short **バシッ** and the distinction between 手出し and ツモ切り. Animate a temporary copy into the reserved slot so laid tiles stay fixed. Opponent hand discards can start near the rack’s center.
- For iPhone SE-sized views, reserve controls above the rack and keep the river clear. Test different aspect ratios, including short landscape, so the interaction works beyond one device model.

**First release gate:** In a short playtest, players can identify the available action and the source tile without prompting. Tapping through a call never moves an existing discard or covers the hand.

**2. Give each dramatic moment a distinct sequence**

月影麻雀 already has seat portraits, a riichi cut-in, voiced calls, and narrated yaku. Build on those assets with a consistent visual style using ink, warm gold, and the existing table art.

| Event | Proposed sequence |
|---|---|
| **Opening / オーラス / extension** | Show a brief, readable round title during dealing. Give オーラス or 南入／西入 a small label when applicable. Keep the current round visible at the center after the title fades. |
| **Riichi** | Start from the declaring seat and mark the declaration discard. Use the existing portrait and voice for a **600–850 ms** cut-in, with the accepted stick visible at that seat afterward. Test a declaration discard that gets called and one that deals in. |
| **Ron / tsumo** | For ron, mark the actual discard and winner. For tsumo, mark the drawn tile and winner. Pair the voice with a short accent and open the hand and verdict within **about one second**. Give the narration and mandatory controls room in the audio and visual mix. |
| **Scoring** | Show the hand and headline score promptly. Make **結果を表示** available throughout the voiced yaku sequence. Follow with seat-aligned signed changes such as **−8,000** and **+8,000**, then settle the center scores. Show honba and riichi deposits in the breakdown. For double ron, make both winners and the payer’s total easy to reconcile. |
| **Draw / final standings** | For an exhaustive draw, keep the seat-by-seat tenpai reveal on the table and finish with the signed transfers. Give match completion a separate beat for final placing and score. |
| **Mangan and above** | Vary the impact by result. Start with a stronger title and sound for high-value hands, plus one short original yakuman sequence. Judge a standard one-han ron beside it so ordinary wins still feel satisfying. |

**3. Give players control over pace**

Offer **標準／シンプル**. Standard plays the brief sequences above. Simple uses static seat and tile highlights and opens the same result immediately. Respect the OS reduced-motion setting, and keep voices, effects, and BGM independently adjustable. A win cue should happen once when the prompt opens, including after a slow render, and the declaration voice should take precedence over the sound effect. Keep BGM paused during the result flow and resume it when ordinary play returns.

Use the existing `table-effects.js` for table cues, `win-show.js` for the result flow, and `sound.js` for sound timing. Trigger effects from accepted game events. Keep the artwork used in ordinary matches ready before play, and give any later optional artwork a static fallback. That lets a slow connection, a skipped sequence, or a restored save reach the same settled state.

**4. Verify with repeatable hands and full matches**

Before settling the final timings, record a compact reference set for **call availability → tap → meld**, **riichi → stick**, and **win → result → payment**. Use the same checkpoints in 月影麻雀 and measure time to the actionable control, time to readable results, and how long the effect obscures the table.

Test self and opponent calls, ron, tsumo, double ron, exhaustive draw, yakuman, and save/resume. Check muted audio, reduced motion, background-tab recovery, and slow loading. In WebKit at iPhone SE and iPad sizes, verify equal discard dimensions across all four seats, fixed discard positions, and no overlap with melds or action controls. Finally, compare the current build and the prototype over a full 東風戦. Ask players where their eyes went, whether they could tell who paid, and which effects they started skipping.

The first prototype I’d build is **one playable ron, one tsumo, and one pon**, each with the new prompt, a clear source tile, and immediate settlement where applicable. Those three scenes will tell us whether the game feels more responsive and expressive before we apply the treatment across the match. This turn covers research and planning. No game code changed.

</details>

<a name="turn-058"></a>

## 058　操作ボタンと宣言表示の三案

**開発者**

> 実装前に画像とかモックとかを先に作って方向性を探るのはどうかな。

**Codex の回答要旨**　「金縁」「墨と朱」「簡潔」を同じ卓で試作し、スマートフォン幅で精算まで確認した。選択時は金縁、和了確定時は墨と朱を使う案を勧めた。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I made an interactive mockup using the current 月影麻雀 table.

- **金縁** makes ロン and ツモ stand out with a warm gold button.
- **墨と朱** uses a vermilion button and an angled declaration banner for more impact.
- **簡潔** uses quieter controls and a shorter declaration.

Switch between PC and phone views, then try **ロン**, **ツモ**, **ポン**, or **リーチ**. Ron and tsumo continue to a sample settlement with signed changes beside the center scores. I verified all three styles through settlement in WebKit at phone width.

My starting pick is **金縁 for action buttons, with 墨と朱 reserved for confirmed wins**. That gives the moment before the tap a clear cue and the win itself a distinct payoff. This is a screenshot-based mockup with sample scores. The game code is unchanged.

</details>

<a name="turn-059"></a>

## 059　九作品のリーチ演出の資料

**開発者**

> 例えば、「リーチ」のシーンを、既存の多くの麻雀ソフトについて集めてみて。

**Codex の回答要旨**　実戦映像や公式画像などを九作品分集め、確認できた範囲を記した。牌と打牌音、肖像と筆文字、宣言後の曲の切り替えを同じ手牌で比べる案を示した。

<details>
<summary>Codex の返信原文（日本語）　·　参照先は記号表記</summary>

**リーチの場面を比較できる資料を9作品分集めました。** まず見るなら、ゲームGの実戦クリップ、ゲームK・モバイル版のプレイ動画と静止画、ゲームCの公式カットイン画像、ゲームBの装飾PVの4本です。それぞれ、音楽、牌の動き、画面の切り替え、キャラクター表現に違いがあります。

**リーチ演出を直接見比べられる資料**

| 作品 | 見どころ | 資料 |
|---|---|---|
| **ゲームG** | キャラクターのカットインから、専用の「リーチソング」が流れる対局へつながる。宣言の一瞬と、その後の数巡の雰囲気をセットで見られる。 | [登場人物の立直曲が流れる実戦クリップ](../research/sources.md#s061) · [画像と解説](../research/sources.md#s062) |
| **ゲームK・モバイル版** | 自家リーチでツモ牌に寄る。人物を画面いっぱいに出す方式とは別に、**宣言する牌そのもの**に視線を集める例。記事後半に該当する静止画もある。 | [プレイ動画](../research/sources.md#s063) · [静止画付きの試遊記事](../research/sources.md#s064) |
| **ゲームC・AC版** | 公式ガイドにリーチ専用のカットイン画像がある。宣言前のホワイトアウトも別項目で紹介されている。標準／シンプルを切り替えられるので、演出の強さを比較する基準にもなる。 | [リーチカットインの画像](../research/sources.md#s065) · [公式の演出設定](../research/sources.md#s057) |
| **ゲームB** | 装飾ごとの立直演出を比べられる。3月PVの「揮毫」は筆文字を使う月影麻雀に近い題材。同じ作品の別テーマも並べると、演出自体の印象を比較しやすい。 | [「揮毫」を収録した公式PV](../research/sources.md#s053) · [別テーマの公式PV](../research/sources.md#s066) |

**実戦映像や静止画を照合するための資料**

| 作品 | 今回集めたもの | 資料 |
|---|---|---|
| **ゲームD・HD版** | 以前送ってもらった対局画像では、**中央の点数表示の縁に残る立直棒**と河を一緒に確認できる。今回は宣言直前から棒が置かれるまでの映像を特定できなかった。 | [iPad版の公式画像](../research/sources.md#s019) · [対局画面付きレビュー](../research/sources.md#s067) |
| **ゲームE・スマホ版** | 公式ガイドで、自家リーチに対局BGMを割り当てられることを確認。実戦配信は宣言と復帰の流れを探すための素材で、該当時刻は未確認。 | [実戦配信](../research/sources.md#s068) · [公式BGM設定](../research/sources.md#s069) |
| **ゲームF** | 対局中のリーチ演出と立直棒を装飾で変更できる。レビューには対局画面がある。標準演出を一連で確認できる短い映像は未特定。 | [画面付きプレイレビュー](../research/sources.md#s070) · [公式動画チャンネル](../research/sources.md#s071) |
| **ゲームA** | リーチ判断を扱う対局動画。派手なカットインを比較するというより、宣言後に卓と河をどう読み続けられるかを見るための素材。該当時刻は未確認。 | [ゲームAの対局動画](../research/sources.md#s072) · [公式マニュアル](../research/sources.md#s002) |
| **ゲームN・後継版** | 発売元の説明書で、旧世代の家庭用ソフトのリーチ操作を比較できる。今回は操作資料までで、宣言時の動きや音は未確認。 | [発売元の説明書 p.15](../research/sources.md#s073) |

月影麻雀の次のモックでは、**同じ手牌・同じ宣言牌・同じ声**で、①牌と打牌音を主役にする、②肖像と筆文字を短く出す、③宣言に続いてBGMを切り替える、の3案を見比べたいです。どの案も、**宣言牌を選ぶ → 打つ → 立直棒が残る → 次の人が打つ**まで通して見せると、見栄えに加えて、誰がリーチしたかと対局に戻るテンポも判断できます。特にゲームDは、演出が消えた後の卓の見やすさを確認する基準にしたいです。

</details>

<a name="turn-060"></a>

## 060　ブラウザでの演出と初回再生

**開発者**

> それらの麻雀ゲームは、このリポジトリとは違うレベルのキャッチーさがあるよね。一方、それらは独立したアプリであり、HTMLではないという違いがある。HTMLでは実装するのは難しいかな。返事は英語で。

**Codex の回答要旨**　肖像や筆文字の動きはブラウザでも実現できると説明した。iPhoneのSafariで初回のリーチ時に画像と音声が間に合うか、宣言から次の手番まで通して試すよう勧めた。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

Yes, we can reach that level of polish in the browser. **The harder part is designing and producing the riichi sequence.** The browser can animate a portrait and brush lettering, emphasize the declaration tile, place the riichi stick, and mix the voice, tile impact, and music. Game B is itself playable in a browser, which makes it a useful benchmark.

Native apps have an advantage in controlling startup, audio, and performance across supported devices. For 月影麻雀, I’d pay particular attention to **the first riichi on iPhone Safari**. The artwork needs to be ready before the declaration, audio needs to be unlocked through a player interaction, and the animation needs to stay smooth while the table updates. We can prototype the sequence with CSS and Web Animations on the existing table. A 3D engine would only become relevant if we wanted a moving camera or a fully animated hand placing the tile.

The current mock compares the look of the buttons and banners. The next mock should let us **feel one complete riichi**: choose the discard, hear the voice and sharp tile impact, see the portrait sweep across, watch the stick land, and return to the next player’s turn. Running that sequence at full speed on an iPhone SE would tell us much more about the gap than another still image.

</details>

<a name="turn-061"></a>

## 061　タイトルから成績表示までの四つの画風

**開発者**

> リーチに限らず、全体的にキャッチーにしたいな。まずは画像生成とかを使って、キャッチーな麻雀ゲームのイメージをいろいろ考えてみてくれるかな。その際に、牌などのディテールは気にしないでいい。

**Codex の回答要旨**　画像生成で四案を作り、藍色と朱の版画調に、対局者の表情の変化と読みやすい点数表示を組み合わせる案を勧めた。牌姿と点数は仮のものとした。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I generated four visual directions for 月影麻雀. Each board shows the title screen, ordinary play, a win, and the results, so you can judge how the style carries through a whole match.

| Concept | What makes it catchy |
|---|---|
| **Moonlit Print** | Indigo felt, cream paper, and bold vermilion brushwork. The same visual style carries from the inn’s entrance to the win banner and the printed score sheet. |
| **Night Arcade** | Neon trim, angular controls, and oversized score changes. The action buttons grab your eye immediately, though the bright framing competes with the table during ordinary play. |
| **Rooftop Club** | Bright daylight, tactile buttons, and playful clay characters. This feels the most welcoming, and the controls have a shape and color you can recognize at a glance. |
| **Rivals at the Inn** | The opponents’ expressions make the match feel social. Reactions at the table and in the standings give even a loss some personality. The large portraits would need to move to the margins during play. |

My pick for 月影麻雀 is **Moonlit Print with the character reactions from Rivals at the Inn**. Give the title screen a host who welcomes you in, let the opponents react briefly at their seats, and use bold brushwork for calls, wins, and the score reveal. I’d also borrow Night Arcade’s clear score typography. Together, those choices would make the game feel more alive from the opening screen through the final standings.

These are concept boards. The tile faces, counts, and sample scores are placeholders.

</details>

<a name="turn-062"></a>

## 062　同じ局面を四つの画風で試すモック

**開発者**

> そうだね。もちろん、これをこのまま実装するのはいろいろ無理があるけど、これの自由さを参考に、キャッチー版のモックをいろいろ作ってみてくれるかな。既存のゲームも参考にして。

**Codex の回答要旨**　四案を切り替え、開局から精算まで操作できるモックを作った。「月夜の版画」を基調に「宿場の好敵手」の人物表現と「夜のアーケード」のボタンを取り入れる案を示した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録　·　参照先は記号表記</summary>

I made four interactive mockups of 月影麻雀 in one preview. You can switch styles on the same scene or start at **対局する** and click through **開局 → ポン → リーチ → ロン → 精算**. There’s also a separate **ツモ** scene, a phone view, and toggles for simple effects and sound.

| Direction | What to look for |
|---|---|
| **月夜の版画** | Cream paper, indigo, and vermilion tie the title, declarations, and score sheet together. |
| **夜のアーケード** | Bright accents and angular banners make the transition from ordinary play to a win feel sharper. |
| **屋上クラブ** | Rounded controls and sunny character art give the game a more welcoming feel. |
| **宿場の好敵手** | Expressive opponents make the win feel like something that happened between the people at the table. |

The mock borrows the compact table from Game D, the simple-effects option from Game C, and the expressive declaration art from Game B and Game G. [Game D](../research/sources.md#s019) · [Game C](../research/sources.md#s057) · [Game B](../research/sources.md#s054) · [Game G](../research/sources.md#s062)

**My pick is 月夜の版画 for the overall look, with the character energy of 宿場の好敵手 and the button clarity of 夜のアーケード.** The biggest opportunity is to make the ordinary table feel inviting, then give a confirmed win enough visual contrast to feel like an event.

I verified all four styles in mobile-width WebKit and desktop Chromium. They use screenshots of the current table, generated art, and scripted outcomes. The live game is unchanged.

</details>

<a name="turn-063"></a>

## 063　商業作品と試作画面を比較する手順

**開発者**

> こういう作り方はどうかな。まず、ゲームB・ゲームG・ゲームD・ゲームC・ゲームEとかのいくつかのシーンのスクショを集める。そして、月影麻雀のモックのそれぞれに対応するシーンのスクショを撮る。そして、何も知らないサブエージェントに、どちらが商業版でどちらがOSS版かを聞く。もちろん、サブエージェントも知識はあるだろうから、既存のゲームはそうとわかってしまうはずなので、その根拠も聞いて、根拠の中に見た目のシンプルさ的なものがあったら不合格とする、みたいなループを回すという感じ。今回は作業はしないでいい。

**Codex の回答要旨**　同じ場面の画像を左右に無作為に配置し、商業版を推測する前に文字や構図を評価する手順を提案した。複数の評価者が繰り返し挙げる具体的な弱点を修正の基準とした。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. I’d use this as a **blind visual polish test**. The most useful part is asking the reviewer to point to what made a screenshot feel commercial or open source. “I recognized the character” and “the win banner looks like a generic overlay” are very different findings.

I’d run the loop like this:

1. **Match the scenes and screen sizes.** Compare title with title, ordinary play with ordinary play, and the same moment in a declaration or result. Keep a phone set and a desktop set. Include quiet mid-hand screenshots alongside the dramatic ones so a strong win illustration can’t carry the whole mock.
2. **Get the visual critique before the guess.** Give each fresh subagent randomized A/B pairs. Ask it to rate each image independently for visual hierarchy, typography, readability, and how well the artwork and controls fit together. Then ask which looks commercially produced, how confident it is, whether it recognized either game, and what visible details drove the answer.
3. **Treat simplicity as a failure when the reviewer can point to a specific weakness.** “The action button looks like a default web control,” “the portraits feel pasted onto the table,” or “the result gives every number the same weight” are actionable. A restrained table that reads clearly can score well. I’d fail a scene when independent reviewers repeatedly identify the same weakness.
4. **Revise the weak scene and retest with fresh reviewers.** Keep some reference screenshots out of the first round so the mock has to hold up against new comparisons. Once it passes in stills, run the same exercise with short clips to assess timing, sound, and how smoothly the game returns to the table.

I’d keep the **commercial-versus-OSS guess as a diagnostic** and make the pass criterion **whether any scene consistently looks less deliberately designed than its counterparts**. That gives us a concrete reason to revise the mock without rewarding extra decoration for its own sake.

</details>

**編集注**　比較画像には作品名やキャラクターが残った。実際の比較条件と評価上の制約は[調査記録](../research/visual-review.md)を参照。

<a name="turn-064"></a>

## 064　紅月の試作と静止画の比較結果

**開発者**

> /goal じゃあ、そのループを回してみて。ループの途中では、見た目をキャッチーにするためのいろいろな試行錯誤をやってみて。

**Codex の回答要旨**　58のAIエージェントが計81回、静止画を比較した。最終段階では12回中11回で試作の評価が商業作品を上回ったが、和了画面の操作部と絵の一体感には課題が残った。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Completed the comparison loop with **58 fresh AI reviewers and 81 blind comparisons**. I experimented with two initial directions and five successive revisions of the selected design.

**Play the final mockup — 紅月**

Select **通し再生** to watch the sequence, or choose individual scenes. Sound and portrait mode are also available.

[Revised riichi scene](images/riichi.png)

**Results**

| Comparison | Result |
|---|---:|
| Original mock rated higher than commercial | 7/18 |
| Latest reviewed designs rated higher | **11/12** |
| Newer draft preferred over earlier draft | **8/9** |
| Commercial version correctly identified across all rounds | 70/72 |

The interesting finding is that reviewers frequently preferred our design while still identifying the commercial release through features such as ranking badges, 3D rendering and character-specific animation framing.

The win sequence remains the weakest area. Some reviewers felt that its controls and illustration still looked like separate layers.

**Explore the complete comparison report**

You can compare every revision, inspect the actual randomized screenshot pairs, and examine the individual evaluations.

Download the evaluation data (CSV)

Chromium and WebKit checks passed at four viewport sizes. These remain scripted prototypes, and the evaluations used AI reviewers and still images. The production game and GitHub repository are unchanged.

**Elapsed time:** 34 minutes · 380,613 tokens across the goal.

</details>

**編集注**　81組のうち72組は他作品との比較、9組は月影麻雀の新旧案の比較。評価者はAIで、実際の利用者への調査ではない。[他作品と比較した72組の集計](../research/visual-comparisons.csv)

![紅月の試作。紅狐の絵に立直の文字と供託を重ねた画面](images/riichi.png)

---

[← 前章](006-table-layout.md)　·　[会話の目次](README.md)　·　[次章 →](008-kogyoku.md)
