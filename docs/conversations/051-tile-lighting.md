# 第51章　副露の二萬と河の反射から牌の丸みを決める

2026年12月24日（日本時間）　·　[← 前章](050-wall-budget.md)　·　[会話の目次](README.md)　·　[次章 →](052-render-and-results.md)

河の明るい縁に合わせて角を丸めると、副露の二萬の輪郭が崩れた。そこで、縁の曲率と光の反射を別々に変えて比較した。ここでいう丸みの割合は牌の短辺に対する値で、参照作品の内部設定を示すものではない。3Dの基準を決めてから、静止時と打牌中に疑似3Dとの差を測った。

関連資料　[比較した卓と牌の寸法](../research/level2-layout.md#対局中の配分)・[材質の試験](../../tests/physical-materials.test.js)・[河の描画試験](../../tests/physical-rivers.mjs)・[3Dを使う理由](../mahjong-game-design.md#疑似3dの基準となる3dモデル)

<a name="turn-359"></a>

## 359　牌面の上下と左右で縁の丸みを変えてみる

**開発者**

> じゃあ、まずはそれらについてお願い。

**開発者**

> 見た目に関してはゲームAが優れているので、まずはそれを忠実に再現することを目指すのがいいかもしれない。肺の裏面の光沢も再訪してもいいかもしれない。

**開発者**

> リファレンスでは表はだいぶぴったりくっついているように見えるな。表と裏で角の丸め方が違うのかもしれない。

**開発者**

> 不自然だな。後処理か何かをしているとかだろうか？ ただの推測だけど。

**開発者**

> 牌の表-左右側面はあまり丸めず、表-上下側面は丸めが大きいとかかもしれない。

**Codex の回答要旨**　ゲームAの静止画で、対面の副露にある縦向きと横向きの牌を2組比べた。牌面から側面へ明るさが変わる幅は、短辺側が長辺側より0.12～0.19画素広かった。丸みの違いを断定できる差ではない。左右5％、上下6％、背面7.5％の案を選び、背面の光沢や後処理も試した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I tested your hypothesis. **Slightly rounder top and bottom edges look promising.**

Open the interactive comparison · Offline version

〔Comparison of three edge profiles〕

I measured two pairs of neighboring tiles in [Game A’s official screenshot](../research/sources.md#s151), using sideways calls to compare different edges under similar lighting.

| Edge | First pair | Second pair |
|---|---:|---:|
| Top/bottom | 2.09 px | 1.97 px |
| Left/right | 1.90 px | 1.85 px |

The difference is consistent, although too small to establish whether Game A actually uses different radii.

My preference is **Subtle ends**, with a 5% rounding width along the sides, 6% along the ends and 7.5% on the back.

I also prepared comparisons for:

- 3D versus pseudo-3D
- Post-processing experiments
- Revised backing gloss
- Adjustable hand angles

All 312 unit tests passed, along with Chromium and WebKit preview checks. Everything remains local, with the playable renderer unchanged.

</details>

編集注　この段階の測定は、ゲームAが同じ丸みを設定していたことを示すものではない。[輪郭と反射を別に調整した結果](051-tile-lighting.md#turn-364)も参照。

<a name="turn-360"></a>

## 360　参照画像の9区画で牌の縁の丸め方を49通り比べる

**開発者**

> まずは、疑似3Dなしで、3Dでその仮説でゲームAを再現できるかやってみて。一致度を見る感じで。

**Codex の回答要旨**　3Dだけで比較すると、牌の短辺に対して左右6％、上下7.5％にしたときの誤差は一律6％より約1.1％小さかった。ただし参照位置を下へ0.25画素ずらすと差はほぼ消えた。丸みを強めると河の継ぎ目の幅は近づくが、反射が強すぎるため照明と材質の検討を提案した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I tested your hypothesis using **real 3D rendering only**, with 49 combinations of edge rounding across nine reference scenes.

Open the interactive comparison · Offline version

〔Game A and three 3D edge profiles〕

###### Results

The percentages describe the rounding width relative to the tile's short dimension.

| Profile | Left/right | Top/bottom | Validation error ↓ |
|---|---:|---:|---:|
| Uniform | 6% | 6% | 21.77 |
| **Rounder ends** | **6%** | **7.5%** | **21.53** |
| Stronger rounding | 7.5% | 10.5% | 22.93 |
| Reverse hypothesis | 6% | 5% | 21.95 |

Your hypothesis is plausible. The stronger rounding reproduces the width of Game A's near-river seams particularly well, averaging **3.06 px against 2.97 px** in the [official demo (0:45)](../research/sources.md#s172). However, the highlights remain too pronounced compared with the [official still](../research/sources.md#s151).

The overall improvement from directional rounding is only about 1.1%, and a quarter-pixel alignment change can eliminate it.

**My recommendation** is to retain the 6% / 7.5% model as a candidate and investigate lighting and surface reflectivity next. Geometry alone appears insufficient to explain Game A's appearance.

The viewer supports all 49 profiles, enlarged comparisons, an overlay slider and measurement masks. All five tests passed. No changes have been made to the playable renderer or published version.

</details>

<a name="turn-361"></a>

## 361　上下の丸みを刻んで明るさと継ぎ目の幅を比べる

**開発者**

> 上下は7.5と10.5の間のどこかに正解がありそうな気がするな。

**Codex の回答要旨**　上下7.5～10.5％を0.25ポイント刻みで調べた。左右6％、上下8.5％は明るさの誤差を増やさず継ぎ目が広がる。左右7.5％、上下9.5％では明るさの誤差は増えるが、河の継ぎ目は2.98画素でゲームAの2.97画素に近い。両案を残した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I tested 13 levels of rounding between 7.5% and 10.5%, in 0.25-point increments, with two different side profiles.

**I'd recommend 6% on the sides and 8.5% on the ends** as the next candidate.

Interactive comparison with adjustable rounding · Offline version

〔3D comparison at 8.5%〕

There are two particularly interesting candidates.

| Sides / ends | Brightness error ↓ | River seam width |
|---|---:|---:|
| Game A | — | 2.97 px |
| 6% / 7.5% | 21.53 | 2.22 px |
| **6% / 8.5%** | **21.53** | 2.35 px |
| **7.5% / 9.5%** | 22.66 | **2.98 px** |
| 7.5% / 10.5% | 22.93 | 3.06 px |

The 9.5% version is also worth considering visually. I've included both as presets.

The remaining discrepancy appears to involve lighting and reflectivity. I'd investigate those next while retaining both candidates.

Everything remains local and exclusively 3D. All six tests passed.

</details>

<a name="turn-362"></a>

## 362　上下の丸みを14％まで広げて再計測する

**開発者**

> よく見ると、10.5でもちょっと足りない気もするな。広めに上限を14ぐらいにしてみて。

**Codex の回答要旨**　牌の外形寸法を保って角の曲面のつなぎ方を変え、左右の丸みごとに27通りを描き直した。左右6％、上下11％では端の明るさが変わる幅が2.04画素、河の継ぎ目が3.03画素となった。ゲームAではそれぞれ2.03画素と2.97画素で、上下11～12％を目視比較の候補とした。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I've extended the range to **7.5–14% in 0.25-point increments**, with 27 actual 3D renders for each side profile.

Interactive comparison · Offline version

I've also added **Magnify edges** to make the differences easier to see.

〔10.5%, 12% and 14% rounding comparison〕

With the sides fixed at 6%, the measured results are:

| Top/bottom rounding | End transition | River seam |
|---|---:|---:|
| Game A | 2.03 px | 2.97 px |
| 10.5% | 1.96 px | 2.96 px |
| **11%** | **2.04 px** | **3.03 px** |
| 12% | 2.21 px | 3.13 px |
| 14% | 2.49 px | 3.24 px |

I'd now favor **11–12%** for further visual evaluation.

Extending beyond 11.2% required changing how the curved surfaces meet at the corners. I preserved the outer footprint and rerendered every setting for consistency.

All tests passed. The playable game remains unchanged.

</details>

<a name="turn-363"></a>

## 363　副露の輪郭を保ったまま河の反射を広げる

**開発者**

> 河の光沢を見ると10%超えが妥当に見えたけど、副露の2万の形に着目すると、もっとずっと小さいのが妥当だな。丸めが小さいのに光沢が強いとかあるかな。

**Codex の回答要旨**　丸み6％で反射の強さを倍にしても、光る部分は幅1画素のまま白く飽和した。反射計算に使う法線を調整すると、輪郭を変えずにゲームAと同じ4画素まで広がった。副露で形を決めてから、河で反射を調整する案を示した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

Yes. **The physical curvature and the apparent gloss can be controlled independently.** I tested this with the 3D renderer.

Interactive comparison · Offline version

〔Comparison of physical rounding and reflected light〕

The results are interesting.

| Model | Highlight width | Peak brightness |
|---|---:|---:|
| Game A | 4 px | 252 |
| 12% rounding | 2 px | 254 |
| 6% rounding | 1 px | 250 |
| 6% + twice the reflection intensity | 1 px | 255 |
| **6% + broader reflection** | **4 px** | **249** |

Simply increasing reflection intensity saturates the highlight. Adjusting the surface normals used for reflection allows a broader highlight while preserving the smaller bevel.

The last three renders have pixel-identical silhouettes.

**I think the bottom version is the most promising direction.** We can determine the geometry from the exposed melds, then independently tune the reflections using the river as a reference.

This remains a local 3D experiment. The game is unchanged.

</details>

<a name="turn-364"></a>

## 364　縁の明るさの変化を滑らかにする

**開発者**

> でも、なんか違うんだよな。リファレンスでは明るさの変化が柔らかいのに、6%の広いやつは明るさの変化が急だ。6%より少し丸めで、もう少し明るめとかじゃないだろうか。難しいけど。

**Codex の回答要旨**　丸み6％で反射を広げた案は、縁の途中で一度暗くなり白い線が際立った。上下8％、左右6％で反射を少し明るくしたBrighterでは、明るさが244→253→239と変わり、ゲームAの244→251→238に近づいた。横向きの二萬の角張った輪郭も残る。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I think your intuition was right. **8% rounding with a slightly brighter reflection** looks particularly promising.

〔3D edge comparison〕

The previous 6% version had a small dip in brightness that produced an unnaturally sharp white line.

| Version | Brightness across the highlight |
|---|---|
| Game A | 244 → 251 → 238 |
| Previous 6% | 243 → 239 → 249 |
| New 8% | 244 → 253 → 239 |

The new version also preserves the relatively square shape of the sideways 二萬, although its highlight remains slightly stronger than Game A’s.

Open interactive comparison · Offline version

You can switch between reflection settings and inspect 6–9% rounding, including 7.5% and 8.5%.

My preference is **8% for the top and bottom edges, 6% for the sides, with Brighter selected**. This remains a local 3D experiment. The playable game is unchanged.

</details>

<a name="turn-365"></a>

## 365　上下8％、左右6％の牌で卓全体を描く

**開発者**

> いい感じだね。じゃあ、上下8%、左右6%のBrighterで、今度は卓全体を3Dで描画して、ゲームAと並べて比較してみて。

**Codex の回答要旨**　Brighterで3場面を3D描画した。河の形と反射は近づいたが、対面の副露にはやや鋭い光が残り、右の山の背面もよく光る。対面の手牌幅は両方416画素だった。自分の手牌は552画素で、110％にするとゲームAの606画素に近い608画素になる。参照作の投影方法は不明。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

I rendered three complete tables in 3D using **8% top and bottom rounding, 6% side rounding, and Brighter**. All 136 tiles share the same camera and lighting.

Open interactive comparison · Offline version

###### Standing hands and walls

〔Standing hands comparison〕

###### Exposed hands and melds

〔Exposed melds comparison〕

###### Late-game rivers

〔Late rivers comparison〕

Game A is on the left, our 3D render on the right.

**My observations**

- The river tiles are remarkably close in shape and reflection.
- The far-side melds still have slightly sharper highlights.
- Our wall backs have stronger reflections, particularly on the right.
- The player's hand is noticeably smaller.

The last point is particularly interesting.

| Hand width | Game A | Our 3D |
|---|---:|---:|
| Opposite player | 416 px | 416 px |
| Player | 606 px | 552 px |
| Player with 110% scaling | 606 px | 608 px |

I've included a **110% player-hand option** in the viewer. It produces a surprisingly close match, although this doesn't establish how Game A implements its own projection.

The viewer also supports synchronized close-ups and a draggable comparison divider. Everything remains local, with the playable game unchanged.

</details>

<a name="turn-366"></a>

## 366　自分の手牌に正面から当たる光を弱める

**開発者**

> 特に手牌の、上とこっち側の明るさの違いがリファレンスでは大きいな。

**Codex の回答要旨**　3Dの手牌は上面と手前の面の明るさの差が0～255の尺度で14しかなく、ゲームAの47に比べて小さかった。傾き38度と縁の丸みを保ち、正面からの光を弱めると、上面が228、手前が180で差は48になった。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記　·　ローカル資料は未収録</summary>

You're right. The difference is substantial. Our player's hand receives too much light from the front.

I tried reducing that lighting while preserving the 38° tilt and the 8%/6% rounding.

〔Hand lighting comparison〕

| Brightness (0–255) | Top | Front | Difference |
|---|---:|---:|---:|
| Game A | 227 | 180 | 47 |
| Previous | 230 | 216 | 14 |
| Adjusted | 228 | 180 | 48 |

The adjusted version looks considerably more three-dimensional to me.

Interactive comparison · Offline version

You can also compare all three scenes at both hand sizes. This remains a local 3D experiment.

</details>

<a name="turn-367"></a>

## 367　視点を固定して3Dと疑似3Dの卓を比べる

**開発者**

> いい感じだね。じゃあ、自分の手牌は110%でこの明るさにして、今度はこの3Dをお手本にして疑似3Dでどこまで再現できるかやってみて。

**Codex の回答要旨**　事前に描いた無地の牌に牌柄を別に投影し、Canvas 2Dで合成した。自分の手牌は110％、傾き38度で、上面と手前の明るさが3Dと一致した。3場面の牌の不透明部分でRGBの平均絶対差は0～255の尺度で0.17～0.20。差の多くは卓布の影に残った。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

The pseudo-3D prototype is ready. **The visual match is remarkably close** at this fixed camera angle.

Open the interactive comparison · Offline HTML

###### Full table

3D on the left, pseudo-3D on the right.

〔Full table comparison〕

###### Player’s hand

〔Player hand comparison〕

| Measurement | 3D | Pseudo-3D |
|---|---:|---:|
| Hand scale | 110% | 110% |
| Tilt | 38° | 38° |
| Top brightness | 228 | 228 |
| Front brightness | 180 | 180 |

Across all three scenes, the mean absolute RGB difference on opaque tile pixels was just **0.17–0.20 on a 255-point scale**. Most remaining differences are in the shadows on the felt.

The viewer supports three scenes, magnified details, a draggable comparison wipe, and an eightfold amplified difference view.

The browser uses Canvas 2D with individually pre-rendered blank tiles and separately projected markings. I verified it in Chromium and WebKit.

The main remaining challenge is extending this fidelity to arbitrary positions and animations while keeping rendering fast. This is still a local prototype. The published game remains unchanged.

</details>

<a name="turn-368"></a>

## 368　河の傾きと打牌の途中でも3Dと比較する

**開発者**

> いい感じだね。じゃあ、今度は、河の牌を微妙にずらしたり、打牌時にアニメーションさせたりする場合に、どこまでこの忠実さを維持できるかやってみて。

**Codex の回答要旨**　丸みを付けた断面を投影して各牌を描いた。3DとのRGBの平均絶対差は0～255の尺度で整列時0.33、最大±1.85度傾けた配置で0.34、打牌中0.35だった。四家で中間姿勢804例の縁の重なりを調べ、最終フレームは静止時と一致した。読みやすさのため落ち影は卓布に限った。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

The pseudo-3D rendering holds up very well, even with rotated discards and moving tiles.

**Interactive comparison** · Video showing all four seats · Offline HTML

###### Discard animation

〔3D and pseudo-3D discard comparison〕

The viewer supports normal speed, slow motion down to ⅛ speed, frame-by-frame inspection, and a diagnostic side view.

###### Aligned versus Natural placement

〔Aligned and naturally offset rivers〕

###### Fidelity

Mean absolute RGB difference from the 3D reference, on a 0–255 scale.

| Condition | Difference |
|---|---:|
| Aligned river tiles | 0.33 |
| Natural placement, up to ±1.85° | 0.34 |
| Moving tiles | 0.35 |

The browser generates each river tile from projected rounded cross-sections, allowing arbitrary placement, rotation and elevation without WebGL.

I verified all four seats in Chromium and WebKit. All 804 intermediate poses passed the rim-overlap check, and every final frame matched its settled state exactly.

**The main remaining difference is shadow behavior.** The prototype deliberately keeps cast shadows on the felt to preserve tile readability.

I think this approach is promising enough to pursue. Performance during actual gameplay and across different screen sizes still needs evaluation. The prototype and findings remain local.

</details>

<a name="turn-369"></a>

## 369　四家の河に計70枚ある場面で疑似3Dの描画時間を測る

**開発者**

> いい感じだね。じゃあ、パフォーマンスの評価をお願い。

**Codex の回答要旨**　M2、16GB、内部解像度1024×768で動かない牌の影を再利用し、作業領域を縮めた。1フレームの描画時間の中央値はChromiumで8.2から5.8ミリ秒、WebKitで9.0から5.0ミリ秒に短縮した。初回描画は237～298ミリ秒を要し、WebKitでは1280×960で逆に遅くなった。携帯端末の実機は未検証。

<details>
<summary>Codex の返信原文（英語）　·　抜粋　·　ローカル資料は未収録</summary>

**The new pseudo-3D renderer looks practical for real-time gameplay**, provided we control the internal rendering resolution.

Open the interactive performance benchmark · Download measurements

###### Live rendering performance

Measured on an Apple M2 with 16 GB of memory, using the same 70-discard scene. These are median rendering times per frame.

| Internal resolution | Chromium | WebKit |
|---|---:|---:|
| 512 × 384 | 4.4 ms | 5.0 ms |
| 1024 × 768 | 8.2 ms | 9.0 ms |
| 1280 × 960 | 11.9 ms | 14.0 ms |
| 1536 × 1152 | 16.6 ms | 18.0 ms |
| 2048 × 1536 | 30.1 ms | 32.0 ms |

A 60 fps game has **16.67 ms per frame** for everything, including game logic and the interface.

###### Optimization experiment

I also tested reusing stationary shadows and reducing working memory.

| At 1024 × 768 | Original | Optimized |
|---|---:|---:|
| Chromium | 8.2 ms | 5.8 ms |
| WebKit | 9.0 ms | 5.0 ms |
| Main working buffers | 60.75 MiB | 5.43 MiB |

Every pixel matched across all 84 tested animation poses in both browsers.

There was one caveat. WebKit exhibited a reproducible slowdown with smaller working buffers at 1280 × 960. That needs further investigation.

###### My recommendation

- Keep the current 3 × 3 sampling quality. Reducing it substantially degraded edge accuracy.
- Reuse stationary tile images and shadows.
- Choose internal resolution independently of display resolution and pixel density.
- Initially target approximately 1024 × 768 for desktop, with adaptive reductions for slower devices.
- Generate moving tiles live. Pre-generating all 21 frames would introduce noticeable latency.

The first complete rendering of the 70 tiles took 237–298 ms, so initialization also deserves attention.

Actual iPhone and iPad performance remains unverified. The interactive benchmark lets us test on other devices. […]

I recorded the findings in the design guide and research notes. Everything remains local and unpublished.

</details>

---

[← 前章](050-wall-budget.md)　·　[会話の目次](README.md)　·　[次章 →](052-render-and-results.md)
