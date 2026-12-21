# 第25章　槓を一組ごと二段に置く案と、河の19枚目からの方向

2026年12月16〜17日（日本時間）　·　[← 前章](024-presentation-effects.md)　·　[会話の目次](README.md)　·　[次章 →](026-desktop-perspective.md)

[第22章](022-meld-layout.md#turn-149)では他家の大明槓を縦3枚の奥に横1枚を置く形に統一した。その後、最初の1組を4枚一列に戻し、次の1組を丸ごとその奥に置く案が出た。河を27枚まで埋めてみると、上家と下家で古い捨て牌の左側に新しい牌が並んでいた。公開後は、先に置いた副露牌が動く問題と、二段に置いた面子から鳴いた順番を読み取れるかを検討した。

関連資料　[従来の槓の配置](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/d642ff4469a5ccf9401243ba0290ca4548e4dd5b)・[3案の寸法比較](../research/mobile-kan.md#槓を一組ずつ二段に置く場合)・[大明槓と加槓](../mahjong-game-design.md#大明槓と加槓が混在する場合)・[河の段と置く方向](../mahjong-game-design.md#牌の寸法と各段の開始位置)

<a name="turn-156"></a>

## 156　1組目の大明槓を一列にして、2組目をその奥に置けないか

**開発者**

> ところで、カン問題をまだ完全に諦めてはいないんだよね。自分の場合は問題ないというのはわかっていて、問題は他家なんだよね。で、副露の中にカン（大ミンカン）が1回あっても問題ないぐらいのスペースは、それほど大きさを犠牲にしないでも、確保できるんじゃないかと思う。で、問題は2回以上のカンなわけだけど、そのときに、それまでの副露より上の位置に置くとかで、カンの形を犠牲にしないでできないかどうか、ちょっと検討してみてほしい。もちろん、そうすると河のスペースが圧迫されたり、牌が小さくなったりするかもしれないし、バランスから言ってやっぱりコンパクトなアンカンや大ミンカンにするのがいいということになるかもしれない。そういうわけでお願い。レイアウトに集中する感じで、他の細部は力を入れないでいい。

**Codex の回答要旨**　大明槓と暗槓を4枚一列で置き、2組目を1組目の奥に回す案を試した。この場合、大明槓4組より、大明槓1組と加槓3組のほうが長い列になる。7通りの表示領域で、従来の配置に比べて他家の牌幅は最大2px、河の牌幅は最大1px小さくなった。

<details>
<summary>Codex の返信原文（英語）</summary>

**I think your idea is viable.** Reserving space for one conventional kan and placing the second in a separate row preserves most of the current tile size.

You can compare three layouts below, including mixed kans and the 27-discard stress case.

The surprising finding is that **one direct kan plus three added kans requires more horizontal space than four direct kans arranged across two rows**.

My recommendation is to keep conventional four-tile shapes for direct and concealed kans, place the second complete kan behind the first when necessary, and retain the familiar stacked shape for added kans. Reserve all required space before play begins.

Across seven viewport sizes, this cost 0–2 pixels of opponent tile width and 0–1 pixel of discard width. The simulated layouts passed the geometry checks in Chromium, WebKit and Firefox. The SE remains borderline, with approximately half a pixel of minimum clearance in the stress test.

I would pursue this approach, retaining the compact layout as a fallback for exceptionally constrained screens. The live game remains unchanged.

</details>

*編集注　返信中の操作式の比較図から、375 × 502 CSS px で下家に大明槓4組を置いた卓だけを収録した。下家の中の奥に三筒が並ぶ。全員の河を27枚ずつ埋めた配置試験で、実戦ではこの枚数にはならない。この段階では各席の河に置く順序の確認が足りなかった。*

![最初の試作。上家の河は画面上側、下家の河は画面下側に続いている](images/river-se-leftward.webp)

<a name="turn-157"></a>

## 157　捨てた人から見て左には続けない

**開発者**

> 河について、これまで明示していなかったかもしれない制約がある。「既存の捨て牌より左に新しい捨て牌を置いてはいけない」というものだ。だから、この例で言うと、SE縦の自分・対面のように4列目みたいに右に長くなるのはいいし、PCの自分・対面のように新しくブロックを作るのもいいが、SE縦の上家・下家のようなものはダメだ。ただ、右に新しいブロックを作る場合、必ずしも横6枚でなくてもいいと思う。そもそも、通常ではあまり起こらない状況だから、左に行かないという制約さえ守れば、多少のイレギュラーは問題ないと思う。その方向でちょっとモックを作り直してみて。

**Codex の回答要旨**　縦長の iPhone SE と iPad で、上家・下家の19〜27枚目を各自の右に3枚ずつ3段で置いた。7通りの表示領域と槓の3案で、前の試作から牌をさらに小さくせずに収まった。

<details>
<summary>Codex の返信原文（英語）</summary>

I revised the mock with one additional rule. **Every continuation must extend to the right from the discarding player’s perspective.**

On portrait SE and iPad screens, the side players now use a **3 × 3 block** for discards 19–27. The existing horizontal layouts remain unchanged.

Use the slider to inspect the sequence. The orange tiles represent discards 19 onward.

All seven viewport sizes and three kan layouts passed the Chromium and WebKit checks without further reducing tile sizes. The live game remains unchanged.

</details>

*編集注　試作の枚数指定を27枚にしたときの卓を収録した。上家は画面の下へ、下家は上へ進む。自家と対面では19枚目から27枚目までが同じ段にある。*

| 打牌順を表示 | 同じ配置で牌画を表示 |
| --- | --- |
| ![上家の左下と下家の右上に19〜27の数字が並ぶ](images/river-se-rightward-order.webp) | ![同じ位置に牌画を置き、各席の27枚目を枠で表示](images/river-se-rightward.webp) |

<a name="turn-158"></a>

## 158　自分と対面の捨て牌が小さく見える

**開発者**

> 牌のサイズ変わってない？ なんか、自分と対面で小さくなっているように見える。

**Codex の回答要旨**　試作の変更前後と、席の向きによる寸法差を比較した。24度の投影によって、自家と対面では長辺が、上家と下家では短辺が縮む。二段への変更時に四席とも19pxから18pxに縮めたが、河の方向を変えた際には寸法を変えていない。

<details>
<summary>Codex の返信原文（英語）</summary>

The latest revision preserved the tile sizes, but there is a real difference in their **apparent proportions**.

On the SE portrait mock, the discard dimensions are:

| Seat | Before projection | On screen |
|---|---|---|
| Self / Opposite | 18 × 24 px | 18 × 21.93 px |
| Left / Right | 18 × 24 px | 24 × 16.44 px |

The 24° projection compresses the vertical axis. Consequently, your tiles and the opposite player's tiles look shorter, despite having the same face area.

There is also a genuine reduction from 19 to 18 px across all four seats when switching from compact kans to the proposed two-tier layout.

Both effects existed in the previous mock. The revised river arrangement introduced no additional reduction.

</details>

*編集注　この回答では席の違いを比較した。次の発言で、比較対象が同じ河の1枚目と19枚目であることが分かった。*

<a name="turn-159"></a>

## 159　番号の1と19を比べていた

**開発者**

> あ、なんか、1と19とかで縦が違うように見えたんだけど、これは目の錯覚かもしれない。意外なところで人間の弱点が出たな。牌の模様があるときは感じなかった。

**Codex の回答要旨**　1枚目と19枚目の寸法は同じだった。打牌順を確認する図では数字の桁数、太さ、地色が異なるため、通常の絵柄でも確認することに触れた。

<details>
<summary>Codex の返信原文（英語）</summary>

That makes sense. Tiles 1 and 19 have exactly the same dimensions, but 19 has two digits, a heavier font, and a different background color. All three could influence how tall it appears.

It’s an interesting lesson for mockups, too. Even when evaluating geometry alone, using the actual tile artwork may give us a more reliable visual impression.

</details>

<a name="turn-160"></a>

## 160　通常形と二段配置を併用し、河の方向を条件に加える

**開発者**

> じゃあ、通常形・二段併用の方針で実装して。河のほうも、既存の捨て牌より左に置かないというのを不変条件に加えて、今回のモックのようにして。公開までお願い。

**Codex の回答要旨**　大明槓と暗槓を四席とも4枚一列とし、必要な席では2組目を丸ごと奥に置いた。河は各席から見て左へ延ばさず、27枚分の位置を確保した。公開後に WebKit で iPhone SE 相当の画面を確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and [published the updated game](https://hiroshi-manabe.github.io/base-mahjong/).

- **Kans** retain their conventional four-tile shapes. When space is limited, the second kan occupies a separate row behind the first.
- **Rivers** now have an explicit invariant prohibiting leftward continuation. The layout reserves space for all 27 discards before play begins.
- **Documentation** and regression tests have been updated.

On the SE portrait layout, the trade-off is approximately 1 CSS pixel of tile width compared with the previous compact layout.

#### Live screenshots

[Two-tier kans](images/kan-se-two-tier.webp) · [19th discard](images/kan-se-discard-19.webp) · [27-discard stress test](images/kan-se-stress-27.webp)

All 83 unit tests and the Chromium, Firefox and WebKit checks passed. I also verified the deployed game in WebKit at SE dimensions. Physical-device verification remains outstanding.

[GitHub release commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/b088581f6ff6f154b3f0dbfc6b4383e62bce3472) · [Design discussion](https://hiroshi-manabe.github.io/base-mahjong/conversations/#turn-156)

</details>

*編集注　返信中の最初の2枚は公開版で保存局面を再開した画面。1枚目は下家の中の大明槓と白の暗槓、2枚目は鳴かれた牌を河に残したときの上家の19枚目を示す。3枚目は下家の大明槓4組と四席の捨て牌各27枚を同時に置いた配置試験で、実戦では生じない。この時点では[後の槓で先に置いた牌が動く問題](#turn-161)が残っていた。*

関連する変更　[槓と河の配置](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/93157f24c4224d4f69049cc3b6e01c6af378a5be)・[河の影の検査](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/b088581f6ff6f154b3f0dbfc6b4383e62bce3472)

---

**12月17日**

<a name="turn-161"></a>

## 161　2組目の槓を置いたときに1組目が動かないか

**開発者**

> Two-tier kansだけど、副露は最初からもうちょっと右（本人視点）に寄せておかなくて大丈夫かな。既存の副露を後から動かすことは避けたいというか。

**Codex の回答要旨**　手牌と副露をまとめて中央にそろえると、手前の列が短くなった分だけ既存の副露が移動した。左右の席で最初から本人の右端を基準に置く方法を試した。自分の手牌欄ではツモと打牌でも副露が動いていた。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, I confirmed that existing melds currently move. The game centers the concealed hand and melds together, so adding a second kan changes the entire row’s position.

On the SE portrait layout, the first kan moves **26 CSS pixels to the caller’s left** when the second kan is placed behind it.

I tested anchoring melds to the caller’s right edge from the first call.

| Viewport | Initial rightward adjustment | Subsequent movement |
|---|---:|---:|
| SE portrait | 6.9 px | 0 px |
| iPad portrait | 17.8 px | 0 px |
| Desktop | 15.8 px | 0 px |

These measurements are for the side opponents. Chromium and WebKit produced identical results, with no reduction in tile size.

I recommend adding another invariant — **once a meld is placed, its existing tiles must retain their positions throughout the hand**, including subsequent calls, added kans and hand reveals, provided the viewport remains unchanged.

I also found that the human player's melds move during ordinary draws and discards. I would address that under the same invariant.

The investigation is complete. The published game remains unchanged.

</details>

*編集注　試作時の表示領域は表の上から順に 375 × 502、820 × 1,021、1,440 × 900 CSS ピクセル。最初の大明槓を置く位置の変更量と、そこから別の面子を加えたときの移動量を分けて測った。*

<a name="turn-162"></a>

## 162　自分の副露牌も一度置いたら動かさない

**開発者**

> じゃあ、その方針で実装して。自分も含めて、一度置いた副露牌は動かさないというのを不変条件に加えておいて。公開までお願い。

**Codex の回答要旨**　四席とも最初の副露から本人の右端を基準に置き、表示領域が変わらない間は各牌の位置を固定した。公開版で自分が4回槓をする局と、下家が2回槓をする局を再生し、先に置いた牌の座標が変わらないことを確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and [published to GitHub Pages](https://hiroshi-manabe.github.io/base-mahjong/).

**Once placed, meld tiles remain stationary at all four seats**, including your own, as long as the viewport remains unchanged. This covers subsequent calls, added kans, draws, discards and hand reveals.

#### After the first kan

![First kan](images/kan-fixed-player-1.webp)

#### After the fourth kan

![Fourth kan](images/kan-fixed-player-4.webp)

The rightmost kan remains in exactly the same position. The layout reserves space in advance without reducing tile sizes.

All 83 unit tests and the cross-browser regression tests passed. Both saved-hand scenarios on the live site recorded **zero pixels of movement**, with animations enabled and disabled.

The invariant is documented in [AGENTS.md](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/AGENTS.md) and the [design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md#副露牌の位置).

</details>

*編集注　返信中の画像は自分の手牌欄を切り出したもの。右端の一萬の暗槓に続いて東、一索、一筒の順に暗槓した。画像の参照先を収録用の画像に差し替えた。*

関連する変更　[四席の副露牌の位置を固定](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/4cf34e0a842212806bc8fac4648f947fa5b9d100)・[対面の列の左端を整数に丸める修正](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/8b29e097c5077c05e012d2de9d49cdeb14198919)・[四席の配置テスト](../../tests/kan-layout.mjs)

<a name="turn-163"></a>

## 163　他家の1回目と2回目の槓を縦画面で見比べる

**開発者**

> ありがとう。他家のほうも、SE縦で、1回目のカンの後と2回目のカンの後がどうなってるか見せてくれるかな。副露は順番がわかるようになっていないといけないというわけじゃないとは思うけど、あんまり不自然だと気になりそうだし。

**Codex の回答要旨**　中を大明槓した後に白を暗槓する局面を他家三席で比較した。中の位置は変わらず、白は中の河側に並んだ。2組の槓の間にポンした場合と、両方の槓の後にポンした場合は、卓上の配置が同じになる。

<details>
<summary>Codex の返信原文（英語）</summary>

These are screenshots from the published game, using WebKit at the iPhone SE 3 portrait size (375 × 502 CSS pixels).

The first kan is a **大明槓 of 中**, followed by an **暗槓 of 白**. Select any seat to see the full table.

I find the arrangement fairly natural. The second kan extends toward the river, and the first kan remains completely stationary at all three seats.

The main ambiguity arises when a pon occurs between the two kans. **Kan → pon → kan** and **kan → kan → pon** produce the same final arrangement. The discard viewer preserves the original meld order, though.

I would keep the current layout for now. No changes have been made.

</details>

*編集注　返信中の席を切り替える比較図に代えて、公開版で撮影した各席の画面を載せた。各行は槓をする人の席を変えて再生した別々の局面で、ポンを挟んだ例は含まない。*

| 席 | 1回目の直後（中の大明槓） | 2回目の直後（白の暗槓） |
| --- | --- | --- |
| 上家 | ![上家の中の大明槓が卓の左下に並ぶ](images/kan-order-se-3-1.webp) | ![上家の中の右側に白の暗槓が並ぶ](images/kan-order-se-3-2.webp) |
| 対面 | ![対面の中の大明槓が卓の左上に並ぶ](images/kan-order-se-2-1.webp) | ![対面の中の下側に白の暗槓が並ぶ](images/kan-order-se-2-2.webp) |
| 下家 | ![下家の中の大明槓が卓の右上に並ぶ](images/kan-order-se-1-1.webp) | ![下家の中の左側に白の暗槓が並ぶ](images/kan-order-se-1-2.webp) |

<a name="turn-164"></a>

## 164　卓上の配置から副露の順序を読み取れることは不変条件にしない

**開発者**

> まあ、それはあきらめようかな。実際のところ、カンが2回入る局は相当まれだし、副露の順番がわかるようになっていなければならないというのは、ぼく個人の考えでは、不変条件ではないと思う。とりあえず、この決定を意図的なものとして記録して、公開までお願い。

**Codex の回答要旨**　卓上では牌面の見やすさ、通常の槓の形、一度置いた副露牌の位置を優先し、鳴いた順序は「捨て牌」画面で確認する方針を記録して公開した。ゲームの動作は変えていない。

<details>
<summary>Codex の返信原文（英語）</summary>

Published to GitHub and GitHub Pages.

The decision is now explicit. **Inferring the exact meld order from the table layout is not an invariant.** Tile visibility, conventional kan shapes and stable positions take priority. The discard viewer retains the original meld order.

- [Design guide](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md#二段配置と副露の順序)
- [Comparison and verification](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/mobile-kan.md#二段配置での宣言順の確認)
- [Development archive with screenshots](https://hiroshi-manabe.github.io/base-mahjong/conversations/#turn-163)

All tests passed, and I verified the live deployment. Gameplay remains unchanged.

</details>

*編集注　槓が2回入る局の頻度は開発者の実感による。卓上での配置と「捨て牌」画面で確認できる順序の違いを[設計ガイド](../mahjong-game-design.md#二段配置と副露の順序)に[記録した](https://github.com/hiroshi-manabe/base-mahjong/commit/3782d279aecc66053d24542fbf09fdbfc6fa8663)。*

---

[← 前章](024-presentation-effects.md)　·　[会話の目次](README.md)　·　[次章 →](026-desktop-perspective.md)
