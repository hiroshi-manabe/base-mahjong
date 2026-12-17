# 牌画と立体表示

## 調査目的

上家と下家の手牌を斜めに表示したとき、立てた牌と副露の厚みが一致せず、上家の牌の背が一部欠けて見えた。投影を変更した後も、1枚の牌の角に線が残り、対面の手牌では一部の牌間だけが広くなった。牌の絵柄、立体の形状、列への配置を分けて検証した。

追加調査では、卓に寝かせた河の牌と副露牌で、牌面の形と側面の見え方がどの程度一致するかを調べた。

## 各製品の実装

| 作品 | 参照した内容 |
| --- | --- |
| [麻雀 雷神 -Rising-](https://www.a-tm.co.jp/news/service-3666/) | 開発時に提供された対局画像では、左右の手牌の列が手前に向かって広がる。各牌の上面に加え、卓の中央側に色の付いた背面が見える。 |
| [セガNET麻雀 MJ](https://sega-mj.com/players/gameguide/manual/image/screenshot/110/03.jpg)・[雀魂](https://mahjongsoul.com/startguide/assets/img_tutorial_01.png) | 開発時の[公式画面の比較記録](../tiles-and-table.md#牌と副露)では、MJの副露と雀魂の手牌について、隣の牌との境界にできる影と1枚の牌の角の陰影を比較した。 |
| [Maru-Jan](https://www.maru-jan.com/game/game_challenge.html) | 制作元は牌の材質、透明度、光の反射と透過を計算し、各牌を手作業で仕上げると説明している。 |

画像から比較できるのは、牌の向きや重なり、輪郭と陰影である。各作品が実行時にどのように描画するかは、画像からは判定できない。

### 河と副露牌

以下は掲載画像の直接観察。各画像の撮影時の版は不明。

- **雀魂**。2024年5月23日の[大会東風戦の牌譜検討](https://note.com/okuohouko/n/ndd08e59ece4a)の[東一局15巡目](https://assets.st-note.com/production/uploads/images/141408817/picture_pc_7b5316407aa45d3da511547c2ba46e1a.png?width=1200)では、手前の河の三萬と右下の副露牌の下に、白い側面と赤い背が見える。手前にある副露の方がやや大きい。河の段の間では赤い部分がほぼ見えない。端末不明。
- **麻雀一番街**。4Gamer が2022年10月4日に掲載した[PC版の四人戦、東三局](https://www.4gamer.net/games/640/G064036/SS/002.jpg)では、右上の副露と右の河の手前側に白い側面と黄色い背がある。河の奥の列では隣の牌に接した部分に背が出ていない。
- **天鳳**。麻雀ウォッチの[2017年1月25日のスマートフォン版テストプレイ](https://mj-news.net/game-app/tenhou/2017012558251)の[横画面](https://s3-ap-northeast-1.amazonaws.com/img.mj-news.net/wp-content/uploads/2017/01/25203902/IMG_1093.png)では、手前の河の發と右下のポンの發を比較できる。どちらも下に灰色の側面があり、ポンの横向きの牌も側面は下を向く。
- **麻雀 雷神 -Rising- HD**。開発時に提供された東1局、残り0枚の対局画像では、左下の副露と河の外縁に陰影がある。河の内部では牌面が接している。撮影端末と版は不明。画像は非掲載。

## 比較と考察

### 卓に寝かせた牌の比較

確認した例では、河と副露で側面の向きや材質の表現が近い。遠近や表示倍率の差があり、同一の寸法、投影角、素材データかは判断できない。比較には、同じ向きで手前に別の牌がないものを選ぶ。列の内部で側面が隠れることと、側面自体を薄く描くことは区別する。

### 絵柄と彫り

月影麻雀では、[萬子・字牌、筒子、索子に別の素材を使った版](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/5c7784eb19173184bafae61d084a4c19f6ab7bb7/third_party/tiles.md)を経て、[FluffyStuff の Regular に統一した](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/94560c00699245933f14667898388affb8109aae/third_party/tiles.md)。その後、同じ版の「麻雀牌 SVG」で[絵柄のみ](https://github.com/hiroshi-manabe/mahjong-tiles/tree/089af3d0c21cf503088797cab74c694c8c32f8c5/faces)と[彫りあり](https://github.com/hiroshi-manabe/mahjong-tiles/tree/089af3d0c21cf503088797cab74c694c8c32f8c5/engraved)を比較した。彫りの有無は見た目の選択であり、識別率の優劣を示す測定結果はない。

### 投影と輪郭

左右の手牌と副露に[共通の視点を適用した](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/84e6c7d8ddeb5575fd5045a240b85ecf38740ff8)後も、天面と側面を別々に描くと継ぎ目に細い線が残った。[角の描画の比較](../design/rounded-comparison.png)では、左右それぞれの変更前後で、立てた牌の上面から背面にかけての境界と、副露の白い面から側面にかけての境界を確認できる。

### 牌間のばらつき

[対面の手牌の比較](../design/tile-spacing.png)では、変更前の左から5枚目と6枚目の間だけ隙間が広い。CSSで同じ間隔を指定しても、描画時に端数が丸められると局所的に隙間が広がる。列の全幅と各牌の座標を調べるだけでは検出しにくい。

## 月影麻雀での採用方針

[河と副露牌の投影](../mahjong-game-design.md#河と副露牌の投影)では、従来の側面の高さは短辺の7.5%（1～3.5 CSS px）だった。2026年12月15日に他家の副露と同じ24度の投影とし、手前の牌が奥の牌の側面を隠す配置を採用した。角度は月影麻雀の設定値である。縦横の牌、立直宣言牌、河の段の境目、19枚目以降の配置を確認した。その後の[デスクトップの比較](desktop-perspective.md)では、卓の奥行きに応じた見かけの寸法と、河同士の間隔を調べた。

- [現行の牌画](../../third_party/tiles.md)は彫りあり版とし、白は無地、赤五は点のないものを使う。[描画テスト](../../tests/tile-art.mjs)では全37種を手牌、河、表示牌、縮小表示の4サイズで検査する。絵柄の欠落と赤色の有無を自動判定し、六筒と八筒などの識別しやすさは実際の表示寸法で目視確認する。
- [立体の生成処理](../../scripts/render-tiles.mjs)で角を丸めた形状に連続した陰影を付け、置き方と視点ごとに画像を生成しておく。対局時は牌面に絵柄を重ねる。立直の横向きの牌でも、手前に見える厚みは画面の下側に保つ。
- [牌幅と間隔を整数の CSS ピクセルにそろえ](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/abc367c77923ffcf774ae2b2ecbf66e05f0d62aa)、余りを列の両端に配分する。[副露と牌の描画テスト](../../tests/meld-layout.mjs)では、絵柄のない白を使い、スクリーンショットを横方向に走査して境界の本数、幅、間隔を調べる。対面の隙間を再現する条件は 1,231 × 715 CSS ピクセル、デバイスピクセル比2である。

## 参考資料・調査日

- 2026年12月15日　上記の雀魂、麻雀一番街、天鳳の掲載画像と、提供された雷神の画像を比較した。

- 2026年12月10日〜13日　上記の牌画の変更履歴、[左右の牌の角の修正](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0e234edf5639b3df71d058d81092004a2d0c0052)、[手牌・河・副露への適用](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/071c1c0af59bbe284eba331093f971af3dfd3984)と月影麻雀の比較画像。
- 2026年12月13日　開発記録とテストの条件を照合し、Maru-Janの公式解説を追加した。雷神、MJ、雀魂の記述は開発時の画像と観察記録に基づく。

[調査一覧](README.md)
