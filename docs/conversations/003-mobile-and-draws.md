# 第3章　流局の手牌、待ち表示とスマートフォンの河

2026年12月11日（日本時間）　·　[← 前章](002-tiles-and-rounds.md)　·　[会話の目次](README.md)　·　[次章 →](004-lexicon.md)

流局時の開示を各席に移し、待ちは打牌の前に確認できるようにした。スマートフォンでは手牌を一段にしても、河と副露に別の問題が残った。

関連資料　[流局の開示順](../research/settlement.md)・[卓の表示領域](../research/table-layout.md)・[待ちの表示](../research/wait-previews.md)

<a name="turn-015"></a>

## 015　配牌後に立直演出の素材を読み込む案

**開発者**

> リーチとかの画面、ロードが遅いことがあるんだよね。これらはゲームが始まってから読み込んでおくようにするというのはどうかな。今回は作業しないでいい。

**Codex の回答要旨**　配牌を表示した後に立直の画像と音声を先読みし、準備が間に合わなければ文字を先に出す案を示した。遅延の原因の計測や実装は行っていない。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. I’d show the table and hand first, then start loading the riichi artwork and voice clips in the background as soon as the first deal is visible. The win and draw presentation assets can follow. I’d also decode the artwork ahead of time so the first riichi doesn’t have to wait for the browser to prepare the image.

If someone declares riichi before the artwork is ready, **「リーチ」 should appear immediately** and play should continue. That makes the declaration feel responsive even on a slow connection.

I haven’t measured whether the delay you noticed comes from downloading, image decoding, or the animation itself. No changes made this time.

</details>

<a name="turn-016"></a>

## 016　流局時の開示位置、筒子の簡略化と打牌前の待ち

**開発者**

> あ、そうそう。流局とかのテンパイ表示、それぞれの位置で開くのが普通じゃないかな。あと、捨て牌とか和了時とかの表示で、特にピンズがデフォルメされた感じに見える。あと、リーチじゃなくても、切ったらテンパイになる場面では、どれを切ったら何待ちになるかとか表示されるものじゃないかな。このあたり調べてみて。

**Codex の回答要旨**　河と和了画面で筒子に縮小用の別の図柄を使っていたことを確認した。各席での手牌開示、図柄の統一、立直の有無にかかわらず打牌前に待ちを表示する機能を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

