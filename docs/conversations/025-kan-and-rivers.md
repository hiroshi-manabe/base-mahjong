# 第25章　槓を一組ごと二段に置く案と、河の19枚目からの方向

2026年12月16日（日本時間）　·　[← 前章](024-presentation-effects.md)　·　[会話の目次](README.md)

[第22章](022-meld-layout.md#turn-149)では他家の大明槓を縦3枚の奥に横1枚を置く形に統一した。その後、最初の1組を4枚一列に戻し、次の1組を丸ごとその奥に置く案が出た。河を27枚まで埋めてみると、上家と下家で古い捨て牌の左側に新しい牌が並んでいた。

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

*編集注　この章は実装と公開の依頼までを収録した。採用した配置と検証条件は[設計ガイド](../mahjong-game-design.md#大明槓と加槓が混在する場合)、[槓の配置テスト](../../tests/kan-layout.mjs)、[河の配置テスト](../../tests/river-stability.mjs)を参照。*

---

[← 前章](024-presentation-effects.md)　·　[会話の目次](README.md)
