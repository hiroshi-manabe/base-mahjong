# 場面別のBGMと発声・効果音

## 調査目的

月影麻雀の旧版では、立直後も通常の対局曲が続き、和了や流局で曲が止まった後は発声と効果音だけが残った。対局中の状態変化を音で伝える場面と、発声や役名を聞き取るために音を抑える場面を整理した。

## 各製品の実装

| 作品 | 対象と確認内容 |
| --- | --- |
| 雀魂 | 公式紹介映像では[通常時の曲](https://www.youtube.com/watch?v=un0WNEExzas&t=85s)と[立直時の曲](https://www.youtube.com/watch?v=un0WNEExzas&t=93s)を分けて紹介している。 |
| MJ Arcade | [公式BGM設定](https://www.sega-mj.com/arcade/howto/custom/bgm.html)では、曲の固定、通常時と立直時の切り替え、場風・親子・オーラスなどによる指定ができる。[演出設定](https://www.sega-mj.com/arcade/howto/custom/effect.html)を「シンプル」にすると和了ボタンの点灯音が鳴らなくなる。 |
| セガNET麻雀 MJ | [公式ガイド](https://sega-mj.com/players/gameguide/manual/item/bgm_item/)では対局中と立直中の曲を局別または一括で指定できる。[役姫](https://pl.sega-mj.com/help/v8/free/yakuhime_01)を獲得すると、和了後の役表示に合わせて対応する役名を読み上げる。 |
| 麻雀格闘倶楽部 | [KONAMIの対局BGM曲目表](https://p.eagate.573.jp/game/mfc/ac/event/soundtrack/2025/0605/index.html)では、オーラス、自家立直、他家立直に加え、追いかけ立直にも複数の曲を割り当てている。 |
| 麻雀ファイトガール | [稼働開始時の公式案内](https://www.konami.com/amusement/corporate/ja/topics/20230317/)では、キャラクターの好感度に応じてボイスやリーチソングを獲得できる。[ファミ通の試遊記事](https://www.famitsu.com/news/202303/30297105.html)には、立直後の曲を変更できるとの記載がある。 |
| 任天堂『麻雀』 | [Nintendo DREAM WEBの配信曲目表](https://www.ndw.jp/nintendo-music-list/#:~:text=プレイヤーのアガリ)では、ファミコン版のタイトル、対局開始、配牌、自分と相手の和了、流局、対局終了が別の曲として収録されている。 |

## 比較と考察

立直後のように複数の手番にわたる状態には、曲の切り替えが使える。宣言者や人数ごとに曲を変えると、短い間隔で立直が続いた場合に曲の冒頭を繰り返し聞くことになる。月影麻雀では最初の立直成立で一度だけ曲を変え、以降の宣言者は席ごとの声と立直棒で示す。

和了できる時点と和了を確定した時点には別の音を割り当てる。見送りが可能な段階で和了の音を鳴らすと、結果が確定したように聞こえる。和了後は短い曲で結果を区別し、発声中は曲の音量を下げる。曲目表からは、実際の再生時間や入力を待つ長さまでは判断できない。

## 月影麻雀での採用方針

「場面に合わせてBGMを変更」を有効にした場合の動作を示す。曲名と使用箇所は[音源の出典](../../third_party/music.md)に記載した。

| 場面 | 再生条件 |
| --- | --- |
| タイトル・着席 | 最初の操作後に「Shizima3」のピアノ版を再生する。着席後にタイトル曲の取得が完了しても再生しない。 |
| 通常の対局 | 「Oboro」または「Airport Lounge」を繰り返す。オーラスに入った時は「Oboro2」の短い一節を加える。打牌音にはコルク板に牌を打った録音3種を使い、牌が河に着く時に鳴らす。 |
| 立直 | [宣言牌への応答](riichi-presentation.md)を経て最初の立直が成立すると「Amenoshita3」の冒頭30秒を繰り返す。宣言牌でロンがあった場合は切り替えない。 |
| 和了・流局 | 手動でロン・ツモを選べる時に通知音を鳴らす。和了または流局で対局曲を止める。自分の和了に「Oboro2」、満貫以上に「Win2」の終止部、他家の和了と荒牌流局には「Shizima3」の別々の一節を使う。 |
| 最終順位 | 1位では「Win2」、それ以外では「Shizima3」の一節を1回再生する。 |

通信が不安定な環境では、曲の途中で読み込みが間に合わず再生が止まることがあった。選択した対局曲は全体の取得を待ってから配牌する。追加の場面別音源だけを取得できなかった場合は、対局曲を使って開始する。メニューを開いた時は再生を一時停止し、閉じた後に続きから再生する。

## 参考資料・調査日

- 2026年12月10〜11日　[打牌音の録音と合成曲の導入](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/bdbe0443882b480001eaf7dddb23cbbe9adc8200)、[既存曲への変更](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/c15082d60f4f1c701750aee95a0274438c6e62cf)、[選曲の見直しと配牌前の読み込み](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/a540bb1053a6a80a1c28201b4da8be21e5e79fab)の履歴。初期に採用したバッハの「アリア」は試聴時の評価を受けて「Airport Lounge」に変更した。
- 2026年12月13日　[場面別BGMの導入前](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/482a56b3803c4f8fe85d3cf5269fc22679f82b45/src/main.js#L67-L76)の調査記録から映像の再生位置と選曲の比較を復元した。上記の公式資料、試遊記事、配信曲目表を再確認し、MJの役名の読み上げについて[過去の比較](../table-presentation.md#配置の参考)を参照した。
- [再生条件](../../src/main.js)・[曲の切り替え](../../src/scene-music.js)・[発声と効果音](../../src/sound.js)・[音声の出典](../../third_party/audio.md)
- [音楽テスト](../../tests/music.mjs)では、通信を切った後の繰り返し再生と、追いかけ立直で曲が先頭に戻らないことを確認する。立直曲の一時停止と再開では、Web Audioの時刻を基準に再生位置の差が0.1秒未満かを調べる。[読み込みテスト](../../tests/loading.mjs)と[演出テスト](../../tests/presentation.mjs)では、取得失敗や発声の遅延を扱う。

[調査一覧](README.md)
