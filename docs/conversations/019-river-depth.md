# 第19章　河の立体表示、他家との寸法差と牌の隙間

2026年12月15日（日本時間）　·　[← 前章](018-table-pitch.md)　·　[会話の目次](README.md)　·　[次章 →](020-river-overflow.md)

[前章](018-table-pitch.md)で他家の副露牌の傾きをそろえた後、卓に寝かせる捨て牌も同じ角度から見た形にした。試作の画面を見ながら、捨て牌と他家の牌の大きさを比較した。画像は月影麻雀の配置テスト用の局面である。

関連資料　[河と副露牌の比較](../research/tile-rendering.md#河と副露牌)・[河と副露牌の投影](../mahjong-game-design.md#河と副露牌の投影)・[他家の牌幅と捨て牌の比率](../mahjong-game-design.md#他家の牌幅と捨て牌の比率)・[河の牌の間隔](../mahjong-game-design.md#河の牌の間隔)

<a name="turn-130"></a>

## 130　河だけ平面的に見える

**開発者**

> そういえば、今は河の牌は平面的だね。これは意図的な選択だったかな。

**Codex の回答要旨**　四席の捨て牌の牌面を同じ寸法にするため、側面の高さを牌幅の7.5%に抑えていた。この値を比較調査で決めた記録は見つからなかった。同じ卓に寝かせた他家の副露牌では29%だった。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, the relatively flat appearance was intentional.

In [the December 12 change](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0f81c91), the visible edge was reduced to 7.5% of tile width to preserve equal face dimensions across all four seats.

The current proportions are:

| Tile | Visible thickness relative to width |
|---|---:|
| Discards | 7.5% |
| Player’s standing hand | 19% |
| Opponents’ melds | 29% |
| Winning animation | 29% |

However, I found no evidence that **7.5% itself was established through systematic comparison**.

Given our recent discussion about consistency, I think the discrepancy between discards and melds is worth revisiting. Both are lying flat on the same table, so ideally they should convey a similar viewing angle. The challenge is preserving the readability of densely packed discard rows.

</details>

*編集注　変更前の側面の高さは[調査記録](../research/tile-rendering.md#ベース麻雀での採用方針)によると牌の短辺の7.5%だった。*

<a name="turn-131"></a>

## 131　他のゲームでは河と副露牌をどう描くか

**開発者**

> そうだね。また調査をお願い。河でも他と同じ形にしているソフトが多いんじゃないかな。

**Codex の回答要旨**　雀魂、麻雀一番街、天鳳、麻雀雷神の画面では、捨て牌と副露牌の側面が似ていた。月影麻雀でも副露牌と同じ24度の傾きを使い、奥の牌の側面を手前の牌で隠す案を出した。

<details>
<summary>Codex の返信原文（英語）</summary>

Your intuition is supported by the examples I checked. **Several major mahjong games give discards and exposed melds very similar three-dimensional appearances.**

| Game | Observations |
|---|---|
| [Mahjong Soul](https://assets.st-note.com/production/uploads/images/141408817/picture_pc_7b5316407aa45d3da511547c2ba46e1a.png?width=1200) | Both show ivory sides and red backs. The melds appear slightly larger. |
| [Riichi City](https://www.4gamer.net/games/640/G064036/SS/002.jpg) | Both have substantial ivory sides and yellow backs, with consistent perspective. |
| [Tenhou](https://s3-ap-northeast-1.amazonaws.com/img.mj-news.net/wp-content/uploads/2017/01/25203902/IMG_1093.png) | Discards and melds have very similar gray sidewalls. |
| Mahjong Raijin HD | Your earlier screenshots show similar shading and depth on both. |

I couldn't establish whether they use identical underlying models or projection angles.

#### The important finding

In these games, **the front row naturally conceals the thickness of the row behind it**. This allows substantial tile thickness without wasting space between rows.

#### My recommendation

For Tsukikage Mahjong, I would prototype the following.

- Use the same 24° projection and physical thickness as opponents’ melds.
- Give discards the same ivory sides and amber backs.
- Allow adjacent rows to conceal each other's sidewalls while keeping every engraved face visible.
- Preserve fixed discard positions, the three-row layout and the largest practical tile size.
- Keep sideways riichi tiles geometrically consistent.

This would increase the exposed edge from approximately 7.5% to 29% of tile width. I would compare the results visually before adopting it.

I've recorded the findings in the [research notes](../research/tile-rendering.md). The game remains unchanged.

</details>

*編集注　[雀魂、麻雀一番街、天鳳、雷神の比較](../research/tile-rendering.md#河と副露牌)では、手前に別の牌がない位置で側面の向きと色を確認した。他作品の投影角や寸法までは特定していない。*

<a name="turn-132"></a>

## 132　狭い画面での試作

**開発者**

> そうだね。狭い画面ではまたチャレンジになりそうだけど、やってみて。

**Codex の回答要旨**　河にも副露牌と同じ24度の傾きと丸み、竹色の背を使った。iPhone SE では牌幅を18pxに保ち、奥の牌の側面を手前の牌で隠した。打牌後の位置は固定した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented. Discards now use the same 24° projection, rounded bodies, and amber backs as exposed melds.

**Before — iPhone SE layout**

![Previous river](../design/river-depth-original.webp)

**After**

![Updated river](../design/river-depth-new.webp)

The front tiles naturally conceal the edges behind them. Discard positions remain fixed throughout play.

| Screen | Previous tile width | New tile width |
|---|---:|---:|
| iPhone SE | 18 px | 18 px |
| iPad | 38 px | 39 px |
| Desktop | 37 px | 38 px |

All 72 unit tests passed, along with layout checks across 36 screen sizes in Chromium, Firefox, and WebKit.

I've also updated the design guide and comparison research. The changes are local and haven't been published yet.

</details>

*編集注　[設計ガイド](../mahjong-game-design.md#河と副露牌の投影)に残る WebKit、375 × 515 CSS px での[変更前](../design/river-depth-original.webp)と[変更後](../design/river-depth-new.webp)。月影麻雀では他家の副露牌と同じ24度を採用した。*

<a name="turn-133"></a>

## 133　他家の手牌が河の牌より小さい

**開発者**

> 君が作業中に見てたこれだけど、他家の手牌がやたら小さいな。これも不自然に感じる。原因を調べて。あと、他家の牌が大きくできないとしたら、河のほうを小さくしてでもバランスを取ったほうがいいかもしれないな。河の牌の大きさは重要とはいえ。

*編集注　添付画面では、対面の手牌は14枚で、下家には副露が4組あった。*

**Codex の回答要旨**　左右の牌幅に設けた上限が、対面を含む三席の寸法を制限していた。他家を29pxに広げ、河を38pxのままにする案と35pxにする案を比較した。

<details>
<summary>Codex の返信原文（日本語）</summary>

原因が分かりました。**他家の牌を必要以上に小さく制限していました。** 河の立体化以前から存在していた問題です。

この画面では、左右の手牌の大きさを卓の高さの5%以内に制限しています。さらに、他家三席の牌の大きさを統一するため、対面もその制限を受けています。

一方、河は独立して最大化されるため、寸法のバランスが崩れています。

### 比較

同じ画面サイズ（1231 × 715）で試してみました。

| 案 | 他家 | 河 | 比率 |
|---|---:|---:|---:|
| 現状 | 24px | 38px | 63% |
| A | 28px | 38px | 74% |
| B | 29px | 38px | 76% |
| **C** | **29px** | **35px** | **83%** |

#### B案 — 他家だけ拡大

![他家29px、河38px](images/opponent-river-b.webp)

#### C案 — 河も少し縮小

![他家29px、河35px](images/opponent-river-c.webp)

**個人的にはC案を推します。** 他家を約21%大きくし、河を約8%小さくすることで、同じ卓の牌として自然な比率に近づきます。

なお、30pxまで拡大すると、河を縮小しても大明槓などのケースで枠や表示欄と干渉しました。Chromium・WebKit・Firefoxのすべてで確認しています。

今後は、他家と河の牌幅の比率を80〜85%程度に近づけることを設計目標にするのがよさそうです。ただし、スマホでは河の視認性も重要なので、絶対条件にはしないほうがよいと思います。

今回は比較用の試作と設計文書への記録までで、本体の寸法はまだ変更していません。

</details>

<a name="turn-134"></a>

## 134　C案を採用し、河の隙間をなくす

**開発者**

> じゃあ、C案でお願い。他家と河の比率は厳密な条件にはしないで、範囲を持たせる感じで。あと、別件だけど、これも君が撮ったスクショ。これ、特に自分と対面の河の牌同士の隙間が空いてないかな。牌と牌が並ぶところに隙間を入れないというのは不変条件としてもいいと思う。

*編集注　添付画面は点数表示と四席の河を拡大したもの。[牌の丸みと間隔](009-tile-geometry.md)を見直した後も、河には牌間と段間に1 CSS px の余白があった。*

**Codex の回答要旨**　寸法比を目安とし、小画面では河の読みやすさを優先した。隣接する牌の辺をそろえ、牌面が接しているかをテストに加えた。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented **Option C** and removed the gaps between adjacent discards.

![Updated table](images/river-gapless-1231.webp)

- Opponent tiles now target roughly 80–85% of discard width, with flexibility for smaller screens.
- Adjacent discards touch horizontally and vertically, including sideways riichi tiles.
- The no-gap requirement is documented in the design guide and AGENTS.md.

Additional previews: [iPhone SE](images/river-gapless-375.webp) · [iPad](images/river-gapless-820.webp) · [Desktop](images/river-gapless-1440.webp)

All 72 unit tests passed, along with layout, meld, kan, river stability and seat-position checks in Chromium, Firefox and WebKit.

The changes are ready locally and have not yet been published.

</details>

*編集注　[第26章](026-desktop-perspective.md#turn-169)では、デスクトップで各家の河を離した上で、同じ河の捨て牌をそろえる案とわずかにずらす案を比べた。[開発者は後者を選んだ](026-desktop-perspective.md#turn-170)。*

<a name="turn-135"></a>

## 135　河の立体表示と寸法の変更を公開

**開発者**

> じゃあ、公開お願い。

**Codex の回答要旨**　河の立体表示、寸法比の調整、牌間の余白の削除を公開した。

<details>
<summary>Codex の返信原文（英語）</summary>

Published successfully. All automated checks passed, and GitHub Pages is live.

- [Play 月影麻雀](https://hiroshi-manabe.github.io/base-mahjong/)
- [Commit 8d8dde5](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/8d8dde5)

The release includes 3D discard tiles, Option C sizing, and gap-free rivers.

</details>

---

[← 前章](018-table-pitch.md)　·　[会話の目次](README.md)　·　[次章 →](020-river-overflow.md)
