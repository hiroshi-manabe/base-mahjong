# 対戦相手の思考エンジン

[作品の作成](game-customization.md)・[人物と対局形式ごとの打ち方](game-profiles.md)・[独自モード](game-modes.md)・[標準 CPU の判断](base-cpu.md)

対戦相手の担当範囲は、自分の手牌と公開情報を基に、審判が提示した合法手から一つを選ぶこと。リーチの可否、食い替え、フリテン、複数の鳴きの優先順位、和了判定、点数移動は共通の審判が処理する。初局の配牌を指定するには、モードの[対局条件 `scenario.hands`](game-scenario.md#初局の指定) を使う。四人打ちではツモ順も指定できる。

## レベル1の指定

### 作品と対局人数

作品の `game.json` で `formats.yonma.cpu` と `formats.sanma.cpu` を個別に設定する。次は「ベース」と「月影」の設定。

```json
{
  "formats": {
    "yonma": { "cpu": { "engine": "default", "characterStyles": true, "strengthSelection": true } },
    "sanma": { "cpu": { "engine": "sanma-default", "characterStyles": false, "strengthSelection": false } }
  }
}
```

| エンジン | 対局形式 | 人物別の打ち方 | 強さの選択 |
| --- | --- | --- | --- |
| `default` | 四人打ち | 可 | 可 |
| `stock` | 四人打ち | 固定 | 固定 |
| `sanma-default` | 三人打ち | 固定 | 固定 |
| 作品で登録する JavaScript | 登録した形式 | モジュールで定義 | モジュールで定義 |

- `formats` に記載した形式だけを提供する。省略した場合は従来の四人打ちのみ。`"sanma": {}` だけを指定した作品は三人打ち専用で、標準の `sanma-default` が使われる。
- `characterStyles` は人物ごとの打ち方、`strengthSelection` は卓での強さの選択を有効にする。省略するとエンジンの対応状況に従う。強さのみ選べて人物の打ち方は共通、またはその逆も可能。選択を無効にした場合も、強さを扱えるエンジンでは作品ごとに `strength` を固定できる。
- 四人打ちの `default` で `characterStyles` を無効にすると、全員の 5 項目を 3 にそろえ、特定の手役を優先する指定も外す。人物の絵、台詞、声は引き続き使う。人物ごとにエンジンや強さを変えた場合には、その差は残る。
- `sanma-default` は[三人打ち専用の標準 CPU](../src/engine/sanma/cpu.js)。北抜き、役牌、受け入れ、立直者に対する危険度などを比較する。独自の三人打ち用エンジンからも、標準 CPU の選択を参照できる。

### 人物と席

名簿の各人物の `profiles.yonma.cpu` と `profiles.sanma.cpu` で、作品の設定を上書きできる。人物直下の従来の指定は四人打ちに用いる。下記は四人打ち用の人物一人分の抜粋。

```json
{
  "id": "guest",
  "name": "客人",
  "stats": [4, 2, 3, 4, 5],
  "cpu": { "engine": "default", "strength": "strong" }
}
```

- `default` はベース麻雀の標準の思考処理。強さは `easy`、`normal`、`strong`。打ち筋の `stats` は鳴き、打点、守備、立直、速度の順。各項目は 1～5。グラフを省いて `tactic` のみを指定した場合も、5 項目を 3 としてこの指定を適用する。`tactic` は必要に応じて `dora`、`pairs`、`honors`、`wait`、`flush` のいずれかを指定する。
- `stock` は同梱の `@kobalab/majiang-ai`。この実装は人物の打ち筋や強さを参照しない。
- `cpu` を指定する場合は `engine`、`strength` の少なくとも一方を指定する。両方とも不要なら `cpu` 自体を省略する。人が操作する席の設定は参照しない。

モードからの対局要求では、対戦相手の並びに合わせて上書きできる。下記は一局戦における指定例。

```json
{
  "format": "single",
  "strength": "normal",
  "cpu": [null, { "strength": "strong" }, { "engine": "stock" }]
}
```

下家は人物設定を引き継ぎ、対面は強さのみ、上家は思考エンジンのみを上書きする。起家にかかわらず順番は同じ。[seatPolicies](../src/engine/cpu-options.js) は各項目について対局側の指定、人物側の指定、卓の既定値の順で選ぶ。三人打ちでは下家、上家の順で 2 人分を指定する。次は、三人打ちに対応するモードで上家のみを標準の三人打ち CPU に変更する例。

```json
{
  "table": "sanma",
  "format": "east",
  "cpu": [null, { "engine": "sanma-default" }]
}
```

形式に対応していないエンジンの指定、別の作品のエンジン ID、人数と合わない席数はエラーになる。`cpu` の解決に用いる人物は、起家が移動しても変わらない。

## レベル2の JavaScript

作品内のモジュールを `game.json` の `cpuPolicies` に登録する。ID は作品内で一意にし、組み込みの 3 種類の ID は使わない。下記は登録部分の抜粋。

```json
{
  "cpuPolicies": [
    { "id": "closed", "module": "./closed.js" },
    { "id": "practice", "module": "./practice.js", "fallback": "tsumogiri" }
  ]
}
```

人物に `"cpu": { "engine": "closed" }` を指定するか、対局要求の `cpu` の対象席に同じ指定を入れる。パスは登録時に解決する。対局要求や中断データから任意のモジュールを読み込む処理はない。

`closed.js` の例。標準 CPU がチー、ポン、大明槓を選んだときだけ見送りにする。ロンの判断は変更しない。

```js
export function decide({ legalActions, defaultAction }) {
  const pass = legalActions.find(action => action.type === 'pass')
  if (pass && ['chi', 'pon', 'kan'].includes(defaultAction.type)) return pass
  return defaultAction
}
```

`decide` またはデフォルトエクスポートに関数を指定する。戻り値には `legalActions` の要素かその `id` を使う。Promise も使える。応答のうち採用するのは今回の候補に含まれる ID だけで、実際の操作には審判側の元の値を使う。ID は局面をまたいで使わない。選択肢が一つ以下のときや、過去の選択を復元している間は関数を呼ばない。

### 三人打ちで人物別の打ち方を使う

[検証用の作品「北の二人」](../tests/games/triad/game.json)は三人打ちだけを提供し、[独自 CPU](../tests/games/triad/north.js) を使用する。次は登録部分の抜粋。

```json
{
  "cpuPolicies": [
    {
      "id": "north",
      "module": "./north.js",
      "formats": ["sanma"],
      "characterStyles": true,
      "strengthSelection": true,
      "fallback": "tsumogiri"
    }
  ],
  "formats": {
    "sanma": {
      "cpu": {
        "engine": "north",
        "characterStyles": true,
        "strengthSelection": true,
        "axes": ["北抜き", "守備"]
      }
    }
  }
}
```

`cpuPolicies` の `formats` はエンジンが処理できる形式を示す。両方に対応する場合は `["yonma", "sanma"]`、省略時は `["yonma"]`。`characterStyles` と `strengthSelection` は各機能に対応できるかを示し、既存モジュールとの互換のため省略時は有効。作品の `formats` で、エンジンが対応している機能のうち使用するものを指定する。モジュールが対応しない機能を有効にすると、ビルド時の検査でエラーになる。

この例では、人物「山」は北抜きを優先し、「海」は北を捨てる。守備の値が高い場合は立直者の現物を優先する。「入門」は通常の打牌でツモ切りを優先し、「強い」は守備の値が低い人物も立直者の現物を探す。各設定が合法手の選択に反映されることを確認するための例であり、対局成績による強さの測定は行っていない。

### 関数が受け取る値

| 項目 | 内容 |
| --- | --- |
| `id`、`characterId` | 操作者から見た席の番号と人物 ID。四人打ちは下家・対面・上家の順に 1・2・3、三人打ちは下家・上家の順に 1・2 |
| `strength`、`style`、`rules` | この席の強さ、打ち筋（`stats`、`tactic`）、卓の対局ルール。席ごとの強さは `strength` を参照する。三人打ちは `rules.sanma === true` |
| `hand`、`drawn` | 自分の手牌の配列と、別扱いのツモ牌。ツモがなければ `null`。赤五は `m0`、`p0`、`s0` |
| `players` | 席番号順に `id`、`score`、`wind`、`riichi`、`discards`、`melds`。ツモ切りや鳴かれた牌も河に記録する。三人打ちは抜き北の枚数 `north` を含む |
| `event` | 直近の `type` と行動した席の `player`。ツモ・打牌などには `tile` が付く。ツモの `replacement` は嶺上牌かどうか |
| `firstDealer`、`roundWind`、`roundNumber` | 起家の席番号、場風（例「東」）、1 から始まる局番号 |
| `honba`、`riichiSticks`、`remaining`、`dora` | 本場、供託本数、残り枚数、公開中のドラ表示牌の配列 |
| `legalActions`、`defaultAction` | 合法手の配列と標準 CPU が選んだその中の一手 |

選択肢は `id`、`type`、`label` を持つ。`discard` と `riichi` には `tile` と `drawn`（ツモ切りかどうか）、`chi`、`pon`、`kan` には `tiles`、`calledIndex`、`from`（鳴いた牌の出所の席番号）が付く。ほかに `tsumo`、`ron`、`pass`、`abort`（九種九牌）がある。

- 人物別の打ち方が無効なら、`characterId` と `style` はともに `null`。有効なら、`style.stats` はその形式の `axes` の順に並ぶ。人物に数値を指定していなければ空配列になる。グラフ表示の有無や形式ごとの人物情報は[人物設定](game-profiles.md)を参照。
- 三人打ちでは `chi` は提示されない。`nuki` は北抜きの選択肢で、対象牌は `z4`。北抜きの宣言に対する応答では `event.type` が `nuki`、`event.player` が宣言者の席番号になる。この時点では宣言中の北を `players[event.player].north` に加えない。ロンされずに抜きが成立すると、枚数が増え、補充牌のツモで `event.replacement` が `true` になる。
- `defaultAction` は四人打ちでは `default`、三人打ちでは `sanma-default` の判断。独自のグラフ項目を持つモジュールでは、その数値を四人打ち標準の 5 項目に読み替えず、標準 CPU の計算には全項目 3 を使う。

### 河と副露の読み方

席番号 1 の東家がツモった赤五筒をそのまま切り、席番号 2 の南家が通常の五筒 2 枚でポンした例。南家が打牌を選ぶとき、`players[1].discards[0]` は四人打ち・三人打ちとも次の値になる。

```json
{ "tile": "p0", "called": true, "tsumogiri": true, "riichi": false }
```

`tile` は赤五を区別した牌種、`called` は鳴かれたか、`tsumogiri` はツモ切りか、`riichi` は立直宣言時の打牌かを示す。鳴かれた牌を画面の河から取り除く設定でも配列には残る。見えている枚数を河と副露の両方から数えるときは、河の `called` が真の牌を除いて二重計上を避ける。

四人打ちの `players[2].melds[0]` は次の値になる。

```json
{ "kind": "pon", "tiles": ["p5", "p5", "p0"], "calledIndex": 2, "from": 1, "concealed": false, "added": false }
```

- `kind` は `chi`、`pon`、`kan`。鳴いた牌は `tiles[calledIndex]` で参照する。ここでは `"p0"`。表示上の並びから位置を推測しない。`from` はその牌を切った人の席番号。
- 暗槓は `concealed: true`、`calledIndex: -1`、`from: null`。加槓は `added: true` で、`calledIndex` は元のポンで鳴いた牌を指す。大明槓は `concealed` と `added` がともに偽。
- 三人打ちの同じポンでは、上の副露に `"relative": 3` が加わる。`relative` は鳴いた人から見た牌の出所で、下家なら 1、上家なら 3、暗槓なら `null`。席番号とは別の値になる。抜き北は副露に含めず、`players[2].north` に枚数を示す。この例では 0。

この局面を[四人打ち](../tests/cpu-policy.test.js)と[三人打ち](../tests/sanma-policy.test.js)で作り、思考関数に送る値を照合している。

## 実行と中断再開

[対局ワーカー](../src/engine/worker.js)の中から、独自 CPU の各席に専用の [Worker](../src/engine/cpu/policy-worker.js) を起動する。[四人打ち](../src/engine/cpu/policy.js)と[三人打ち](../src/engine/sanma/policy.js)は、各席へ配信した情報から上記の値だけをコピーする。未公開の他家の手牌、牌山、シナリオ定義、人が入力した名前は渡さない。モジュールは他の作品用 JavaScript と同様に公開前に内容を確認する。Worker による分離は処理の停止と状態の分離が目的で、任意の外部コードを安全に実行する仕組みではない。

- 不正な候補 ID を受け取った場合はその手だけ代替の判断を使う。初回読み込みを含めて応答が 1 秒を超えたとき、例外発生時、入れ子の Worker を使えない環境では、以降も同一対局中はその席で代替の判断を使い続ける。中断からの再開時には Worker を作り直す。
- `cpuPolicies` の各登録で `fallback` を省略するか `"default"` にすると、代替の判断には標準 CPU の選択を使う。練習用の `"tsumogiri"` では、和了できる場合もツモ切り、見送りの順に優先し、どちらもできない場合に標準 CPU の選択を使う。この指定は正常に応答するモジュールに渡す `defaultAction` には影響しない。
- [専用 Worker の停止](../src/engine/cpu/policy-client.js)により代替の判断に移行した席では、画面に渡す `state.cpu` を更新する。`engine` は代替の標準エンジン、`fallback` は代替の選択方法になる。三人打ち、ツモ切り優先、四人打ちで独自のグラフを使う場合は人物別の打ち方の表示も停止する。中断データには元のエンジン指定を保持する。
- 三人打ちと、席ごとの設定やシナリオを使う四人打ちは第 3 版の中断データを使う。局の開始時点の山、人物と CPU の設定、採用済みの選択を保存する。四人打ちは席ごとに選択を記録する。[三人打ち](../src/engine/sanma/bridge.js)では同じ宣言への応答を並行して求め、全員分がそろってから審判の順序で記録する。先に返答した席の選択はもう一方の席に渡さない。
- 復元時は記録済みの選択を再計算せずに合法手と照合する。各席には途中の通知を再送し、手牌や河の状態を更新する。再開後に初めて選ぶ手はその時点の実装に従う。独自モジュール内の変数や乱数状態は保存しない。再開後も必要な判断材料は引数から求める。中断中の作品では登録済みのポリシー ID を維持する。
- 第 1 版・第 2 版の中断局はそれぞれ従来の CPU で復元する。

作品の実況では [`cpuFallback`](game-extension-api.md#対局中の通知) を参照できる。その席で代替の判断を継続する間だけ真になる。一度だけ不正な候補を返した場合や、そもそも選択肢が一つで関数を呼ばなかった場合は偽のまま。人物の打ち方がその手に反映されたことを保証する値ではない。

## 検証

`npm run check-game -- 作品ID` で[実際の対局と再開](first-game.md)を検査する。検査中の独自 CPU の読み込み失敗、関数の指定漏れ（例として `decide` を `choose` と書いた場合）、実行時例外、応答期限超過、Worker の通信障害、不正な候補 ID は席番号とエンジン ID を添えてエラーになる。対局自体は通常どおり代替の判断で進む。今回着席しなかったエンジンや、選ぶ機会のなかった席は未検証。別のモードにだけ登場する相手は `--entry` でその対局を開始する。`--source` のみでは独自 CPU は実行されない。

[座席別テスト](../tests/cpu-policy.test.js) は起家を変えた副露、食い替えの禁止、応答遅延と中断、代替の判断、過去の操作の照合を確認する。[三人打ちのテスト](../tests/sanma-policy.test.js)は抜き北への同時応答、席番号、補充牌、形式の不一致、代替処理に入った席の表示用情報を確認する。`node --test tests/cpu-policy.test.js tests/sanma-policy.test.js` で実行する。

[星待麻雀の練習相手](../tests/games/journey/practice.js) はツモ切りと見送りを優先する。`node tests/cpu-policy.mjs` では Chromium と WebKit で [実際の対局ワーカーを起動し](../tests/cpu-policy.mjs)、この相手がツモ和了を見送った局を再開する。モジュールが応答しない場合と読込に失敗した場合にも新しい対局で同じ牌をツモ切りすること、正常なモジュールが和了を選べば採用されることを確認する。

同じブラウザーテストで「北の二人」も起動する。起家の手牌と最初のツモ牌を固定して「山」と「海」を入れ替え、一方が北を抜き他方が北を捨てること、どちらにもロンできること、再開時に確定済みの北抜きの判断を再実行しないことを確認する。
