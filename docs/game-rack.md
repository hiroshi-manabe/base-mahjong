# 自家の手牌欄と打牌の確定ボタン

レベル 1 の `game.json` で `table.rack` を指定する。手牌、操作、進行表示の行を先に確保できる。鳴き候補がないときも行の高さは変えない。牌の選択やリーチの確定には共通のボタンを使う。

## 縦で 3 行、横で 2 行にする例

```json
{
  "table": {
    "projection": "parallel",
    "assists": { "discard": "button" },
    "rack": {
      "actionGap": 12,
      "portrait": {
        "rows": [
          { "role": "actions", "height": 96 },
          { "role": "hand", "height": 72 },
          { "role": "status", "height": 143 }
        ],
        "padding": [0, 6, 0, 6],
        "gap": 0,
        "actionHeight": 60,
        "actionAlign": "end",
        "actionInset": 10,
        "confirmWidth": 104,
        "confirmHeight": 60,
        "confirmFont": 27,
        "badgeHeight": 78,
        "portraitSize": 70,
        "nameFont": 16,
        "headerInset": 26,
        "statusInset": 55,
        "statusFont": 14
      },
      "landscape": {
        "rows": [
          { "role": "bar", "height": 42 },
          { "role": "hand", "height": 84 }
        ],
        "padding": [3, 45, 18, 45],
        "gap": 14,
        "handLimit": 52,
        "actionHeight": 42,
        "actionInset": 18,
        "actionOffset": -25,
        "confirmWidth": 108,
        "confirmFont": 22
      }
    }
  }
}
```

`portrait`、`landscape` はゲーム表示領域の向きに従い、直下の共通設定を項目別に上書きする。配列は全体を置き換える。未指定の項目は共通表示を使用する。数値は表示倍率を掛ける前の整数の論理 px。

## 指定項目

| キー | 内容 |
| --- | --- |
| `rows` | 上から順に 2 行なら `bar` と `hand`、3 行なら `actions`、`status`、`hand` を各 1 回使う。順序は任意。各行の `height` は 24〜640。 |
| `padding`, `gap` | 外周の余白を上・右・下・左の順に各 0〜640、行と列の間隔を 0〜64 で指定する。 |
| `handLimit` | 自家の手牌 1 枚の幅の上限。12〜220。ツモ牌や間隔を含めて収まるように計算する。 |
| `actionHeight`, `actionGap` | 操作ボタンの最小高（24〜192）とボタン間の間隔（0〜64）。 |
| `actionAlign` | 操作列内のボタン位置。左から `start`、`center`、`end`。独立した操作行で使う。 |
| `actionInset`, `actionOffset` | 操作欄の右余白（0〜640）と上下の移動量（−320〜320、正で下）。2 行では同じ欄の向聴・待ち表示も移動する。行の予約高は変わらない。 |
| `confirmWidth`, `confirmHeight`, `confirmFont` | `table.assists.discard: "button"` の確定ボタンだけに適用する幅（32〜480）、高さ（24〜192）、文字サイズ（10〜68）。ボタンを傾けた場合の外形は幅・高さに含まない。 |
| `badgeHeight`, `portraitSize`, `nameFont` | 自家の名札の高さ（24〜256）、肖像の一辺（16〜240）、名前の文字サイズ（10〜48）。 |
| `headerInset`, `statusInset`, `statusFont` | 名札と進行表示、向聴・待ち表示の上余白（各 0〜300）と進行・向聴の文字サイズ（10〜48）。 |

`hand` は手牌と副露、`status` は自家の名札・進行表示・向聴や待ち、`actions` は選択肢を含む。これらのうち `status` と `actions` を横に並べる行が `bar`。行の合計と余白に加え、枠線にも場所が必要になる。操作を卓上に出す指定は手牌欄の外で働く。候補の退避先として手牌欄が使われる場合も操作が収まるように設計する。

## 自家のツモ牌の位置

表示中の枚数だけで手牌を中央揃えすると、ツモ切りのたびに残った牌が約半枚分右に移動し、次のツモで元に戻る。共通の手牌欄では、ツモ牌がない間も右端にツモ牌 1 枚とその間隔を確保する。行の順序や `handLimit` を変更しても、同じ画面寸法でツモの前後に他の牌の位置と大きさは変わらない。

槓を含む確定済みの面子が n 組なら、手元の牌が 13 − 3n 枚のときにこの空きを設ける。チー・ポン直後はツモ牌がなくても打牌前の 14 − 3n 枚が並ぶため、さらに 1 枚分の空きは加えない。

## 平行表示の卓側の余白

`table.projection` が `parallel` で山牌の実体を表示しない場合、[卓の配置](game-geometry.md)の `table.geometry` に `farRoom`（奥）、`nearRoom`（手前、各 4〜512）、`edgeGap`（中央の点数盤から河までの間隔、0〜128）と `rackSpan`（左右の手牌列に使う長さ、160〜4096）を指定できる。例えば上の縦画面で中央上にドラ欄を置く場合には `"geometry": {"portrait": {"farRoom":128,"nearRoom":4,"edgeGap":18,"rackSpan":514}}` を `table` に追加する。対面の手牌や槓の奥行きに必要な面積は確保する。指定した寸法で収まらなければ共通の配置に戻る。

## 確認方法

[入力検証](../tests/rack-presentation.test.js)と[再開・回転の実画面確認](../tests/game-rack.mjs)を行う。縦 506 × 900 で打牌候補を選び、横 900 × 506 に切り替えて縦に戻す。手牌の位置、確定ボタン、選んだ牌が維持されることを確認する。ツモ牌を選び直して確定し、次のツモまで残る 13 枚を 1 枚ずつ比較する。[副露後の配置](../tests/kan-layout.mjs)も確認する。作品ごとに長い名前、複数の鳴き候補、点数表示を開いた待ち一覧も試す。
