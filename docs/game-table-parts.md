# 卓の部品を名前で装飾する

[作品の作り方](game-customization.md) · [計器と席表示](game-table-display.md) · [常設操作](game-control-layout.md) · [手牌欄](game-rack.md) · [鳴き・和了・局名表示](game-action-layout.md) · [待ち表示](game-wait-panel.md)

## 設定

作品の `game.json` から、同じ作品内のスタイルシートを指定する。レベル 1 で利用でき、JavaScript の登録は不要。指定を省いた作品は共通の表示を使う。

```json
{
  "table": {
    "parts": "./table.parts.css",
    "readouts": { "round": true, "credit": "score", "seats": true }
  }
}
```

```css
table { --part-gold: #efca82; }
hub { border: 2px solid var(--part-gold); border-radius: 8px; }
points:active { color: var(--part-gold); }
portrait:far { width: 52px; height: 40px; object-fit: cover; }
badge:sides:powered { display: grid; grid-template-columns: 48px 1fr; }
fill { width: var(--power); background: var(--part-gold); }
indicators { --tile-width: 30px; gap: 1px; }
credit::before { content: creditUnit(); margin-right: 4px; }
peek:pressed { background: #305849; }
@media (orientation: portrait) {
  points:long { font-size: 12px; }
}
```

公開部品をスタイルの対象とする。例えば `portrait:far` は対面の肖像、`points:active` は手番の席の持ち点を表す。共通画面の要素名、親子関係、クラス、翻訳した文字列、画像ファイル名には依存しない。指定が同じなら後の宣言が優先される。部品の有無は表示設定と局面による。例えば `die` の装飾だけではサイコロは出ない。

配置に使う場所を確保するときは各部品の設定を先に指定する。手牌と操作欄は `rack`、鳴きや和了の操作は `actionLayout`、プレビューは `waitPanel`、局名・ポイントと開閉操作は `readouts` を使う。画像や余白、枠線などを `parts` で補う。スタイルだけで位置や寸法を上書きすると、配置時の予約範囲を越えたり、操作同士が重なる場合がある。牌の投影、入力判定、状態遷移の制御には使わない。

## 横長の名札

