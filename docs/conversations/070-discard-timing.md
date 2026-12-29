# 第70章　打牌の軌道を16局面で比較し、牌をゆっくり運んで素早く落とす

2026年12月30日（日本時間）　·　[← 前章](069-tile-materials.md)　·　[会話の目次](README.md)　·　[次章 →](071-hand-actions.md)

曲線を描いて河へ向かう牌の動きが気になり、手牌から着地点までまっすぐ運ぶ方法を探った。すでに置いた牌を右に避けるか、上を通るか。四席の打牌を3Dで見比べて、着地点の真上で止まらずに落とすD案を選んだ。元の速さでは牌を目で追いにくかったため、運ぶ時間と落とす時間を分けて調整した。試作の動画と操作画面は未収録。寸法と時間は3Dの試作での値であり、対局画面での見え方はこの段階では未検証。

関連資料　[動作中の牌同士の干渉](../mahjong-game-design.md#動作中の牌同士の干渉)・[疑似3Dの基準となる3Dモデル](../mahjong-game-design.md#疑似3dの基準となる3dモデル)・[打牌中に手前の牌が隠れる問題](020-river-overflow.md#turn-143)・[手出しとツモ切りの出発点](063-discard-origin.md#turn-452)

<a name="turn-480"></a>

## 480　まっすぐ運び、ぶつかるときだけ右に避ける

**開発者**

> いい感じだね。そういえば、捨て牌時のアニメだけど、思ったよりよくない感じだった。曲線はあまりよくないようだ。もちろん、カクカクしたのもダメだ。というわけで、こういうのはどうかと思う。目的の位置までの直線移動をまず考える。ぶつからずにできるならそれでいい。ぶつかるなら、ぶつからなくなるまで右（手牌から見て）までその直線の方向をずらす。そして動かして、一回方向転換したらそのまま目的の位置まで行けるとこまで来たらそこで方向転換して目的の位置まで移動する。つまり、長い直線→短い直線という感じだ。どうかな。今回は作業しないでいい。

**Codex の回答要旨**

まずは手牌から河まで直線を引き、他の牌に当たる場合だけ打ち手の右へ向きをずらす。そこから先は着地点までまっすぐ進める、という位置に来たらすぐに向きを変える。折れ目の前後だけ滑らかにつなぎ、上下の動きは別に決める案を出した。

<details>
<summary>Codex の返信原文（英語）</summary>

I think this is a promising approach. The current Bézier-style trajectory may look too deliberately choreographed for an ordinary discard.

I'd suggest the following rules.

1. **Try a straight path** from the original tile position to its destination.
2. If obstructed, progressively rotate the initial direction toward the player's right.
3. Find the earliest point from which the tile can reach its destination without collision.
4. Follow the resulting two straight segments, with a short, smooth transition around the turning point.

The fourth step is important. I'd preserve the straight segments for most of the journey and round only the immediate vicinity of the corner. The tile would accelerate naturally at departure, slow slightly when changing direction, and decelerate before landing.

I'd handle vertical movement separately. The tile should lift only as much as necessary to clear its neighbours and other obstacles.

This would also introduce some natural variation. Unobstructed discards would travel directly, while more crowded positions would produce a **long straight movement followed by a short corrective movement**.

I particularly like that the trajectory would emerge from the physical arrangement of the tiles. That seems more appropriate for the realistic direction we've taken with the rendering.

I'd try this in a 3D preview first, comparing all four seats and several stages of a hand.

</details>

<a name="turn-481"></a>

## 481　四席の1・5・10・17打目を真上から見る

**開発者**

> じゃあ、その方針で、まずは3Dでプレビューをお願い。4人それぞれについて、序盤と終盤とか、いくつかの局面で見せて。

**Codex の回答要旨**

四席で各4局面を試した。河に牌がない1打目とツモ切りの10打目は直進し、5打目と暗槓のある17打目は一度向きを変えた。持ち上げ方は共通にし、約80万通りの姿勢で牌同士の干渉を調べた。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

**Open the interactive 3D preview**

3D discard animation preview

I prepared **16 scenarios**, covering all four seats.

| Discard | Situation | Trajectory |
|---|---|---|
| 1st | Empty river | Straight |
| 5th | Existing tiles obstruct the approach | One turn |
| 10th | Tsumogiri | Straight |
| 17th | Crowded third row with a concealed kan | One turn |

The interactive preview supports four camera angles, trajectory overlays, frame-by-frame inspection, and playback from normal to one-eighth speed.

I particularly recommend watching the **5th and 17th discards from directly above with 軌跡 enabled**. You can see how little deviation is needed to avoid collisions.

All 16 scenarios passed collision checks across approximately 800,000 sampled poses. The vertical lift profile is shared across scenarios for this experiment.

This is a local 3D preview. The production game remains unchanged.

</details>

<a name="turn-482"></a>

## 482　着地点の真上まで運び、牌1枚の厚みだけ下ろす

**開発者**

> もうひとつの選択肢があるな。疑似3Dがちゃんと動く前提だけど、河の目的の位置の牌ひとつ分上のところまで直線移動させて、そこから沈めるというの。これも試す価値があるんじゃないかな。今回は作業しないでいい。

**Codex の回答要旨**

右に避ける案をAとし、着地点の真上から垂直に下ろすB、横の移動を減速しながら下ろし始めるCを加えた。機械的な動きに見えにくいと考えてCを推した。疑似3Dでの見え方、特に対面での牌の重なりが課題に残った。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, I think this is well worth trying. It might actually be more natural than the current proposal.

The motion would consist of three phases:

1. **Lift** the tile clear of the standing hand while turning it face up.
2. **Carry** it directly toward its destination, keeping it above the existing discards.
3. **Lower** it vertically into place from approximately one tile thickness above the destination.

The important detail would be to overlap the deceleration of the horizontal movement with the beginning of the descent, while maintaining physical clearance. Otherwise, it might look like a mechanical crane.

This approach has several advantages:

- Every discard follows a predictable trajectory.
- Existing discards rarely require horizontal detours.
- The destination becomes apparent earlier.
- Perspective naturally conveys the final downward movement.

The main risk is that projected overlaps could look unnatural in pseudo-3D, particularly from the opposite seat.

I'd compare these three approaches using the same 16 scenarios:

- **A** — Straight movement with one corrective turn, as in the latest preview.
- **B** — Straight movement above the destination, followed by a vertical descent.
- **C** — The same as B, with a smoothly overlapping approach and descent.

My preference would tentatively be **C**. It also seems like the simplest approach to generalize across different table layouts.

</details>

<a name="turn-483"></a>

## 483　打牌時間を165 msにそろえ、A・B・Cを同時に再生する

**開発者**

> じゃあ、さっきと同じ16局面で、A・B・Cの3案を並べて比較できるようにしてみて。まずは3Dでお願い。

**Codex の回答要旨**

16局面の3案を同期させ、横から見た動きも並べた。Bでは着地点より16 mm上まで運んだ。BとCは手牌を越えるためにAより約2.5 mm高く持ち上げた。全48通りで約240万回の判定を行い、牌同士の衝突は見つからなかった。この段階ではCを推した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I’ve prepared the **synchronized 3D comparison across all 16 previous positions**, with four discard situations for each seat.

A, B and C synchronized 3D comparison

**Open the interactive comparison**

| Variant | Motion |
|---|---|
| **A** | Straight when possible, otherwise one smooth turn around obstacles. |
| **B** | Straight toward a point 16 mm above the destination, then vertically down. |
| **C** | Straight approach with the final descent beginning during deceleration. |

The viewer supports synchronized frame stepping, adjustable playback speed, overhead views and trajectory overlays. Each panel also includes a diagnostic side view.

All three take 165 ms. B and C lift approximately 2.5 mm higher than A to clear the hand.

**All 48 motions passed approximately 2.4 million sampled collision checks.**

My initial preference is **C**. It maintains the straightforward approach while making the landing feel less mechanical than B. The fifth and seventeenth discards are particularly useful for comparing them.

This is a local 3D preview only. The game remains unchanged.

</details>

<a name="turn-484"></a>

## 484　真上で一瞬も止めずに落とすD案

**開発者**

> 逆に、真上から速い速度で落とすのもありかもしれない。Bで、一瞬止めたりしないでやる感じ。それもやってみて。

**Codex の回答要旨**

BとDはどちらも最後の16 mmを垂直に落とす。着地点の真上に来たとき、Bは速度がゼロになる。Dはすでに下向きに毎秒0.825 mで動いており、Bの約半分の時間で着地した。着地に牌の重みを感じるという理由でDを推した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I’ve added **D — a fast vertical drop without hesitation**, using the same 16 scenes.

B and D synchronized 3D comparison

Interactive comparison of all four variants

| | B | D |
|---|---:|---:|
| Final vertical drop | 16 mm | 16 mm |
| Drop duration | 39.6 ms | 20.6 ms |
| Speed entering the drop | 0 m/s | 0.825 m/s |
| Total duration | 165 ms | 165 ms |

D feels more decisive to me. The tile lands with a satisfying sense of weight.

All 16 scenes passed the collision and motion continuity checks. The preview remains local.

</details>

<a name="turn-485"></a>

## 485　D案を等速で見ると速すぎる。半速ならどうか

**開発者**

> Dでいいと思う。ただ、改めて1倍で見るとだいぶ速いな。0.5倍でもいいぐらいかもしれない。

**Codex の回答要旨**

開発者はDの軌道を選んだが、165 msでは毎秒60コマの映像で約10コマしかない。全体の速さを元の3分の2や半分にした場合と、運ぶ間はゆっくり動かし、着地には元の速さを残す場合を比べた。後者なら牌を目で追いやすく、着地の勢いも残るため、全体で300 msの案を推した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

I think half speed is worth considering. At 165 ms, D finishes in just 10 frames at 60 fps.

I’ve compared four timings across the same 16 scenes.

D timing comparison

Open interactive comparison

| Speed | Total | Final drop |
|---|---:|---:|
| Original | 165 ms | 20.6 ms |
| ⅔× | 247.5 ms | 30.9 ms |
| ½× | 330 ms | 41.3 ms |
| **½× with fast landing** | **300 ms** | **20.6 ms** |

My preference is the **300 ms version**. It gives the eye time to follow the tile while preserving the decisive landing that makes D appealing.

The game itself remains unchanged.

</details>

編集注　採用した300 ms案は、最初の260.625 msを半速で進め、着地点の真上に来る279.375 msまでに元の速さに戻す。最後の16 mmは20.625 msで垂直に落とす。返信の表ではこの時間を20.6 msと記した。[打牌の軌道と時間配分](../mahjong-game-design.md#動作中の牌同士の干渉)も参照。

---

[← 前章](069-tile-materials.md)　·　[会話の目次](README.md)　·　[次章 →](071-hand-actions.md)
