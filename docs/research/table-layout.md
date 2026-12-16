# 卓の配置と表示領域

## 調査目的

縦画面で手牌を拡大した際、他家の捨て牌や副露を識別しにくくなった。また、上家と下家の持ち点が自分の手牌の近くにあり、どの席の点数か分かりにくかった。四席の位置関係を保ちながら、終盤まで河に使える領域を確保する方法を比較した。

## 各製品の実装

| 作品 | 対象と確認内容 |
| --- | --- |
| [麻雀 雷神 -Rising- HD](https://apps.apple.com/jp/app/id388624969) | 開発時に提供された対局画像では、四席の持ち点と残り枚数を中央に集め、その周囲に各席の河を配置していた。局名、本場、供託、ドラ表示牌は左端にまとまっていた。 |
| [Maru-Jan](https://www.maru-jan.com/mobile/) | モバイル版の紹介では、従来版に対し手牌を約1.26倍、捨て牌を約1.3倍にしたと説明している。倍率は提供元の公表値で、画面からの実測値ではない。 |
| [麻雀格闘倶楽部Sp](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2023/0907/index.html) | 2023年9月の案内では、対局中の設定から卓上の牌の大きさを2種類から選択できる。 |
| [セガNET麻雀 MJ](https://sega-mj.com/players/gameguide/manual/system/replay/) | リプレイで牌山の表示を切り替えられる。対局中の[ドラ表示](https://sega-mj.com/players/gameguide/manual/operation/assist/)は、手牌・副露・河で見えているドラを黄色で示す。 |
| [ドマ式麻雀](https://jp.finalfantasyxiv.com/lodestone/topics/detail/064c7ea5033f95701d333f0d1bcf189ba13d9c0e/) | パッチ5.4で、ドラそのものを表示する方式と、次の牌がドラになる表示牌を示す方式を選択可能にした。 |

## 比較と考察

月影麻雀の[2段表示](../design/mobile-two-rows.webp)、[1列への変更直後](../design/mobile-one-row.webp)、[持ち点の集約後](../table-mobile.webp)は、いずれも 390 × 844 CSS ピクセルで局面は異なる。2段にすると手牌は大きくなるが、段をまたぐ並びを確認しにくい。1列に戻しても、河の外側に空きが残った。手牌の段数と河に割り当てる面積は別々に調整する必要があった。

点数は一度[左右の表示を上げた](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0fc11818d1934c75e9bec42826e22fbd4050dfe3)後、[中央に集約した](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/e01a526fdc0824d84817c6fcf48e29a70c674feb)。集約すると四席の点差を比較しやすいが、中央の表示幅を広げるほど左右の河の領域が狭くなる。確認には序盤の画面に加え、横向きの立直宣言牌と副露がある終盤の画面を使う。

## 月影麻雀での採用方針

- 画面寸法に応じて[配置を計算する](../../src/river-layout.js)。iPadの縦画面で左右の河だけが小さくなったため、[四席の寸法を統一した](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/0f81c919ff55504365c820510cb15dde83d24391)。その後、横長画面で13枚目が2段目の右に続いたため、[各席に6枚ずつ3段を確保してから寸法を最大化する](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/8300c94fbea2edbe314b8e93b9ed3a56a912902e)方式に変更した。
- [19〜27枚目の配置](../mahjong-game-design.md#牌の寸法と各段の開始位置)では、同じ段の右に続けるか、先頭をそろえて段を送る。別の区画が必要なときも捨てた人の右側に取る。375 × 502 CSS px の[試作の打牌順](../conversations/images/river-se-rightward-order.webp)では、自家と対面は4段目を9枚に延ばし、上家と下家は右側に3枚ずつ3段を設けた。これは月影麻雀の配置試験に基づく判断で、他作品の19枚目以降の置き方は確認していない。
- 山の描画を省き、中央に残りツモ枚数を表示する。左上にはドラ表示牌を並べ、選択すると実際のドラとの対応を確認できる。同じ表示牌が2枚ある場合も、それぞれ1行として扱う。[槓ドラの表示例](../kan-dora.webp)と[暗槓4回のテスト](../../tests/kan-dora.mjs)で確認できる。
- [卓の配置テスト](../../tests/table-layout.mjs)では、375 × 515 の短い縦画面で上家の副露と名札の重なりを確認する。四席の寸法比較では牌の外形と絵柄の表示領域を個別に測り、横向きの牌は縦横を入れ替える。[河の安定性テスト](../../tests/river-stability.mjs)では、同じ画面寸法で打牌を進め、既存の牌の座標と寸法を比較する。

## 参考資料・調査日

- 2026年12月10日〜12日　[対局卓の旧版での実測](../table-presentation.md#牌の大きさ)、[山とドラの比較](../tiles-and-table.md#山とドラ)、上記の変更履歴。雷神の観察は提供画像の範囲に限り、端末やバージョンによる差は未確認。
- 2026年12月13日　開発記録を整理し、Maru-Jan、麻雀格闘倶楽部Sp、MJの公式説明を再確認。ドラ表示方式の比較にドマ式麻雀の公式パッチノートを追加した。
- 2026年12月16日　[月影麻雀で左右の河が逆向きに伸びた例](../conversations/025-kan-and-rivers.md#turn-157)と、各席から見て右に続ける条件を追記した。

[調査一覧](README.md)
