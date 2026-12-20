# 第34章　流局時の動きと牌背の光沢

2026年12月20日（日本時間）　·　[← 前章](033-reveal.md)　·　[会話の目次](README.md)　·　[次章 →](035-base-mahjong.md)

立てた牌の上面が回転開始時に消え、ノーテンで着地後に手牌が戻る現象を調べた。牌背の質感を比較する過程で、暗槓時に赤五が見える条件も確認した。

関連資料　[前回の実装](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/8464805d3aa5a2a7473471014495ba91b6e586a7)・[3Dモデルの使い方](../mahjong-game-design.md#疑似3dの基準となる3dモデル)・[牌背の調査](../research/desktop-perspective.md#牌背の質感)・[暗槓の赤五](../mahjong-game-design.md#暗槓の赤五の位置)

<a name="turn-227"></a>

## 227　位置の調整

**開発者**

> ところで、牌を倒す前後に位置を調整するというのは、具体的にどういう感じかな。SE 3とかで実際の動きを見せてくれるかな。

**編集注**　この項と次の項は返信原文を確認できなかった。

<a name="turn-228"></a>

## 228　最初の姿勢

**開発者**

> 最初はどっちも立ってる状態であるべきだよね。倒れてる状態が最初になってない？

<a name="turn-229"></a>

## 229　回転の両端

**開発者**

> じゃあ、そこを直して、アニメーションの最初のフレームは直前の状態と一致するというのも不変条件に加えておいて。最後のフレームも同様だよね。自分だけじゃなくて他家も確認して、もう一度プレビューをお願い。

**Codex の回答要旨**　演出の両端で通常表示と同じ牌を使い、四席で確認した。途中の動きには次項の問題が残った。

![回転前後と両端の比較](../design/reveal-endpoints.png)

<details>
<summary>Codex の返信原文（英語）</summary>

Fixed. Both tenpai and noten now start with the tiles standing upright, matching their position during play.

### Your hand — iPhone SE 3 preview

Tenpai and noten animation

### All four seats

- Normal speed
- Quarter speed with close-ups of each seat

### First and last frames

From left to right, immediately before, first frame, last frame, immediately after. The upper row shows noten and the lower row shows tenpai.

Endpoint comparison

I've added both invariants to the design guide and `AGENTS.md`, along with regression tests.

- The first frame must match the preceding state.
- The last frame must match the subsequent state.

Small clearance adjustments remain where necessary, before or after rotation.

All 96 unit tests passed, along with four-seat layout checks in Chromium, Firefox and WebKit. The preview uses WebKit with an emulated SE 3 viewport.

**Local preview only. Nothing has been published yet.**

</details>

<a name="turn-230"></a>

## 230　ノーテンの着地後

**開発者**

> なんかノーテンのほうが動きが大袈裟に見えるな。実際の3Dと比べたりして原因を調べて。

**Codex の回答要旨**　ノーテンで着地後に視点が40度変わり、手牌が約13 px 上に戻っていた。視点を固定する案は232で見直した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think your impression is correct. **The noten animation has substantially more movement than the original 3D reference.**

I synchronized the original 3D rendering and the latest SE 3 preview.

3D and pseudo-3D comparison

Top is the original 3D rendering. Bottom is the current pseudo-3D implementation. Noten is on the left and tenpai on the right.

### What causes the difference?

I found three contributing factors.

| Movement | Noten | Tenpai |
|---|---:|---:|
| Upward adjustment before rotation | 8.1 px | 3.7 px |
| Movement during rotation, start to finish | 12.1 px down | 4.0 px up |
| Upward adjustment after rotation | 13.1 px | 1.3 px |

These measurements are from the SE 3 portrait layout in CSS pixels.

The biggest problem is the **movement after landing**. The noten tiles move back upward by more than half their width.

There's also a camera problem. In the original 3D rendering, the camera remains stationary. In the pseudo-3D implementation, the simulated viewing angle changes as follows.

- **Tenpai:** 20° → 52°
- **Noten:** 20° → 12° → 52°

That final 40° change happens in just 105 milliseconds. Consequently, the face-down tiles appear to expand immediately after landing.

Finally, I found a smaller discontinuity between the penultimate and final frames. The endpoint tests we added don't catch that.

### My recommendation

I would revisit the animation using these principles.

- Keep the virtual camera stationary throughout the rotation.
- Minimize clearance adjustments, especially after landing.
- Avoid reversing the direction of movement immediately after landing.
- Check continuity between intermediate frames as well as the endpoints.
- Accept some difference between the standing and resting positions where space permits.

The original 3D animation looks more natural precisely because the tiles simply fall and stay where they land. I'd like to preserve that characteristic as much as possible.

No implementation changes yet.

</details>

<a name="turn-231"></a>

## 231　3Dの基準映像

**開発者**

> ここまでの経験から、疑似3Dでの実装時には、特にアニメーションでは、3Dをモデルにするというのを方針にしたほうがいいかもね。

**Codex の回答要旨**　接点と軌道を3Dで確認し、ブラウザ側と計算を共有する手順を提案した。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. I think this should become a general development policy for 月影麻雀.

### 3D as the reference for pseudo-3D

For effects involving physical movement, particularly animations, we should follow this workflow.

1. **Model the movement in 3D.** Establish the geometry, pivot, camera, lighting and timing.
2. **Verify that the 3D result looks natural.**
3. **Derive the pseudo-3D implementation from that model.** Share transformation calculations and generate sprites where practical.
4. **Compare both versions side by side**, including intermediate frames.
5. **Document deliberate deviations** required by screen constraints or readability.

This would apply to discards, drawing tiles, forming melds, adding a kan, revealing hands and winning animations.

One lesson from the current animation is that matching the starting and ending states is necessary but insufficient. **The entire trajectory needs to make physical sense.**

The browser can continue using lightweight pseudo-3D rendering. The 3D model would serve as a reference during development, without imposing additional runtime costs on players.

I'd also make this a permanent policy in `AGENTS.md` and the design guide.

</details>

<a name="turn-232"></a>

## 232　自分の手牌欄の視点

**開発者**

> じゃあ、それでお願い。で、もう一度プレビューお願い。

**Codex の回答要旨**　自分の手牌では回転中に仰角を変え、着地と同時に視点の変更を終えた。他家の視点は固定した。

<details>
<summary>Codex の返信原文（英語）</summary>

I've added the **3D-first development policy** to `AGENTS.md` and the design guide, and revised the reveal animation accordingly.

### 3D vs. pseudo-3D

The upper row is ray-traced 3D. The lower row is the actual browser rendering at the emulated SE 3 resolution.

3D comparison

### In-game preview

Updated hand animation

- Full table at normal speed
- All four seats at quarter speed

The player's noten animation now has **zero movement after landing**, compared with 13.1 px previously. The camera transition finishes during rotation, while the physical pivot remains fixed in 3D space.

The opponents retain their existing clearance adjustments.

All 98 unit tests passed, along with four-seat layout checks in Chromium, Firefox and WebKit.

Local preview only. Nothing has been published yet.

</details>

<a name="turn-233"></a>

## 233　牌背の色と質感

**開発者**

> いい感じだね。でも、公開はコストがかかるから、その前にやっておきたい別のことがある。牌の裏側の質感。表と同様に天鳳等をパクリにならない程度に参考にして、でも色は無難なやつにするという方針でやってみてくれるかな。

**Codex の回答要旨**　無地の竹色に緩い明暗差を付けた。次の比較画像の前案に相当する。

<details>
<summary>Codex の返信原文（英語）</summary>

I've implemented a new **satin bamboo finish** for the tile backs.

### Before and after

Left is the previous version. Right is the new version.

Tile back comparison

I used [Tenhou](https://cdn.tenhou.net/img/shot2f.jpg), [Mahjong Soul](https://www.4gamer.net/games/517/G051738/SS/005.jpg), and [Riichi City](https://www.4gamer.net/games/640/G064036/SS/002.jpg) as visual references.

- Muted, natural bamboo color.
- Soft reflections across the surface.
- More pronounced rounded edges.
- Consistent material across standing hands, concealed kans, face-down hands and animations.
- No decorative patterns.

### In-game previews

Desktop · iPad · iPhone SE 3

SE 3 before-and-after comparison

I've also updated the 3D reference renderer, documentation and regression tests. All 98 unit tests and the relevant visual tests passed across all three browser engines.

**Everything remains local, including the previous animation improvements.**

</details>

<a name="turn-234"></a>

## 234　光沢の比較

**開発者**

> ちょっと光沢を入れたい気がするな。多少天鳳に寄せて。案を出してみて。

**Codex の回答要旨**　反射をぼかす案、縁に細く入れる案、広く入れる案を比較し、細い反射のB案を勧めた。

![対面の立ち牌と暗槓の光沢](../design/back-gloss.png)

<details>
<summary>Codex の返信原文（英語）</summary>

I've prepared three options, keeping the same bamboo base color. I particularly referenced the narrow highlights visible in [this Tenhou gameplay example](https://hagurin-tenhou.seesaa.net/article/483139011.html).

### Desktop

Gloss comparison

### iPhone SE 3

Mobile gloss comparison

| Option | Finish |
|---|---|
| Previous | Satin, restrained reflection |
| A | Soft, subtle gloss |
| **B** | **Narrow, distinct reflection inspired by Tenhou** |
| C | Stronger gloss with a broader reflection |

**I'd recommend B.** It gives the tiles a polished resin appearance while retaining the understated bamboo color. C looks attractive in isolation, but might become distracting across an entire rack.

These are mockups only. The game remains unchanged.

</details>

<a name="turn-235"></a>

## 235　暗槓で赤五を伏せない条件

**開発者**

> ところで、案を見ていて思ったんだけど、暗槓時に赤牌は見える牌になっていることが保証されているかな。今回は公開しないでいい。

**Codex の回答要旨**　既存の処理で赤五を2枚目に移していた。赤五が各種1枚の設定で144通りを確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, it's already guaranteed.

The [meld processing code](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/src/engine/presentation.js#L24-L35) explicitly moves the red five into the second position of a concealed kan.

**🀫　赤五　五　🀫**

I verified all 144 combinations covering the three suits, four seats, four possible red-tile positions, and three display modes. All passed.

This assumes the current rule of one red five per suit. Supporting multiple red fives per suit would require extending the logic.

No changes or publication were necessary.

</details>

<a name="turn-236"></a>

## 236　条件の明文化と公開依頼

**開発者**

> じゃあ、コードはそのままでいいけど、書いてなかったら条件に加えておいて。で、光沢とかアニメーションとか含めて公開までお願い。

**編集注**　暗槓の処理は変更せず、[表示テスト](../../tests/meld-layout.mjs)に確認項目を追加した。光沢の指定はなかったため、234で提案したB案を選んだ。

---

[← 前章](033-reveal.md)　·　[会話の目次](README.md)　·　[次章 →](035-base-mahjong.md)
