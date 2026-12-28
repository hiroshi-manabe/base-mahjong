# 第50章　27打の河、大明槓4組と手前の山の寸法

2026年12月23〜24日（日本時間）　·　[← 前章](049-work-levels.md)　·　[会話の目次](README.md)　·　[次章 →](051-tile-lighting.md)

河を広げるには、終盤の例外に備えてどれだけ場所を空けておく必要があるか。ゲームAではブラウザ版の牌譜で例外時の並べ方を調べ、Windows版の対局画面で手牌、山、河の配分を測った。二つの実装で同じ結果になるとは限らない。碧岸麻雀と比較するときは、山の残り方も合わせた。

関連資料　[長い河と山の比較](../research/long-rivers-and-walls.md)・[大明槓の計測図](../research/diagrams.md#a-detail-12)・[卓の寸法と演出の位置](../research/level2-layout.md)・[山の描画試験](../../tests/physical-wall.test.js)

<a name="turn-352"></a>

## 352　河に残る枚数と大明槓4組の収まりを調べる

**開発者**

> ところで、ゲームAやゲームCでも捨て牌が27枚になったり、大明槓が4組になったりする可能性はあるわけだよね。そのあたりをどう処理しているのか、ちょっと調べてみて。あと、ゲームAとベース麻雀の拡張とでは山牌の配置とか側面の見え方とかけっこう違うね。

**Codex の回答要旨**　四人打ちで1人の打牌履歴は最大27枚、鳴かれた牌を除くと最大24枚、本人の大明槓が4組なら最大23枚と算出した。ゲームAのHTML5牌譜では手前の河の24枚目は幅の約6割が下家の手牌に隠れ、大明槓は最初から横向きの2枚を重ねた。ゲームCで24枚の河と大明槓4組は未確認。山は卓と同じ視点で投影する案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I found some interesting differences, including a case where **Game A itself partially obscures a discarded tile**.

Open the interactive comparison

###### 1. Long rivers

There are two distinct limits in four-player riichi mahjong.

| Condition | Maximum per player |
|---|---:|
| Complete discard history | 27 |
| Discards remaining after called tiles disappear | 24 |
| Remaining discards with four direct kans by that player | 23 |

I verified these limits computationally and constructed playable replay records.

- **Game A — 27 discards**. Twelve tiles are called away, leaving 15 visible.
- **Game A — 24 visible discards**. The third row extends to 12 tiles. Approximately 60% of the final tile is hidden behind the neighboring hand in the bottom-seat view.
- **Game C** also extends the third row, as confirmed in [four-player footage at 9:45](../research/sources.md#s465). I couldn't establish its behavior at 24 tiles.

###### 2. Four direct kans

View the four-kan comparison

Game A's HTML5 viewer stacks the two sideways tiles from the very first direct kan. All four groups fit comfortably, although their positions shift as additional groups appear.

Game C displays an ordinary four-tile direct kan in [this recording (1:06)](../research/sources.md#s466). I also found [four mixed kans in one row (1:50)](../research/sources.md#s467), but couldn't verify four direct kans together.

I would retain Base Mahjong's existing distinction between direct and added kans.

###### 3. Wall placement and rendering

Compare the walls with identical stack counts

I matched the wall arrangement to [Game A's official Windows demo (0:45)](../research/sources.md#s172), with seven stacks at the front, seventeen on the right and seven at the back.

| Measurement at 1024 × 768 | Game A | 碧岸麻雀 |
|---|---:|---:|
| Front wall | 293 × 81 px | 210 × 54 px |
| Rear wall | 234 × 70 px | 188 × 54 px |
| Front-to-rear width ratio | 1.25 | 1.12 |

The differences are substantial. Game A connects the corners and exposes both layers of the inward-facing side surfaces. Our implementation tilts each entire strip and draws thickness downward, leaving a visible gap at the corner.

**I recommend extending the framework with a proper projected wall model**, sharing the table camera with the rivers and hands. This should improve perspective, corner connections and side visibility together.

The Game A replay findings concern its HTML5 viewer. Its Windows 3D client remains unverified for these extreme hands.

I've saved the [research notes and replay data](../research/long-rivers-and-walls.md) locally. No gameplay changes or publication.

</details>

編集注　[27打の牌譜](../research/game-a-27-discards.json)・[河に24枚が残る牌譜](../research/game-a-24-visible.json)・[大明槓4組の牌譜](../research/game-a-four-daiminkan.json)は、例外時の表示を調べるための検証用データ。

<a name="turn-353"></a>

## 353　山の角の隙間をなくし、右の山の光沢を直す

**開発者**

> じゃあ、その方針でフレームワーク側を拡張して、山牌の配置とか側面の見え方がどれぐらいゲームAに近づいたか、また同じ枚数で比較してみて。今回はまだ公開しないでいい。

**開発者**

> 途中だけど、右の山の光沢が変だな。3Dとの乖離があるかもしれない。

**Codex の回答要旨**　1024×768で山を手前7幢、右17幢、奥7幢にそろえた。碧岸の右手前の隙間は25から0画素になり、手前の山幅は210から270画素に広がった。ゲームAの293画素との差は操作や副露の余地として残した。右の山の反射は3Dを参照し、内側の長辺に沿わせた。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I updated the shared wall renderer and corrected the unusual reflection on the right wall using a 3D reference.

**Compare Game A, the previous version and the updated version**

All three use the same wall configuration of 7–17–7 stacks, totaling 62 tiles, at 1024 × 768.

| Measurement | Game A | Before | After |
|---|---:|---:|---:|
| Near wall width | 293 px | 210 px | 270 px |
| Far wall width | 234 px | 188 px | 232 px |
| Right wall width | 60 px | 40 px | 58 px |
| Near-right corner gap | 0 px | 25 px | 0 px |

###### Right-wall reflection

Compare the initial prototype, ray-traced 3D and corrected version

The 3D comparison confirmed your observation. The reflection was repeating across the short edges. It now follows the long inner edge, with subtler highlights at the seams.

〔Reflection comparison〕

The remaining difference is mainly the near wall’s size. I retained some clearance for long rivers, four kans and the player's controls.

All 300 unit tests passed, along with Chromium and WebKit layout and rendering checks. I also updated the design documentation and added regression tests for the reflections and visible side bands.

Everything remains local and unpublished.

</details>

---

**12月24日**

<a name="turn-354"></a>

## 354　手牌の大きさを保って山と河を広げられる理由

**開発者**

> いい感じだね。ところで、ゲームAでは手前の山をそこまで大きくできているわけだよね。どこでスペースを稼いでいるのか、手牌とか河の大きさや配置も含めて比較してみて。

**Codex の回答要旨**　1024×768の3場面で牌数を合わせた。ゲームAでは手前の山と手牌の間が約22画素で、碧岸の53画素より狭い。鳴きの選択時には半透明のボタンが一時的に山に重なる。碧岸で河の19枚目以降の予約を外しても最初の3段で寸法が決まったため、遠近感と山の周囲の余白を見直す案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

The most interesting finding is that **Game A manages to make both the walls and the discards larger**, while keeping the player's hand almost the same size.

I matched the number of tiles in the hands, rivers and walls at three different points in [Game A’s official Windows demo (0:45)](../research/sources.md#s172).

**Open the interactive comparison with measurements**

〔Table comparison〕

##### 1. Where Game A finds the space

All measurements are approximate pixels at 1024 × 768.

| Measurement | Game A | Slate |
|---|---:|---:|
| Player's hand, 13 tiles | 606 × 70 | 623 × 72 |
| Opposite hand, 13 tiles | 416 × 48 | 402 × 42 |
| Central score display | 174 × 123 | 174 × 123 |
| Near wall, 7 stacks | 293 × 81 | 270 × 71 |
| Far wall, 7 stacks | 234 × 70 | 232 × 57 |
| Gap between near wall and hand | **22** | 53 |
| Gap between far wall and hand | **3** | 40 |
| Gap between right wall and hand | **43** | 65 |

Game A gains 49 vertical pixels across the entire wall arrangement. Of those, 23 go toward larger walls and 26 toward the space inside them.

##### 2. The action buttons overlap the wall

Compare the call selection screens

〔Call selection comparison〕

At [1:40.5 in the demo](../research/sources.md#s172), Game A temporarily overlays translucent buttons on the lower 24 pixels of the wall. Slate permanently reserves a 44-pixel action row.

This is probably the easiest place to recover space.

##### 3. The rivers are considerably larger

Compare the late-game rivers

| Measurement | Game A | Slate |
|---|---:|---:|
| Player's first six discards | 229 px | 166 px |
| Opposite first six discards | 209 px | 156 px |
| Player's three rows, height | 140 px | 111 px |
| Opposite three rows, height | 114 px | 98 px |

Game A's near discards are about **38% wider**. Its projection also compresses the distance between rows relative to tile width.

Interestingly, removing the reservation for discards 19–27 in an isolated Slate layout calculation produced no improvement. The first three rows already determine the maximum tile size.

##### 4. Perspective matters considerably

The near-to-far wall width ratio is 1.25 in Game A and 1.16 in Slate.

Applying Game A's ratio to Slate's current far wall gives a theoretical near wall width of **291 px**, almost identical to Game A's 293 px. Actual clearance would still need verification.

##### My recommendation

For the next experiment, I would prioritize:

1. Stronger perspective across the entire table.
2. Temporary action buttons overlapping the lower wall.
3. Narrower gaps between walls and opponent hands.
4. More compact river row spacing.
5. Retaining the current player hand size and 27-discard guarantee.

The difficult part is the far hand, where Slate reserves space for two-tier kans. Game A's demo does not establish how it handles four direct kans.

I've recorded the findings in the local research and design documentation. The game's layout remains unchanged and unpublished.

</details>

<a name="turn-355"></a>

## 355　碧岸で遠近感を強め、鳴きボタンを山に重ねる

**開発者**

> じゃあ、その方針でフレームワーク側を拡張して比較して。今回はまだ公開しないでいい。

**Codex の回答要旨**　遠近感と操作欄の重なりを別々に指定できるようにした。1024×768の碧岸で自分の手牌を変えずに手前の山幅を270から296画素、河の6枚幅を166から224画素に広げた。対面には副露の余地を残したため、奥の山の高さや手牌との間隔にはなお差がある。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Implemented the framework extension and applied it to 碧岸麻雀 (Slate). **Everything remains local and unpublished.**

###### Comparison

Open the interactive comparison · Offline version

〔Game A, previous Slate and updated Slate〕

The comparison includes early play, call selection and late play, with matching tile counts.

| Measurement at 1024 × 768 | Game A | Before | After |
|---|---:|---:|---:|
| Near wall | 293 × 81 | 270 × 71 | **296 × 82** |
| Far wall | 234 × 70 | 232 × 57 | **235 × 59** |
| Right wall–hand gap | 43 | 65 | **43** |
| Player's six-discard row | 229 | 166 | **224** |
| Opposite six-discard row | 209 | 156 | **205** |
| Player's hand | 606 × 70 | 623 × 72 | **623 × 72** |

All measurements are in pixels.

The main remaining difference is the far wall's height and its distance from the opposite hand. I've deliberately retained clearance for exposed melds.

The new perspective and action-area overlap are independently configurable through Level 1 settings. Base and Tsukikage retain their existing layouts.

###### Verification

- All 300 unit tests passed.
- Chromium, Firefox and WebKit passed the standard layout, motion and shadow checks.
- The new layout passed 690 synthetic table states and 72 rendered overlap checks, including four open kans.
- Documentation and regression tests updated.

</details>

<a name="turn-356"></a>

## 356　対局処理、卓の幾何、画面構成を分ける提案

**開発者**

> それにしても、ゲームAとはまだUIがだいぶ違うね。揃えられるようにするのは現実的じゃないかな。今回は作業しないでいい。

**Codex の回答要旨**　卓の形が近づいても、人物欄や手牌専用の領域、操作欄にはベースの構成が残る。対局処理と卓の配置を共通にして、画面構成はレベル1で設定し、レベル2で一部または全体を置き換える案を示した。まず1024×768で各部を比較する。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I think it’s realistic. The latest comparison actually makes me more confident about that.

The table geometry is already reasonably close to Game A. Most of the remaining visual differences come from the surrounding UI.

| Element | Remaining difficulty |
|---|---|
| Wall and river geometry | Low |
| Tile proportions and perspective | Moderate |
| Central score display | Low |
| Player names and seat indicators | Low |
| Toolbar and settings controls | Low |
| Hand positioning and surrounding margins | Low |
| Call and win buttons | Low |
| Animations and transitions | Moderate |
| Overall visual atmosphere | Moderate |

The larger issue is architectural. The current framework still imposes quite a few assumptions inherited from Base Mahjong, including the player information panels, dedicated hand area, toolbar structure and visual hierarchy.

I'd like to move toward three separate layers.

- **Game logic** — Rules, CPU decisions, scoring and game progression.
- **Table geometry** — Tile positions, projection, collision avoidance and animation.
- **Presentation** — Screen composition, controls, typography, information placement and visual effects.

Level 1 would provide extensive configuration of the third layer. Level 2 would allow an author to replace individual components or the entire presentation while retaining the first two layers.

For the next experiment, I'd recommend fixing the resolution at 1024 × 768 and systematically comparing every visible UI element against Game A, using our own original graphics. This would reveal which remaining differences are genuine framework limitations and which are simply styling choices.

**I wouldn't give up on closer visual alignment yet.** The difficult part of the physical table layout is already largely solved. The remaining work appears quite achievable with HTML, CSS and JavaScript.

</details>

<a name="turn-357"></a>

## 357　136枚の牌を同じ形と視点で投影する

**開発者**

> じゃあ、それでお願い。

**開発者**

> あと、3D表示にまだ問題があるんじゃないかな。山牌に比べると河とかの牌は薄っぺらく小さく見える。山牌と河とかすべてを3D通りに扱うことはできないかな。

**開発者**

> ゲームAはたぶん手牌を物理的に同じように扱うという選択をしているね。それをサポートするかどうかは別として。

**Codex の回答要旨**　全牌の形、カメラ、照明をそろえた3D試作では、河の牌の側面が従来の5画素からゲームAと同じ13画素になった。自分の手牌を卓側へ38度傾けると牌面が読みやすくなったが、幅は参照より小さい。3Dは検討用で、19枚以上の河や複数の槓は未検証。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Your hypothesis looks plausible. I tested it with **one physical tile model, one camera and one lighting setup** for all 136 tiles, including the player's hand.

###### Comparisons

- Game A vs. Slate vs. unified 3D
- Discard thickness and spacing
- Upright vs. tilted player hand
- Melds at all four seats
- Previous UI vs. revised UI

###### What the measurements show

At 1024 × 768, using the [official Game A demo (0:45)](../research/sources.md#s172) as the reference.

| Measurement | Game A | Browser prototype | Unified 3D |
|---|---:|---:|---:|
| Near wall, seven stacks | 293 × 81 | 296 × 82 | 296 × 80 |
| Far hand, 13 tiles | 416 × 48 | 402 × 42 | 413 × 48 |
| Player hand, 13 tiles | 606 × 70 | 623 × 72 | 560 × 67 |
| Visible discard side | 13 px | 5 px | 13 px |

The discard thickness issue is real. The unified model resolves it remarkably well.

The player's hand is more interesting. Tilting it 38° toward the table makes the faces substantially more readable while preserving the physical tile dimensions.

〔Unified 3D with tilted player hand〕

Game A's player hand remains about 8% wider. Its exact internal implementation is still uncertain.

**My recommendation** is to support a unified physical projection as an optional framework mode, with configurable player-hand inclination and independent touch targets.

The revised UI is implemented locally. The unified 3D version is an offline reference prototype. Long rivers beyond 18 discards and multiple kans still require layout verification before runtime adoption.

All 306 unit tests passed, along with the build and Chromium/WebKit checks. Nothing has been published.

</details>

<a name="turn-358"></a>

## 358　牌の丸みを三つに分け、手牌の傾きを指定する

**開発者**

> その前に、上家の2筒の槓の角が鋭く見えるな。ゲームAみたいに丸く見えるようにしようと思ったら、3Dモデリングの段階でもっと角が丸いものを使わないといけなさそうだ。それを疑似3Dで再現するのはまた少し難しいかもしれない。あと、手牌の角度調整はパラメーターとして渡せるようにするのがいいかもしれない。今回は作業しないでいい。

**Codex の回答要旨**　上家の二筒の槓を例に、牌面の四隅、牌面と側面の境、側面同士の境の丸みを3Dで決め、疑似3Dでの再現性を調べる案を示した。自分の手牌は直立を0度、表向きに倒した状態を90度として、作品ごとに角度を指定する。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

I agree on both points.

**Tile roundness** should be established in the 3D model first. I would distinguish three parameters:

- Corner radius of the tile’s face.
- Rounding where the face meets the sides.
- Rounding along the vertical edges.

The upper player's two-pin kan is a particularly useful test case because the viewing angle exposes all three. We should tune these against Game A and physical tiles, then evaluate how faithfully pseudo-3D can reproduce them.

**Hand inclination** should be configurable per game. For example:

```json
{
  "projection": "physical",
  "playerHandTilt": 38
}
```

Here, 0° means upright and 90° means face-up. The framework would calculate the geometry, contact with the felt and visible face automatically.

I would also keep tile dimensions, material and camera settings independently configurable. That would give game authors considerable visual freedom while preserving physical consistency within each game.

No changes made this time.

</details>

---

[← 前章](049-work-levels.md)　·　[会話の目次](README.md)　·　[次章 →](051-tile-lighting.md)
