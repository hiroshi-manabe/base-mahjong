# 第2章　六筒と八筒、南入と局名表示

2026年12月10日（日本時間）　·　[← 前章](001-first-release.md)　·　[会話の目次](README.md)　·　[次章 →](003-mobile-and-draws.md)

七対子の向聴数と、東風戦がいつ南場に入ったか。二つの疑問を、実際の手牌と局名が読める時間から調べた。

関連資料　[卓と牌の見え方](../tiles-and-table.md)・[南入・西入と五本場](../research/round-rules.md)

<a name="turn-006"></a>

## 006　白の図柄、副露の向き、山牌とドラの表示

**開発者**

> あと、牌も突き詰めて。手に入る範囲でできるだけきれいな牌の画像にして。ただし、白は日本風のやつ。四角が描かれてないやつね。仮に手に入るものが中国由来ならそこに気をつけて。加工することも選択肢に入れて。あと、チーとかで他家の横に並べるときは、正面から見た形が自然かどうかに気をつけて。あと、捨て牌が動くことがあるが、それはないようにして。あと、山牌は表示が必要かどうか、他のメジャーなゲームを見て比較検討して。ドラはわかりやすいように。

**Codex の回答要旨**　白を無地にし、鳴いた相手を横向きの牌で示した。捨て牌の位置を固定し、装飾用の山牌を省いて残りツモ枚数と実際のドラを表示した。

<details>
<summary>Codex の返信原文（英語）</summary>

