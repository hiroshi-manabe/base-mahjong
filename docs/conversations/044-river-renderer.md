# 第44章　河のずれと牌の描画方法

2026年12月22日（日本時間）　·　[← 前章](043-waits-and-landscape.md)　·　[会話の目次](README.md)　·　[次章 →](045-character-reactions.md)

[以前の比較](026-desktop-perspective.md#turn-169)で河を少しずらすことにしたが、[実際にはずれが目に付かない](038-dialogue-and-orientation.md#turn-283)という指摘があった。雀魂の画像で位置と角度を測り、牌の向きに応じた側面や隣の牌との重なりを WebGL 2 と CSS で試した。最後に、ずれを付ける範囲を河と副露に分けて検討した。

関連資料　[雀魂の画像と立体モデルの比較](../research/desktop-perspective.md#雀魂の画像と立体モデルの比較)・[卓の遠近感と河の間隔](../mahjong-game-design.md#デスクトップの遠近感と河の間隔)・[副露牌の位置](../mahjong-game-design.md#副露牌の位置)

<a name="turn-317"></a>

## 317　雀魂の河で位置と回転の影響を分ける

**開発者**

> さて、パースペクティブで牌をずらすことをまた考えたい。とりあえず、雀魂で牌がどのぐらいずらされているか、3Dモデルを使って再現して、画像同士を比較して、確認してみて。

**Codex の回答要旨**　雀魂の牌譜2枚から通常の捨て牌78枚を測った。回転角の絶対値の中央値は0.91度、同じ段にある6枚の前後差の中央値は牌幅の5%。手前の牌の上辺は、中心をずらしただけでも元画像に近づいた。

<details>
<summary>Codex の返信原文（英語）　·　比較画面と計測ファイルは未収録</summary>

**Mahjong Soul offsets its discards considerably more than Base Mahjong currently does.** The most important difference is the variation in tile positions.

I reconstructed three Mahjong Soul scenes using ray-traced 3D tiles, keeping Base Mahjong’s tile artwork and matching the camera perspective to each screenshot.

##### Image comparison

Original Mahjong Soul screenshot and three 3D reconstructions

- **Top left** — Mahjong Soul
- **Top right** — 3D reconstruction with measured offsets and rotations
- **Bottom left** — Perfectly aligned 3D tiles
- **Bottom right** — Base Mahjong’s current offset and rotation settings applied to the same geometry

Open the interactive comparison · Compare all four seats

The interactive version includes three scenes, individual seat views, a comparison slider, and separate controls for position and rotation.

##### Measurements

I measured 78 ordinary discards across 13 complete rows from [two Mahjong Soul replay screenshots](https://note.com/harry_mahjong/n/n19a72c2f1f35), excluding rows containing sideways riichi tiles.

| Measurement | Mahjong Soul | Base Mahjong |
|---|---:|---:|
| Median absolute rotation | 0.91° | 0.29° |
| Maximum observed rotation | 2.16° | 0.33° |
| Median front-to-back spread within a row | 5.0% | 0.75% |
| Median individual along-row displacement | 0.7% | 0% |

Percentages are relative to tile width before projection. A separate [4Gamer PC screenshot](https://www.4gamer.net/games/517/G051738/SS/005.jpg) produced similar results, with 0.77° median rotation and 5.2% front-to-back spread.

These are estimates from images. Mahjong Soul’s actual internal parameters remain unknown.

##### What makes the difference?

I compared the upper edges of the foreground tiles against the original replay images.

| 3D placement method | Mean edge error |
|---|---:|
| Perfect alignment | 0.75 px |
| Rotation only | 0.74 px |
| Position only | 0.19 px |
| Position and rotation | **0.15 px** |

The results suggest that **varying the tile centers contributes more to the natural appearance than rotation alone**.

For Base Mahjong, I would next try rotations around ±1.5–2°, individual front-to-back offsets around ±2–2.5% of tile width, and much smaller along-row offsets. We should retain fixed placement throughout play and check adjacent tile clearance carefully.

I saved the measurements and 3D scene parameters for future experiments and updated the local research documentation. The game and published version remain unchanged.

</details>

**編集注**　他作品を含む比較画像は転載せず、[計測条件と出典](../research/desktop-perspective.md#雀魂の河の位置と回転)を記載した。「前後差」は段内の最大値と最小値の差で、1枚をずらす量とは異なる。

<a name="turn-318"></a>

## 318　牌を詰めたまま回すと角が重なる

**開発者**

> そうだね。ところで、疑似3Dでこの回転とかを実装するにあたって困難なところとかはないかな。

**Codex の回答要旨**　雀魂の画像から推定した位置と回転を当時の牌の間隔に当てはめると、隣接する65組のうち54組が干渉した。横向きの立直宣言牌や後から置く牌も考慮し、初めに全27枚分の場所を取る案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, there are a few challenges, but **I think the current pseudo-3D renderer can handle Mahjong Soul–level variation without switching to real-time 3D.**

The biggest difficulty is spacing.

##### 1. Adjacent tiles can overlap

I checked the estimated geometry from the previous study.

| | Center-to-center spacing |
|---|---:|
| Mahjong Soul — East 3 | 107.2% of tile width |
| Mahjong Soul — East 4 | 106.5% |
| Mahjong Soul — PC | 107.3% |
| Base Mahjong | 100% |

Mahjong Soul appears to leave some room for individual variation.

I also calculated what would happen if we applied the measured rotations and offsets to Base Mahjong's current spacing. Of 65 adjacent pairs, 54 would geometrically intersect, even accounting for rounded corners.

We would need either slightly more spacing or a placement algorithm that constrains neighboring tiles.

##### 2. The side walls must follow the rotation

Our renderer already compensates for rotation when choosing the pre-rendered side wall. However, those walls have only seven discrete viewing angles.

Stronger rotation could make inconsistencies in thickness, exposed edges, and lighting more noticeable. We should compare the results against actual 3D renders again.

##### 3. Drawing order becomes more difficult

We've previously encountered problems with tile rims obscuring neighboring faces. Larger offsets increase that risk, particularly in the left and right rivers.

The existing separation between tile faces, bodies, and shadows is a useful foundation here.

##### 4. Existing discards must remain stationary

We cannot solve collisions by rearranging previously discarded tiles whenever a new tile arrives. We should calculate the variation for all 27 positions in advance, accounting for possible sideways riichi declarations.

##### My recommendation

I would initially prototype three approaches.

| Approach | Rotation | Spacing |
|---|---:|---:|
| A — Conservative | ±1° | 102% |
| B — Balanced | ±1.5° | 103–104% |
| C — Mahjong Soul-inspired | ±2° | 106–107% |

All three would include individual positional offsets.

My preference is **B as the starting point**, with neighboring-tile constraints. We should compare all three against their true 3D equivalents before deciding, especially on smaller landscape screens.

The portrait layout can retain its current precise alignment.

</details>

<a name="turn-319"></a>

## 319　牌に限った3D描画の提案

**開発者**

> ところで、ぼくは実装については詳しくないからわからないけど、例えば牌だけについて、アングルとか位置とかによって3Dの外見をシミュレートして、前の牌が後ろの牌を隠すみたいなところまでサポートするエンジンを作るというのはどうかな。現実的かどうか。

**Codex の回答要旨**　卓や操作部分は従来どおり表示し、牌の位置、向き、光の当たり方、前後関係を独立に計算する案を検討した。奥行きを使って手前の面を選べても、牌同士が食い込まない配置は別に計算する必要がある。

<details>
<summary>Codex の返信原文（英語）</summary>

I think it's very realistic. In fact, given how far we've taken pseudo-3D, **a dedicated 3D tile renderer may now be a better architectural choice.**

We could keep most of the game in HTML and CSS while giving the tiles their own rendering engine.

#### How it would work

| Component | Rendering method |
|---|---|
| Table, background, decorative frame | HTML/CSS |
| Mahjong tiles | Dedicated 3D renderer |
| Scores, character portraits, dialogue | HTML/CSS |
| Action buttons and menus | HTML/CSS |
| Game logic and CPU | Existing JavaScript |

The tile renderer would receive information such as:

- Tile identity
- Position in three-dimensional space
- Rotation around each axis
- Whether it is standing, lying down, or stacked
- Lighting and special effects

It would then calculate the appearance of the entire collection of tiles.

#### What would improve?

| Problem | Current pseudo-3D | Dedicated 3D renderer |
|---|---|---|
| Rounded corners | Pre-rendered approximation | Actual geometry |
| Side visibility | Seven discrete views | Continuous |
| Tile rotation | Approximation | Geometrically accurate |
| Occlusion | Manually calculated drawing order | Automatic depth testing |
| Lighting | Mostly pre-rendered | Consistent with orientation |
| Tenpai and noten animations | Pre-rendered intermediate poses | Continuous rotation |
| Stacked kans | Special handling | Actual stacking |

Occlusion is particularly interesting. WebGL supports a **depth buffer**, which determines which surface is closest to the camera at each pixel. This would naturally handle a foreground tile hiding part of a background tile, even when their relative positions are complicated.

We would still need to prevent physically impossible intersections between tiles. A depth buffer can render intersecting objects correctly, but it cannot prevent them from intersecting.

#### Is it too demanding for smartphones?

I doubt it.

Mahjong is particularly suitable for this approach because:

- There are at most 136 physical tiles in ordinary four-player mahjong.
- Every tile shares essentially the same geometry.
- The camera is normally stationary.
- Most of the scene remains stationary between actions.
- Continuous rendering is unnecessary while waiting for player input.

Even an illustrative model with 500 triangles per tile would amount to only 68,000 triangles for an entire set. That is a reasonable starting point for testing on an iPhone SE 3, although actual performance, battery consumption and antialiasing quality would need measurement.

#### Three possible approaches

| | A. Current pseudo-3D | B. Custom 3D tile renderer | C. General-purpose 3D engine |
|---|---|---|---|
| Technology | CSS and sprites | WebGL 2 | Three.js, etc. |
| Rendering accuracy | Moderate–high | High | High |
| Additional download size | Minimal | Potentially small | Larger |
| Implementation effort | Low initially | High initially | Moderate |
| Future flexibility | Limited | Very high | Very high |
| Suitability as a reference implementation | Good | Excellent | Good |

I'm particularly interested in **B**, given Base Mahjong's role as a reference implementation. A small, independent mahjong tile renderer could itself become a useful reusable component.

#### What I would try first

Before committing to an architectural change, I would build a standalone WebGL prototype using our existing 3D reference model as the visual target.

I would compare four versions of the same scene:

1. Current pseudo-3D
2. Offline ray-traced 3D reference
3. Real-time WebGL with carefully tuned lighting
4. Real-time WebGL with Mahjong Soul–level positional variation

The prototype should include all four rivers, exposed melds, standing hands, stacked kans and tile-reveal animations.

I'd also want to preserve the ability to use an orthographic camera for portrait mode. That would let smartphones benefit from the improved materials and geometry while retaining their current readability-oriented layout.

**My assessment is that we've reached the point where maintaining the increasingly sophisticated pseudo-3D approximations may eventually cost more than implementing a specialized 3D renderer.** It's worth investigating seriously.

</details>

<a name="turn-320"></a>

## 320　WebGL 2 で92枚を描く

**開発者**

> じゃあ、試しにやってみて。

**Codex の回答要旨**　卓の周囲を静止画にして92枚の牌を描き、光線追跡で作った基準画像と比較した。描く順序を逆にした場合の画素差を調べ、WebKit と Chromium で処理時間を測った。

<details>
<summary>Codex の返信原文（英語）　·　試作は静止画を収録</summary>

I built a working **dedicated WebGL 2 mahjong tile renderer**. I think the approach is promising enough to pursue seriously.

**Open the interactive prototype**

It runs offline and lets you rotate the camera, adjust discard placement, inspect overlapping tiles and replay the reveal animation in slow motion.

#### Four-way comparison

| Top left | Top right |
|---|---|
| Current pseudo-3D | Ray-traced reference |
| Real-time WebGL | WebGL with Mahjong Soul–level variation |

![Four rendering approaches](images/gl-comparison.webp)

[Enlarged comparison of the four rivers](images/gl-rivers.webp)

#### Motion and occlusion

Demonstration of tile rotation, occlusion and hand reveals

The renderer handles overlapping geometry automatically. Reversing the drawing order of all 92 tiles produced **zero changed pixels** across six tested configurations in both browser engines.

#### Performance

Median rendering time at 1440 × 900, including forced GPU synchronization.

| Environment | Time |
|---|---:|
| WebKit, Apple GPU | 2.0 ms |
| Chromium, software rendering | 44.6 ms |

All 11 geometry and animation tests passed. Actual iPhone performance and battery consumption remain untested.

#### My assessment

The real-time renderer gets surprisingly close to the ray-traced reference. Its biggest advantage is the freedom to change viewpoints, rotations and animations while maintaining physically consistent geometry.

I'd favor developing this approach further, with a fallback for environments lacking hardware acceleration.

This remains a standalone experiment using a fixed game situation. The surrounding interface and player's hand are captured backgrounds. The production game and published version remain unchanged.

</details>

**編集注**　手牌、河、副露を固定した描画試験。所要時間の比較ではブラウザと描画に使う装置の両方が異なる。

<a name="turn-321"></a>

## 321　WebGL 2 が使えない環境と二方式の保守

**開発者**

> いいね。じゃあ、この路線で行こうか。サポートされないハードウェアはどれぐらいあるか、それらのためにレガシーのやつをメンテナンスするコストとかはどんな感じかな。

**Codex の回答要旨**　端末の仕様とブラウザでの動作率を分けて調べた。二方式で質感や動きをそろえる保守の負担を見積もり、当初は WebGL 2 と軽量な平面表示を組み合わせる案を勧めた。

<details>
<summary>Codex の返信原文（英語）</summary>

I would proceed with WebGL 2 as the primary renderer. **I don't think maintaining the current pseudo-3D renderer indefinitely is justified.**

#### 1. How many devices would we lose?

There are two separate considerations — hardware capability and actual browser availability.

Google's November 2025 survey found that **99.5% of active Android handhelds supported OpenGL ES 3.0 or later**, the graphics API on which WebGL 2 is based. [Android distribution dashboard](https://developer.android.com/about/dashboards#OpenGL)

Safari has supported WebGL 2 since iOS 15. The iPhone SE 3 is comfortably within that generation. [WebKit release notes](https://webkit.org/blog/11989/new-webkit-features-in-safari-15/)

Actual browser measurements are slightly less encouraging.

| Platform | WebGL 2 available | Unavailable |
|---|---:|---:|
| Android | 99.20% | 0.80% |
| iOS | 98.09% | 1.91% |
| Windows | 99.03% | 0.97% |
| macOS | 96.51% | 3.49% |
| Linux | 82.90% | 17.10% |
| **Overall** | **97.57%** | **2.43%** |

Source: [Web3D Survey](https://web3dsurvey.com/webgl2). Its participating websites include many 3D applications, so the sample has selection bias.

Another 5.1% are flagged for potentially reduced performance. This is a separate indicator, and we cannot simply add the percentages together.

I would use **2–3% unavailable** as a rough planning estimate. Base Mahjong's actual audience could differ considerably.

Interestingly, WebGL 1 achieves only 97.64% in the same survey. Supporting it separately would offer very little additional coverage.

#### 2. How expensive would maintaining both be?

I examined the existing repository.

| Maintenance area | Impact |
|---|---|
| Rules, scoring, CPU | Essentially unchanged |
| Character dialogue, music | Essentially unchanged |
| Table layout | Moderate |
| Tile materials and lighting | High |
| Melds and discard placement | High |
| Physical animations | Very high |
| Visual regression testing | Very high |

The important finding is that **20 of our last 50 commits** touched tile rendering code or its generation scripts. Rendering has been a particularly active area of development.

We currently have ten layout test suites across three browser engines. Full visual parity would potentially increase that portion from 30 to 60 test combinations.

For perspective, one [recent CI run](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50575233155) consumed 26 minutes and 40 seconds of aggregate runner time on layout verification alone.

My engineering estimates are:

| Strategy | Additional rendering maintenance |
|---|---:|
| WebGL 2 exclusively | Baseline |
| WebGL 2 + minimal flat fallback | 10–25% |
| WebGL 2 + current pseudo-3D with limited updates | 30–50% |
| Both renderers with full feature parity | 60–100% |

These are estimates for rendering-related work, not total project development.

#### 3. What I recommend

Given Base Mahjong's position as a reference implementation, I'd choose the following architecture.

- **WebGL 2** — the standard renderer on desktop, tablet and smartphone, including orthographic portrait mode.
- **Simple 2D fallback** — flat tiles using the existing engraved artwork, shared layout calculations and minimal animation.
- **Existing pseudo-3D** — preserved in Git history and temporarily available during migration.

The fallback would support every game rule and interaction. It would have no obligation to reproduce realistic lighting, physical rotations or perspective.

I'd also make the fallback selectable manually through a setting such as 「軽量表示」. That gives it independent value for battery conservation, low-performance devices and players who prefer a simpler presentation.

One particularly important point is that WebGL can become unavailable **during** a game, even on supported hardware. [MDN documents several causes of context loss](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/isContextLost). The game should be able to switch renderers without losing the current hand.

**My preference is to maintain two clearly differentiated rendering modes, realistic 3D and lightweight 2D, and eventually retire pseudo-3D.** That would also make the architecture easier to understand for developers using Base Mahjong as a reference.

No implementation changes made yet.

</details>

**編集注**　保守の増加率は試算。[325](#turn-325)で既存技術を使った試作を比較し、[327](#turn-327)でその採用条件を検討した。

<a name="turn-322"></a>

## 322　投影と描画を分けて前後関係を検査する

**開発者**

> ちなみに、今はCSSとかでやってるんだよね。WebGLを使わずにCSSとかで3Dエミュレーションするのは現実的じゃないかな。ゲームに必要となる部分以外の自由度は犠牲にしていいとして。

**Codex の回答要旨**　同じ92枚を直方体に置き換え、面を色分けした。ブラウザの CSS 3D に任せた場合と、JavaScript で投影して CSS または Canvas 2D で描いた場合を比べ、後者では調べた範囲で重なりの内側に誤りがなかった。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は未収録</summary>

Yes. **I think a specialized pseudo-3D renderer without WebGL is entirely realistic**, particularly given your willingness to sacrifice unnecessary flexibility.

In fact, the current renderer is already partway there. It combines JavaScript projection calculations, CSS transformations, pre-rendered tile bodies and separate SVG markings.

#### I tried a small experiment

Using the same 92-tile scene as the WebGL prototype, I tested three alternative rendering approaches.

Open the interactive comparison

The colors identify individual surfaces so that incorrect overlaps are easy to detect.

| Approach | Chromium | Firefox | WebKit |
|---|---|---|---|
| Browser-managed CSS 3D | Mostly correct | Some errors | Significant errors |
| JavaScript projection + CSS | Passed | Passed | Passed |
| JavaScript projection + Canvas 2D | Passed | Passed | Passed |

The latter two approaches produced zero incorrect interior overlap pixels across four tested configurations, including a mid-reveal and stacked kan.

These were simplified rectangular solids. Rounded edges, lighting, performance and physical iPhone testing remain to be evaluated. The WebKit result is specific to the automated screenshot environment.

#### How I would implement it

Keep a genuine three-dimensional mathematical model, with a restricted renderer.

| Component | Implementation |
|---|---|
| Tile position and rotation | 3D coordinates in JavaScript |
| Camera | Fixed perspective or orthographic |
| Visible surfaces | Mathematically projected polygons |
| Occlusion | Explicit depth ordering and clipping |
| Rounded edges | Pre-rendered material textures |
| Lighting and gloss | Precomputed shading with interpolation |
| Shadows | Separate layer on the felt |
| Final drawing | Canvas 2D |

For particularly complicated overlaps, we could even store depth information alongside pre-rendered tile images and perform pixel-level comparisons only where necessary.

Mahjong makes this considerably easier because tiles have identical dimensions, cameras rarely move, and most tiles remain stationary.

#### My recommendation

I'm now inclined to investigate **JavaScript 3D geometry combined with Canvas 2D rendering** more seriously before committing to WebGL.

It could give us most of the visual advantages of true 3D while avoiding the need to maintain two separate rendering systems. The main uncertainty is whether we can reproduce the WebGL prototype's material quality and animation performance.

I would make that the next visual experiment, using exactly the same scene and reference images.

The production game remains unchanged.

</details>

<a name="turn-323"></a>

## 323　対局中に Canvas 2D を使う箇所

**開発者**

> 今の実装について説明して。Canvas 2Dは使ってる？

**Codex の回答要旨**　当時の実装では牌体の画像と図柄を別々に用意し、JavaScript で投影を計算して CSS で配置していた。Canvas 2D の用途はテーマに応じた牌背の色の変更だった。

<details>
<summary>Codex の返信原文（英語）</summary>

**The current game uses HTML, CSS and JavaScript for rendering.** Canvas 2D is used only for recoloring tile textures when changing themes.

#### How tiles are rendered today

| Component | Current implementation |
|---|---|
| Tile body | Pre-rendered PNG images |
| Tile markings | SVG |
| Position and perspective | JavaScript calculations |
| Rotation and scaling | CSS transforms |
| Rounded edges and gloss | Baked into the images |
| Shadows | CSS filters |
| Occlusion | Explicitly calculated CSS stacking order |
| Animations | CSS and Web Animations API |

##### 1. Tile geometry

JavaScript calculates the perspective projection and determines how each tile should appear.

The browser then applies a two-dimensional transformation to an existing tile image. Seven different lateral views are prepared in advance to approximate changes in viewing angle.

[desktop-layout.js](https://github.com/hiroshi-manabe/base-mahjong/blob/44ba7c2da106dab8fdd39ea17ca154b0d38efa87/src/desktop-layout.js) · [tiles.css](https://github.com/hiroshi-manabe/base-mahjong/blob/44ba7c2da106dab8fdd39ea17ca154b0d38efa87/src/tiles.css)

##### 2. Occlusion

The tile body and its upper face are drawn on separate layers. We explicitly control their stacking order to prevent a rear tile's lower edge from covering a nearer tile's face.

This is why we've encountered so many individual issues involving overlapping tiles.

##### 3. Reveal animations

We pre-render 25 angular positions for each of six viewpoints and two directions, producing **300 tile-body images**. The browser switches between those images while transforming the markings separately.

[reveal.js](https://github.com/hiroshi-manabe/base-mahjong/blob/44ba7c2da106dab8fdd39ea17ca154b0d38efa87/src/reveal.js) · [reveal-geometry.js](https://github.com/hiroshi-manabe/base-mahjong/blob/44ba7c2da106dab8fdd39ea17ca154b0d38efa87/src/reveal-geometry.js)

##### 4. Canvas 2D

Its only use in the production game is changing the bamboo-colored portions of tile images to match the selected theme. The resulting images are cached and displayed through CSS.

[themes.js](https://github.com/hiroshi-manabe/base-mahjong/blob/44ba7c2da106dab8fdd39ea17ca154b0d38efa87/src/games/themes.js)

#### The architectural difference

| | Current | Proposed Canvas 2D | WebGL |
|---|---|---|---|
| Geometry | Approximate 3D | Mathematical 3D | Mathematical 3D |
| Drawing | HTML/CSS | Canvas 2D | GPU |
| Occlusion | Manual | Custom algorithm | Depth buffer |
| Lighting | Pre-rendered | Hybrid | Real-time |
| Viewpoint flexibility | Limited | Moderate | High |

The Canvas 2D approach would therefore be a substantial architectural change. We could retain much of our existing artwork, mathematical research and layout logic while gaining much more control over individual pixels and overlapping surfaces.

</details>

<a name="turn-324"></a>

## 324　JavaScript と CSS に限定した立体表示

**開発者**

> 今の方式の技術で3Dのエンジン（限定的でも）を作るというのはできないかな。

**Codex の回答要旨**　視点、牌の寸法、回転範囲を限定する。JavaScript で立体とカメラの関係を計算し、事前に描いた牌の質感や図柄を HTML と CSS で表示する方式を提案した。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は未収録</summary>

Yes. And thinking about it more carefully, **a dedicated 3D engine using JavaScript, HTML and CSS alone could be a very good fit for Base Mahjong.** We could dispense with both WebGL and Canvas 2D for table rendering.

The key is to separate the mathematics of three-dimensional space from the technology used to display it.

#### Proposed architecture

```text
Game state
    ↓
3D tile engine (JavaScript)
    ├── Position and orientation
    ├── Camera projection
    ├── Visible surface calculation
    ├── Occlusion calculation
    ├── Lighting calculation
    └── Animation
    ↓
HTML / CSS renderer
    ├── Tile faces
    ├── Side surfaces
    ├── Rounded edges
    ├── Markings
    └── Shadows
```

Every tile would have genuine three-dimensional coordinates, dimensions and rotation angles. JavaScript would calculate how each surface appears from the camera, and CSS would display the resulting shapes and textures.

#### Why mahjong makes this practical

We can impose substantial restrictions on the engine.

| Feature | Required freedom |
|---|---|
| Camera | A few predefined viewpoints |
| Geometry | One rounded rectangular solid |
| Horizontal rotation | Primarily multiples of 90°, plus small variations |
| Vertical rotation | Mostly reveal animations |
| Lighting | Fixed studio lighting |
| Materials | A small number of predefined materials |
| Object count | At most 136 physical tiles |
| Physics | Scripted movements |
| Intersections | Prohibited by layout |

These restrictions simplify the problem considerably.

#### How I would handle occlusion

For each tile, the engine would calculate the projected outlines of its visible surfaces.

When two tiles overlap on screen, it would determine which surface is closer to the camera in the overlapping region. It could then establish the appropriate drawing order or, where necessary, clip the obscured portion using CSS `clip-path`.

The previous experiment already demonstrated that JavaScript-calculated projection combined with CSS can produce correct occlusion for the simplified geometry we tested.

#### The most difficult part is material quality

I'd retain our existing offline ray-tracing technology for this.

- Pre-render rounded edge profiles and corner highlights.
- Calculate the visible width of each side dynamically.
- Adjust brightness according to surface orientation.
- Reuse the existing engraved tile artwork.
- Calculate shadows separately from tile bodies.

This would allow us to preserve the carefully tuned appearance we've developed over the past several weeks.

#### My current preference

| | Current | Proposed CSS engine | WebGL |
|---|---|---|---|
| Genuine 3D coordinates | Partial | Yes | Yes |
| Accurate perspective | Approximate | Yes | Yes |
| Automatic occlusion | Limited | Custom implementation | Native |
| Material quality | Good | Potentially excellent | Excellent |
| Hardware compatibility | Excellent | Excellent | Very good |
| Existing implementation reuse | — | High | Moderate |
| Arbitrary camera movement | Poor | Limited | Excellent |

I would now prioritize experimenting with **the dedicated JavaScript + CSS 3D engine**.

It would be particularly interesting as a reference implementation, too. A compact, specialized 3D engine for mahjong, implemented entirely with standard browser technologies and without graphics-library dependencies, could be valuable in its own right.

The remaining questions are rounded-edge quality, animation performance and cross-browser consistency. Those are worth testing against the existing WebGL and ray-traced references before making the final architectural decision.

</details>

<a name="turn-325"></a>

## 325　同じ位置に置いた牌を数度回して比べる

**開発者**

> じゃあ、それでやってみて。現実的な場面で3Dと一致していればそれでいい。ただ、捨て牌を数度ずらすというのは今回のポイントだから、そこは押さえて。

**Codex の回答要旨**　光線追跡の基準画像と、JavaScript で姿勢と描画順を求めた CSS の試作を比較した。同じ92枚を使い、通常の捨て牌を整列させた場合と回転を加えた場合を調べた。

<details>
<summary>Codex の返信原文（英語）　·　試作は静止画を収録</summary>

I built a **dedicated 3D tile engine using JavaScript, HTML and CSS**, without WebGL or Canvas.

Open the interactive comparison

##### Discard rotation

The left column shows the ray-traced 3D reference. The right column shows the CSS engine. Both rows use identical tile centers, isolating the effect of rotation.

![3D and CSS comparison with and without discard rotation](images/css-angles.webp)

| Setting | Median rotation | Maximum |
|---|---:|---:|
| 整列 | 0° | 0° |
| 自然 | 0.94° | 1.85° |
| 強め | 1.87° | 3.69° |

##### All four rivers

![Four rivers rendered in 3D and CSS](images/css-rivers.webp)

Additional comparisons include [individual rotation angles](images/css-degrees.webp), [sideways riichi tiles](images/css-side.webp), [an added kan](images/css-kan.webp) and [the entire table](images/css-whole.webp).

##### Results

- All eight geometry tests passed.
- Chromium, WebKit and Firefox passed the rendering tests.
- Maximum projected discard corner error was **0.194 CSS pixels** at 1440 × 900.
- Reversing the drawing order produced pixel-identical results in the tested overlap scenarios.

The remaining visible differences are mainly shadow softness and surface reflections.

**I think this approach is promising enough to pursue.** It preserves the rounded tile appearance while supporting genuine 3D geometry and automatic occlusion.

This remains a standalone prototype with a fixed camera and 92 tiles. Full-game integration, 27-discard layouts and physical-device performance remain unverified. The published game is unchanged.

</details>

**編集注**　回転による差を確認しやすいよう、画像では「強め」を使っている。上の段の「位置のみ」は中心を「強め」と同じ位置に置き、回転を除いたもの。横向き牌は配置を調べるために加えており、実戦で立直できる手かどうかは問わない。

<a name="turn-326"></a>

## 326　「自然」と「強め」の設定値

**開発者**

> いい感じだね。ところで、「自然」「強め」はモックの何%に対応する？

**Codex の回答要旨**　試作の「自然」は100%、「強め」は200%。「強め」では回転量を倍にし、中心のばらつきは保ったまま角が干渉しないよう間隔を広げた。

<details>
<summary>Codex の返信原文（英語）</summary>

- **自然 — 100%** (maximum rotation 1.85°)
- **強め — 200%** (maximum rotation 3.69°)

The 100% setting approximates the variation measured in Mahjong Soul. At 200%, the rotation doubles, while the positional variation stays the same, with slightly more spacing to prevent collisions.

</details>

<a name="turn-327"></a>

## 327　遠近表示は「自然」、平行表示は整列

**開発者**

> じゃあ、自然で行こうか。これを採用しても問題なさそうかな。ちなみに、パラレル設定では牌はずらさなくてもいいんじゃないかと思っている。機能性重視モードという位置づけで。

**Codex の回答要旨**　横画面21通りについて、四席で立直の有無と宣言牌の位置を変えて配置を試した。対局に組み込むには他家の手牌との余白を確保し、事前に描く牌体の視線の範囲を広げる必要があるとした。

<details>
<summary>Codex の返信原文（英語）</summary>

**Yes, I would adopt Natural (100%) for perspective mode.** I also agree with treating parallel mode as the functionality-first option.

| | Perspective | Parallel |
|---|---|---|
| Priority | Realism and atmosphere | Readability and efficiency |
| Discard rotation | Up to 1.85° | None |
| Positional variation | Natural | None |
| Tile spacing | Allow clearance for rotation | Precisely aligned |
| Riichi declarations | Exactly 90° | Exactly 90° |

##### Is it ready for adoption?

I tested the proposed geometry across 21 landscape viewport sizes, including the iPhone SE 3 at 502 × 375, with 27 discards per seat and every possible riichi declaration position.

The geometry passed all 2,352 individual river checks. Two implementation issues remain.

- **Layout clearance.** Natural variation requires additional space. Some existing layouts would encroach on the space reserved for opponents’ hands. Reserving that space before play resolves the problem, with a roughly 6–8% reduction in discard width in the conservative simulation.
- **Rendering coverage.** The prototype's pre-rendered tile collection needs to cover more viewing directions for arbitrary game situations.

Neither is a fundamental obstacle.

I'd maintain **100% variation across all perspective layouts**, including narrow landscape screens, and calculate the necessary clearance before the first discard. Parallel mode would retain its tightly packed arrangement.

The distinction between the two modes is becoming quite coherent.

</details>

<a name="turn-328"></a>

## 328　副露牌にもずれを付けるか

**開発者**

> あと、他のゲームで、副露にもずれを適用しているかどうか調べてみて。

**Codex の回答要旨**　雀魂や麻雀一番街では河に傾きの異なる牌があっても、副露の外縁はそろっていた。6製品の観察から、ずれを加える対象は遠近表示の通常の捨て牌に限ることを提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

I checked six mahjong games. **None showed convincing evidence of deliberately irregular meld placement**, even when individual discards were visibly rotated.

| Game | Findings |
|---|---|
| [Mahjong Soul](https://assets.st-note.com/production/uploads/images/141408817/picture_pc_7b5316407aa45d3da511547c2ba46e1a.png) | Eight upright tiles across four melds aligned within 0.1 px. The same player's discards tilted between −0.9° and +1.5°. |
| [Riichi City](https://www.4gamer.net/games/640/G064036/SS/002.jpg) | A kan and a pon followed the same perspective line within 0.7 px. A discard tilted about 2°. |
| [Tenhou](https://cdn.tenhou.net/img/shot2f.jpg) | Both exposed sequences aligned closely, including the sideways tiles. |
| [SEGA NET Mahjong MJ](https://m-s-y.com/app/review/sega-net-mahjong-mj/) | The opponent's North pon followed a common perspective line. |
| [Mahjong Fight Club](https://p.eagate.573.jp/game/emp/tournament/season/2022/01/report/13.html) | Melds stayed aligned before and after an added kan. |
| [Raijin HD](https://prtimes.jp/i/1348/78/resize/84b8ce98b49410300d8f36bc8b79ad2f.jpg) | The white dragon pon appeared aligned, although the screenshot resolution limits measurement. |

These are measurements of rendered images. Tiny variations in the underlying coordinates remain possible.

##### Recommendation for Base Mahjong

| Tile placement | Perspective | Parallel |
|---|---|---|
| Ordinary discards | Natural (100%) | 0% |
| Riichi declarations | 0% | 0% |
| Melds and concealed kans | 0% | 0% |
| Standing hands | 0% | 0% |

This also makes sense physically. Players discard individual tiles with relatively casual movements, whereas they arrange exposed groups deliberately. Keeping melds orderly helps communicate their composition and the direction of each call.

I recorded the findings in the [research notes](../research/desktop-perspective.md#副露牌の位置と回転) and corrected an earlier Riichi City caption that had mistaken the dead wall for a concealed kan. No gameplay changes or publication this time.

</details>

関連資料　[副露牌の位置と回転を調べた画像と測定方法](../research/desktop-perspective.md#副露牌の位置と回転)

<a name="turn-329"></a>

## 329　遠近表示の河に「自然」を適用して公開

**開発者**

> なるほど、ありがとう。じゃあ、河だけ「自然」のずらし方で、新しいエンジンを使ったやつでリリースまでお願い。テストも必要に応じて見直して、必要なくなったものがあったら適宜削除して。

**Codex の回答要旨**　通常の捨て牌を最大で左右各1.85度傾けた。平行表示の河と副露、手牌はそろえたままにした。横幅502 CSS ピクセルの試験では、牌同士の干渉を避けるため捨て牌の幅を1 CSS ピクセル小さくした。

<details>
<summary>Codex の返信原文（英語）</summary>

Released and verified on [GitHub Pages](https://hiroshi-manabe.github.io/base-mahjong/).

- **Perspective rivers** use the new renderer with the Natural preset, including rotations of up to ±1.85°.
- **Parallel rivers, melds and hands** remain aligned. Riichi declarations stay exactly sideways.
- Existing discards remain stationary, with space reserved for all 27 positions.
- Updated the design guide and regression tests, and removed obsolete rendering code and artwork.

All 248 unit tests and [GitHub Actions checks](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/51057802142) passed. Both games were also verified on the live site in Chromium and WebKit.

[Desktop screenshot](images/natural-1440.webp) · [Phone landscape](images/natural-502.webp) · [Phone portrait](images/natural-375.webp)

The phone checks used browser emulation. The compact landscape layout sacrifices one CSS pixel of discard width to accommodate the variation.

</details>

関連する変更　[遠近表示の河の描画と配置](https://github.com/hiroshi-manabe/base-mahjong/commit/17b4b7cf1d48f4431c2316964965be56c11e9922)・[卓の色に依存しない側面の検査](https://github.com/hiroshi-manabe/base-mahjong/commit/ac64eb7bcc66ade83463e33f8217296d67b917a4)

---

[← 前章](043-waits-and-landscape.md)　·　[会話の目次](README.md)　·　[次章 →](045-character-reactions.md)
