# 第45章　対局者の立ち絵と点棒移動の表情

2026年12月22〜23日（日本時間）　·　[← 前章](044-river-renderer.md)　·　[会話の目次](README.md)　·　[次章 →](046-pao.md)

[番号を付けた「ベース」の人物](037-free-play.md#turn-270)には、立直や和了の絵とは別に、対局中の名札に使う小さな肖像がある。PC-98版『ゲームQ』の記憶から、点棒を受け取った人や放銃した人の表情を変える案が出た。まず01で、顔の描き込みを増やさずに喜びと落胆を区別できるか試した。

関連資料　[局の結果と人物の表情](../research/player-portraits.md#局の結果と人物の表情)・[名札と演出の肖像](../mahjong-game-design.md#名札と演出の肖像)・[「月影」の十六人](../tsukikage.md)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-330"></a>

## 330　和了や放銃に合わせて肖像を変える例

**開発者**

> ところで、それぞれのキャラだけど、立ち絵と、その他に「通常」「うれしい」「悲しい」の3種類ぐらいのアイコンがあったほうがいい気がしてきた。勝ったときとか負けたときとかのために。98のゲームQにはそういうのがあった（立ち絵はなかったと思うけど）。このあたりについて、最近の、特にキャラが立っている麻雀ゲームについて調べてみて。

**Codex の回答要旨**　立ち絵と表情を使い分ける例や、和了者の大きな絵を出して点棒移動では通常の肖像を使う例を比べた。首位のまま放銃することもあるので、局の結果と最終順位を別々に判定する案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think your proposal is a good fit for Base Mahjong. **One standing illustration and three portrait variants per character** would be a sensible minimum for a character-driven mahjong game.

There are several recent precedents, particularly among games focused on playing against CPU characters.

##### 1. How other games handle expressions

| Game | Character presentation | Automatic reactions |
|---|---|---|
| **Game R** | Portraits and dialogue | Both winning and losing characters react. [Official site](../research/sources.md#s241) |
| **Game AN** | 16 characters with individual standing illustrations | Expressions change according to the progress of the hand. [Official announcement](../research/sources.md#s328) |
| **Game AL** | Three opponent portraits above the table | Expressions and voices change for riichi, winning, dealing in and exhaustive draws. [Official site](../research/sources.md#s329) |
| **Game AM** | Character illustrations and expressive portraits | Celebratory full-body artwork when winning, frustrated expressions when dealing in. [Release notes](../research/sources.md#s330) |
| **Game I** | Character illustrations with expression variants | Characters react differently to victory and defeat according to their personality. [Switch review](../research/sources.md#s331) |
| **Game B** | Portraits, winning illustrations and stamps | In the replay examined, the small portraits remained unchanged during settlement. [Replay](../research/sources.md#s332) |
| **Game F** | Portraits, selectable emotes and winning animations | Dedicated winning presentations. Automatic changes to ordinary seat portraits remain unconfirmed. [Update announcement](../research/sources.md#s333) |

Your recollection of **PC-98 Game Q** is also accurate. A [2025 retrospective](../research/sources.md#s239) specifically describes facial icons laughing, crying and becoming angry beside speech bubbles.

##### 2. Particularly useful visual references

###### Game R

This is probably the closest reference for what you have in mind.

- [Ordinary gameplay and pon presentation](../research/sources.md#s271)
- [Winning and losing expressions during settlement](../research/sources.md#s273)

Character 1 (the ancient queen) celebrates while character 2 (the feudal lord) grits his teeth.

One correction to my earlier observation — this example is a tsumo. Character 2 (the feudal lord) is the dealer paying the largest share. All three opponents pay, yet only two characters receive expressive portraits and dialogue.

That is an interesting way of keeping the presentation focused.

###### Game I

[Comparison of facial expressions from the developer](../research/sources.md#s334)

Although this comparison comes from the earlier PC version, it illustrates something important. Characters express the same outcome differently through their eyes, mouths, posture and gestures.

The Switch version also reportedly includes characters who remain remarkably unconcerned about losing.

###### Game AN

[Actual gameplay screenshot](../research/sources.md#s335)

This is particularly relevant because it is a browser game with **16 characters**, individual standing illustrations and automatic expression changes. Its announcement does not specify how many expressions each character has.

###### Game B

- [Immediately before ron](../research/sources.md#s336)
- [Winning presentation](../research/sources.md#s337)
- [Score transfer](../research/sources.md#s338)

Interestingly, the separate official [デスクトップ連動アプリ integration](../research/sources.md#s339) has exactly the kind of emotional behavior under consideration. The companion celebrates a win, becomes sad when the player deals in, and changes the intensity of its celebration according to final placement.

##### 3. My recommendation for Base Mahjong

I would define the following character artwork set.

| Asset | Purpose |
|---|---|
| Standing illustration | Character selection, introduction and profile |
| Normal portrait | Ordinary gameplay |
| Happy portrait | Winning and favorable results |
| Disappointed portrait | Dealing in and unfavorable results |
| Riichi illustration | Existing dedicated presentation |
| Call illustration | Existing dedicated presentation |
| Winning illustration | Existing dedicated presentation |
| Yakuman illustration | Existing dedicated presentation |

That gives us **eight artwork categories per character**.

Three portrait variants seem sufficient initially. I found no evidence that exactly three is an industry standard, but they cover the most important situations without creating an excessive production burden.

###### When expressions should change

| Situation | Recommended expression |
|---|---|
| Ordinary play | Normal |
| Riichi, pon, chi, kan | Normal, with existing cut-in |
| Ron winner | Happy |
| Player dealing in | Disappointed |
| Other two players | Normal |
| Tsumo winner | Happy |
| Tsumo payments | Normally neutral |
| Exhaustive draw | Initially neutral |
| Final first place | Happy |
| Final second or third place | Normal |
| Final fourth place | Disappointed |

I would also distinguish **winning a hand from winning the match**. In the Game B replay above, the player dealing in retained first place with 35,300 points, while the winner remained second with 27,000. Their expressions during settlement and at final standings could reasonably be different.

##### 4. Personality should influence the expressions

I would internally call the three states `normal`, `happy` and `disappointed`. The actual artwork could vary considerably.

| Personality | Happy | Disappointed |
|---|---|---|
| Cheerful | Broad smile | Comically distressed |
| Reserved | Slight smile | Lowered gaze |
| Competitive | Triumphant grin | Gritted teeth |
| Proud | Satisfied smirk | Irritated expression |
| Easygoing | Relaxed smile | Rueful smile |

For **月影**, this could extend to ears, feathers and posture. For **ベース**, I would preserve the faceless numbered characters and express emotion through head inclination and shoulder position.

The player's character could also change expression during settlement, while retaining the existing policy that only CPU opponents speak conversational lines.

---

I have recorded the findings and tentative recommendations in the local [research notes](../research/player-portraits.md) and [design guide](../mahjong-game-design.md).

No game implementation or deployment has been performed.

</details>

**編集注**　返信中の訂正は、調査中に『ゲームR』の掲載例をロンとして説明したことを指す。人物1（古代の女王）がツモ和了し、支払う3人のうち親の人物2（戦国武将）の顔とセリフが出ている。

<a name="turn-331"></a>

## 331　01の立ち絵と3種類のアイコン

**開発者**

> じゃあ、まずはベースの01について、立ち絵と「通常」「うれしい」「悲しい」の3種類のアイコンを試しに作ってみて。実際の点数移動の画面でどう見えるかも見せて。

**Codex の回答要旨**　通常時は元のC案を残し、うれしいときは両手を上げ、悲しいときは頭を下げた。南家を01に固定し、他家同士のロン、01の和了、01の放銃を同じ8,000点の手で比較した。

<details>
<summary>Codex の返信原文（英語）　·　素材と生成指示の圧縮ファイルは未収録</summary>

##### Character 01 — バランス型

I kept the original neutral icon and expressed emotion through posture and manga-style symbols, preserving the faceless character design.

![Standing illustration and three portrait variants](images/portrait-01-character.webp)

##### Actual score-transfer screen

Here are three scenarios using the game's existing scoring engine and layout. Only 01's portrait changes.

**iPhone SE — Neutral, happy and disappointed**

![Three score-transfer scenarios on iPhone SE](images/portrait-01-phone.webp)

**Desktop — Winning 8,000 points**

![Desktop winning preview](images/portrait-01-desktop-happy.webp)

[Desktop neutral](images/portrait-01-desktop-normal.webp) · [Desktop disappointed](images/portrait-01-desktop-sad.webp)

I think the emotional differences remain recognizable even at the SE's 26-pixel portrait size. The disappointed expression is slightly more subtle.

Download artwork and generation prompt

The standing illustration was generated with imagegen, and the icons are SVGs. Everything remains a local preview.

</details>

**編集注**　スマートフォンの比較は375 × 515 CSS ピクセルのブラウザ上で行った。01だけ表情を変えた試作なので、ほかの3人は和了や放銃でも通常の肖像のままである。試作時の配布ファイルは未収録。[01の立ち絵と生成指示](../character-art.md#base-01)を別に掲載した。

<a name="turn-332"></a>

## 332　「ベース」と「月影」の全員に適用

**開発者**

> いい感じだね。じゃあ、これを全員に対して作って適用して。あと、月影の全メンバーについてもお願い。こちらについては君に任せる。公開まで。

**Codex の回答要旨**　両作品の各16人に立ち絵と3種類の肖像を用意した。点棒移動では和了者が喜び、放銃者が落胆する。最終成績では1位と4位の表情を順位に応じて選び直す。

<details>
<summary>Codex の返信原文（英語）</summary>

Published and verified both games. All **32 characters** now have individual standing illustrations and three portrait states.

- [Play Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/?game=base)
- [Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage)

###### Base

![Base character gallery](images/portraits-base.webp)

###### Tsukikage

![Tsukikage character gallery](images/portraits-tsukikage.webp)

I gave Tsukikage’s characters individual reactions that reflect their personalities.

###### Score screens

![Score screen comparison](images/portraits-scores.webp)

| Situation | Portrait |
|---|---|
| Normal play | Neutral |
| Winning a hand | Happy |
| Dealing into a ron | Sad |
| Paying for a tsumo or draw | Neutral |
| Final standings | Happy for first, sad for fourth |

Standing illustrations can be enlarged from character selection.

All 249 unit tests passed, along with the browser and deployment checks. I verified the live site on desktop and an emulated iPhone SE viewport.

[Release commit](https://github.com/hiroshi-manabe/base-mahjong/commit/ec8f35d60fdd059f628ba36ff37d781b1d4d5a8a) · [ImageGen artwork and prompts](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/character-art.md)

</details>

**編集注**　12月22日の依頼に対し、[両作品への適用](https://github.com/hiroshi-manabe/base-mahjong/commit/ec8f35d60fdd059f628ba36ff37d781b1d4d5a8a)を確認した返信は翌23日。放銃していない席が責任払いで失点した場合は、[次の調査](046-pao.md#turn-333)で取り上げた。

---

[← 前章](044-river-renderer.md)　·　[会話の目次](README.md)　·　[次章 →](046-pao.md)
