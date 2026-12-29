# タイトルから対局終了までの画面遷移

[作品の定義](game-customization.md) · [画面の部品](game-screens.md) · [卓上の演出](game-phases.md) · [精算](game-results.md) · [比較調査と映像内の時刻](research/game-transitions.md)

レベル1では、共通の対局進行に対して、画面を覆う時間と見せ方、初回の座席紹介、各局の配牌、役読みや流局の時間を指定する。レベル2では、その中の一部にだけ描画を追加できる。新しいルールや通信待ちを定義する機能は含まない。

## 設定例

`game.json` に次のように書く。長い場合は `"transitions": "./transitions.json"` として、中の三項目を作品内のファイルに分ける。[碧岸](../tests/games/slate/transitions.json)は卓に局名を出して各家に順に配る例、[雷閃](../tests/games/voltage/transitions.json)は人物を横に並べて局名を帯に出す例。

```json
{
  "screens": { "title": { "template": "classic", "quick": "single" } },
  "transitions": {
    "routes": {
      "setup": { "outMs": 550, "inMs": 250, "color": "#071921" },
      "start": { "outMs": 280, "inMs": 200, "motion": "wipe" },
      "advance": { "outMs": 240 },
      "next": { "inMs": 250 }
    },
    "opening": {
      "seats": "compass", "seatsMs": 1450, "continueButton": true,
      "round": "badge", "roundMs": 1080, "dealMs": 1720, "order": "turns"
    },
    "timing": { "yakuMs": 700, "winTotalMs": 800, "drawSeatMs": 650 }
  }
}
```

