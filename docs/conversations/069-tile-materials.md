# 第69章　Blenderで比べた牌の色と背の照り、和了牌を包む光

2026年12月29日（日本時間）　·　[← 前章](068-replay.md)　·　[会話の目次](README.md)　·　[次章 →](070-discard-timing.md)

同じ手牌をBlenderとブラウザで描き、牌の質感と和了牌の光を順に見直した。前半のA・B・Cは材質と照明の比較で、B2は牌の背に照りを戻した案。後半のA・Bは和了牌の周囲に光を描く方法の比較である。試作の静止画と比較画面は未収録。最後に、和了演出と結果画面で光を使い分けることにした。

関連資料　[牌の材質と照明](../mahjong-game-design.md#牌の材質と照明)・[牌の形と質感で評価が分かれたとき](029-tile-rendering.md#turn-193)・[五萬の輪郭と光のずれ](029-tile-rendering.md#turn-198)・[卓の視点を固定した比較](051-tile-lighting.md#turn-367)

<a name="turn-470"></a>

## 470　牌のリポジトリにある彫刻入りの3Dモデルをどう使うか

**開発者**

> ところで、牌のリポジトリは3Dとかもだいぶ強化したけど、こちらで生かせることはないかな。

**Codex の回答要旨**

牌の角や縁の形には、すでにベース麻雀の設計が取り入れられていた。今度はそのモデルを使い、牌の向きによって彫りの中の光がどう変わるかを調べる案を挙げた。37種の牌画の容量を描画方法別に比べ、まず同じ局面で現行版、Blenderの3D、疑似3Dの試作を見比べることを提案した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Yes. Having examined both repositories, I think there are several worthwhile opportunities. In particular, **the tile repository could become the authoritative 3D reference for Base Mahjong’s tile rendering.**

Interestingly, the two projects already share some design history. The [3D mesh generator](https://github.com/hiroshi-manabe/mahjong-tiles/blob/main/3d/src/mesh.py) explicitly uses Base Mahjong’s corner radii, shoulder profiles and backing proportions.

#### 1. Improve the appearance of tiles

The upstream repository now offers four different finishes.

| Finish | Potential use in Base Mahjong |
|---|---|
| Flat | Lightweight alternative for small tiles |
| Baked | Conventional gameplay |
| Normal map | Lighting that responds to tile orientation |
| Engraved | High-quality reference rendering and close-ups |

The most interesting improvement is how light interacts with the engraved markings. Currently, Base Mahjong composites the engraved artwork onto a separately shaded tile body. The highlights inside the engraving consequently remain largely fixed as the tile moves.

The new 3D models could improve this considerably, particularly during:

- Discard animations
- Hand reveals at exhaustive draws
- Angled opponent melds
- Winning-hand presentations

I also discovered that the upstream 3D artwork adjusts the placement of **三筒・六筒・七筒・八筒** to accommodate the rounded shoulders. Our current importer does not incorporate those adjustments.

#### 2. Use Blender to generate gameplay assets

The tile project's local, unpublished hand editor is particularly relevant. It already generates transparent WebP sprites from engraved Blender models.

Here are actual samples from that work.

| Standing 九筒 | Laid 六筒 | Laid 中 |
|---|---|---|
| Standing nine circles | Six circles | Red dragon |

I measured the following file sizes for the 37 conventional tile designs, including undotted red fives.

| Asset set | Total size |
|---|---:|
| Current Base Mahjong marking atlas | 1.16 MiB |
| Blender-rendered standing sprites | 0.68 MiB |
| Blender-rendered laid sprites, one orientation | 0.67 MiB |
| Normal-map GLBs | 18.01 MiB |
| Engraved GLBs | 63.19 MiB |

The sprite approach looks quite practical. We could generate assets specifically for our existing camera angles while retaining the current layout and animation engines.

The outstanding question is how well those assets retain their appearance when reduced to actual gameplay sizes.

#### 3. Improve backing colors and reflections

The [upstream scene renderer](https://github.com/hiroshi-manabe/mahjong-tiles/blob/main/site/scenes/renderer.js) has an interesting technique.

It renders the same scene with yellow and charcoal tile backs, then uses the difference to separate illumination from surface color. This allows the underlying color to change while preserving reflections.

Base Mahjong currently estimates this from the chroma of a single rendered image.

I would adopt the upstream technique for our generated tile sheets. It could be especially useful for dark blue, green and black backs, where maintaining convincing highlights is difficult.

#### 4. Use the new accessories

The [accessories collection](https://github.com/hiroshi-manabe/mahjong-tiles/tree/main/accessories) also has direct applications.

| Asset | Application |
|---|---|
| Scoring sticks | Riichi declarations, deposits, honba |
| Dice | Optional opening and dealing animations |
| Dealer marker | Level 1 table customization |
| Yakitori marker | Optional rules and custom games |
| Chips | Custom scoring systems |

These would also provide a consistent physical scale across the table.

#### 5. Integrate with the position editor

The tile project's hand editor and Base Mahjong's recently implemented replay and position editor have complementary capabilities.

Eventually, I would like to support:

- Importing a hand diagram into a practice position.
- Exporting a replay position as a polished hand diagram.
- Sharing an illustrated mahjong problem.
- Generating illustrations for strategy explanations and documentation.

That would give the two projects a useful relationship beyond sharing artwork.

#### My recommendation

I would proceed in this order.

1. **Generate a visual comparison using the upstream engraved GLBs.** Compare the current game, full Blender rendering and an improved pseudo-3D prototype in identical positions.
2. Improve the winning-hand presentation and player's hand first, where the increased detail should be most visible.
3. Extend the approach to opponent hands, melds, rivers and walls.
4. Improve backing recoloring and introduce the accessories.
5. Consider position-editor interoperability separately.

I would keep the current browser rendering architecture for now. The upstream models give us a much better way to produce and evaluate its output.

One important detail is that the automatic tile synchronization currently tracks only `engraved/`. **None of these 3D improvements are automatically incorporated into Base Mahjong.** If we adopt them, we should extend that mechanism to track the relevant 3D sources and generated assets as well.

I inspected the assets and rendering code, but haven't yet compared their appearance in identical gameplay scenes or measured runtime performance. No implementation changes were made.

</details>

<a name="turn-471"></a>

## 471　8,000点のツモ和了を3通りの描き方で比べる

**開発者**

> じゃあ、まずはその1をお願い。和了時とかも含めて、同じ局面で現行・Blenderでの3D・それをお手本にした疑似3Dの試作を並べて比較できるようにしてみて。今回はまだ公開しないでいい。

**Codex の回答要旨**

同じ手牌でツモ和了する局の3場面を選び、デスクトップとスマートフォンの静止画を並べた。和了手を大きく見せたときも疑似3Dで形をよく再現できたが、彫りの細部、反射、隣り合う牌の間の影には差が残った。動きと描画速度はまだ調べていない。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I’ve prepared the three-way comparison using the same hand throughout an 8,000-point tsumo win.

**Open the full-resolution comparison** · Winning hand comparison

The viewer includes desktop and smartphone versions of all three stages, with synchronized zoom and an adjustable comparison divider.

The pseudo-3D prototype gets remarkably close to Blender, particularly in the winning hand. The remaining differences are most noticeable in the engraved markings, reflections, and shadows between adjacent tiles.

I used the tile repository’s actual engraved models and reusable sprites. These are still-image studies. Animation quality and runtime performance remain untested.

Everything is local. The existing game and public release are unchanged.

</details>

<a name="turn-472"></a>

## 472　現行の牌面の色と側面の暗さを残せないか

**開発者**

> なるほど。ただ、原稿の表面・側面の色合いとかはリアル感を出すためにそうしたところもあるんだよね。そこを維持するためにモデルの材質をいじるとかはどうかな。今回は作業しないでいい。

**Codex の回答要旨**

開発者が現行の色合いを選んだ理由は、実物らしさにあった。牌を回しても面ごとの明暗が自然に変わるよう、材質とともに照明を調整する案を出した。ほかの用途でも使う牌のリポジトリには標準の材質を残し、ベース麻雀用に3案を作ることにした。

<details>
<summary>Codex の返信原文（英語）</summary>

I think that’s worth doing. The current rendering has some deliberate qualities that the new Blender reference has lost.

- **Tile faces** — slightly warm ivory, with restrained brightness.
- **Sidewalls** — noticeably darker than the faces, giving the tiles weight and thickness.
- **Bamboo backing** — subdued saturation and gloss.
- **Rounded edges** — highlights that distinguish the curved surfaces from the flat ones.

The new Blender rendering is cleaner, but it sometimes looks more like a product photograph under studio lighting than tiles on an actual mahjong table.

I’d suggest adjusting both the **material and the lighting**. In particular, the contrast between the face and sidewall should come primarily from the lighting environment, so it remains physically consistent when tiles rotate.

For the next comparison, I would prepare three Blender variants using the same geometry.

| Variant | Appearance |
|---|---|
| A | Current Blender reference |
| B | Color and contrast closely matched to the existing game |
| C | Intermediate, retaining more of the new resin’s gloss |

Once we choose one, we can use it as the reference for the pseudo-3D renderer.

I would keep these adjustments specific to Base Mahjong. The tile repository’s standard materials are useful for other applications with different lighting requirements.

</details>

<a name="turn-473"></a>

## 473　同じ形と視点で材質と照明を変えたA・B・C案

**開発者**

> じゃあ、お願い。

**Codex の回答要旨**

最初のBlender画像をA、現行の色と明暗に寄せたものをB、樹脂の明るさと光沢をより多く残した中間案をCとした。象牙色の牌面と暗い側面で重みが出るBを推した。自分の手牌の上端に見える竹色の帯は現行版より明るかった。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I’ve rendered all three Blender variants alongside the current game, using the same geometry and camera settings for A–C.

- **A — Studio** retains the previous Blender rendering.
- **B — Current-style** restores the warm ivory, darker sidewalls and subdued backing.
- **C — Intermediate** retains more of the polished resin’s brightness and gloss.

Full-resolution interactive comparison · Winning hand comparison

**My preference is B.** It preserves the impression of weight from the current game while benefiting from the improved geometry and engravings. The bamboo strip along the top of the player's standing hand remains somewhat brighter than the current version.

Everything is local. Neither the published game nor the upstream tile repository has been changed.

</details>

<a name="turn-474"></a>

## 474　スマートフォンの角度でも牌の背に照りを残す

**開発者**

> そうだね。Bでいいと思う。ただ、背面の照りがなくなってるな。まあ、見栄え重視でやったから現実的な設定で出るものかわからないけど。

**Codex の回答要旨**

Bで消えた照りを戻すため、卓面近くに反射板を置くB1と、材質の設定で反射光を強めるB2を比べた。B1はデスクトップの視点で効果が出たが、スマートフォンでより上から見ると反射がほぼ消えた。両方の視点で照りを残せるB2を推した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I’d keep **B’s ivory and sidewall colors**, and restore the sheen on the bamboo backs.

I tested two approaches in Blender.

- **B1** uses a physical reflector near the felt. It produces a convincing reflection on desktop, but the effect almost disappears at the steeper phone angle.
- **B2** deliberately enhances the reflected light in the material, preserving the sheen across viewing angles.

**I recommend B2.** The original sheen is physically plausible under suitable lighting, but reproducing it consistently benefits from some artistic control.

Full-resolution comparison with synchronized zoom

This remains a local Blender study. The game itself is unchanged.

</details>

<a name="turn-475"></a>

## 475　B2を手本に対局中、和了演出の終点、結果画面を描く

**開発者**

> いい感じだね。じゃあ、B2をお手本にして、疑似3Dでどこまで再現できるかやってみて。和了時とかも含めて、また同じ局面で現行・Blenderでの3D・疑似3Dの試作を並べて比較できるようにして。今回はまだ公開しないでいい。

**Codex の回答要旨**

デスクトップとスマートフォンで同じ局面を再び3通りに描いた。疑似3Dでも牌面の暖色、縁の丸み、側面の暗さ、背の照りがB2に近づいた。彫りの細部と牌の間の陰影には差が残った。和了演出は最後の姿勢を静止画で比較した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

The B2-based pseudo-3D prototype is ready. I compared the same hand across desktop and mobile, including normal play, the winning animation’s final pose, and the results screen.

Open the full-resolution comparison · Winning hand comparison

The prototype reproduces B2’s warm ivory, rounded edges, darker sidewalls, and bamboo-back sheen quite closely. The remaining differences are most apparent in the engraved details and shading between adjacent tiles.

This is a static rendering study. Animation and runtime performance remain untested. The game remains unchanged, and nothing has been published.

</details>

<a name="turn-476"></a>

## 476　普通の牌に出る白い縁と和了牌の光を分けて調べる

**開発者**

> いい感じだね。ただ、周りのヘイローみたいなのは改善の余地があると思う。

**Codex の回答要旨**

通常の牌で透過処理に起因する白い縁を取り除いた。和了牌では隣の牌と接する場所で光が途切れたため、投影した輪郭に沿わせる2案を比較した。この時点では和了演出にB、結果画面にAを推した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I found two issues with the halo and addressed both in the prototype.

- **Ordinary tiles** had an unintended pale fringe caused by incorrect transparency handling. I removed it.
- **The winning tile** had an uneven glow that broke where it met another tile. I tried two alternatives that follow its projected outline.

I prefer **B for the winning animation and A for the results screen**.

Full-resolution highlight comparison · Revised three-way rendering comparison

Both passed the desktop and mobile image checks. Nothing has been published.

</details>

<a name="turn-477"></a>

## 477　現行の和了牌のほうが光が柔らかい

**開発者**

> 現行のほうがもっと柔らかくないかな。

**Codex の回答要旨**

現行版はぼかした影を二つ重ね、広い範囲に光を拡散させていた。試作Bは輪郭に明るさが集中して線のように見える。輪郭の位置を保ち、光の広がりを現行版に近づける方針に変えた。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Yes, the current version is noticeably softer.

**Current game (left) vs. prototype B (right)**

Current and prototype B winning tile glow

The current game combines two blurred shadows, producing a broad, diffuse glow. B concentrates more brightness along the contour, making it resemble a luminous outline.

I'd retain the prototype's accurate geometry while bringing the glow much closer to the current version.

</details>

<a name="turn-478"></a>

## 478　輪郭から離れるにつれて光を緩やかに弱める

**開発者**

> じゃあ、お願い。

**Codex の回答要旨**

B2の形状と材質を保ち、和了牌の光の減り方を変えた。デスクトップとスマートフォンで現行版、修正前のB、修正版を比べた。牌面を変えずに、輪郭から離れたときの明るさの変化を現行版に近づけた。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I’ve restored the current game’s softer, more diffuse glow while retaining B2’s geometry and material finish.

**Current game → Previous B → Revised prototype**

Desktop glow comparison

**Mobile**

Mobile glow comparison

The revised glow fades much more gradually and leaves the tile surfaces untouched. Its measured brightness falloff is considerably closer to the current game on both devices.

Open the interactive full-resolution comparison

This remains a local preview. Nothing has been published.

</details>

<a name="turn-479"></a>

## 479　和了演出には修正版の光、結果画面にはAを選ぶ

**開発者**

> いい感じだね。じゃあ、和了時は今回のやつで、結果画面はAにして、B2をお手本にした疑似3Dを本家に実装して。公開までお願い。

編集注　ここでいう「今回のやつ」は[478](#turn-478)で光を柔らかくした試作。「A」は[476](#turn-476)の和了牌の光を指す。

**Codex の回答要旨**

ベースと月影にB2を手本にした牌を適用し、和了演出では光を柔らかく広げ、結果画面では細い金色の線で和了牌を囲んだ。背の細い照りはBlenderの見本よりわずかに柔らかくなった。公開した両作品をChromiumとWebKitで確認した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented and published in both [Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/?game=base) and [Tsukikage](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage).

- **Tiles** — B2-inspired pseudo-3D materials, rounded edges, ivory faces and glossy bamboo backs.
- **Winning animation** — the latest soft, diffuse glow.
- **Result screen** — option A’s fine gold outline, adjusted for WebKit compatibility.

Winning animation · Result screen

The narrow reflection on the bamboo backs remains slightly softer than Blender’s reference.

All 796 unit tests and seven CI jobs passed. Both live games were verified in Chromium and WebKit.

[Release commit](https://github.com/hiroshi-manabe/base-mahjong/commit/af4cf7f48defcb54a62ede4c364ec40ed9fa97db) · [Deployment](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/52539004244)

</details>

---

[← 前章](068-replay.md)　·　[会話の目次](README.md)　·　[次章 →](070-discard-timing.md)
