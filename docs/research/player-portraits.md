# 対局中と局終了時のキャラクター画像

## 調査目的

縦画面で上家と自分の名札が近接していた。中央の持ち点に肖像を加える案を評価するため、通常の打牌中にどこまで人物を描くか、鳴き・立直・和了で構図をどう変えるか、精算時に同じ対局者をどう示すかを調べた。名札の位置と自風の関係は[座席の調査](seat-identity.md)に記録した。

## 各製品の実装

### 名札に収める例

| 製品・資料 | 画像から確認したこと | 提供元の説明 |
| --- | --- | --- |
| 雀魂・日本語版、友人戦の四人南 | [公式ガイドの対局画面](https://mahjongsoul.com/startguide/assets/img_tutorial_01.png)では正方形の枠に髪と顔を大きく収め、下に名前を置く。左右の顔も手元から正立して見える。対面と下家の CPU は肖像も表示名も同じ。 | [ガイド14ページ](https://mahjongsoul.com/startguide/assets/jantama_startguide.pdf#page=14)によると、アイコンをタップするとプロフィールが開く。スタンプの選択は別の操作である。 |
| 麻雀格闘倶楽部Sp・アプリ Ver.3.0.0、四人打ち | [東二局の画面](https://eacache.s.konaminet.jp/game/mfc/mfcsp/p/howto/screenshot/v3_taikyoku_01.jpg)では、四席とも黒い縦長の名札の上部に顔、下部に名前と[通信速度の表示](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/taikyoku_kinou/index.html)がある。顔の傾きや表情は席によって異なり、全員の文字は手前から読める。 | [2023年9月7日の更新案内](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2023/0907/index.html)の画面例。[マイプチプロ](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/pp/my_pp/index.html)は演出や発声に使う設定で、[案内の例](https://eacache.s.konaminet.jp/game/mfc/mfcsp/p/howto/screenshot/pp_taikyoku_01.jpg)では、通知の横に頭身の低い全身像が出る。 |
| セガNET麻雀 MJ・四人打ち | [対局例](https://sega-mj.com/players/gameguide/manual/image/screenshot/78/04.jpg)では、河の間の四隅に、肩までの人物画と段位・名前を一体にした横長の札がある。札全体が各席を向き、対面の顔は上下逆になる。[モバイル版の縦横比較](https://pl.sega-mj.com/uploads/news/ed43a44e.jpg)でも四隅の対応は同じ。 | [2021年5月21日の Ver.5.6 の告知](https://pl.sega-mj.com/official_view/page?news_id=6310)は縦画面の例。[SPキャラの説明](https://sega-mj.com/players/gameguide/manual/item/character/)では枠・背景・表面を個別に装備できる。 |
| FINAL FANTASY XIV・ドマ式麻雀 | [公式ガイド③](https://jp.finalfantasyxiv.com/lodestone/playguide/contentsguide/goldsaucer/doman-mahjong/navigate/)の[詳細図](https://lds-img.finalfantasyxiv.com/h/j/D-QvXLQ_XmBcIGsiD5JCK12DVg.png)は横長の欄の右に顔を大きく置き、暗い左側に自風と点数を載せる。名前は上辺にある。4枚の図の並びは卓上の位置を示さない。 | [応援演出](https://jp.finalfantasyxiv.com/lodestone/playguide/contentsguide/goldsaucer/doman-mahjong/playing_with_character_voices/)では、自分の立直・ロン・ツモで、選んだ応援役が自分の画面にだけ出る。対局者の肖像とは役割が異なる。 |

### 対局の進行に伴う構図と表示の変化

- **麻雀ファイトガール・アーケード**　[2023年3月22日の4Gamer試遊記事の東一局](https://www.4gamer.net/games/660/G066032/20230320020/SS/033.jpg)では、相手3人が卓を囲み、自分の上半身は画面右の専用欄にある。[KONAMIの立直例](https://img.konami.com/amusement/corporate/ja/topics/20230809/img/05.jpg)では、右欄に正面を向いた姿を残し、中央に同じ髪飾りと衣装で腕を上げた別の絵を重ねる。顔が横帯の上にはみ出し、手前の手牌は暗くなる。[公式発表](https://www.konami.com/amusement/corporate/ja/topics/20230809/)は立直・和了用の演出を紹介している。[試遊記事本文](https://www.4gamer.net/games/660/G066032/20230320020/)によると鳴き、立直、和了点の大小で絵を替えられ、立直後の動作も変わる。対局中に簡易表示への切り替えが可能。2枚は別の対局例で、表示時間の資料にはしていない。
- **セガNET麻雀 MJ**　[ロンの例](https://sega-mj.com/players/gameguide/manual/image/screenshot/171/01.jpg)は手前左に大きな人物、中央に発声の文字を置く。人物画は手牌にもかかる。[公式説明](https://sega-mj.com/players/gameguide/manual/item/character/)では対象の進化型SPキャラのレベル3で鳴き・立直・和了の演出を利用できる。[アプリの更新履歴](https://pl.sega-mj.com/official_view/page?news_id=7057)に演出のオン・オフの記載がある。別製品の[MJ ARCADEの表示設定](https://www.sega-mj.com/arcade/howto/custom/display.html)では全員、自分だけ、全員オフを選べる。オフの席は代替キャラクターになる。
- **麻雀 雷神 -Rising- HD・iPad**　開発時に提供された東一局・東二局の打牌画面では、中央に四方の持ち点と自風があり、各家の顔は出ていない。別の点棒移動画面では、同じ四方向に肖像、名前、順位、持ち点、符号付きの増減が並ぶ。提供画像での観察に限る。[配布元のページ](https://apps.apple.com/jp/app/%E9%BA%BB%E9%9B%80-%E9%9B%B7%E7%A5%9E-rising-hd/id388624969)は製品名の確認用。
- **Maru-Jan**　[公式のアバター表示例](https://www.maru-jan.com/image/game/avatar/ss_01.png)は、中央の四方に戦績欄を置き、空いた角に胸から上の肖像を添える。卓の外周にある名前は各席を向くが、4枚の肖像はすべて正立する。牌が出ていない場面であり、打牌中の常設表示とは判断できない。[公式案内](https://www.maru-jan.com/game/avatar.html?footer=)によると、自分の画面では全席を麻雀六戦術の画像に置き換えられる。他の対局者には設定したアバターが見える。[企画アンケート](https://www.maru-jan.com/event/2026/avatar_enquete_result.html)は8,024件の回答と、表示を選びたいという意見を報告している。識別しやすさの試験ではない。
- **麻雀一番街**　[2025年11月27日付の英語版更新案内](https://www.mahjong-jp.com/news/detail/wR22iZVoXskXLVpm2UHxijsGkjWDngG4)では、期間限定の「March of Love」は持ち点が一定値を上回るか下回るとアバターの枠が変化する。対象はこの枠に限る。境界の点数、他家からの見え方は未確認。

## 比較と考察

### 名札と手牌の幅

手元の牌1枚の幅を基準にすると、画面の解像度が違ってもおおよその配分を比較できる。上記の公式画像を原寸で見て、対面の肖像の枠と手前の連続する手牌の幅を読み取った。雀魂では約49対44ピクセル（約1.1枚分、画像幅1,000）、麻雀格闘倶楽部Spでは約46対67ピクセル（約0.7枚分、画像幅1,138）だった。名札の文字や余白を含めていない。いずれも掲載された1例で、推奨寸法や端末上のタップ領域ではない。

ベース麻雀の名札の配置を変更する前に、[配置テスト](../../tests/table-layout.mjs)の上家が中をポンした東三局を使い、下家を新規対局と同じ「旅人」に変更した。Playwright の WebKit、iPad Pro 11 の設定、デバイスピクセル比2で表示領域を変更し、フォントの準備後に各名札内の画像と手牌1枚の外接矩形の幅を測った。単位は CSS ピクセル、四捨五入。左右は同寸。非表示は画像が占める幅が0の場合を指す。

| 表示領域 | 自分 | 上家・下家 | 対面 | 手元の牌1枚 | 鳴きの選択中と流局時に変わる箇所 |
| --- | ---: | ---: | ---: | ---: | --- |
| 1,440 × 900 | 44 | 115 | 84 | 80 | 肖像の幅は同じ |
| 1,021 × 820 | 44 | 82 | 65 | 66 | 同上 |
| 820 × 1,021 | 35 | 53 | 36 | 53 | 同上 |
| 390 × 844 | 20 | 39 | 20 | 25 | 選択中は自分、流局宣言時は対面の肖像が消える |
| 375 × 515 | 20 | 非表示 | 20 | 24 | 同上 |
| 844 × 390 | 33 | 非表示 | 22 | 34 | 流局宣言時は対面の肖像が消える |

選択中はロン・チー・見送りが並ぶ `call`、流局は上家と下家が手牌を公開し、4人の宣言が出た `draw` を使った。[操作候補の表示](../../src/decisions.css)で自分の名札全体が消える場合と、[対面の宣言](https://github.com/hiroshi-manabe/base-mahjong/blob/1fc429290009067ad4be7d1b64dfff5adca9d6f9/src/board.css)で肖像だけが消える場合があった。

中央にも円形の肖像を置く試作を同じ WebKit で卓全体の幅に合わせて表示した。820 × 1,021 では点数欄全体の幅が約189、左右の肖像の直径が約17、上下が約20で、名前を併記した。390 × 844 では幅約88、左右が約8、上下が約11で、名前を省略した。左右の画像の直径は点数欄全体の幅の9.2%、上下は順に10.8%、12%とした場合の値である。

変更前の[縦長の卓](https://github.com/hiroshi-manabe/base-mahjong/blob/1fc429290009067ad4be7d1b64dfff5adca9d6f9/docs/table-mobile.webp)では、外周の左右の肖像はすでに手牌の約1.6枚分あった。それでも上家と自分の名札は同じ隅に集まっていた。外周の肖像を拡大しても席との距離は縮まらず、中央に複製すれば名前を置く幅が減る。どちらが速く識別できるかは未測定。

### 同じ対局者を別の構図で示す方法

ベース麻雀では、[名札](../../src/table.js)と[点棒移動](../../src/win-show.js)に同じ正方形の画像を使い、[鳴き・立直](../../src/table-effects.js)と和了には[横長の別画像](../../src/duel-art.js)を使っている。[通常時](../table.webp)・[立直](../riichi.webp)・[和了](../win.webp)の表示例と、構図を比較するための素材を示す。以下の寸法は実際の画面上の寸法とは異なる。

| 新規対局の席 | 名札・精算 | 通常の演出用画像 | 小さな枠に残したい特徴 |
| --- | --- | --- | --- |
| 自分・紅狐 | <img src="../../public/art/player-1.webp" width="48" alt="紅狐の名札"> | <img src="../../src/art/duel-1-preview.webp" width="96" alt="紅狐の動作"> | 耳の先と白い頬。立直には[別の構図](../../src/art/fox-riichi-preview.webp)がある。 |
| 下家・旅人 | <img src="../../public/art/player-0.webp" width="48" alt="旅人の名札"> | <img src="../../src/art/duel-0-preview.webp" width="96" alt="旅人の動作"> | 笠の縁と顔の横向きの輪郭 |
| 対面・白鶴 | <img src="../../public/art/player-2.webp" width="48" alt="白鶴の名札"> | <img src="../../src/art/duel-2-preview.webp" width="96" alt="白鶴の動作"> | 長いくちばしと赤い頭頂 |
| 上家・夜梟 | <img src="../../public/art/player-3.webp" width="48" alt="夜梟の名札"> | <img src="../../src/art/duel-3-preview.webp" width="96" alt="夜梟の動作"> | 正面を向いた両目と左右の羽角 |

## ベース麻雀での採用方針

2026年12月20日追記。前節の寸法と4人の組み合わせは旧版「月影」の記録である。作品「ベース」では、名札に番号を正立させて大きく描いた。旧版の側面の肖像を反転する処理は番号に適用しない。デスクトップでは対面の名札を卓の上辺中央に置き、左右と同程度の大きさで顔を描く。名札に余裕があれば打ち方も添える。[対局画面](../base-play.webp)と[フリー対局の調査](free-play.md)を参照。

[名札と演出の肖像](../mahjong-game-design.md#名札と演出の肖像)の使い分けを維持する。対局中の肖像は外周の名札にまとめる。中央の点数欄に小さな肖像を重ねて表示する案は、名前を省略しても狭い画面で顔の特徴を残しにくいため採用しなかった。

左右の名札は、麻雀格闘倶楽部Spで見られるように各手牌列の外側に置く。[手牌列の上端に寄せる](seat-identity.md#ベース麻雀での採用方針)場合も、手前から読める向きを保つ。スマートフォンでは[吹き出し](character-dialogue.md)にも発言者の肖像を添える。鳴きでは発声者と鳴かれた牌、立直では宣言牌、和了では和了牌と得点を確認できる範囲で別ポーズを使う。他家の未宣言のテンパイや向聴数を表情に反映すると、伏せた手牌の情報が伝わる。

確認時は[名札の配置テスト](../../tests/seat-positions.mjs)に加え、鳴きの選択中と流局で手牌を開いたときに、宣言した席を名前と自風で照合する。旧保存局は紅狐と旅人の席が逆になるため、再開から精算まで名前と絵が一致するか確認する。同じ肖像を割り当てた2人の識別や画像を非表示にした場合の所要時間の比較は今後の検証項目とする。

## 参考資料・調査日

2026年12月13日に各項の画像、説明、記事および提供画像を参照し、ベース麻雀の寸法を測った。麻雀ファイトガールの立直例は2023年8月9日の告知。Maru-Janの[Android版更新履歴](https://www.maru-jan.com/android/versionlog.html)では2026年7月23日にアバターを追加し、9月16日に表示箇所を増やしている。掲載画像の版は不明。雷神の撮影日と版、ほかに記載のない資料の版・端末は未確認。他作品の現行版を実機で操作した結果や演出の時間測定は含まない。

[調査一覧](README.md)