**1. At an exhaustive draw, revealing each hand at its own seat is a familiar convention.** Nintendo’s Wii mahjong manual shows the table still in view, with テンパイ and ノーテン labels beside the corresponding players. The Japanese Professional Mahjong Association also defines the tenpai declaration through revealing the hand. 月影麻雀 gets the declaration order right, but moves all four hands into a results panel. I’d keep the table visible, turn each tenpai hand face-up at its own seat as the player speaks, leave noten hands closed, and then show the point transfers. [Nintendo’s illustrated example, p. 40](https://www.nintendo.co.jp/wii/wiiware/waqj/pdf/man_waqj.pdf#page=40) · [Competition rules](https://npm2001.com/about/regulations/) · [Current draw screen](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/draw.webp)

**2. The 筒子 really do change design.** In 月影麻雀, the hand uses engraved flower patterns. The river switches to a simplified drawing that reduces most pips to a single ring. The winning-hand panel also requests that miniature version, even when there’s room to show the engraving. That explains why the same tile can look like a different set after you discard it or win. In 雷神’s published table screenshot, the dark outlines and colored centers give the circles a consistent appearance across the hand and river. I’d use the full artwork on the win screen and preserve the same outer ring, center, color, and spacing in the river, simplifying only details too fine to resolve. [月影麻雀 hand and discard comparison](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/pinzu.webp) · [雷神 screenshots](https://apps.apple.com/jp/app/id388624969)

**3. Yes, other games preview waits before you discard, independently of riichi.** Sega MJ marks tiles that would leave you in tenpai. Selecting one shows its waits and remaining counts before you commit. It also distinguishes furiten, a hand without yaku, and waits with no copies left. 麻雀格闘倶楽部Sp likewise lists separate assists for identifying a tenpai-producing discard and showing the waiting tiles. 月影麻雀 currently calculates waits for the settled hand after a discard. Selecting a candidate beforehand gives you no way to compare it with another. [Sega MJ assist guide](https://sega-mj.com/players/gameguide/manual/operation/assist/) · [Konami assist guide](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/taikyoku_kinou/index.html)

For 月影麻雀, I’d put this under the existing **「向聴数・待ち牌を表示」** setting. Mark every legal discard that leaves tenpai, including after a call, and let the player preview something like **「打 五筒 → 二筒・八筒待ち」** by hovering, focusing, or selecting the tile on a phone. Counts should use only tiles visible to the player. That also preserves the distinction from your earlier seven-pairs example: **「五筒待ち・残り0枚」 is still tenpai.**

</details>

<a name="turn-017"></a>

## 017　各席での手牌開示と打牌候補ごとの待ち表示

**開発者**

> じゃあ、その3つともお願い。

**Codex の回答要旨**　流局時に各席でテンパイの手を開き、河と和了画面にも筒子の花模様を残した。チーやポンの後も打牌候補ごとに待ちを表示し、見えている牌から残り枚数を計算した。

<details>
<summary>Codex の返信原文（英語）</summary>

All three changes are live. [Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

- **Exhaustive draws.** Players announce 「テンパイ」 or 「ノーテン」 in East–South–West–North order. Each tenpai hand opens at its seat, while noten hands stay face down. Select 「点棒移動」 to see the payments. [Draw screenshot](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/draw.webp)
- **Pinzu artwork.** Discards now retain the engraved petal pattern inside each circle, and winning hands use the same detailed tile faces as your rack. [Tile preview](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/pinzu.webp)
- **Waits before discarding.** Hover over a marked tile to see what it leaves you waiting for, including after calling chi or pon. On a phone, select the tile, or hold it if one-tap discard is enabled. The preview flags furiten and waits with no ordinary ron yaku. Counts use only tiles visible to you. Your seven-pairs example still shows a **5-pin wait**, even when the count reaches zero.

I also fixed a music playback issue found during release testing. All 28 rule tests and the browser checks passed, and I verified the seat reveals by replaying a saved exhaustive draw on the published game.

</details>

関連する変更　[`dbe1f1f`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/dbe1f1f5a1ea5d50a7d17aed3258a1accf6eae91)

<a name="turn-018"></a>

## 018　配牌前の楽曲準備とスマートフォンの手牌一列表示

**開発者**

> あと、音楽だけど、ロードが終わらないのにゲームが始まることはないようにしておいて。これも前もってロードしておくとかでいいかもしれない。あと、好みの問題だけど、アリアは選択肢として存在するだけでおかしいぐらい合わない。Oboroはまあまあいい感じだ。こういうボードゲームのBGMとしてどういう音楽が使われがちかを調査して決めて。特に和風の縛りはない。あと、ロンとか流局とか、要するに通常の流れが止まっている間は音楽も止めるのがいいんじゃないかな？ あと、スマホ版だけど、2段にするというのはちょっと斬新な気がするな。他のスマホ麻雀ゲームがどんな感じか調べて、2段が受け入れられているようならそれでいいけど、そうじゃなかったら他のゲームを参考にして。

**Codex の回答要旨**　BGMを有効にした場合は曲の読み込みを待って配牌し、和了や流局で再生を止めるようにした。アリアを「Airport Lounge」に替え、スマートフォンの手牌を一列にした。

<details>
<summary>Codex の返信原文（英語）</summary>

The update is live. [Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

- **Music is ready before the deal.** Starting or resuming a match now waits for the entire selected track and shows the download percentage. Once loaded, it can loop offline. With BGM off, the game skips the download.
- **Round endings are quiet.** BGM pauses for ron, tsumo, exhaustive and abortive draws, and final standings. It also pauses while a table menu is open. Ordinary play resumes the track from where it stopped.
- **Oboro stays the default.** I replaced Bach’s Aria with Kevin MacLeod’s *Airport Lounge*. Its electric piano, vibraphone, bass and steady drums give the table a different atmosphere while leaving room for tile sounds and calls. That choice follows the understated approach used in board games such as *Wingspan* and *Clubhouse Games*. [Track and license](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100806) · [Wingspan soundtrack](https://www.monstercouch.com/wingspan-digital-the-making-of-the-soundtrack/) · [Clubhouse Games review](https://kevinreviews.home.blog/2020/06/10/clubhouse-games-51-worldwide-classics-review/)
- **The phone hand now stays in one row**, with a small gap before the drawn tile. I used Mahjong Soul’s continuous hand as the reference and kept tap-to-select, tap-again-to-discard as the touch default. I verified on the published game that all 14 tiles fit across a 390-pixel portrait screen. [Mobile screenshot](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/table-mobile.webp) · [Mahjong Soul guide](https://mahjongsoul.com/startguide/)

</details>

| 二段の手牌 | 一段に変更した手牌 |
| --- | --- |
| ![変更前の二段の手牌](../design/mobile-two-rows.webp) | ![変更後の一段の手牌](../design/mobile-one-row.webp) |

関連する変更　[`a540bb1`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/a540bb1053a6a80a1c28201b4da8be21e5e79fab)

<a name="turn-019"></a>

## 019　スマートフォンの河の見づらさと立直前のフリテン表示

**開発者**

> スマホ版やってみたけど、捨て牌が事実上見えないな。その他、相手の鳴きとかテンパイとかも見にくい気がする。まあスマホは難しいところがあるかもしれないから、これも他のスマホ麻雀を参考にしてみて。あと、これは自信がないんだけど、リーチ前に「フリテン」が変なときに表示されたような？ これは再現できるかわからないけど、いろいろなケースで検証してみて。

*編集注　この依頼への回答が完了する前に作業が中断し、次の発言で再開した。*

<a name="turn-020"></a>

## 020　河と副露の拡大、同巡フリテンの解除

**開発者**

> あ、間違って何か押した。ごめん、続けて。

**Codex の回答要旨**　390 × 844 の画面で捨て牌を約19 × 23から28 × 41ピクセルに拡大し、副露も見やすくした。ロンを見送った後、次のツモでも同巡フリテンの表示が残る問題を修正した。

<details>
<summary>Codex の返信原文（英語）</summary>

Both fixes are live. [Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

**The phone table is easier to read.** On a 390 × 844 screen, ordinary discards grew from about **19 × 23 to 28 × 41 pixels**. Opponents’ melds are larger and viewed more directly from above. Tap a river or meld to inspect that seat’s tiles face-on. After an exhaustive draw, you can also tap a revealed tenpai hand to enlarge it. [Phone screenshot](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/table-mobile.webp) · [Draw screenshot](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/draw.webp)

I used Maru-Jan’s enlarged mobile discards and Mahjong Fight Club Sp’s tile-size comparison as references. The larger view is the default here. [Maru-Jan](https://www.maru-jan.com/mobile/) · [Mahjong Fight Club Sp](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2023/0907/index.html)

**I reproduced a misleading pre-riichi furiten warning.** After passing on a 5-pin ron, I drew the winning 2-pin. The old warning could remain beside the tsumo button. Now 「同巡フリテン」 clears on that draw. Previewing a 2-pin discard shows 「打牌後フリテン」, and actually discarding it changes the label to 「捨て牌フリテン」.

All 34 rule tests passed, including changed waits, called-away red fives, open hands, seven pairs, thirteen orphans and post-riichi passes. I also verified the enlarged rivers and tenpai-hand inspection on the published game.

</details>

関連する変更　[`85a1b6e`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/85a1b6efd9274e5c215707b30bbe46b02e5e7f2d)・[`ebd4f63`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/ebd4f6333f5892204e5a0d737d2602363eff0b30)

<a name="turn-021"></a>

## 021　全牌を FluffyStuff の Regular に統一

**開発者**

> 麻雀牌はありふれてるけどやっぱり**FluffyStuff – Regular がいいな。差し替えて。**

**Codex の回答要旨**　手牌、捨て牌、副露、ドラ表示牌、結果画面の全37種に Regular を採用した。無地の白、牌の厚み、琥珀色の背は維持した。

<details>
<summary>Codex の返信原文（英語）</summary>

**FluffyStuff – Regular is now live** across hands, discards, melds, dora indicators, and results. The white dragon is blank, and the tiles retain their 3D bodies and amber backs. All 37 faces passed rendering checks in Chromium, Firefox, and WebKit.

[Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

</details>

関連する変更　[`94560c0`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/94560c00699245933f14667898388affb8109aae)

<a name="turn-022"></a>

## 022　左右の手牌の傾きと流局時の伏せ方

**開発者**

> 上下家の牌は斜めに表示されるときあるよね。そのときに上家の牌が一部欠けて表示されたことがあった。調べてみて。あと、鳴き牌とか、普通のときの牌とか、牌を倒したときとかも、牌の分厚さとか、下から見たときのビューになってるかとか、他の麻雀ソフトも参考にしながら検証して適宜修正して。あと、流局ノーテンは牌を「倒す」のが普通だと思う。そのあたりも調べながらいろいろ改善して。

**Codex の回答要旨**　上家の牌の欠けは再現できず、左右の傾きを抑えて牌の厚みの比率をそろえた。流局時は宣言に合わせてテンパイ者は表向き、ノーテン者は裏向きに手牌を倒すようにした。

<details>
<summary>Codex の返信原文（英語）</summary>

The update is live. [Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

- **Angled tiles.** I couldn’t reproduce the exact clipping you saw. I reduced the steepest angles on both side racks and checked tile clearance at eight viewport sizes in Chromium, Firefox, and WebKit.
- **Tile thickness and perspective.** Standing opponent tiles, exposed melds, and hands laid on the table now use the same thickness ratio. I compared the standing backs and exposed faces with the official table views from [Mahjong Fight Club Sp](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2023/0907/index.html) and [Sega NET Mahjong MJ](https://www.sega.jp/topics/detail/210528_3/).
- **Exhaustive draws.** As each seat declares, tenpai hands lie face up and noten hands lie face down. Melds and concealed kans stay in place. I verified this by replaying a saved exhaustive draw on the published game. [Draw screenshot](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/draw.webp) · [Japan Professional Mahjong Association rules](https://npm2001.com/about/regulations/)

</details>

関連する変更　[`48c3928`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/48c3928c7bc9f341f66e20664feb6f9fc46c442a)

<a name="turn-023"></a>

## 023　再現画像から確認した上家の手牌の隙間

**開発者**

> 再現した。

*編集注　添付1枚。上家の手牌列の下半分に、牌の側面が欠けたような隙間が見える。*

**Codex の回答要旨**　画像では上家の手牌列の途中に隙間があったため、左右の手牌から横方向の傾きを取り除いた。画像と同じ画面比率で検証し、撮影した実機での確認はしていない。

<details>
<summary>Codex の返信原文（英語）</summary>

The screenshot showed gaps within the left rack, away from the table edge. I removed the extra sideways tilt from both side racks to avoid overlapping tile faces. The tiles still have 3D thickness.

The fix is live. Layout and meld checks passed in Chromium, Firefox, and WebKit, including at the tablet proportions in your screenshot. I haven’t verified it on the physical device that captured the issue.

[Play the updated game](https://hiroshi-manabe.github.io/tsukikage-mahjong/?rev=fe6e3d3)

</details>

関連する変更　[`fe6e3d3`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/fe6e3d325fbd55bd45f2534547a41d3c647b8d4c)

<a name="turn-024"></a>

## 024　立直棒と宣言者の識別

**開発者**

> リーチ棒が目立たない気がする。他のゲームを参考にやってみて。

**Codex の回答要旨**　立直棒の幅を1.5倍にし、地色を明るくして赤い点を大きくした。宣言者の持ち点の横に「立直」を残し、複数人が立直した場合も河に重ならないことを確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Riichi sticks are now **50% wider**, with a larger red dot and brighter ivory. I also added a persistent 「立直」 badge by each declaring player’s score, taking cues from the framed declaration labels in [MJ卓](https://mjtaku.app/iphone-app/manual.html).

The update is live. I verified at nine screen sizes that the larger sticks stay clear of the discard rows, including when several players declare riichi. [Play Tsukikage Mahjong](https://hiroshi-manabe.github.io/tsukikage-mahjong/?rev=4c03523)

</details>

関連する変更　[`4c03523`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/4c03523784836d9471f549a6839531d8baf172d1)

---

[← 前章](002-tiles-and-rounds.md)　·　[会話の目次](README.md)　·　[次章 →](004-lexicon.md)
