# 第43章　打牌前の待ちと横画面の遠近表示

2026年12月22日（日本時間）　·　[← 前章](042-rare-cpu.md)　·　[会話の目次](README.md)　·　[次章 →](044-river-renderer.md)

テンパイに取れるはずの手で、打牌後の待ちが見えないことがあった。選択の状態と卓面の重なりを調べた。続いて、同じ端末の横画面でもブラウザの操作欄の有無で卓の見え方が変わる例を比較した。

関連資料　[打牌の確認と連続入力](../mahjong-game-design.md#打牌の確認と連続入力)・[スマートフォンの縦横表示と全画面](../mahjong-game-design.md#スマートフォンの縦横表示と全画面)・[縦横の切り替え試験](../../tests/orientation.mjs)

<a name="turn-311"></a>

## 311　選択中の牌の待ちが消える

**開発者**

> まあ、それの更新は特に急がないな。ところで、テンパイしたのに捨てる際にどの牌を切ったら何待ちのどういうテンパイかが出てこないことがあった。調べてみて。

**Codex の回答要旨**　北を選んだまま卓をタップすると待ちだけが消えた。マウスを牌の下端に置くと、牌が上がってポインターの下から外れた。別の手牌判定処理で1万例を照合し、テンパイになる打牌の判定には差が出なかった。

<details>
<summary>Codex の返信原文（英語）</summary>

I reproduced **two problems that can make the tenpai preview disappear**.

##### 1. Touchscreen selection

On an emulated iPhone SE 3, I selected 北, which produces a 二索・五索 wait. Tapping the empty table then dismissed the preview while leaving 北 selected.

| Immediately after selection | After tapping the table |
|---|---|
| ![Preview visible](images/wait-selected.webp) | ![Preview missing](images/wait-lost.webp) |

Tapping 北 again immediately discards it. This is particularly problematic because the player cannot simply tap it again to recover the preview.

##### 2. Desktop mouse interaction

Hovering near the bottom of a tile raises it by 7 pixels. This moves its clickable area away from the pointer, causing the preview to disappear or flicker. I reproduced this in Chromium, Firefox and WebKit.

##### Tenpai calculation

I also checked 10,000 generated hands against an independent hand solver, including open hands and kans.

- 72,502 legal discard options examined
- 20,875 tenpai-producing options
- **Zero discrepancies**

The existing 53 relevant automated tests also passed.

I couldn't establish whether either UI problem caused your particular incident, but both warrant fixing.

I recommend keeping the preview visible for as long as a tile remains selected, keeping the mouse hit area stationary when raising a tile, and adding regression tests for both cases.

No implementation changes or publication yet.

</details>

**編集注**　冒頭は作業手順書の更新時期についての返答。質問にある現象の原因は特定できず、次の調査で別の表示上の問題も見つかった。

<a name="turn-312"></a>

## 312　卓の裏に隠れた待ちの一覧

**開発者**

> じゃあ、その方針で両方とも修正して、テストにも追加して、公開までお願い。

**Codex の回答要旨**　選択中は待ちを保ち、牌を浮かせてもボタンの位置を変えないようにした。横長の卓で待ちの一覧が卓面に隠れる例も見つかり、手牌欄と卓面の描画順を修正した。

<details>
<summary>Codex の返信原文（英語）</summary>

Fixed and published all three preview issues.

- **Desktop** — hovering near the bottom of a tile no longer makes the preview disappear.
- **Touchscreen** — the preview remains visible while a discard is selected, including after tapping the table or rotating the screen.
- **Desktop layout** — fixed an additional rendering bug that could hide the entire preview behind the table. This may have been the cause of your original report.

Added regression tests and updated the design guide. All 243 unit tests and all GitHub Actions checks passed. I verified the live preview across 33 browser and viewport combinations.

[Play Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/) · [Release checks](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50840842064)

</details>

関連する変更　[選択とマウス操作](https://github.com/hiroshi-manabe/base-mahjong/commit/31e50e719cc4a20f5b5ba227efb9a102861ec5ae)・[卓面と待ち表示の描画順](https://github.com/hiroshi-manabe/base-mahjong/commit/f62518b7f0fd6a49215f35439248534e3c27ada5)

<a name="turn-313"></a>

## 313　同じ端末を横にしても遠近表示にならない場合

**開発者**

> ところで、スマホのランドスケープでも必ずしもパースペクティブの表示になるわけではないよね。どういう条件かな。

**Codex の回答要旨**　当時は手牌欄などを確保した後の卓面の高さ、幅、縦横比で投影方法を選んでいた。iPhone SE（第3世代）相当の条件では、667 × 375 のときは遠近表示、ブラウザの操作欄が残る 502 × 375 のときは平行表示になった。

<details>
<summary>Codex の返信原文（英語）</summary>

Correct. **Landscape orientation and perspective projection are independent decisions.**

The game uses the dimensions of the remaining playing surface after reserving space for the toolbar, your hand and the device’s safe areas.

##### Perspective requirements

All dimensions are in CSS pixels.

| Playing surface height | Minimum width | Minimum width-to-height ratio |
|---|---:|---:|
| Below 250 | — | Always parallel |
| 250–324 | 550 | 2.0 |
| 325–409 | 680 | 2.0 |
| 410 or more | 800 | 1.7 |

The game then checks whether the projected layout can accommodate all four rivers, including 27 discards each, and the maximum meld configurations.

##### Actual measurements

I confirmed these results in both Chromium and WebKit.

| Game viewport | Playing surface | Projection |
|---|---|---|
| 502 × 375 | 502 × 237 | Parallel |
| 568 × 320 | 470 × 222 | Parallel |
| 640 × 360 | 542 × 263 | Parallel |
| 667 × 320 | 569 × 228 | Parallel |
| 667 × 375 | 569 × 276 | **Perspective** |
| 740 × 360 | 642 × 263 | **Perspective** |
| 844 × 390 | 746 × 289 | **Perspective** |
| 932 × 430 | 932 × 291 | **Perspective** |

The iPhone SE 3 is particularly interesting. A full 667 × 375 viewport supports perspective, while rotating a 375 × 502 browser viewport using the game's orientation button produces a 502 × 375 viewport, which uses parallel projection.

The current implementation therefore makes perspective somewhat dependent on browser controls and available screen space, even on the same device.

[Layout conditions](https://github.com/hiroshi-manabe/base-mahjong/blob/f62518b7f0fd6a49215f35439248534e3c27ada5/src/board.css#L725) · [Camera calculation](https://github.com/hiroshi-manabe/base-mahjong/blob/f62518b7f0fd6a49215f35439248534e3c27ada5/src/desktop-layout.js#L18)

No changes made.

</details>

**編集注**　表は変更前の条件。[316](#turn-316)で横画面の判定を変更した。

<a name="turn-314"></a>

## 314　502 × 375 の同じ局面を比べる

**開発者**

> なるほど。ランドスケープではできるだけパースペクティブにしたいな。例えば、SE 3の502×375でもパースペクティブにするとどうなるか、ちょっとモックを作ってみてくれるかな。

**Codex の回答要旨**　卓の高さを6 px増やすと、牌幅と操作ボタンの大きさを保ったまま遠近表示にできた。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は静止画を収録</summary>

The desktop perspective works surprisingly well at **502 × 375**. Reclaiming 6 px of vertical space preserves the existing tile widths and action-button size. I’d favor this layout for landscape mode.

</details>

**編集注**　当時の試作から、上家の立直後に残り13枚となった局面を抜き出した。

| 当時の平行表示 | 遠近表示の試作 |
|---|---|
| ![左右の手牌を画面端に沿わせた卓](images/landscape-se-parallel.webp) | ![左右の手牌と河が奥に向かって狭まる卓](images/landscape-se-perspective.webp) |

<a name="turn-315"></a>

## 315　横画面を選ぶ意図とゲーム側の責任

**開発者**

> そうだね。そもそも、意図と責任の範囲を考えたほうがいいんじゃないかな。横画面でやるというのは、パースペクティブモードでやりたいというユーザーの意図と捉えることにする。それで、パースペクティブでその比率で表示するところまでがゲーム側の責任で、牌が小さくて見にくいとかはユーザー側の責任ということにする。何しろ、ユーザーにはポートレートという選択肢があるわけだしね。今回は作業しないでいい。

**Codex の回答要旨**　縦では読みやすさと操作性を、横では遠近感を優先する。画面に収まり操作できることを確かめた上で、表示された牌の大きさが自分に合うかどうかは対局者が判断する方針を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think that’s a good design principle. **Orientation becomes a choice of playing experience.**

- **Portrait** prioritizes readability, accessibility, and comfortable touch interaction.
- **Landscape** prioritizes immersion and the desktop-style perspective, even when that means smaller tiles.

The game's responsibility in landscape mode would be to preserve the projection, proportions, and layout invariants. Tiles must remain visible, controls must work, and nothing should overlap unintentionally. The player decides whether the resulting tile size is comfortable.

This also simplifies the implementation considerably. We can remove most of the thresholds that switch landscape layouts back to parallel projection.

I would retain one exception for genuinely unusable viewport dimensions, but otherwise make perspective the default for every landscape layout.

</details>

<a name="turn-316"></a>

## 316　横画面では遠近表示を基本にする

**開発者**

> じゃあ、その方針で、横画面では原則としてパースペクティブ表示になるように実装して。今回の判断の理由も文書に残して、公開までお願い。

**Codex の回答要旨**　横画面では小型の端末にもデスクトップと同じ投影を使い、縦、正方形、遠近表示が収まらない場合には平行表示を残した。公開後にブラウザの端末エミュレーションで縦横の切り替えとタッチ操作を確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published. [Play Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/)

- **Landscape** now defaults to desktop-style perspective, including the iPhone SE 3’s 502 × 375 viewport.
- **Portrait** retains the flat layout for readability.
- Square screens and layouts that cannot safely accommodate perspective retain the flat fallback.

The [design guide](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/mahjong-game-design.md#スマートフォンの縦横表示と全画面) records the rationale.

##### iPhone SE 3 preview

![502 × 375 landscape preview](images/502x375-webkit.webp)

All 243 unit tests and cross-browser layout checks passed. I also verified rotation and touch controls on the published site using Chromium and WebKit emulation. Physical iPhone testing remains unverified.

[Commit 698c436](https://github.com/hiroshi-manabe/base-mahjong/commit/698c436) · [Successful deployment](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50851958881)

</details>

関連する変更　[小型の横画面を含めて遠近表示を適用](https://github.com/hiroshi-manabe/base-mahjong/commit/698c43624be341c0b0a5333bf0b0c08255482b01)

---

[← 前章](042-rare-cpu.md)　·　[会話の目次](README.md)　·　[次章 →](044-river-renderer.md)
