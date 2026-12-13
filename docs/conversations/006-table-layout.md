# 第6章　起家、持ち点の位置と雷神を参考にした卓

2026年12月12日（日本時間）　·　[← 前章](005-listening.md)　·　[会話の目次](README.md)　·　[次章 →](007-visual-comparisons.md)

左右の点数欄を上げて一度公開した後、4人分を中央にまとめる案を試した。タブレットと小型のスマートフォンで、同じ卓でも別の問題が表れた。

関連資料　[卓の配置の比較](../research/table-layout.md)・[座席と自風](../research/seat-identity.md)・[彫りありの牌画](../../third_party/tiles.md)

<a name="turn-045"></a>

## 045　起家マークと現在の親の区別

**開発者**

> そうそう、麻雀ゲームって、開始時の親のマークみたいなの置いてるやつ多くなかったかな。調べてみて。

**Codex の回答要旨**　東一局の親を示す起家マークと、親の移動につれて変わる自風の「東」を区別した。他作品の例を踏まえ、起家の席に小さな「起」を常時表示する案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. The marker you remember is the **起家マーク**（チーチャマーク）. It stays beside the player who dealt 東一局 for the whole match. On a physical table, the usual marker shows 「東」 during 東場 and flips to 「南」 for 南場. The current dealer is indicated by the seat wind 「東」, which moves as the dealership passes. [キンマweb](https://kinmaweb.jp/mahjong-rule/tacha) · [麻雀ウォッチ](https://mj-news.net/column/tsuchida-mjall/tsuchida_dictionary/2016091940828)

| Game | How it handles the starting dealer |
|---|---|
| 役満Wii 井出洋介の健康麻将 | Shows a fixed 起家マーク that changes from 「東」 to 「南」 with the prevailing wind. [Nintendo manual](https://www.nintendo.co.jp/wii/wiiware/waqj/pdf/man_waqj.pdf#page=20) |
| 役満 鳳凰 | Places a small 「起」 beside the starting dealer’s seat wind. [Nintendo manual](https://www.nintendo.co.jp/wiiu/wauj/manual_wauj.pdf#page=17) |
| ぎゅわんぶらあ自己中心派2 | Shows separate markers for the starting dealer and the current dealer. [Famicom manual](https://www.gamingalexandria.com/highquality/fc/Gambler%20Jiko%20Chuushinha%202/Gambler%20Jiko%20Chuushinha%202%20-%20Manual%20%28Searchable%29.pdf#page=18) |
| 雀魂 | Its official guide shows the seat winds and current hand in the center. I didn’t find a dedicated 起家 marker in the annotated table screen. [Official guide](https://mahjongsoul.com/startguide/assets/jantama_startguide.pdf#page=14) |
| Maru-Jan | Shows the opening 仮東 selection and dice roll to determine the starting dealer. The guide confirms the opening sequence. [Official guide](https://www.maru-jan.com/android/content/marujan_guide/topic_02.html) |

For 月影麻雀, I’d use the **small, persistent 「起」 badge** from the 鳳凰 example, with the label 「起家（最初の親）」. The center already shows 「東四局」 or 「南一局」, so the badge can answer one question at a glance: who started as dealer?

</details>

<a name="turn-046"></a>

## 046　起家マークの採用を見送り

**開発者**

> うーん、メジャーどころで必ずしもないということは別になくてもいいかもしれないな。

**Codex の回答要旨**　中央に局名があり、自風の「東」で現在の親も分かるため、起家マークは追加しない方針にした。

<details>
<summary>Codex の返信原文（英語）</summary>

Agreed. I’d leave the 起家 marker out. The center display shows the current hand, and the 「東」 seat badge identifies the current dealer.

</details>

<a name="turn-047"></a>

## 047　上家と下家の持ち点を手元から離す

**開発者**

> ところで、点数表示だけど、上家と下家の点数が下にありすぎて、自分の点数と紛らわしい気がする。他のを参考にしてみて。

**Codex の回答要旨**　自分の持ち点と見分けやすいよう、左右の点数欄を上に移した。縦長の画面ほど移動量を大きくし、9通りの表示領域で手牌や河との重なりを調べた。

<details>
<summary>Codex の返信原文（英語）</summary>

I raised the 上家 and 下家 score cards so they’re easier to distinguish from your score above your hand. The shift is larger on tall layouts like the one in your screenshot. Compact layouts use a smaller shift to keep the side hands clear.

雀魂 places the four scores around the center, while 麻雀格闘倶楽部Sp puts your score directly above your hand. I kept 月影麻雀’s score cards beside their respective seats and used the extra vertical space where available. [雀魂 official guide](https://mahjongsoul.com/startguide/assets/jantama_startguide.pdf#page=14) · [麻雀格闘倶楽部Sp official guide](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/taikyoku_kinou/index.html)

The table layout passed at nine viewport sizes in Chromium, Firefox, and WebKit, including checks for overlap with hands, melds, and discards.

</details>

<a name="turn-048"></a>

## 048　左右の点数欄の変更を公開

**開発者**

> じゃあ、その変更を公開版にも反映して。

**Codex の回答要旨**　上家と下家の点数欄を上げた版を公開し、画面の広さに応じた2通りの配置を公開サイトで確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

The raised 上家 and 下家 score cards are now live. The deployment passed all checks, and I verified both responsive positions on the public site. [Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

</details>

関連する変更　[`0fc1181`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0fc11818d1934c75e9bec42826e22fbd4050dfe3)

<a name="turn-049"></a>

## 049　雷神の画面を参考にした卓の再設計案

**開発者**

> いろいろやってもらったけど、やっぱり雷神風がいいな。雷神にはいろいろと優れたところがある。コンセプトをベンチマーキングしてくれるかな。まず、捨て牌の大きさ。もちろん、ブラウザでやるとレイアウトが可変だから難しいと思うけど、それぞれのレイアウトの中で最大限大きくするようにしてほしい。あと、点数を真ん中に集めるというのはいいアイデアだと思う。あと、牌はやっぱり3D風がいいんじゃないかな。あと、鳴きとかあがりとかの選択肢があるときは、キャッチーに出すのがいいと思う。雷神では「アガリ」だけど、そこは必ずしもコピーしないで、「ロン」「ツモ」でもいいかな。あと、ドラはやっぱり、1枚前（実際に出てる牌）を表示するのが主流じゃないかな？ あと、スクショだとわからないけど、捨て牌時には、手出しとツモ切りが区別できるようになってるんだよね。といっても、リーパイした後の実際の位置を出すと、情報が出すぎかもしれないけど。このあたりは一般的にどうしてるかはわからない。あと、あがった後の点数移動も、プラスマイナスでわかりやすい。あと、捨て牌とかも、多少アニメーションがあるんだよね。あと、ついでだけど、iPhoneとかでダブルタップになっても拡大にならないようにできるならしてほしい。このあたりを踏まえて、調査したりして計画を考えてくれるかな。

*編集注　添付5枚。麻雀 雷神の対局、鳴き、和了選択、点棒移動の画面。他作品の画像は収録していない。*

**Codex の回答要旨**　終盤の捨て牌が極端に小さくなる例を計測し、中央の点数欄と四家の河を一緒に設計する案を示した。手出しでは理牌後の正確な位置を見せない方針を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

I’d redesign 月影麻雀 around **four large rivers and one central scoreboard**. In your 雷神 screenshots, you can read the latest discard, see whose turn it is, and compare all four scores with very little eye movement. That’s the part I’d carry over first.

**The table and tile size**

I measured the current game in Chromium. In your third 雷神 screenshot, a near-side discard is roughly **70% as wide as a tile in your hand**. 月影麻雀 varies considerably by screen.

| Viewport | Near-side discard width | Hand tile width | Discard / hand |
|---|---:|---:|---:|
| Desktop · 1440 × 900 | 49 px | 80 px | 61% |
| Tablet · 820 × 1012 | 31 px | 54 px | 57% |
| Phone portrait · 390 × 844 | 28 px | 26 px | 107% |
| Phone landscape · 844 × 390 | 23 px | 35 px | 65% |

The biggest problem appeared **late in the hand**. At 320 × 568, a fourth-row discard can shrink to **4.9 × 6.5 CSS pixels**. On a landscape phone, the short edge of a side player’s discard can be only 16 px even in the first row. Those are the tiles I’d optimize for.

I’d put the four scores in a compact cross, with **your score below, 上家 left, 下家 right, and 対面 above**, all upright. Each score gets its seat wind, and the active seat gets a visible marker. The remaining tile count goes in the middle. 雀魂 also groups seat winds and scores around the center. [雀魂 official guide, p. 14](https://mahjongsoul.com/startguide/assets/jantama_startguide.pdf#page=14)

I’d size the scoreboard and rivers together. For each screen shape, give the first 18 discards six fixed slots per row and reserve a continuation area for the 19th onward. Use the long dimension of a portrait screen for that extra space. Once a tile lands, its position and size should stay fixed as the hand progresses. On desktop and tablet, 70% is a useful first benchmark. On phones, the deciding test is whether you can distinguish **六筒 from 八筒 in the side rivers and late rows** at normal zoom.

**Tiles, discards, and dora**

- **3D tiles.** Keep FluffyStuff Regular and the plain Japanese 白. The game already models tile thickness. I’d make standing hands show more side and back, give laid tiles a shallow edge and contact shadow, and keep river faces close to a top-down view. The left and right seats need separate visual checks, especially for a sideways called tile and a stacked 加槓.
- **手出し and ツモ切り.** Use two short discard motions. A ツモ切り starts at the separated draw position. A 手出し starts at a consistent point along that player’s rack, concealing the exact index in their auto-sorted hand. Only the new tile moves. Keep the latest-discard outline and the existing optional ツモ切り shading, so the distinction also works with reduced motion. Both SEGA MJ and 麻雀格闘倶楽部Sp document darker tsumogiri tiles. [SEGA MJ](https://sega-mj.com/players/gameguide/manual/operation/assist/) · [KONAMI](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/taikyoku_kinou/index.html)
- **Dora.** Yes, showing the **actual ドラ表示牌** is well established. Both 雀魂 and Maru-Jan explicitly label it that way. 月影麻雀 currently converts the indicator into the bonus tile before drawing it. I’d show **四筒** on the table when 四筒 is turned up, with a tap revealing **「表示牌 四筒 → ドラ 五筒」**. Reserve room for all five indicators so a kan reveals the next one without moving the rivers. [雀魂 guide](https://mahjongsoul.com/startguide/assets/jantama_startguide.pdf#page=14) · [Maru-Jan controls](https://www.maru-jan.com/mas/guide/howtoplay/game_sousa.html)

**Decisions, settlement, and touch**

- **Calls and wins.** Give **ロン** or **ツモ** the most prominent button in a reserved area just above the hand. Put チー・ポン・カン and 見送り in consistent, thumb-reachable positions. If several chi shapes are legal, tapping チー opens the tile choices. The triggering discard and the player’s hand should both stay visible throughout. Maru-Jan documents this two-step choice and uses separate ロン and ツモ buttons. [Maru-Jan controls](https://www.maru-jan.com/mas/guide/howtoplay/game_sousa.html)
- **Point transfers.** After the yaku readout, reuse the four central score positions. Your fifth screenshot is a good example: the left seat shows **−5,800**, the right seat **+5,800**, and you can immediately see who paid whom. Show each signed change beside its resulting total, including zero for unaffected seats. The game already calculates these values. I’d use the same settlement data for ron, tsumo, multiple winners, honba, and riichi deposits.
- **iPhone double taps.** Apply `touch-action: manipulation` to the play surface and its controls. WebKit documents that this suppresses double-tap zoom while preserving pinch zoom. The game already supports tapping a tile once to select and again to discard. I’d verify on a physical iPhone that this commits exactly one discard, leaves the zoom level steady, and still allows a deliberate pinch. [WebKit](https://webkit.org/blog/5610/more-responsive-tapping-on-ios/)

**Implementation order:** first prototype the center and rivers using both an opening hand and a crowded late hand. Compare all four seats on desktop, tablet, and phones in both orientations. Then add tile depth, discard motion, and the dora panel. Finish with decision controls, point transfers, and real-device touch testing. The first prototype should already make a late-hand discard easier to read, before any animation or visual polish is added.

</details>

**編集注**　点数欄と名札の関係は、後に[下端にある名札が自分の領域に見えるという指摘](012-seat-identity.md#turn-104)を受けて再検討した。

<a name="turn-050"></a>

## 050　河の位置を先に確保し持ち点を中央に集約

**開発者**

> じゃあ、その方針で実装して。捨て牌の場所がきつくても、リサイズはなしで、最初から計算した位置に置くようにして。じゃあ、お願い。

**Codex の回答要旨**　各席の捨て牌の寸法と位置をあらかじめ決め、中央に持ち点と精算時の増減を示す版を公開した。手出しとツモ切りの動きも分け、各家30枚まで検証した。

<details>
<summary>Codex の返信原文（英語）</summary>

The redesigned table is live. [Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

**Each river now reserves its space from the first discard.** At a given screen size, every row uses the same tile size for that seat. Later discards, calls, riichi declarations, and kan indicators leave previously placed tiles in position. I verified this through 30 discards per seat in Chromium, Firefox, and WebKit.

- All four scores sit in the center, aligned with their seats. After a win, the same arrangement shows each player’s gain or loss and resulting total.
- Tiles have clearer depth. A ツモ切り moves from the draw end, while a 手出し moves from the middle of the rack to conceal its exact position.
- ロン and ツモ stand out above the hand. Calls with multiple legal combinations open a tile picker.
- The dora panel shows the actual **ドラ表示牌**. Tap it to see which tile earns the bonus.

In Safari on an iPhone 16 simulator, a rapid double tap committed exactly one discard and kept the zoom at 100%. I also resumed a saved hand on the public site and confirmed that the next discard left the first tile in place.

</details>

関連する変更　[`e01a526`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/e01a526fdc0824d84817c6fcf48e29a70c674feb)

<a name="turn-051"></a>

## 051　iPadで左右の捨て牌だけ小さくなる問題

**開発者**

> iPadでやった画面。これは最新版が反映されてるかな。そうだとしたら、自分と対面・上家と下家で捨て牌のサイズが違うという問題がある。それが起こらないようにテストとかをしてほしい。

*編集注　添付1枚。iPadの縦画面。自分と対面の河に対し、左右の河の牌が小さい。*

**Codex の回答要旨**　左右の河だけ牌が小さくなる現象を再現し、四席で寸法を統一した。従来の位置の検査に加え、横向きの立直牌を含めて牌面と本体の寸法を比べるテストを追加した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. Your screenshot matches the public version at the time, and I reproduced the smaller left and right discards. The fix is now live. [Open 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

At the iPad proportions in your screenshot, **all four seats now have identical discard faces measuring 38.8 × 52.0 CSS pixels**. I also verified all four in landscape at 39.8 × 53.3. The table reserves the discard positions before the first play, so adding tiles, calling, or declaring riichi keeps earlier discards in place. All five dora indicator slots now fit inside their panel, too.

The previous tests checked whether discards moved, but missed differences between seats. The new tests compare the visible faces and bodies across all four seats, including sideways riichi tiles. They passed at **15 viewport sizes** in Chromium, Firefox, and WebKit, with an additional test that rotates a populated iPad table. [Test and deployment results](https://github.com/hiroshi-manabe/tsukikage-mahjong/actions/runs/48835355953)

</details>

関連する変更　[`0f81c91`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0f81c919ff55504365c820510cb15dde83d24391)

<a name="turn-052"></a>

## 052　iPhone SEでの副露牌の重なりと河の大きさ

**開発者**

> iPhone SE 3でやった画面。複数の問題がある。SE3は古い狭いとはいえ、他の環境でもこの比率になることはあると思う。

*編集注　添付1枚。iPhone SE（第3世代）の縦画面。上家の副露牌と名札が重なっている。*

**Codex の回答要旨**　左右の手牌とドラ欄・名札の重なりを解消した。375 × 500の画面では操作欄をまとめて卓を36ピクセル広げ、四席の捨て牌の幅を13.8から18.1ピクセルに拡大した。

<details>
<summary>Codex の返信原文（英語）</summary>

Fixed and published the compact layout. Both side hands now clear the dora panel and player labels. All three tiles of the left player’s 中 pon are visible, and I verified that tapping the lowest tile opens the correct meld details. [Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/) · [See the updated iPhone screen](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/table-mobile.webp)

At **375 × 500**, combining the discard prompt and call controls freed 36 pixels for the table. Discards grew from **13.8 to 18.1 CSS pixels wide** at all four seats and keep their positions as play progresses.

The layout responds to the available space, including square windows and changes in Safari’s toolbar height. I verified it in the iPhone SE 3 Safari simulator and on the live game. Regression tests passed at **27 viewport sizes** in Chromium, Firefox, and WebKit. [Test results](https://github.com/hiroshi-manabe/tsukikage-mahjong/actions/runs/48887796956)

</details>

関連する変更　[`5a75746`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/5a757461601d108be710de7242c42a8c77ea2d30)

<a name="turn-053"></a>

## 053　mahjong-tiles の全37種を採用

**開発者**

> [https://github.com/hiroshi-manabe/mahjong-tiles](https://github.com/hiroshi-manabe/mahjong-tiles) 牌をこれにして相互リンクしといて。

**Codex の回答要旨**　白は無地、赤五は点なしのまま、立体表示する牌の絵柄を全37種差し替えた。両リポジトリに相互リンクを設け、ゲーム内のクレジットも更新した。

<details>
<summary>Codex の返信原文（英語）</summary>

Updated and published [月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/) with all 37 faces from [mahjong-tiles](https://github.com/hiroshi-manabe/mahjong-tiles).

- Preserved the 3D tile bodies and blank 白.
- Used the standard undotted red fives.
- Added reciprocal links in both repositories and updated the in-game credits.
- Refreshed six gameplay screenshots.

All automated tests passed. I also verified that the live game contains all 37 new faces and loads them without additional network requests.

[Updated table](images/flat-table.webp)

</details>

[彫りなしの牌画を採用した時点の卓](images/flat-table.webp)

関連する変更　[`55fe76d`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/55fe76d85b5eab253281c63d3ffee765936b9eeb)

<a name="turn-054"></a>

## 054　初回に採用した牌画の確認

**開発者**

> 彫りがあるやつとないやつのどっちにした？

**Codex の回答要旨**　最初に採用したのは彫りなしの牌画で、本体の厚みと影には従来のゲーム側の描画を使っていると説明した。

<details>
<summary>Codex の返信原文（英語）</summary>

I used the **non-engraved version（彫りなし）** from `faces/`, combined with the game's existing 3D tile bodies and shadows.

</details>

<a name="turn-055"></a>

## 055　彫りありの牌画へ切り替え

**開発者**

> 彫りありにしてみて。

**Codex の回答要旨**　立体的な本体と無地の白を保ち、彫りありの牌画に変更して公開した。小さな捨て牌では線がやや柔らかく、手牌では彫りが目立つと報告した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

The [live game](https://hiroshi-manabe.github.io/tsukikage-mahjong/) now uses **彫りあり (engraved)**.

The existing 3D tile bodies and blank 白 are preserved. All browser tests passed. Small discards look slightly softer, while the hand tiles have noticeably more depth.

**Before and after** — flat above, engraved below.

Flat and engraved tile comparison

</details>

関連する変更　[`6ea21de`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/6ea21de128f243655eab81c44e9aaf8c93feb3de)

<a name="turn-056"></a>

## 056　役名の「么」への統一

**開発者**

> ところで、幺を么にしといて。

**Codex の回答要旨**　役一覧と得点画面の表記を断么九・混全帯么九・純全帯么九に統一した。34件のテストを通過し、回答時点ではGitHubに反映して公開処理を待っていた。

<details>
<summary>Codex の返信原文（英語）</summary>

The yaku guide and scoring screens now use **断么九・混全帯么九・純全帯么九**. All 34 tests passed, including the voice cue checks. The fix is on [GitHub](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0de31b7), with the live deployment pending.

</details>

関連する変更　[`0de31b7`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0de31b77c7242fd263a9e6f4b4e30f8e180924cd)

---

[← 前章](005-listening.md)　·　[会話の目次](README.md)　·　[次章 →](007-visual-comparisons.md)
