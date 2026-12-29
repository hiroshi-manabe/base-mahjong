# 計器と席表示の設定

作品ごとに `game.json` の `table.display` を指定する。省略した項目は従来の表示を使う。得点、ドラ、本場、手番、順位の計算と操作対象の決定は共通側で行う。

## 設定例

横画面では対面の手牌の右、縦画面では計器の上にドラ表示牌を置く。既存の得点ボタンからは、どちらでも該当する席の河を確認できる。

```json
{
  "table": {
    "display": {
      "turn": "edge",
      "dealer": "pin",
      "portraits": "event",
      "counters": "hub",
      "doraBack": "tile",
      "ranks": true,
      "landscape": { "hub": [170, 80], "doraAt": "farRight" },
      "portrait": { "hub": [125, 92], "doraAt": "aboveHub" }
    },
    "geometry": { "portrait": { "aboveHub": 31, "sideInset": 0 } }
  }
}
```

共通の値を指定したあと、実際の描画領域の向きに対応する `portrait` または `landscape` の値で上書きする。席の指定 `badges` はまとめて置き換える。`badgeMeter` は共通設定に限る。単位は[基準画面](game-viewport.md)を端末に合わせて拡縮する前の CSS px。

## 計器と表示牌

| 設定 | 値と動作 |
|---|---|
| `hub` | 幅と高さを配列で指定する。幅 100〜540、高さ 44〜300。卓面の幅の 48%、高さの 40% がそれぞれ上限。周囲の河の計算にも使う。 |
| `hubProjection` | 既定の `screen` は従来の表示。`table` は遠近表示で[計器全体を卓面に投影する](#計器と名札の投影)。 |
| `hubFrame` | `default` は通常の枠。`recessed` は内側に陰影を付ける。 |
| `turn` | `seat` は手番の欄を強調する。`edge` はその方向の縁も点灯する。 |
| `winds` | `score` は得点と同じ欄。`corners` は座席方向の得点表示で風を四隅に移す。`layout.scores: "seat"` と高さ 124 以上の `layout.hub` を使用する。 |
| `dealer` | `wind` は風の表示。`pin` は現在の東家の側に「親」を加える。起家の印とは異なる。 |
| `dice` | 真なら装飾のサイコロを 2 個表示する。場・局・本場が同じなら出目も同じ。開門位置や対局の乱数には影響しない。局表示との余白は作品で確認する。 |
| `stickInset` | 立直棒を計器の外周から内側に移す距離。0〜18。 |
| `counters` | `dora` または `hub`。本場・供託の表示位置。計器内に表示するレイアウトもある。 |
| `remaining` | 真なら通常の表示牌欄に残り枚数を追加する。 |
| `doraBack` | 未開示の枠を `slot`（空き枠）または `tile`（作品の牌の裏面）で示す。表示牌を増やしても合計は 5 枠。 |
| `doraAt` | `rail` は通常の位置。`aboveHub` は平行表示で [geometry.aboveHub](game-geometry.md) を予約した場合に使う。`farRight` は四人卓で対面の予約領域の右を使う。移動時は表示牌と確認操作だけを置き、本場・供託は計器に表示する。寸法が足りない場合は通常の位置に戻す。 |

## 名札と操作領域

`portraits` の `always` は通常の名札を表示する。`event` は他家の立直・流局時の宣言等で、`turn` はそれに加えて手番でも表示する。平行表示で左右の名札の幅も返す場合は `event` と `geometry.sideInset: 0` を組み合わせる。

```json
{
  "badges": {
    "far": { "at": [801, 63], "size": [134, 60], "angle": 180, "fallback": [920, 36] },
    "left": { "at": [340, 112], "size": [134, 60], "angle": 90, "fallback": [164, 148] }
  }
}
```

- `self`、`right`、`far`、`left` は画面上の位置。三人打ちでは対面を使わない。`at` と `fallback` は操作欄を含む卓の左上から測った名札の中心、`size` は回転前の幅と高さ、`angle` は時計回りの角度（−180〜180 度）。
- 表示中の牌、計器、操作欄などに対して回転・投影後の外接矩形を確認する。指定位置に置けなければ第二候補、続いて標準配置を使う。操作欄を分散したために対面の名札の高さを取れない場合は左右の空きを探す。卓の端にも置けない場合、席の点数から河を開ける。作品が別に描く背景や一時的な演出領域は判定に含まれない。
- `badgeMeter` は `none`（既定）、`score`（持ち点）、`power`（能力残量）。`power` では能力を設定した席に残量・上限と目盛りを表示する。残量が 0 のときも空の目盛りを残し、能力を設定していない席では持ち点を使う。狭い名札では中央計器と重複する持ち点の表示を省き、能力残量は数値と棒を上下に並べる。1 目盛りが 2 CSS px 以下になると区切りを省く。
- [卓上操作の配置](game-control-layout.md)で常設操作を分散したとき、`notice` は拡張の通知、`formatBadge` は対局形式を置く矩形。左上 x、y、幅、高さの順で、他の常設操作や牌から離して指定する。`header`、`footer` はそれぞれ上端、下端に空ける高さ（0〜96）。操作の高さに合わせる。
- `safeMark` は `wind` または `triangle`。現物に三角を添えても、対象の立直者の風は残す。現物の判定範囲には影響しない。
- `rails` は遠近卓の左右の木枠。既定の `wood` と、木枠を描かない `off` を選べる。卓布、パネルの枠、牌の投影や位置は変わらない。平行表示ではどちらも描かない。
- `ranks` は局の精算前後の順位を表示する。標準の一覧では順位変化と名前を二行に分ける。`resultActions` の `nextFirst` は次に進む操作を先に置く。`default` は既定の順序。独自表示でも[精算値](game-results.md#公開データ)を使用する。

## 横画面に固定する例

`game.json` の抜粋。横 1280 × 720 で山を表示し、左右の枠は作品の背景に任せる。右上と左右下に[操作を配置](game-control-layout.md)する。左右の人物欄は横に長いので、`table.parts.css` に[名前を横書きにする指定](game-table-parts.md#横長の名札)を加える。

```json
{
  "table": {
    "orientation": "landscape", "resolution": { "landscape": [1280, 720] },
    "projection": "perspective", "wall": "tiles",
    "rendering": { "mode": "physical" }, "parts": "./table.parts.css",
    "display": {
      "rails": "off", "ranks": true, "badgeMeter": "score",
      "badges": {
        "left": { "at": [118, 294], "size": [174, 82] },
        "right": { "at": [1162, 294], "size": [174, 82] }
      }
    },
    "controlLayout": {
      "size": 52, "inset": 16, "gap": 6,
      "slots": {
        "topRight": { "buttons": ["mute", "menu"], "width": 58 },
        "bottomLeft": { "buttons": ["noCalls", "autoWin"], "width": 88 }
      }
    }
  }
}
```

位置は拡大縮小前の論理座標。着席直後と中断局の再開後に、名札の退避、名前の省略、操作の当たり判定、山と手牌の間隔を確認する。[卓上演出の通知項目](game-extension-api.md#卓上の常設領域)も参照。

## 計器と名札の投影

レベル 1 で中央計器には `hubProjection`、各席の名札には `badges` の各項目の `projection` を指定する。どちらも `screen`（既定）と `table` から選べる。平行表示ではどちらも従来の配置になる。次は横 1280 × 720 の遠近卓で、計器と左右の名札だけを卓面に載せる `table.display` の例。

```json
{
  "hub": [294, 220],
  "hubProjection": "table",
  "badgeMeter": "power",
  "badges": {
    "left":  { "at": [378, 171], "size": [96, 60], "angle":  90, "projection": "table" },
    "right": { "at": [951, 484], "size": [130, 70], "angle": -90, "projection": "table" }
  }
}
```

計器は確保済みの幅を中央の水平線上で保ち、高さも維持する。名札の `at` は画面上の中心、`size` は回転前の表示幅と高さを論理 px で指定する。遠近による傾きは卓のカメラから求めるので、`angle` には席の向きだけを指定する。投影後の四隅を囲む矩形の中心や寸法は指定値とずれることがある。肖像、名前、能力残量の目盛りと数字は名札と一緒に投影される。メニューなどの常設操作は画面上に残る。

退避先でもその位置から四隅を計算し直す。名札の短辺を水平にしたいときは左右に ±90 度を指定し、奥行き方向の傾きを加算しない。WebKit では計器の外枠と内枠を同じカメラから求めた台形で切り抜き、各席の点数は個別に傾ける。機種間で文字やサイコロの形に多少の差が出る。

## 動作確認

`node --test tests/game-display.test.js` で定義、回転・投影後の退避判定、同点時の順位を確認する。`node tests/game-display.mjs` は Chromium と WebKit で通知、裏面の画像、計器、名札、精算画面を検査する。名札では負の点数や 6 桁の持ち点が枠からはみ出していないか、残量に応じた長さで目盛りを塗れているかも調べる。[投影した四隅と操作領域](mahjong-game-design.md#計器と名札を卓面に載せる場合)は画面の向きの変更、局の再開、設定画面からの復帰後も確認する。