[左右に 174 × 82 の枠を置く例](game-table-display.md#横画面に固定する例)では、`display.badges` で外枠を変えても、左右の名前や席の表記は縦書きのままになる。短い名前も途中で省略される場合は、内側の文字方向と各欄の幅を指定する。`:placed` を付けて作品指定の位置に置けた名札だけに適用する。

```css
badge:placed { display: grid; grid-template-columns: 66px 1fr; grid-template-rows: 43px 21px; gap: 2px 6px; padding: 5px; }
portrait:placed { width: 64px; height: 64px; grid-column: 1; grid-row: 1 / 3; }
identity:placed { grid-column: 2; grid-row: 1; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 0; width: 84px; height: 43px; }
role:placed { writing-mode: horizontal-tb; height: 18px; display: flex; flex-direction: row; font-size: 12px; }
name:placed { writing-mode: horizontal-tb; height: 22px; font-size: 15px; flex: none; line-height: 22px; }
style:placed { display: none; }
meter:placed { grid-column: 2; grid-row: 2; display: flex; justify-content: center; align-items: center; }
meterValue:placed { font-size: 16px; }
```

## 公開部品

| 用途 | 指定できる名前 |
| --- | --- |
| 卓、盤面、外枠 | `table` `surface` `felt` `frame` |
| 名札、肖像、文字欄 | `badge` `portrait` `identity` `role` `relation` `wind` `name` `style` `declaration` |
| 名札の計器、溝、塗り、項目名、値 | `meter` `track` `fill` `meterLabel` `meterValue` |
| 点数盤、内枠、局名と残り枚数 | `hub` `dial` `round` `roundName` `countPanel` `count` |
| 席別の点数欄、数値、席情報 | `score` `points` `scoreIdentity` `scoreName` `scoreWind` |
| サイコロ一組、各個、目 | `dice` `die` `pip` |
| ドラ欄、表示牌列、牌、空き枠 | `indicatorPanel` `indicators` `indicator` `slot` |
| ドラ確認、欄外の残り枚数 | `inspect` `inspectIcon` `inspectButton` `inspectLabel` `remaining` `remainingLabel` `remainingValue` |
| 本場と供託 | `counters` `counter` `stick` `honba` `deposit` `depositCount` |
| 操作帯と常設ボタン | `rail` `brand` `format` `notice` `tools` `tool` `control` `railButton` `menu` `menuIcon` `menuGlyph` `menuLabel` |
| 設定、作品の操作、追加表示 | `preferences` `preference` `switchMark` `switchValue` `scenario` `scenarioIcon` `scenarioValue` `scenarioLabel` `roundReadout` `credit` `peek` |
| 手牌欄、選択と待ち・安全牌 | `rack` `tray` `heading` `prompt` `footer` `handStatus` `waits` `preview` `safety` `choice` `selectedTile` |
| 打牌確定と鳴き・和了、直前の打牌の牌面 | `confirm` `actionGroup` `action` `latestFace` |

## 状態

- 名札とその内部、席別の点数欄で `:self` `:right` `:far` `:left` `:sides` `:opponents` `:active` を使える。画面上の席と手番を示す。名札側の `:powered` は残量計あり、`:plain` は残量計なし、`:placed` は指定した候補位置に配置した状態。風には `:dealer`、持ち点には `:long` がある。
- どの部品にも `:three` `:four` `:winning` `:revealed` `:exhausted` `:rightMeld` を付けられる。順に三人打ち、四人打ち、和了操作がある、名札の開閉操作または宣言により表示中、残り0枚、下家に副露あり。自分のアバターは `table:avatar(a)` のように作品内の ID を指定する。
- `die:last` `pip:last` は2個目、`remainingValue:late` は終盤に強調された値。操作には `:hover` `:focus` `:disabled` `:checked` `:pressed`、`control` には `:menu` `:scenario` `:suspend` `:autoWin` `:topRight`、ほかに `preference:autoWin` と `tool:secondary` がある。
- `tray:empty` と `tray:melds` は副露欄が空かどうか。`footer:actions` は選択肢あり、`footer:riichiOnly` は立直のみ。`handStatus` は `:warning` `:waiting` `:simple`、聴牌候補の印を許可した牌には `choice:preview` `safety:preview` が使える。
- `action` は `:win` `:ordinary`（和了以外） `:pass` `:primary` `:riichi` `:solo` `:riichiOnly` `:winChoice`（通常欄の和了と立直の同時選択）。`action` と `actionGroup` では `:right` は右配置、`:many` は5個以上。

## 読み込みと検査

通常の CSS の記法のうち、部品と状態の組み合わせ、カンマ区切り、`::before` と `::after`、向きと幅・高さの `@media` に対応する。寸法条件には論理 px の整数を使い、複数なら `and` でつなぐ。固定解像度ではゲーム内部の論理画面が基準になる。

色、背景、枠、余白、寸法、配置、グリッド、文字、変形などの宣言を使える。作品固有の変数は `--part-` で始める。`--tile-width` `--hand-width` `--rail-height` は指定と参照、`--cloth` `--back` `--serif` `--name-length` `--power` `--power-step` は参照に使う。単位は `content: creditUnit()` で表示できる。画像は `url("./art/frame.webp")` のように **game.json のあるフォルダー** を基準に指定する。SVG、PNG、WebP、JPEG、AVIF が対象。

ビルド時に[部品定義](../scripts/table-parts.mjs)を使って変換する。任意のセレクター、ネストした規則、外部 URL、`@import`、未定義の部品や状態はエラーになる。一般の CSS 値すべてを検査するものではない。開発中に作品定義やスタイルを差し替えたら開発サーバーを再起動する。

[設定例](../tests/games/artwork/parts.css)と [構文・解除のテスト](../tests/table-parts.test.js) を参照。実画面での席表示、持ち点、立直ボタンと入力は `node tests/game-readouts.mjs` で検査する。比較の際は同一の保存局面で卓上の JavaScript 拡張を外し、残った操作の位置と実際に押せる領域を確認する。
