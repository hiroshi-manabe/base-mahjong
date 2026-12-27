# 卓上の操作配置

作品の `game.json` に `table.controlLayout` を指定すると、レベル 1 で卓上ボタンや鳴き・立直・和了の選択肢を配置できる。省略時は従来の操作欄を使う。設定で変わるのは表示と入口で、合法手、打牌の確定方法、保存や中断の処理は共通である。

## 設定例

横画面では右上からメニューと中断を開き、左辺で鳴き方、和了、ツモ切りと理牌を切り替える。縦画面では常設項目を減らし、残りは卓上メニューから開く。

```json
{
  "table": {
    "assists": { "autoTsumogiri": true, "manualSort": true, "safeTiles": true },
    "controlLayout": {
      "slots": {
        "topRight": ["menu", "suspend"],
        "left": {
          "buttons": ["noCalls", "autoWin", "autoTsumogiri", "manualSort"],
          "width": 76,
          "y": 34
        },
        "right": ["safeTiles", "readyTiles"],
        "menu": ["dora", "rules"]
      },
      "size": 44,
      "gap": 6,
      "inset": 8,
      "single": { "align": "stagger", "x": -64 },
      "multiple": "rack",
      "portrait": {
        "slots": { "topRight": ["menu"], "bottomLeft": ["noCalls", "autoWin"] },
        "single": "rack"
      }
    }
  }
}
```

## 常設操作とメニュー

`slots` がある向きではタイトルと操作欄の帯を外し、ボタンを卓の指定位置に重ねる。操作の隙間では卓を直接押せる。`single` や `multiple` だけを指定した場合は従来の帯と `table.controls` の設定を保つ。`portrait` は縦画面での上書きで、指定された項目だけを置換する。`portrait.slots` は位置の一覧を丸ごと置換する。

- `topLeft`、`top`、`topRight`、`bottomLeft`、`bottom`、`bottomRight` は既定で左から右、`left` と `right` は上から下に並ぶ。各位置にはボタン名の配列か、配列を `buttons` に置いたオブジェクトを指定する。後者は `axis` に `x` または `y` を指定して並びの方向を選べる。
- `menu` は卓上メニューに格納する項目の配列。捨て牌、対局記録、ルール、役、遊び方、環境設定、ドラ、拡大のうち、ここで挙げたものをメニュー上段で優先する。スイッチ類はメニュー内の専用欄にある。常設していてもメニューから使える。
- 同じボタン名を同じ向きで重複して指定できない。メニューを開く `menu` ボタンを常設しなかった場合は、右上の列の末尾に追加する。画面外に出る操作や、ほかの操作と重なるボタンは常設欄から外す。メニューを開くボタンが優先される。
- UI の数値は、[表示倍率を適用する前の論理画面](game-viewport.md)で測る。`size` は高さ 30～96 px、既定 44。`width` は幅 30～160 px、既定は高さと同じ。`gap` は 0～32 px、既定 4。`inset` は外縁からの余白 0～100 px、既定 8。すべて整数。各位置で高さ・幅・間隔を上書きでき、さらに `x` と `y` で右・下を正として基準点を移せる。固定解像度の縮小表示では、タップ領域の確保のためにボタンが指定値より大きくなることがある。
- `bottom` は基準領域の下端。既定の `rack` は自家手牌欄の上端、`table` は卓全体の下端。下端に常設する場合は手牌の操作領域とは別の余白を用意する。ボタン同士の衝突検出は、作品固有の画像や名札・牌との無干渉を保証しない。
- アイコンは既存の `ui.icons`、文字は `ui.labels` や `ui.buttons`、鳴きや和了の選択肢は `table.actionImages` に従う。画像を読み込めない場合も元の操作を残す。

| ボタン名 | 用途と条件 |
|---|---|
| `menu`、`settings`、`suspend` | 卓上メニュー、環境設定、中断。中断は共通の対局終了処理を通す。 |
| `rivers`、`rules`、`yaku`、`dora`、`journal`、`help` | 河、卓のルール、役一覧、ドラ確認、対局記録、遊び方。課題・特殊対局では `rivers` の位置に課題確認を置く。 |
| `mute`、`expand`、`orientation` | 消音、拡大、表示の向き。向きの変更は対応するタッチ環境で作品が向きを固定していない場合に限る。 |
| `labels` | 座席名札の確認。`table.layout.labels` が `hub` のときに用いる。 |
| `noCalls`、`autoWin` | 鳴き方の切替、自動和了。 |
| `manualSort`、`autoTsumogiri`、`tenpaiAuto`、`autoplay` | [手動理牌、自動ツモ切り、聴牌オート、代走](game-hand-controls.md)。各機能には `table.assists` に同名の許可が必要。 |
| `safeTiles`、`readyTiles` | 立直者の現物、打牌後の聴牌候補の印を独立に切り替える。現物には `table.assists.safeTiles` が必要。作品で聴牌候補の印を無効にしたときは `readyTiles` を表示しない。プレイヤーのヒント設定を尊重し、印を消しても待ちの詳細や音声読み上げ用の説明は残す。 |

## 選択肢の配置

`single` は見送りを除いた選択肢が 1 個の場合、`multiple` は複数の場合に用いる。並び順は引き続き `table.actionOrder` に従う。操作の配置によって鳴ける組み合わせや見送りを減らさない。

| 指定 | 配置 |
|---|---|
| `rack` または省略 | 共通の手牌欄に置く。 |
| `left`、`center`、`right` | 自家手牌欄の 8 px 上に左・中央・右寄せで置く。 |
| `stagger` | 右寄せの単独候補と見送りを上下にずらす。複数候補は右寄せにする。 |

文字列の代わりに `{"align":"right","x":-72,"y":-24}` のように相対移動量を与えられる。常設操作と重なるときは、近くの空いた位置に選択肢をまとめて移す。画面に収まらない場合、組み合わせを選ぶ場合、打牌確定が出る場合は通常の配置を使う。[待ち表示](game-wait-panel.md)が出入りしても操作の位置は維持する。

## 確認

[設定と配置計算](../tests/control-layout.test.js)は `node --test tests/control-layout.test.js`、[実際のボタン操作](../tests/game-controls.mjs)は `node tests/game-controls.mjs` で検査する。後者はブラウザから中断局を開き、常設ボタンとメニューの同期、縦横変更での候補の保持、卓布と手牌欄がつながる表示でもボタンに指定の高さと背景があることを確認する。667 × 375 の横画面では、`slots` の指定時に従来の右側の操作帯の余白が残らず、手牌欄が全幅を使えることも調べる。鳴き候補の単独・複数・組み合わせの描画には固定した表示用の局面を使う。