各項目は独立に省略できる。`opening` 自体を省略すると従来の開局演出を使う。初回からすぐ打てる構成には[タイトルの直接開始](game-screens.md#タイトルからすぐ打つ)を置き、`"opening": { "roundMs": 0 }` とする。読み込みと対局開始の準備はどの構成でも必要。

## 画面の出入り

`routes` の各項目に、表で指定できる時間を一つ以上、0～1500 ms の整数で書く。`outMs` は前画面を覆う時間、`inMs` は新しい画面が見えるまでの時間。0と省略時はその部分を飛ばす。

| 項目 | 指定できる時間 | 適用する場面 |
| --- | --- | --- |
| `title` | inMs | 起動して最初のタイトルを出す |
| `setup` | outMs、inMs | タイトルから対局準備へ |
| `start` | outMs、inMs | 新規着席。タイトルからの直接開始も含む |
| `resume` | outMs、inMs | 中断局の再開 |
| `menu` | inMs | 設定や卓上メニュー等を開く。同じダイアログ内の更新は対象外 |
| `win`、`draw` | inMs | 和了・流局の結果を自動で開く |
| `advance` | outMs | 精算後の「次へ」。次の局か最終順位かは対局処理が決める |
| `next` | inMs | 次局の卓を出す。連荘も含む |
| `final` | inMs | 最終順位を自動で開く |
| `back` | outMs、inMs | タイトルへ戻る |
| `reselect` | outMs、inMs | 対局終了後に対局準備へ戻る |

各項目で `motion` に `fade`（既定）、`wipe`、`split` を選べる。`color` は6桁の色指定、`image` は `./` で始まる作品内の画像。ダイアログではダイアログの上に描画する。前画面の消去中は二重入力を止める。次の画面では入力で覆いが消える。作品指定の開局、役読み、流局の宣言は、覆いを取り除いてから計時する。最初の役が短い場合も出現中に読み飛ばさない。新規着席と再開では、入る側と出る側の両方に時間を指定した場合、覆いを閉じてから次の描画ができるまでそのまま維持する。処理が速い場合に、空の卓と準備中の表示が両者の間に一瞬現れるのを防ぐ。次局や中断も含めて、閉じたまま待つ時間は最長450 ms。時間を超えれば読み込み状況や再試行操作を見せる。

タイトル内のページ移動は [画像とボタンごとの出現](game-screens.md#複数のメニューを経由する)で調整する。ページごとの出現時間は配牌や局の進行を止めない。

### 作品のモードに入るときと対局を中断するとき

専用モードのモジュールを待つ間は、共通ヘッダーの下に「読み込み中…」を表示する。表示は作品に渡す領域の外に置き、作品の描画や読み込み失敗時の再試行ボタンと重ねない。

中断時は、直前の操作を反映した保存が終わるまで作品の卓と開いているメニューを維持し、追加入力を止める。先に卓の描画を解除すると、保存待ちの間だけ共通の卓が見える。保存に失敗した場合も、再試行の背後に元の卓を残す。[モードの検査](../tests/game-modes.mjs)ではモジュールの読み込みと対局処理の中断を意図的に遅らせ、複数の描画フレームと保存の再試行を確認する。

## 初回と各局の区別

`opening` の時間はそれぞれ0～4000 ms の整数。0の区間には拡張も呼ばない。

1. `seatsMs`（既定0）だけ初回に対局者と風、点数を表示する。`seats` は `compass`（既定、座席順）または `lineup`（東南西北順）。`color` と `image` で紹介の背景を指定できる。`continueButton: true` で紹介だけを切り上げる「対局へ」を出す。押さなくても指定時間で進む。
2. `roundMs`（既定1100）の間に局名を表示する。`round` は `badge`（既定、中央の札）、`banner`（帯）、`table`（卓の表示を利用）。`table.wall: "tiles"` の作品では `buildWall: true` で山を8回に分けて見せられる。`buildWall: "parallel"` では四辺を同時に1幢ずつ、17段階で表示する。三人打ちは空き位置を飛ばして計54幢とする。いずれも配牌前の表示で、山の順序や取り出し位置を変えない。省略時と `false` では積む過程を表示しない。局名の時間と配牌の時間を両方確保する。
3. `dealMs`（既定0）を指定すると4、8、12、13枚と手牌が増える。`order` は `together`（既定、四家一斉の4回）または `turns`（親から順に16回）。山と手牌の表示枚数を合わせる。配牌が確定した後の位置で順次表示し、理牌前の牌順は生成しない。親の第一ツモはこの後の通常の対局処理に含まれる。

「スキップ」は開局の残り全体を省く。中断局を再開するときは新しい配牌を見せない。簡易演出・動きを減らす設定では作品独自の遷移を省き、共通の短縮処理を使う。精算中の表示時間は [timing の一覧](game-results.md#役読みと流局の表示時間)を参照。音声を途中で切るための上限としては使わない。

## レベル2での追加描画

`extensions` に次のように登録する。[碧岸の方位目盛](../tests/games/slate/transition.js)と[雷閃の走査線](../tests/games/voltage/transition.js)は、レベル1と同じタイミングにそれぞれ異なる描画を足す例。

```json
{ "id": "inlet", "apiVersion": 1, "target": "screen.transition", "mode": "augment", "module": "./transition.js" }
```

- [拡張 API](game-extension-api.md) の `layer` に描く。操作を受けない。`signal` の中断で領域を破棄する。区間切り替え、スキップ、タブ非表示で処理を終える。初期化が間に合わなくても進行を待たせない。
- `data.name` は表の項目名、`data.part` は `out` または `in`。開局中は `name` が `seats`、`round`、`deal` のいずれか、`part` は `hold`。呼び出しは区間ごとに一回で、牌を配るたびには呼ばない。
- `data.durationMs` は設定時間。関数の引数の `durationMs` はモジュール読み込み後に残った時間。後者に合わせて描画する。
- 開局中のみ `first`（初回）、`round`（本場を含む局名）、`note`（補足）、`format`（対局形式）、`players`（各家の `id`、`name`、`wind`、`score`、[`cpuFallback`](game-extension-api.md#対局中の通知)）を `data` に加える。山の中身、他家の手牌、操作候補は渡さない。

## 確認

`npm run dev -- --mode framework` で [比較画面](../tests/transitions.html) を開く。例は `/tests/transitions.html?game=slate&scene=start`。同じ操作をレベル1とレベル2で行い、各画面で観測した表示開始の時刻を記録する。新規の局の配牌は左右で独立に抽選する。履歴は操作待ちと読み込みを含む。自動操作は通常のボタンの前に750 ms、ダイアログ操作の前に1200 msを置く。直接操作で手動に移る。比較用の中断局と成績はブラウザの保存データから分けている。

```sh
node --test tests/game-transitions.test.js tests/game-screens.test.js
node tests/game-transitions.mjs
node tests/result-tempo.mjs
```