**[Play 月影麻雀 v1.5.0](https://hiroshi-manabe.github.io/tsukikage-mahjong/)** · [GitHub release and downloadable ZIP](https://github.com/hiroshi-manabe/tsukikage-mahjong/releases/tag/v1.5.0)

- **Tiles.** All 37 faces have been reworked with Japanese brush lettering and new circle and bamboo engravings. Small tiles use simpler markings so they remain readable. **白 is completely blank**, even when it is dora. [Artwork credits](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/v1.5.0/third_party/tiles.md)
- **Calls and discards.** Chi, pon, and kan lie flat beside each player’s upright hand. The sideways tile shows who supplied it, and an added kan stacks on the original pon. Discards now stay where they land through calls, riichi, and new rows.
- **Wall and dora.** After comparing Mahjong Soul, Sega MJ, and Mahjong Fight Club Sp, I removed the decorative wall to give the rivers more room. The center shows the exact remaining draw count. The upper-left panel shows the **actual dora**. Tap it to see each indicator alongside the tile it awards. [Comparison and screenshots](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/v1.5.0/docs/tiles-and-table.md)

Verified all 37 faces in Chromium, Firefox, and WebKit, and checked discard positions at nine screen sizes. Gameplay and save recovery also passed on the live site.

</details>

関連する変更　[`7804520`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/78045203f0181d3af2fd2cb0b365e13db0c87bb4)

<a name="turn-007"></a>

## 007　七対子の向聴数と六筒・八筒の見分け

**開発者**

> あれ、チートイがイーシャンテン扱いになった。おかしいな。マンズが3344、ピンズが335（赤）88、ソーズが1188。ピンズの5は場に出てないし、そもそも切れてても扱いはテンパイだよね。

**Codex の回答要旨**　申告どおりなら五筒が残り0枚でもテンパイになる。画面では赤五筒の右が六筒と八筒で、対子が5組のため1向聴と確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. The 13 tiles you described are **七対子 tenpai on 五筒**, even if all three remaining 五筒 are already visible. If you discarded 五筒 yourself, it’s still tenpai, with furiten.

I checked the hand on your 東二局 table. The pinzu were **三・三・赤五・六・八**. Immediately to the right of the red five, the first tile has **two columns of three dots** (六筒), and the next has **two columns of four** (八筒).

That leaves five pairs and three singles: 赤五筒, 六筒, and 八筒. So **1向聴 was correct for the hand on screen**. If that 六筒 had been a second 八筒, you’d have had exactly the 五筒 wait you identified.

</details>

**編集注**　この件を後から設計ガイドでどう扱ったかは、[088の訂正](010-timing-and-guide.md#turn-088)と[089の改訂](010-timing-and-guide.md#turn-089)を参照。

<a name="turn-008"></a>

## 008　筒子の変更を保留

**開発者**

> あー。6と8わかりにくいな。ちょっと何とかしたいな。まあ、今回は何もしなくていいけど。

**Codex の回答要旨**　当時の牌画では六筒と八筒を一目で区別しにくいことを確認した。依頼に従い、この時点では変更を見送った。

<details>
<summary>Codex の返信原文（英語）</summary>

Understood. 六筒 and 八筒 are easy to mix up at a glance with this artwork. I’ll leave the game as it is for now.

</details>

<a name="turn-009"></a>

## 009　筒子の配色、流局の宣言順と読み込み対策

**開発者**

> 具体的にぼくがいいと思っている牌は麻雀雷神なんだよね。もちろん、コピーしてくるわけにはいかないけど、それに近い感じのを探してくれるかな。あと、ついでに、終局時の処理。一般的な麻雀では、東家から順に「テンパイ」「ノーテン」みたいに言って、テンパイ者の牌を開くものじゃないかな。あと、ドラ表示だけど、もちろんカンドラがあってもわかりやすいようになってるかな。一応確認だけど。あと、流局じゃなくてリーチ者以外の誰かが和了したときにはリーチ者の牌は開くんだったかな？ このあたりは確認して。あと、音楽が途切れることがある。これはどういう実装になってるのかわからないけど、ネットワークが弱くても途切れないようなのがいいな。あと、牌画像のダウンロードが終わる前にゲームが始まって、白い牌が表示されることがある。このあたりいろいろ対応お願い。

**Codex の回答要旨**　六筒と八筒の色と間隔を変え、流局時は東家から順に宣言し、他家の和了時は立直者の手を伏せたままとした。槓ドラの表示を検証し、牌画と楽曲の読み込みも改めた。

<details>
<summary>Codex の返信原文（英語）</summary>

月影麻雀 v1.6.0 is live. [Play in your browser](https://hiroshi-manabe.github.io/tsukikage-mahjong/) · [GitHub release and download](https://github.com/hiroshi-manabe/tsukikage-mahjong/releases/tag/v1.6.0)

- **Tiles.** I used 麻雀雷神 as a visual reference and drew new circle patterns. 六筒 has two indigo circles above four vermilion ones. 八筒 has four evenly spaced rows of indigo. They differ in both color and spacing, even at discard size. 白 stays completely blank. [See the hand and discard tiles side by side](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/v1.6.0/docs/pinzu.webp)
- **End of hand.** Your recollection was right. At an exhaustive draw, East, South, West, then North announce 「テンパイ」 or 「ノーテン」. Each tenpai hand opens in turn. When someone wins by ron or tsumo, a different player who declared riichi keeps their hand closed. The game now follows both procedures. [日本プロ麻雀協会 competition rules, Articles 17 and 34–35](https://npm2001.com/about/regulations/)
- **Kan-dora.** Tap the dora display to see the initial indicator and each 槓ドラ paired with the tile it makes dora. I played through four legal kans on the public site and verified all five entries, including duplicate indicators. [See the four-kan display](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/v1.6.0/docs/kan-dora.webp)
- **Music.** The selected recording downloads in full before playback. A slow connection can delay the first note, but play can begin immediately. Once the music starts, it keeps playing and looping even if the connection drops. I verified this in Chromium, Firefox, and WebKit.
- **Loading.** All 37 tile faces now arrive with the page. I tested a connection stalled halfway through the artwork download. The loading screen stayed visible, and the first playable hand appeared with every face drawn.

</details>

[六筒と八筒の比較](../pinzu.webp)・[槓ドラを含む表示例](../kan-dora.webp)

関連する変更　[`bb48458`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/bb484583be8a75e069f19c6f4157bb7a9c8ada2d)・[`6e03a34`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/6e03a349bf7fc681ecc523f4a2b7d84d5dbdb10d)

<a name="turn-010"></a>

## 010　東風戦で南入する条件

**開発者**

> 東風戦、南入するんだね。

**Codex の回答要旨**　月影麻雀では東四局で親が交代し、全員が3万点未満なら南入する。誰かが3万点に達した局で終了し、最長で南四局までと説明した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. In 月影麻雀, an 東風戦 goes into 南入 if East 4 has finished, the dealer is due to rotate, and everyone is below 30,000 points. The extension is sudden death. It ends after the first hand in which anyone reaches 30,000, or after South 4 at the latest.

</details>

<a name="turn-011"></a>

## 011　他作品の南入・西入と連荘の扱い

**開発者**

> 南入（半荘戦の西入）とかは他の麻雀ゲームではどんな感じかな。条件とか、入る際の表示とか、そういうのがないかとか、いろいろ調べてみて。

**Codex の回答要旨**　雀魂と天鳳の段位戦で3万点の基準と延長時の連荘の扱いを比較した。専用の演出は確認できず、卓の設定と局の切り替わりに延長の説明を加える案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

**雀魂 and 天鳳 both use 南入／西入 in four-player ranked games.** The usual trigger is that the dealer is due to rotate after 東4局 or 南4局 and everyone is still below **30,000 points**. Exactly 30,000 is enough to end the match. Unclaimed riichi sticks on the table do not count toward that threshold. The main difference is how each game handles dealer repeats during the extension. [雀魂 ranked rules](https://mahjongsoul.com/news/46/) · [天鳳 manual](https://cdn.tenhou.net/man/)

| Game or mode | How extra rounds work |
|---|---|
| **雀魂 ranked** | Sudden death once someone reaches 30,000. The official rules give dealer continuation priority when the dealer is among two ron winners. The extension is limited to 南場 for 東風戦 or 西場 for 半荘戦. [Official rules and FAQ](https://mahjongsoul.com/faq/) |
| **天鳳 ranked** | Same threshold and extra wind, but dealer continuation generally takes priority. If a non-dealer crosses 30,000 while the dealer qualifies to repeat, play can continue. If the repeating dealer is in first place and has reached 30,000, the match ends. [Official manual](https://cdn.tenhou.net/man/) |
| **天鳳 雀荘戦 and 雀シティ** | 天鳳’s 雀荘戦 omits sudden-death extensions. 雀シティ goes further in making the format explicit and shows **「東風戦（南入なし）」** in its in-game rules. [天鳳 manual](https://cdn.tenhou.net/man/) · [雀シティ manual, p. 8](https://www.fuzz.co.jp/app/jongcity/manual/jongcity_manual.pdf#page=8) |
| **AI 麻雀 Version 14** | Its rules dialog has an extension checkbox whose label changes with the match format, plus a separate setting for the score needed to finish first. [Windows manual, p. 49](https://game.e-frontier.co.jp/ai/mahjong14/manual.pdf#page=49) |

**What players see.** In the 雀魂 replays I checked, the center of the table shows the new hand as **「南1局」** or **「西1局」**, and the replay controls repeat that label. Those screenshots show the table once the hand is underway. I couldn’t verify a dedicated banner or voice line at the moment the extra round begins. I also checked 雷神’s published rules, which specify the last dealer’s stopping rule but don’t document how 南入 or 西入 is handled. [雀魂 南1局 example](https://note.com/rich_curlew6607/n/n1ebff8576658) · [雀魂 西1局 example](https://note.com/inubousaki715/n/n8be064cd233b) · [雷神 published rules](https://play.google.com/store/apps/details?hl=ja&id=am.ate.android.olmahjong)

月影麻雀 already shows **「南一局」／「西一局」** in its ordinary deal animation. Based on the comparison, I’d make the reason visible at two points: **「延長戦あり／なし」** in the table settings, and a one-time line in the existing transition such as **「南入　首位が30,000点未満のため延長します」**. That would explain both what players are signing up for and why the match continued.

</details>

<a name="turn-012"></a>

## 012　局名を見落とす原因と表示時間

**開発者**

> まあ、南入の特別なやつはなくてもいいかもしれないけど、考えてみたら、「東一局」みたいな表示が始まるときにないのが南入に気づかなかった要因かもしれないな。そのあたりについて調べてみて。

**Codex の回答要旨**　Chromium で「東一局」が完全に表示される時間は約0.4秒で、動きを減らす設定では表示自体がなかった。全局で局名と本場を約1.5秒読めるようにする案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

**The ordinary hand title is easy to miss in 月影麻雀.** I started fresh matches in Chromium and checked what actually appeared. With normal motion settings, **「東一局」** appeared in the center for 0.9 seconds including both fades. It was fully opaque for only about **0.4 seconds**, while the player could already be looking at their tiles. With the device’s **Reduce Motion** setting enabled, the opening title disappeared entirely. In both cases, the smaller 「東一局」 remained on the table. The same opening code handles 「南一局」 and 「西一局」. Either behavior could explain what you saw. [Opening code](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/v1.6.0/src/main.js#L259) · [Timing and reduced-motion styling](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/v1.6.0/src/foyer.css#L971)

Other games provide a useful comparison. **雀魂** keeps the current hand in the center beside the remaining tile count. **雀シティ** puts 「東一局」 in the upper left, in the same place immediately after the deal and later during play. Those examples confirm that players can look back at the hand name. They don’t establish how long a separate opening animation lasts. [雀魂 opening screen](https://www.cheery.co.jp/common/img/action/mahjongsoul_text.pdf#page=5) · [雀シティ at the deal](https://www.fuzz.co.jp/app/jongcity/manual/jongcity_manual.pdf#page=10) · [雀シティ during play](https://www.fuzz.co.jp/app/jongcity/manual/jongcity_manual.pdf#page=16)

For 月影麻雀, **I’d improve the start of every hand first**. I’d hold 「東一局」 or 「南一局」 clearly readable for roughly 1.5 seconds, use a still title for Reduce Motion, and include the honba count on repeats, such as 「東一局　一本場」. That gives 「南一局」 the same prominence as 「東一局」 and makes a dealer repeat recognizable at a glance.

</details>

<a name="turn-013"></a>

## 013　局名表示の延長と五本場の一翻縛り

**開発者**

> じゃあ、それでお願い。あと、二翻縛りとかについてもほかのゲームの挙動を参考にして。

**Codex の回答要旨**　局名と本場を約1.5秒、動きを減らす設定では静止画で約1.9秒表示するようにした。五本場でも發だけでロンでき、赤ドラだけでは和了できないことを確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

The update is live. Every hand now opens with a centered title such as **「東一局」** or **「南一局　一本場」**. It stays fully readable for about **1.5 seconds**. With Reduce Motion enabled, it appears as a still title for about 1.9 seconds. I verified both modes in Chromium, Firefox, and WebKit. [Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

For **二翻縛り**, 月影麻雀 follows 雀魂 and 天鳳 ranked play. **One han from yaku is enough, even at five honba.** The in-game 「卓のルール」 now says so explicitly. I tested both sides of that rule at five honba: a hand with 發 as its only yaku could ron, while a hand with only red dora could not. Older Sega MJ4 required two han from five honba onward, and MJ4 Evolution removed that requirement. [雀魂 rules](https://mahjongsoul.com/news/46/) · [天鳳 rules](https://cdn.tenhou.net/man/) · [MJ4 rules](https://www.sega-mj.com/mj4/sp_faq.html) · [MJ4 Evolution rule change](https://www.sega-mj.com/mj4evo/game_rule_yaku.html)

</details>

関連する変更　[`c76ad8a`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/c76ad8a9d7a7fa0777e8df2e4d87257ba0cde83c)

<a name="turn-014"></a>

## 014　索子に FluffyStuff の牌画を採用

*Codex からの報告。直前に独立した依頼文は記録されていない。*

**Codex の回答要旨**　雷神の画面と公開されている牌画2組を比較し、索子に FluffyStuff の図柄を採用した。一索や赤五索を含め、牌の地色に合わせて緑と朱を調整した。

<details>
<summary>Codex の返信原文（英語）</summary>

The new bamboo tiles are live. [Play 月影麻雀](https://hiroshi-manabe.github.io/tsukikage-mahjong/)

I compared two publicly available Japanese sets with 雷神’s screenshots and chose **FluffyStuff’s CC0 artwork** for the entire bamboo suit. Its rounded joints and long ivory cuts give the stalks the carved look you liked. The folded shape of 八索 also stays recognizable in a small discard. I adapted the green and vermilion inks to the ivory faces and included the matching peacock and red five. [Original artwork and license](https://github.com/FluffyStuff/riichi-mahjong-tiles) · [雷神 reference](https://apps.apple.com/jp/app/id388624969)

[The new bamboo suit at hand, discard, and exposed-meld sizes](../souzu.webp)

I verified the tiles at four display sizes in Chromium, Firefox, and WebKit, then checked them in a resumed game on the public site at phone width.

</details>

関連する変更　[`5c7784e`](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/5c7784eb19173184bafae61d084a4c19f6ab7bb7)

---

[← 前章](001-first-release.md)　·　[会話の目次](README.md)　·　[次章 →](003-mobile-and-draws.md)
