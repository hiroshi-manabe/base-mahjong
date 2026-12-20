# 第15章　狭い画面での大明槓と加槓、河との重なり

2026年12月14日（日本時間）　·　[← 前章](014-opponent-tiles.md)　·　[会話の目次](README.md)　·　[次章 →](016-fifth-tile.md)

[前章で保留した大明槓4組](014-opponent-tiles.md#turn-114)を、他家三席の牌幅をそろえた卓に並べた。横向きの牌を別の段に置くと列は短くなる。対面で収まった配置を上家に移すと、今度は河に牌が重なった。

関連資料　[狭い画面での大明槓と加槓の表示](../research/mobile-kan.md)・[大明槓と加槓が混在する場合](../mahjong-game-design.md#大明槓と加槓が混在する場合)・[天鳳の牌譜ビューア用に作成した検証データ](../research/tenhou-four-daiminkan.json)

<a name="turn-115"></a>

## 115　大明槓と小明槓を区別したまま列を短くできるか

**開発者**

> じゃあ、次は牌が小さいという問題を再訪しようか。これは実質大明槓問題なんだよね。これは画面サイズで対応を変えてもいい気がするな。デスクトップならそのまま大明槓4組あってもいいサイズでいいかもしれないし、スマホなら別の表示方が考えられるかもしれない。ただし、小明槓との区別はできなければいけない。そういうわけで、スマホ等のケースを集中的にまた調べてくれるかな。

**Codex の回答要旨**　天鳳の牌譜表示では大明槓と加槓が同じ形だった。月影麻雀では大明槓の横向きの1枚を縦3枚の奥に置き、加槓の横向き2枚と区別する案を試した。iPhone SE 相当の画面で大明槓4組を含む列は399pxから291pxに短くなったが、左右の席では河までの奥行きも考慮する必要があった。

<details>
<summary>Codex の返信原文（英語）</summary>

I’d recommend **adapting the meld layout to the available space while keeping tile sizes constant**. The research turned up an interesting difference between existing games.

**How other games handle it**

| Game | Approach |
|---|---|
| [Tenhou](https://tenhou.net/mjlog.html) | Stacks two sideways tiles for both 大明槓 and 加槓. Very compact, but the distinction is lost. |
| [Mahjong Soul](https://note.com/issan_ninyokki/n/n74292ea5f35d) | Preserves the traditional distinction. I found a replay showing two 大明槓, one 加槓 and one 暗槓 together. |
| [SEGA MJ](https://www.sega.jp/topics/detail/210528_3/) | Provides a separate enlarged hand for portrait-mode interaction. |
| [Mahjong Fight Club Sp](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2023/0907/index.html) | Offers selectable hand sizes, making greater use of the available margins. |

I also tested four 大明槓 using a constructed replay in Tenhou's mobile browser viewer. All four fit comfortably.

**A possible solution for 月影麻雀**

I tried an original compact arrangement that preserves the distinction.

**Four 大明槓**

![Compact four-kan experiment](../design/kan-se-compact-four.png)

**One 大明槓 and two 加槓**

![Mixed kan experiment](../design/kan-se-compact-mixed.png)

The single sideways tile in a 大明槓 indicates the source player through its left, center or right position. 加槓 retains the traditional two sideways tiles.

At the iPhone SE viewport of 375 × 515, this produces the following measurements.

| Arrangement | Required length |
|---|---:|
| Traditional four 大明槓 | 399 px |
| Tenhou-style stacking at our tile size | 319 px |
| Proposed compact arrangement | **291 px** |
| Available space | 314–315 px |

There is still a problem. The compact arrangement requires additional depth and can [overlap the river](../design/kan-se-compact-edge.png) at a side seat.

**My recommendation**

- **Desktop:** Reserve space for four traditional 大明槓 where the resulting tile size remains comfortable.
- **Mobile:** Reclaim unused margins first, then use the compact arrangement wherever necessary and sufficient depth is available.
- **All screens:** Preserve the distinction between 大明槓 and 加槓, the source player, red fives and consistent tile dimensions throughout play.

The decision should depend on the space available at each seat. Portrait screens tend to constrain the opposite player, while landscape screens constrain the side players.

I've saved the [full research report in Japanese](../research/mobile-kan.md), including measurements across 11 viewport sizes and the experimental screenshots.

The game itself remains unchanged.

</details>

*編集注　天鳳の観察はタッチ操作を有効にしたブラウザでの牌譜再生。上の表の319pxは、天鳳の重ね方を月影麻雀の牌幅20pxで試算した値である。[天鳳での実測値](../research/mobile-kan.md#天鳳のスマートフォン相当のブラウザ表示)とは条件が異なる。*

<a name="turn-116"></a>

## 116　上家と下家の河までの空きを確保する

**開発者**

> じゃあ、その方針で実装してみて。上家と下家で河と重なる問題もうまく解決して。

**Codex の回答要旨**　席ごとに手牌列の長さを調べ、大明槓を一列に置けない場合に限って横牌を奥に置いた。上家と下家では横牌が河側に張り出す分の空きを配牌前に確保した。375 × 515 の画面では他家の牌と捨て牌の寸法を保ったまま赤五筒と九筒の重なりが解消した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented the adaptive kan layout.

- **Spacious tables** retain the traditional four-tile 大明槓.
- **Constrained seats** use the compact three-plus-one arrangement.
- **加槓** remains distinguishable through its two stacked sideways tiles.
- River clearance is reserved before play begins, keeping tile sizes and discard positions stable.

**iPhone SE result**

| Before | After |
|---|---|
| ![Before](../design/kan-se-compact-edge.png) | ![After](../design/kan-se-left-clear.png) |

The overlapping red five now clears the river. The opponent tiles remain 20 × 27 px, and discards retain their 18 px width.

[Full phone screenshot](images/kan-se-table.png) · [Desktop screenshot](images/kan-desktop-table.png)

Layout tests passed in Chromium, Firefox and WebKit, alongside all 56 unit tests. The [design documentation](../research/mobile-kan.md) has also been updated.

Physical-device testing remains outstanding. The changes are local and have not been published yet.

</details>

*編集注　左は115の返信で参照した上家の試作。右は[配置の変更後](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/08c7a26f47426cdc6eaa510fe6a8af805a94c828)の同じ範囲。ブラウザでの測定条件は[配置の検討と採用方針](../research/mobile-kan.md#ベース麻雀での採用方針)を参照。*

<a name="turn-117"></a>

## 117　横牌を1枚だけ奥に置く案の由来

**開発者**

> ところで、狭いスペースで大明槓か小明槓かを区別するのに、大明槓では3枚の並びの上の対応する場所に載せて、小明槓ではポンした牌を重ねるの、いいアイデアだと思うけど、着想の元とかあった？

**Codex の回答要旨**　天鳳の牌譜表示で見た重ね方と、雀魂で確認した横牌の枚数の違いが参考になった。両者を見分けたいという要望を受け、調査を分担したエージェントが縦3枚の奥に横1枚を置く案を出した。同じ配置の先例は今回の調査範囲では確認できなかった。

<details>
<summary>Codex の返信原文（英語）</summary>

It emerged from the research. I hadn’t seen that exact arrangement in another game.

Three things inspired it:

- **Tenhou** demonstrated how stacking tiles could save considerable space, although its replay viewer makes 大明槓 and 加槓 visually identical.
- **Mahjong Soul** demonstrated the value of preserving the traditional distinction.
- **Your requirement** that the two remain distinguishable prompted us to look for an alternative.

One of the research subagents came up with the three-plus-one arrangement.

I particularly like how it visually represents the history of the call. 大明槓 starts with three concealed tiles and receives one from another player. 加槓 starts with an existing pon and adds another tile to it.

So it is an original proposal from this development process, as far as our research established. I can't claim that nobody has thought of it before.

</details>

<a name="turn-118"></a>

## 118　牌が卓の枠をまたいでいる

**開発者**

> 画面の枠？ 的なものをはみ出してるな。枠のほうを広げてもいいと思うけど、枠を描く場合はその枠の中に牌を置くというのも不変条件としていいんじゃないかな。SE 3。

*編集注　添付1枚。iPhone SE（第3世代）での報告。東三局、上家が中をポンしていた。116で対処した河との重なりはなくても、左右の手牌と副露牌が卓の外周の線を越えていた。返信の比較画像は[当時の公開版](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/b0bf15fa7834b268bba6933fdc395e7238a583ab)と修正版に検証用の局面を表示し、WebKit で撮影したもの。*

**Codex の回答要旨**　牌の側面まで枠の内側に収めることを配置の条件に加えた。手牌と捨て牌の幅を保って枠線を外側に移し、3種類のブラウザで36通りの表示寸法を検査した。

<details>
<summary>Codex の返信原文（英語）</summary>

I’ve added a new layout invariant. **Every tile, including its visible thickness, must remain inside the frame.**

I reproduced the SE 3 issue and moved the frame outward, preserving the existing hand and discard widths.

| Before | After |
| --- | --- |
| ![Before](../design/frame-se-before.png) | ![After](../design/frame-se-after.png) |

The regression tests passed at 36 screen sizes across Chromium, Firefox and WebKit. I also documented the invariant in the design guide and `AGENTS.md`.

The fix is local. Physical-device testing and publication are still pending.

</details>

関連資料　[卓と手牌欄の枠](../mahjong-game-design.md#卓と手牌欄の枠)・[配置の検査](../../tests/table-layout.mjs)・[枠と牌の配置を修正した変更](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/a085eb8447eec196584ddc18fec01be9cc9723d0)

<a name="turn-119"></a>

## 119　狭い画面では枠の装飾を減らす

**開発者**

> そうだね、枠は装飾のためだから、狭い画面ではafterぐらいの感じでいいと思う。

**Codex の回答要旨**　狭い画面では比較画像の右側の枠を採用する。牌の判別しやすさと寸法を優先し、余裕がある場合に枠の装飾を増やす。

<details>
<summary>Codex の返信原文（英語）</summary>

Agreed. We’ll keep the After design for narrow screens, with more decorative framing where space permits. Tile readability, consistent sizing and visibility will always take priority over decoration.

</details>

---

[← 前章](014-opponent-tiles.md)　·　[会話の目次](README.md)　·　[次章 →](016-fifth-tile.md)
