# 第30章　山牌を描かない卓での他家の手牌と河の距離

2026年12月18日（日本時間）　·　[← 前章](029-tile-rendering.md)　·　[会話の目次](README.md)　·　[次章 →](031-table-rails.md)

[前章の試作](029-tile-rendering.md#turn-199)を公開した後、他家の手牌が河から離れすぎて見えるという指摘があった。山牌を描かない月影麻雀で、手牌と河の間にどれだけ卓布を残すか。東三局の同じ局面で、手牌を内側に寄せた場合と、さらに卓を見る角度を変えた場合を比べた。

関連資料　[比較時点の公開版](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/3235a250138997315e87d155da979952f8a09b6a)・[以前の視点の比較](026-desktop-perspective.md#turn-167)・[他作品の手牌と河の向き・寸法](../research/desktop-perspective.md#手牌と河の向き寸法)・[デスクトップの遠近感と河の間隔](../mahjong-game-design.md#デスクトップの遠近感と河の間隔)　·　[参照作品の記号と編集方針](../research/games.md)

<a name="turn-200"></a>

## 200　新しい描き方を他家の手牌にも使っているか

**開発者**

> 他家の手牌、新しいやつになってる？

**Codex の回答要旨**　公開版の三家の手牌には新しい画像を使っていた。対面の立てた牌は従来の高さと24度の傾きを保ち、41度に変えたのは副露と倒した手牌だった。左右の手牌も3Dの試作より傾きが緩かった。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. I verified the [live game](https://hiroshi-manabe.github.io/base-mahjong/) at desktop, iPad and iPhone sizes. All three opponents’ concealed tiles use the new artwork.

However, the geometry is only partly updated.

- **Opposite player:** The standing tiles retain their previous height and 24° angle. The new 41° angle applies only to melds and revealed hands.
- **Left and right players:** The material and visible backing have changed, but the rack perspective remains gentler than in the full 3D reference.

So if they still look similar to the previous version, that may explain why.

</details>

<a name="turn-201"></a>

## 201　山牌のない卓で他家の手牌が後ろに見える

**開発者**

> そこはまた調整したほうがいいかもしれない。あと、ゲームAを参考にしたからかどうかわからないけど、他家の手牌が不自然に後ろにある気がする。というのは、ゲームAは山牌があるけど、うちでは山牌は置かない選択をしているからね。角度についても、もう少しゆるくしたバージョンも、まずはモックで作ってみてくれるかな。3Dを一度経由したうえで。あと、今後こういう調整は増えるかもしれないから、3Dから疑似3Dへの忠実な移行をサポートするプログラム等があってもいいかもしれない。まあ、実装は君に任せるんだけど。今回は作業しないでいい。

**Codex の回答要旨**　山牌を描かない卓では他家と河の間に余白が残る。手牌の位置と視点を変えた4案を同じ局面で比較し、共通の設定から3Dと疑似3Dの画像を作って差を測れるようにする案を出した。

<details>
<summary>Codex の返信原文（英語）　·　参照情報を匿名化</summary>

I think the missing wall is an important observation. Game A’s opponent positions make sense because the wall occupies the space between their hands and the rivers. In our game, that space can feel unnecessarily empty.

For the next mockup, I’d compare four configurations:

| Version | Opponent position | Perspective |
|---|---|---|
| A | Current | Current |
| B | Closer to the rivers | Current |
| C | Closer to the rivers | Gentler |
| D | Closer still | Nearly overhead |

I’d render each in true 3D first, including standing hands, melds and rivers, using the same game situation.

I also think it’s worth developing a **reusable 3D-to-pseudo-3D conversion tool**. Ideally, it would generate the tile artwork, projection parameters and placement coordinates from a shared scene definition, then automatically compare the resulting browser screenshots against the 3D reference.

That would make future adjustments much more systematic and reduce the discrepancies we’ve encountered between prototypes and implementation.

My preliminary preference is **C**, but I’d reserve judgment until we see the comparisons.

No work done this time.

</details>

<a name="turn-202"></a>

## 202　手牌の位置と視点を変えた4案を3Dと疑似3Dで比べる

**開発者**

> じゃあ、その方針でお願い。4案を同じ局面で、3Dとそれをお手本にした疑似3Dを並べて比較できるようにしてみて。今後の調整にも使えるようにしておいて。

**Codex の回答要旨**　4案のそれぞれについて3Dの画像と疑似3Dの画像を同じ位置で拡大できるようにした。手牌を河に近づけても竹色の背が見えるC案を勧めた。

<details>
<summary>Codex の返信原文（日本語）　·　一部資料は未収録</summary>

同じ局面で4案を作りました。左が3Dレンダリング、右がそれをお手本にした疑似3Dです。

**原寸比較画面を開く**

こちらでは連動拡大・移動や、実際の公開版との比較もできます。A案は現行の配置を3Dで再構成したものです。

個人的には **C案** が好みです。山牌のない卓として自然な距離感になり、竹色の裏面や牌の立体感も十分残っています。

今後の調整用に、カメラや牌の位置を設定すると3Dと疑似3Dの両方を生成し、輪郭や色の差を測定する仕組みも作りました。今回の他家の牌の輪郭一致率は98.8〜99.7%です。

- 調整パラメーター
- 再生成・検証方法

今回はモックまでで、公開版には変更を加えていません。

</details>

*編集注　[前章と同じ東三局、残り16枚の卓](../design/tiles-desktop.webp)を1,440 × 900 CSS px、撮影倍率2倍で比較した。AとBはカメラの設定が同じでも、左右の手牌を中央に寄せると、画面上で列の傾きが小さくなる。CとDではカメラの傾きも緩めた。下表は試作時の値。*

| 案 | カメラの傾き（真上から） | 左右の手牌の傾き（画面の鉛直線から） | 対面の手牌と河の3段目の間隔 |
| --- | ---: | ---: | ---: |
| A　当時の配置に近い案 | 36.3° | 12.1° | 59 CSS px |
| B　手牌を内側へ | 36.3° | 10.1° | 20 CSS px |
| C　緩い遠近感 | 26° | 6.2° | 20 CSS px |
| D　真上に近い視点 | 15° | 2.2° | 12 CSS px |

*編集注　返信中の一致率は、席ごとに手牌と副露牌の領域を画像から抽出し、3Dと疑似3Dで重なる面積を、いずれかに牌がある面積で割った値。4案の各3席で測った範囲で、影や色の違いは含まない。*

<a name="turn-203"></a>

## 203　デスクトップ版にC案を採用する

**開発者**

> いい感じだね。じゃあ、C案でデスクトップ版に実装してみて。公開までお願い。返事は英語で。

*編集注　実装中に[204](#turn-204)と[205](#turn-205)で横長の画面について補足があり、公開後の返信を205に収録した。*

<a name="turn-204"></a>

## 204　横長の画面で左右の手牌と河の間隔を保つ

**開発者**

> あと、画面の幅がいくら広くても、上家と下家の手牌を河からあんまり離さないようにしてね。対面とのバランスが悪くなるから。

*編集注　[205](#turn-205)の返信には横長の画面での確認結果と画像がある。*

<a name="turn-205"></a>

## 205　ディスプレイの幅と卓の幅を区別する

**開発者**

> すごく横幅が広いディスプレイで麻雀ゲームをプレイする人も、すごく横幅が広いテーブルでプレイするキャラクターたちを見たいわけじゃないからね。ここの区別は注意するべきところだと思う。

**Codex の回答要旨**　[203](#turn-203)で選んだC案をデスクトップ版に採用し、左右の手牌の傾きを約6.2度にした。1人27枚の捨て牌と複数の槓の場所を残し、画面幅を5,120画素まで広げても左右の手牌が河から離れないことを公開版で確認した。

<details>
<summary>Codex の返信原文（英語）</summary>

**Option C is implemented and live.** [Play Mahjong](https://hiroshi-manabe.github.io/base-mahjong/)

- Gentler perspective, with side hands tilted approximately 6.2°.
- Opponent hands positioned closer to their rivers, allowing room for 27 discards and multiple kans.
- Ultrawide displays keep the table centered, with additional space outside the playing area.
- Mobile layouts remain unchanged.

[Desktop screenshot](../design/desktop-c.webp) · [Ultrawide screenshot](images/turn-205-2.webp)

All automated tests passed. I verified the public game at widths up to 5120 pixels and confirmed that widening the display no longer moves the side hands farther away.

The design decisions and reusable 3D comparison tools are also published on [GitHub](https://github.com/hiroshi-manabe/tsukikage-mahjong).

</details>

*編集注　[C案を適用した版](https://github.com/hiroshi-manabe/base-mahjong/commit/8f121fa55e3bc7aa085569833d8ff0067f08a363)で、[比較用ツール](../../scripts/rack-study/README.md)と同じ東三局を本体で表示した例を下に示す。本体では、1人27枚の捨て牌と複数の槓を置けるように手牌の位置を調整する。*

![C案を適用したデスクトップ版の東三局。上家のチー、対面のポンとチー、下家の大明槓](../design/desktop-c.webp)

---

[← 前章](029-tile-rendering.md)　·　[会話の目次](README.md)　·　[次章 →](031-table-rails.md)
