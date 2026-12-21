# 第27章　斜めから見た牌の側面と中央の点数表示

2026年12月17日（日本時間）　·　[← 前章](026-desktop-perspective.md)　·　[会話の目次](README.md)　·　[次章 →](028-river-contacts.md)

[前章](026-desktop-perspective.md#turn-170)でデスクトップの河に遠近感を付けると、今度は牌の側面が見えないことに気付いた。三家が副露している局面で牌に丸みと厚みを付けたところ、上家と下家の捨て牌に欠けが見つかった。左右の河を拡大して修正を確認した後、中央の点数表示にも卓と同じ遠近感を付けてみた。

関連資料　[河に遠近感を付けた変更](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/d31d154e5307481df4fd3f3934ed6e253597825f)・[卓の視点の比較](../research/desktop-perspective.md)・[河と副露牌の投影](../mahjong-game-design.md#河と副露牌の投影)・[点数を中央に集めた経緯](006-table-layout.md#turn-050)

<a name="turn-171"></a>

## 171　卓に角度を付けると牌の側面がないのが分かる

**開発者**

> やっぱり、こういうふうに角度をつけると、側面がないのが偽物っぽく見えるな。疑似3Dでどこまで頑張るかという話もあるけど。他の麻雀ソフトについて調べてみて。また、それらが疑似3Dか3Dレンダリングかについても調べてみて。

**Codex の回答要旨**　正面から描いた牌の画像全体を傾けても、横から見えるはずの側面が現れない。位置に応じた画像を合成する天鳳 Desktop4K を参考に、各牌の丸みや側面を卓上の位置に応じて個別に投影するB案を勧めた。

<details>
<summary>Codex の返信原文（英語）</summary>

I think the new perspective has exposed a limitation of our current rendering method. **The stronger the perspective becomes, the more noticeable the missing side faces become.**

I investigated the four games from our desktop layout study, including their rendering technologies.

#### 1. How other games handle tile sides

| Game | Visible side faces | Rendering method |
|---|---|---|
| [Mahjong Soul](https://www.4gamer.net/games/517/G051738/SS/005.jpg) | Subtle around the rivers, pronounced on standing tiles | Unity WebGL, likely 3D |
| [Riichi City](https://www.4gamer.net/games/640/G064036/SS/002.jpg) | Clearly visible on exposed melds and outer tiles | Strong evidence of real-time 3D |
| [Tenhou Desktop4K](https://stat.ameba.jp/user_images/20201209/04/ryukyu1956/d7/d2/j/o1366076814863689617.jpg) | Convincing side faces that vary with position | **Pre-rendered 2D compositing** |
| [Mahjong Raijin](https://www.gaming-city.com/images/cms/0029/2968/005.jpg?t=1599982184) | Restrained lateral faces, substantial standing tile backs | Strong evidence of real-time 3D |

The most useful observation is that the apparent thickness changes direction according to the tile's position.

- **Left side of the table:** the right face of a tile becomes visible.
- **Right side:** the left face becomes visible.
- **Center:** almost exclusively the front face is visible.
- **Between adjacent tiles:** neighboring tiles naturally conceal most side faces.

This is particularly apparent in the upper-right melds in the Riichi City screenshot and the exposed hands in [Tenhou's official Windows screenshot](https://cdn.tenhou.net/img/shot2f.jpg).

#### 2. Which games actually use 3D?

##### Mahjong Soul

The current [Japanese browser client](https://game.mahjongsoul.com/) uses Unity WebGL. The [official App Store description](https://apps.apple.com/tw/app/%E9%9B%80%E9%AD%82%E9%BA%BB%E5%B0%87/id1502673857) also explicitly describes a 3D table.

I couldn't independently establish whether every individual discard is rendered as a 3D mesh.

##### Riichi City

This one has particularly strong technical evidence. Its [Steam installation manifest](https://steamdb.info/depot/1954421/) contains tile meshes, table models, tile materials, shadow materials and cameras within its default 3D mahjong scene.

##### Mahjong Raijin

The original iPad edition explicitly used OpenGL ES 2.0 for its 3D graphics. Ateam also described its subsequent redesign as a full-fledged 3D mahjong application. [GAME Watch](https://game.watch.impress.co.jp/docs/news/392087.html) · [Ateam announcement](https://www.a-tm.co.jp/news/service-3666/)

##### Tenhou

**This is the most interesting example for us.**

I inspected the public rendering code of both the [Web edition](https://tenhou.net/3/latest.js) and [Desktop4K edition](https://tenhou.net/4/latest.js).

Desktop4K uses precomputed, position-specific tile images, caches the pixel data and composites them using Canvas 2D. It achieves convincing perspective without requiring real-time polygon rendering.

The native Windows edition's implementation remains unconfirmed.

Maru-Jan also provides another documented example of sprite-based mahjong rendering in its [published patent](https://patents.google.com/patent/JP5781876B2/ja).

#### 3. What's happening in Tsukikage Mahjong?

Our [tile generator](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/d31d154/scripts/render-tiles.mjs#L6-L25) already calculates genuinely rounded three-dimensional tile bodies, including lighting and material boundaries.

However, the desktop rivers use bodies rendered from a straight viewing direction. We subsequently apply the [perspective transformation](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/d31d154/src/desktop-layout.js#L74-L113) to the entire image.

Consequently, the tile face becomes angled while the missing lateral surface remains missing. The thickness is also sheared along the tabletop.

That explains the cutout-like appearance.

#### 4. How far should we go with pseudo-3D?

I see three viable approaches.

| Approach | Visual potential | Implementation cost |
|---|---|---|
| A. Pre-render additional viewing angles | Good | Low |
| B. Calculate each tile's projected body individually | Very good | Moderate |
| C. Render all tabletop tiles using WebGL | Excellent | High |

**I recommend B, with Tenhou as the technical reference.**

We could retain our existing layout engine and engraved tile artwork while calculating the projected geometry of each rounded tile individually.

This would allow us to preserve the existing spacing, subtle rotations, fixed discard positions and mobile layouts while introducing physically consistent lateral surfaces.

I'd also propose a new rendering invariant.

> Every visible surface of a tile must be consistent with its position, orientation and the shared viewing direction of the table. Adjacent tiles must conceal surfaces that would be physically hidden.

Before committing to a full WebGL migration, I'd like to see how convincing this intermediate approach can become. Tenhou demonstrates that the ceiling for pseudo-3D is considerably higher than our current implementation.

No code changes have been made yet.

</details>

*編集注　天鳳の描画処理を確認したのはWeb版と Desktop4K。Windows用のネイティブ版は未確認である。以下の編集注は月影麻雀の試作画像とその描画処理に基づく。*

<a name="turn-172"></a>

## 172　対面の副露を含めてB案を試す

**開発者**

> じゃあ、まずはB案でどんな感じになるかモックを作ってみて。対面の副露とかも含めていい感じになるかな。現状は特にいらない。

**Codex の回答要旨**　他家三席に副露がある局面の静止画でB案を試した。対面の副露では、中央に近づくほど側面が細くなり、隣の牌に隠れる部分も確認できた。対局中の描画速度は未検証だった。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

**Option B — individually projected tile bodies.** Click anywhere to zoom in, or select one of the three meld close-ups below the table.

I think the opposite player's melds look particularly convincing. The side faces gradually become less visible toward the center, and adjacent tiles naturally conceal each other's sides.

This is a static rendering mock. Real-time performance remains untested, and the game itself is unchanged.

</details>

*編集注　B案では、卓上の位置によって見える側面が変わるように、角を丸めた牌を一つの視点から描いた。対面は中のポンと赤五索を含むチー、上家は萬子のチー、下家は發の大明槓。配置を調べるために作った画面で、実戦の牌譜ではない。[次の指摘](#turn-173)を受ける前の状態を載せた。*

![東三局の試作。対面の左に二組、左下と右上に一組ずつの副露がある。中央の点数表示はまだ長方形](images/desktop-sidewalls.webp)

<a name="turn-173"></a>

## 173　上家と下家の捨て牌の上辺が欠けて見える

**開発者**

> 上家と下家、副露はいいけど、河の牌の牌の上側がおかしいな。

**Codex の回答要旨**　視線が側面をかすめる箇所で、卓の内側を向いた面が欠け、竹色の角だけが残っていた。牌の位置や向きと副露を変えずに、試作の描画処理を修正した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I found a rendering bug. The shallow viewing angle caused parts of the inward-facing tile surfaces to disappear, leaving isolated amber corners.

I've corrected the mock while preserving the tile positions, angles and melds. Click either river to zoom in, or select **卓全体** to see the complete table.

The game itself remains unchanged.

</details>

*編集注　牌の絵柄を正面から見たときの上辺は、上家の河では画面の右側、下家の河では左側に来る。最初の試作では、この辺に沿って見えるはずの細い側面が途中で途切れ、角にだけ黄色い部分が残っていた。上家の白や下家の一萬の縁で比較できる。*

| 席 | 最初の試作 | 修正後の試作 |
| --- | --- | --- |
| 上家 | ![白の右側にある黄色い部分が角の近くで途切れる](images/desktop-left-before.webp) | ![白の右側に細い側面が続く](images/desktop-left-after.webp) |
| 下家 | ![一萬の左側にある黄色い部分が角の近くで途切れる](images/desktop-right-before.webp) | ![一萬の左側に細い側面が続く](images/desktop-right-after.webp) |

*編集注　試作では、視点から伸ばした線に沿って牌の表面を探していた。表面までの最短距離ずつ進む方法では、線が側面をかすめると、交点に着く前に計算回数の上限に達した。そこで、各地点から牌の最も近い点での接平面まで進むように変えた。牌の配置は同じである。*

*1,440 × 900 の試作で、上家と下家の捨て牌13枚ずつについて、上辺に沿う側面の平らな部分を1枚につき101 × 101点調べた。交点を求められなかった点は各席132,613点のうち上家47,577点、下家57,501点。修正後は両席とも0点だった。隣の牌に隠れる位置も含めて1枚ずつ調べた値である。*

<a name="turn-174"></a>

## 174　中央の点数表示も奥に向かって狭める

**開発者**

> いい感じだね。ところで、真ん中の点数表示とかの部分もある程度傾けた感じにしてみてもいいんじゃないかな。

**Codex の回答要旨**　点数表示の左右の辺を河に合わせて傾け、手前の縁に厚みを付けた。数字は正面に近い向きに保ち、中央の拡大図と卓全体を切り替えられるようにした。

<details>
<summary>Codex の返信原文（英語）</summary>

I’ve tilted the center display to match the perspective of the rivers, with a slightly raised front edge. The numbers remain nearly upright for readability.

I think this makes the display feel more integrated into the table. You can switch between the close-up and the full table. This is still a mock.

</details>

*編集注　切り替え式の試作から中央の拡大図を収録した。1,440 × 900 の卓で左右の縁を鉛直から約3.7度傾け、表示面の高さを元の96%にした。*

![四家の河の中央にある点数表示。上辺は下辺より短く、各席の点数は水平に並ぶ](images/desktop-center-tilt.webp)

<a name="turn-175"></a>

## 175　側面と中央の点数表示をデスクトップ版に反映する

**開発者**

> いい感じだね。じゃあ、デスクトップ版に実装してみて。公開までお願い。

**Codex の回答要旨**　デスクトップの河と対面の副露に、位置に応じた側面を付けた。中央の点数表示と立直棒も卓に合わせて傾け、牌の縁の欠けと点数の重なりを直して公開した。対局中の負荷を抑えるため、視点を変えた牌の画像をあらかじめ用意した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

Implemented and published the desktop redesign.

- Added perspective-dependent tile sides to the rivers and opposite player’s melds.
- Tilted the central score panel and riichi sticks to match the table.
- Fixed tile-edge clipping and score overlap.
- Preserved the existing mobile layout.

The implementation uses pre-rendered 3D tile views to keep gameplay lightweight.

All 83 unit tests and cross-browser layout checks passed. I also verified the deployed game.

**[Play the updated version](https://hiroshi-manabe.github.io/base-mahjong/)** · [GitHub](https://github.com/hiroshi-manabe/tsukikage-mahjong) · [Deployment](https://github.com/hiroshi-manabe/tsukikage-mahjong/actions/runs/50018032006)

#### Live desktop screenshot

Updated desktop table

</details>

*編集注　返信に添付した画像は確認できなかった。下の画像は同じ版の変更記録に残っていた対局画面である。[牌の側面と中央の表示を変更した後](https://github.com/hiroshi-manabe/base-mahjong/commit/209016fe045cd3efa7797a08ec281ed6025a63e6)、[桁の多い点数と立直棒が重ならないように調整した](https://github.com/hiroshi-manabe/base-mahjong/commit/50b3849aa85470f0e9b9c6b19bd2f80c4b343817)。[次章](028-river-contacts.md#turn-176)で天鳳との見え方の差を再検討した。*

![当時の変更記録の画面。左右の河に側面があり、中央の点数表示は卓の奥に向かって狭まる](../design/desktop-tile-sides.webp)

---

[← 前章](026-desktop-perspective.md)　·　[会話の目次](README.md)　·　[次章 →](028-river-contacts.md)
