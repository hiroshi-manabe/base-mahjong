# 鳴き・和了などのボタンを個別に配置する

[卓上の操作配置](game-control-layout.md) · [表示方向・論理寸法](game-viewport.md) · [配置のテスト](../tests/action-layout.test.js)

作品の `game.json` で `table.actionLayout` を指定する。レベル 1 で、ロンとツモだけを円形で大きく出したり、鳴きと見送りを別の位置に置いたりできる。エンジンが出した合法手をそのまま使い、入力処理や読み上げ用の名前を保持する。画像は `table.actionImages`、選択肢の順は `table.actionOrder` で別に決める。

## 設定例

横画面の論理寸法を 1640 × 1230 とし、河が伸びて和了のボタンを置けなくなったら、手牌側の候補に切り替える。複数の鳴きが同時に可能な場合は下端に一列で並べる。

```json
{
  "table": {
    "orientation": "landscape",
    "resolution": { "landscape": [1640, 1230] },
    "actionLayout": {
      "gap": 4,
      "buttons": {
        "win": {
          "shape": "circle",
          "places": [[820, 870, 190, 190], [820, 938, 190, 190], [820, 980, 116, 116]]
        },
        "call": { "places": [[1181, 801, 208, 98], [1124, 990, 208, 98]] },
        "pass": { "places": [[1346, 917, 196, 96], [1346, 989, 196, 96]] },
        "riichi": { "places": [[1358, 997, 184, 78]] }
      },
      "row": { "left": 295, "right": 1450, "y": 992, "width": 184, "height": 88, "gap": 14 }
    }
  }
}
```

## 指定方法

- 座標は卓の左上を原点とする論理 CSS px の整数で、範囲は 0〜4096。幅と高さは 32〜640。`resolution` を省略しても画面比率に応じた座標変換は行わない。
- `buttons` のキーは `ron`、`tsumo`、`riichi`、`nuki`、`kan`、`pon`、`chi`、`abort`、`pass`。一括指定の `win` はロンとツモ、`call` は北抜き・カン・ポン・チーが対象。個別指定を優先する。
- 各ボタンの `places` は優先順に並べた 1〜8 個の `[中心X, 中心Y, 幅, 高さ]`。`shape` は `round`（角丸、既定）、`rect`（長方形）、`circle`（幅と高さが同じ円）。円でも衝突は外接矩形で判定する。
- `gap` は他のボタンや障害物との間隔。0〜48、既定は 4。`row.gap` は一列に並べるボタン同士の間隔で、省略時は `gap` を使う。
- `row` には並べる範囲の左端と右端の X 座標、中心の Y 座標、各ボタンの希望幅と高さを指定する。`buttons` と `row` はそれぞれ省略できる。
- `portrait` は縦画面と正方形での上書き。`buttons`、`row`、`gap` のうち指定した項目を丸ごと置き換える。

## 空き領域と代替配置

選択肢の順に、卓内に収まり、牌・点数欄・名札・常設操作などと重ならない最初の候補を採る。先に選んだ位置も障害物に含める。全組み合わせを探索しないため、必ず個別に置きたいボタンを先にする。

一つでも置けなければ、`row` の空いている区間で右詰めにする。すでに和了の位置を決めていれば、まず残りだけを並べ、入らなければ全体を並べ直す。希望幅が取れない場合は幅を等分する。最小幅は 64 px（希望幅がそれ未満なら希望幅）、牌の組み合わせの選択時は 90 px。組み合わせ選択時の「戻る」も一緒に配置する。

`row` がない場合や一列にも置けない場合は、全選択肢を [controlLayout](game-control-layout.md) または通常の操作欄に戻す。待ちのプレビューを開く場合は、先にボタンを置き、その領域を避けて [待ちの表示](game-wait-panel.md) を配置する。操作中のボタンがプレビューの開閉で動くのを防ぐ。作品独自の装飾や画像の透明部分までは判定しない。河が短い局面と 27 枚に達した局面、槓が複数ある局面、ロンと鳴きが同時に可能な局面で、各ボタンの位置と押せる範囲を確認する。

## 局名・ポイント・雀士の表示

局名、持ち点やモードのポイント、席の表示切り替えも、表示用の JavaScript を追加せずに卓へ置ける。`table.actionLayout` とは独立して指定する。

```json
{
  "table": {
    "readouts": { "round": true, "credit": "points", "seats": true }
  }
}
```

| 項目 | 動作 |
| --- | --- |
| `round` | `true` で「東1局」などの局名を表示する。 |
| `credit` | `"score"` でプレイヤーの持ち点を表示する。`"points"` はモードが対局に渡した `match.data.points` が安全な整数ならその値を使う。0 も有効。通常対局や値がない場合は持ち点に戻る。表示だけで、ポイントの保存や精算は行わない。 |
| `seats` | `true` で各席の名札を「雀士」ボタンで開閉できる。閉じても名札の領域は保持する。再度の押下、Esc、残り枚数が 0 になった時に閉じる。流局時のテンパイ・ノーテンの表示は残す。 |

指定しなかった項目は追加しない。常設操作を自由に配置するときは、これらの表示用の場所も確保する。[`table.parts` のスタイルシート](game-table-parts.md)では局名に `roundReadout`、ポイントに `credit`、開閉ボタンに `peek` を使う。単位は `pt` または `点`。開閉ボタンを押した状態には `peek:pressed`、名札を開いた状態には `badge:revealed` を指定できる。

```css
roundReadout { position: absolute; top: 7px; left: 9px; }
credit { position: absolute; top: 9px; right: 0; }
credit::before { content: creditUnit(); margin-right: 5px; }
peek { position: absolute; top: 538px; right: 10px; }
peek:pressed { background: #534126; }
```

`node --test tests/action-layout.test.js tests/table-readouts.test.js` で設定値と代替配置を、`node tests/game-readouts.mjs` で通常対局の持ち点、名札の開閉、立直の入力と取り消しを確認する。
