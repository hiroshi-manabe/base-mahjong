# 打牌候補と待ち表示の設定

作品の `game.json` の `table.waitPanel` で、打牌候補の印、打牌後の待ち、現在の待ち、残り枚数、点数、表示位置を指定する。四人打ちと三人打ちで指定方法は共通。設定は表示に限り、聴牌の判定、リーチできる牌、打牌の確定方法、フリテンの判定には影響しない。ベースと月影は既定の表示を使う。

## レベル 1 で情報を選ぶ

| 項目 | 既定値 | 内容 |
| --- | --- | --- |
| `when` | `"always"` | `"always"` は通常の打牌選択から有効。`"riichi"` はリーチを選んで宣言牌を指定するときと立直後だけ有効。`"off"` は下記の印と待ち表示を停止する。 |
| `markers` | `true` | 切ると聴牌する手牌に印を付ける。 |
| `preview` | `true` | 候補にカーソルやキーボードフォーカスを合わせたとき、選択したとき、即打牌設定で長押ししたときに、打牌後の待ちを表示する。 |
| `current` | `true` | 聴牌後の手牌欄に現在の待ちを並べ、詳細を開けるようにする。 |
| `remaining` | `true` | 自分に見えていない枚数と合計、残り 0 枚の区別。非表示でも待ちの種類は変わらない。 |
| `scores` | `true` | ロン・ツモの点数表示を許可する。`false` ならプレイヤーが以前に表示を選んでいても表示せず、点数の設定項目も出さない。 |
| `defaultScores` | `true` | プレイヤーが点数表示をまだ設定していない場合の初期値。 |

印と詳細は独立している。印だけを残すには `{"preview":false,"current":false}`、宣言牌の選択中だけ待ちを出すには `{"when":"riichi","current":false}`、点数だけを伏せるには `{"scores":false}` とする。プレイヤーがヒントをオフにすれば、作品が許可したものも表示されない。ヒント全体の設定は向聴数や現物の印にも作用する。作品側の `when:"off"` はこれらやフリテンの警告、流局時の開示には作用しない。[操作欄](game-control-layout.md)の `readyTiles` は候補の印だけを切り替える。

## レベル 1 で位置を選ぶ

次の例は初回に枚数までを表示し、プレイヤーが希望すれば点数を追加できる。

```json
{
  "table": {
    "waitPanel": {
      "defaultScores": false,
      "anchors": ["discard", "center"],
      "compact": true,
      "gap": 6,
      "avoid": ["portraits", "hub", "dora", "rivers", "opponents"],
      "portrait": { "anchors": ["center"], "gap": 3 }
    }
  }
}
```

| 項目 | 値と動作 |
| --- | --- |
| `anchors` | 候補位置を優先順に並べる。既定は `["discard", "center"]`。`discard` は打牌候補の中心、`center` は卓の中央、`left` と `right` は卓の左右端に合わせる。 |
| `compact` | 既定は `false`。`true` は待ち牌や文字と余白を小さくする。表示する情報は同じ。 |
| `gap` | 手牌欄、卓の左右端、避ける要素から取る余白。卓内の CSS ピクセルで 0〜48 の整数。既定は 5。 |
| `avoid` | 重なりを抑える対象。既定は全項目。`portraits` は自分を含む各家の人物表示、`hub` は中央の点数表示、`dora` はドラ表示、`rivers` は河、`opponents` は他家の手牌・副露と抜き北。空配列も指定できる。 |
| `landscape` / `portrait` | 卓の幅が高さを上回る場合と、それ以外の場合の設定。配置に関する上の4項目を個別に上書きできる。情報の範囲は画面の向きで変えられない。配列は指定した内容に置き換わる。 |

表示の下端を手牌欄の上に置き、横方向の候補を順に試す。同一牌が複数あるときも、操作した牌の位置を使う。すでに聴牌していて手牌欄から待ちを開くなど、打牌候補がないときは `discard` を飛ばす。候補がなくなれば卓の中央を使う。

全候補がふさがっていれば、障害物の左右に接する位置も調べる。手牌欄の牌、選択肢、卓の操作ボタンを避けられる候補の中から、`avoid` との重なり面積の合計が最も小さい位置を選ぶ。このため、選択した牌の真上に必ず表示されるわけではない。同じ高さで操作部を避けられなければその上も試す。どこにも収まらなければ標準の配置に戻る。待ち表示の出入りによって打牌や立直の操作位置は変えない。

## レベル 2 で内容を差し替える

`extensions` に次の項目を一つ登録する。作品のモジュールには、プレイヤーが現在開いた表示のデータだけを渡す。レベル 1 とプレイヤーの設定で詳細が無効なときは呼び出さない。

```json
{ "id": "my-waits", "apiVersion": 1, "target": "table.waitPreview", "mode": "replace", "module": "./waits.js" }
```

```js
// waits.js
export default function ({ layer, data, tileName, renderDefault }) {
  const label = document.createElement('strong');
  label.textContent = data.discard ? tileName(data.discard) + ' を切る場合' : '現在の待ち';
  layer.append(label);
  if (data.scores) {
    layer.append(renderDefault());
    return;
  }
  for (const wait of data.waits) {
    const row = document.createElement('div');
    const count = wait.remaining == null ? '' : '　残り ' + wait.remaining + ' 枚';
    row.textContent = tileName(wait.tile) + count +
      (data.furiten ? '　フリテン' : wait.ronYaku ? '' : '　通常ロン役なし');
    layer.append(row);
  }
}
```

- `data.discard` は選んだ牌のコード。現在の待ちでは `null`。`dealer` は自分が親か、`declaring` は宣言を仮定した計算か、`riichi` は通常手 0、立直 1、ダブル立直 2。`furiten` はこの選択でのフリテン。
- `data.waits` は `{tile, remaining?, ronYaku}` の配列。赤五と通常の五をまとめる。`ronYaku` は通常ロンの役の有無で、フリテンは別に判定する。
- 点数を表示する場合だけ `data.scores` に `{tile, remaining?, ron, tsumo, payments}` を渡す。赤五は別行になることがある。`ron` と `tsumo` は点数、役なしは `null`。フリテン時の `ron` も `null`。`payments` はツモの各自の支払額（同額なら1要素、別額なら子・親の順）。通常の内訳を表示できない場合は `null`。枚数を無効にすると両配列から `remaining` を省く。
- データは配列を含めて読み取り専用。手牌全体、別の打牌候補、表示対象でない立直前後の点数は渡さない。作品のコードを隔離する仕組みではない。
- 共通側が位置、選択、長押し、読み上げを受け持つ。差し替え部分は入力を受け付けない。`layer.append(renderDefault())` で共通表示を組み込める。読み込み中、空の戻り、例外、起動時間超過では共通表示が残る。対象変更、非表示、手牌の再描画、対局終了で `signal` が中断される。古い描画は後から完了しても挿入されない。

## 検証

作品の確認時は立直宣言牌の選択中にツモ牌や端の牌を指定し、取消ボタンと人物表示の位置を確認する。点数を表示した多面待ちでも試す。配置の判定は [wait-panel.test.js](../tests/wait-panel.test.js)、実際の手牌へのフォーカスと操作部の位置は [game-controls.mjs](../tests/game-controls.mjs) で検証する。
