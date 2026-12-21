# 第22章　自分と他家の副露牌、他家の大明槓の統一

2026年12月16日（日本時間）　·　[← 前章](021-river-shadows.md)　·　[会話の目次](README.md)　·　[次章 →](023-round-rules.md)

[第14章](014-opponent-tiles.md)では他家三席の牌の寸法をそろえ、[第15章](015-mobile-kan.md)では列が短い席で大明槓の横牌を別の段に移した。自分の副露牌が手牌より小さいことをきっかけに、他作品では自分と他家で寸法の決め方が違うかを調べた。他家の大明槓を4枚一列に戻した場合の牌幅も比較した。

関連資料　[手牌の大きさと副露の配置](../research/hand-and-meld-size.md)・[大明槓と加槓の比較](../research/mobile-kan.md)・[大明槓と加槓が混在する場合](../mahjong-game-design.md#大明槓と加槓が混在する場合)・[副露牌の描画順](../mahjong-game-design.md#副露牌の描画順)

<a name="turn-146"></a>

## 146　自分の副露牌が手牌より小さい

**開発者**

> ところで、情けないことに、自分の副露牌は小さく表示されているということにこれまで気づいていなかった。まあ、自分の手牌は元々大きめだし、副露牌は固定したものになるから、扱いを変えることに理由はあるとはいえるかもしれないけど。他のゲームではどうかな。調べてみて。

**Codex の回答要旨**　雀魂や麻雀一番街では、自分の副露牌の幅は手牌の約7割だった。月影麻雀では画面により66〜73%で、傾きのため牌面の面積は34〜43%になった。打牌を選ぶ手牌の大きさを保ち、副露牌の傾きを見直す案を出した。

<details>
<summary>Codex の返信原文（英語）</summary>

**Displaying your own melds smaller than your playable hand is quite common.** 月影麻雀 is broadly consistent with the commercial games I examined.

#### Comparison with other games

I compared the horizontal width of ordinary, non-sideways meld tiles against the player's standing tiles.

| Game | Hand | Meld | Ratio |
|---|---:|---:|---:|
| [雀魂](https://assets.st-note.com/production/uploads/images/141408789/picture_pc_40e6af3e79d66c39b6bf2c299bcee38f.png?width=1200) | 59px | 43–44px | 74% |
| [麻雀一番街](https://assets.st-note.com/production/uploads/images/113513057/picture_pc_5cc1d08d32434d59ec668beb537e071f.png?width=1200) | 65px | 45–46px | 70% |
| [麻雀格闘倶楽部Sp](https://ameblo.jp/wien-washington/entry-12302652207.html) | 54px | 30–31px | 57% |
| [天鳳 smartphone](https://mj-news.net/game-app/tenhou/2017012558251) | 66px | 40px | 60% |
| [天鳳 HTML5 replay](https://tenhou.net/mjlog.html) | 43px | 43px | 100% |
| 月影麻雀 | Variable | Variable | **66–73%** |

The first two measurements come from replay screenshots. The smartphone examples for 麻雀格闘倶楽部Sp and 天鳳 are from 2017, with the former showing a winning animation. I couldn't establish reliable figures for 雷神 or MJ.

Two particularly interesting observations emerged.

- **雀魂** maintains approximately the same tile sizes from [one meld](https://assets.st-note.com/production/uploads/images/141408789/picture_pc_40e6af3e79d66c39b6bf2c299bcee38f.png?width=1200) through [four melds](https://assets.st-note.com/production/uploads/images/141408817/picture_pc_7b5316407aa45d3da511547c2ba46e1a.png?width=1200).
- **電脳麻将** explicitly specifies 56px and 42px heights for the player's hand and melds, while using 42px for both among opponents. [Source code](https://github.com/kobalab/Majiang/blob/v2.5.4/src/css/desktop.styl#L76-L88)

#### 月影麻雀's current implementation

I measured the rendered tiles in Chromium and WebKit.

| Viewport | Standing face | Meld face | Width ratio |
|---|---:|---:|---:|
| iPhone SE 3 | 24 × 32 | 17 × 18 | 71% |
| iPhone 390px | 25 × 34 | 17 × 18 | 68% |
| iPad 820px | 53 × 71 | 35 × 37 | 66% |
| Desktop 1231px | 63 × 84 | 46 × 49 | 73% |
| Desktop 1440px | 80 × 107 | 58 × 62 | 73% |

All measurements are CSS pixels.

**During play**

![During play](images/turn-146-1.webp)

**After revealing the hand**

![After revealing](images/turn-146-2.webp)

The melds look particularly small because their 38° tilt further compresses their apparent height. Their visible face area is only **34–43%** of a standing tile's face area.

#### My recommendation

I would retain the distinction between playable tiles and melds.

- Preserve the large touch targets for playable tiles.
- Aim for approximately **70–75% width** for the player's melds where space permits.
- Keep meld dimensions constant throughout the hand.
- Continue matching the concealed hand and meld dimensions when the hand is laid down.
- Reconsider the 38° tilt, particularly on tablets.

I would avoid making identical dimensions during play an invariant. The existing distinction has a reasonable usability justification and substantial precedent.

No changes have been made to the game.

</details>

*編集注　自分の打牌選択中と手牌を倒した後の寸法については、[手牌と副露の比較調査](../research/hand-and-meld-size.md)と[設計ガイド](../mahjong-game-design.md#他家三席の寸法の比較)を参照。返信では流局で自分の手牌を倒す際に副露牌と同寸にする案を維持していた。[218](032-dora.md#turn-218)でこの点を見直した。*

<a name="turn-147"></a>

## 147　他家の副露牌と大明槓4組分の幅

**開発者**

> なるほど、ありがとう。対戦相手の副露はどうかな。調査結果次第では、槓の表示方法を普通のものにするというのもありかもしれない。

**Codex の回答要旨**　他家については、手元の牌と副露牌の寸法が近い例が多かった。月影麻雀で他家三席の牌幅をそろえたまま、通常の大明槓を何組まで置けるかを調べた。375 × 502 CSS px では、4枚一列の大明槓を1組分確保すると牌幅は19pxから18pxに、4組分確保すると15pxになった。通常の配置を優先し、入りきらない分だけ横牌を別の段に置く案を出した。

<details>
<summary>Codex の返信原文（英語）</summary>

The results are quite different for opponents. **Most of the games I examined keep opponents’ melds approximately the same size as their remaining hand tiles.** There are exceptions, but I found little support for substantially shrinking them.

### Other games

I compared ordinary, unturned tiles within the same seat, accounting for perspective where possible.

| Game | Opponent meld size relative to hand | Kan arrangement |
|---|---:|---|
| [Mahjong Soul](https://assets.st-note.com/img/1794154474-dcA91xzK84NqvlZPoRuUMgXW.png?width=1200) | Approximately 100% | Conventional four-tile 大明槓 |
| [Tenhou](https://tenhou.net/mjlog.html) | 100% | Compact arrangement for both 大明槓 and 加槓 |
| [SEGA MJ](https://sega-mj.com/players/gameguide/manual/image/screenshot/110/01.jpg) | Approximately equal | The example shows a pon |
| [麻雀格闘倶楽部Sp](https://eacache.s.konaminet.jp/game/mfc/mfcsp/p/howto/screenshot/v3_taikyoku_01.jpg) | Approximately equal | Compact concealed kan |
| [麻雀格闘倶楽部Sp tournament](https://eacache.s.konaminet.jp/game/emp/tournament/season/2022/01/report/img/13/04.jpg) | Approximately 85–90% | Conventional 加槓 |
| [雷神 HD](https://prtimes.jp/i/1348/78/resize/84b8ce98b49410300d8f36bc8b79ad2f.jpg) | Apparently smaller | Strong perspective makes the underlying size uncertain |
| [電脳麻将](https://github.com/kobalab/Majiang/blob/v2.5.4/src/css/desktop.styl#L76-L88) | 100% desktop, [97–100% tablet](https://github.com/kobalab/Majiang/blob/v2.5.4/src/css/tablet.styl#L81-L98) | Supports separate rows |

The most interesting examples are Mahjong Soul and Tenhou.

**Mahjong Soul** has an excellent [example showing two 大明槓 and a pon at the opposite seat](https://note.com/ymdesign/n/n13b69f998fa9). The exposed tiles and remaining hand tiles are both approximately 30 pixels wide. Both direct kans use the conventional four-tile arrangement.

**Tenhou** takes a different approach. I replayed its official four-kan example at 375 × 502 and switched between the three opponent positions. The opposite seat uses 19-pixel spacing for both concealed and exposed tiles. The side seats use 16-pixel spacing for both. However, 大明槓 and 加槓 end up with the same arrangement, making them indistinguishable from the settled tiles alone.

### What this would cost in 月影麻雀

I tested three approaches in WebKit and Chromium, maintaining equal sizes between opponents’ hands and melds.

The numbers below are tile widths before perspective projection, in CSS pixels.

| Viewport | Current | Reserve one conventional 大明槓 | Reserve four conventional 大明槓 |
|---|---:|---:|---:|
| iPhone SE 375 × 502 | 19 | 18 | 15 |
| iPhone SE 375 × 515 | 20 | 19 | 16 |
| iPhone 390 × 844 | 19 | 19 | 16 |
| Landscape 667 × 375 | 16 | 15 | 12 |
| iPad 820 × 1021 | 34 | 34 | 34 |
| Desktop 1231 × 715 | 29 | 27 | 23 |
| Desktop 1440 × 900 | 38 | 36 | 30 |

Both engines produced the same results. The experimental layouts passed the static overlap checks with crowded rivers, draws and revealed hands. Animation and visual-quality testing remain outstanding.

I also tested shrinking only the melds. On the SE, preserving the existing 19-pixel hand tiles while reserving four conventional direct kans would require reducing side-seat melds to **14 pixels, or 74%**. That is a considerably larger difference than the reliable examples above.

### My recommendation

I would retain the equal-size invariant for opponents, but reconsider when the compact arrangement becomes necessary.

- **大明槓** — reserve space for at least one conventional four-tile arrangement wherever the size penalty is modest.
- **Additional 大明槓** — use conventional placement for as many as the available space permits, then fall back to our existing compact arrangement.
- **加槓** — retain the conventional stacked sideways pair.
- **暗槓** — likewise prefer the conventional arrangement where space permits.

Calculate the capacity before the hand begins, so previously placed tiles never need to shrink or rearrange.

This would allow the familiar [M.League-standard arrangement](https://m-league.jp/about/) in substantially more situations while preserving the readability of opponents’ hands.

The remaining design question is whether mixing conventional and compact 大明槓 on the same rack would look inconsistent. I think that deserves a visual mockup before implementation.

No repository changes have been made.

</details>

*編集注　表の「Current」は[この比較当時の実装](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/7ac074ed14071af3e52146da24c413b866d8ad1f/src/river-layout.js#L206-L239)を指す。通常とコンパクトを併用する提案は、次の試作を経て[149](#turn-149)で見送った。*

<a name="turn-148"></a>

## 148　中・五筒・六索の試作で見つかった描画順と影の問題

**開発者**

> じゃあ、通常の大明槓とコンパクトな大明槓が混在する場合がどんな感じになるか、モックで見せて。

**開発者（追記）**

> ところで、いま見えている画像には、上の牌が下の牌の表面を隠す問題と、牌同士で陰ができる問題が両方ともあるな。

**Codex の回答要旨**　試作で横牌の描画順が変わり、奥の牌の側面が手前の牌面を隠した。副露牌の影は当時の対局画面でも隣の牌面に落ちていた。試作で両方を修正し、大明槓を2通りに置いた場合と、加槓との見分け方を比較した。

<details>
<summary>Codex の返信原文（英語）</summary>

I corrected both rendering issues in the mockup. The first preview had an incorrect drawing order, and the existing game also has the inter-tile shadow problem.

The first variant shows a conventional 中 大明槓, a compact 五筒 大明槓, and a 六索 加槓 together.

I think the mixed arrangement works reasonably well, although the two different representations of 大明槓 could suggest different meanings to players.

The published game remains unchanged.

</details>

*編集注　2件目は試作中の発言。返信中の操作できる試作から、描画順と影を調整した後の対面の拡大図を抜粋した。月影麻雀の検証用の局面で、Chromium、375 × 502 CSS px、デバイスピクセル比4。左から中と五筒が大明槓、六索が加槓。画像ごとに表示倍率が違うため、寸法の比較には投影前の牌幅を併記した。*

| 大明槓の置き方 | 対面の副露牌 |
| --- | --- |
| 中を通常、五筒をコンパクトにした試作（18px） | ![中は4枚一列、五筒は赤五筒だけが別段](images/kan-mixed-preview.webp) |
| 両方コンパクトにした試作（19px） | ![中と五筒は横牌がそれぞれ1枚、六索だけが横牌2枚](images/kan-compact-preview.webp) |
| 両方を通常にして4組分の長さを確保した試作（15px） | ![中と五筒がそれぞれ4枚一列](images/kan-linear-preview.webp) |

<a name="turn-149"></a>

## 149　同じ大明槓に別の意味があるように見せない

**開発者**

> やっぱり両方コンパクトがいいかな。牌はできるだけ大きく見えたほうがいいし。調査結果を踏まえると、他家はサイズを揃えるのが多く、自分は副露が小さくなるというのが多いみたいだね。それには確かに理由はあると思う。他家の牌は副露でも手元の牌でも同じような存在だけど、自分の牌は、手元の牌は捨て牌選択の対象である一方、副露牌は動かせないものだし、また、自分の牌は元々専用領域を使っていて大きめだから、副露牌を少し小さくしても視認できる。これらの条件を考えると、他家だけコンパクトな明槓を使うのはリーズナブルだと思う。で、そうする以上は、意味合いの違いを感じさせないように、コンパクトで統一するのがいいと思う。

**Codex の回答要旨**　自分の打牌対象は操作のために大きくし、自分の副露牌には通常の置き方を残す。他家の手牌と副露牌は同じ寸法にして、どの表示領域でも大明槓は横牌1枚を別段に置く。加槓は横牌を2枚重ねる。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. The distinction between your own hand and opponents’ hands is well justified.

Your concealed tiles are interactive controls, whereas your melds convey information. For opponents, both serve primarily as visual information.

I would therefore adopt these principles.

- **Your hand** — retain larger playable tiles and smaller melds, with conventional kan arrangements.
- **Opponents’ hands** — maintain equal tile dimensions for concealed tiles and melds.
- **Opponents’ 大明槓** — consistently use the compact arrangement across all three seats and screen sizes.
- **加槓** — retain the two stacked sideways tiles.

The important consideration is that **a difference in tile arrangement should communicate a difference in meaning**. Mixing two representations of 大明槓 introduces a visual distinction without any corresponding difference in the game state.

This also simplifies the layout calculations and gives us more room to maximize tile size.

</details>

<a name="turn-150"></a>

## 150　他家の大明槓の統一と副露牌の描画の修正を依頼

**開発者**

> じゃあ、その方針で実装して。あと、さっきの副露牌の描画順と影の問題もあわせて対応しておいて。今回の調査結果と判断の理由も文書に残して、公開までお願い。

**Codex の回答要旨**　他家の大明槓を全画面寸法で同じ配置に統一した。自分の大明槓は4枚一列、加槓は全席で横牌2枚を重ねる。副露牌の描画順と影を修正し、公開後に他家三席の表示を確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented, documented, and [published to GitHub Pages](https://hiroshi-manabe.github.io/base-mahjong/).

- **Opponents’ 大明槓** now consistently use the compact layout across all screen sizes.
- **Your 大明槓** retains the conventional four-tile arrangement.
- **加槓** retains two stacked sideways tiles.
- **Rendering** now keeps exposed faces visible and casts shadows onto the felt without darkening adjacent tiles.

**Before**

![Before](../design/kan-wide-before.webp)

**After**

![After](../design/kan-wide-after.webp)

The [research findings](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/mobile-kan.md), [design rationale](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/mahjong-game-design.md), and [conversation archive](https://hiroshi-manabe.github.io/base-mahjong/conversations/#ch-22) have also been updated.

All 73 unit tests and browser checks passed. I verified all three opponent positions on the live site using simulated device sizes.

[Commit d642ff4](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/d642ff4469a5ccf9401243ba0290ca4548e4dd5b) · [Successful deployment](https://github.com/hiroshi-manabe/tsukikage-mahjong/actions/runs/49593443867)

</details>

*編集注　検証方法は[槓の配置テスト](../../tests/kan-layout.mjs)・[副露の描画テスト](../../tests/meld-layout.mjs)・[副露の影のテスト](../../tests/meld-shadows.mjs)を参照。後に[第25章](025-kan-and-rivers.md#turn-156)で大明槓の4枚を一列に戻し、面子ごと二段に置く案を検討した。*

---

[← 前章](021-river-shadows.md)　·　[会話の目次](README.md)　·　[次章 →](023-round-rules.md)
