# 対戦相手の思考エンジン

[作品の作成](game-customization.md)・[独自モード](game-modes.md)・[標準 CPU の判断](base-cpu.md)

対戦相手の担当範囲は、自分の手牌と公開情報を基に、審判が提示した合法手から一つを選ぶこと。リーチの可否、食い替え、フリテン、複数の鳴きの優先順位、和了判定、点数移動は共通の審判が処理する。特殊な配牌やツモの指定には、独自モードの対局条件 `scenario` を使う。

## レベル1の指定

作品の `game.json` の `players` で人物ごとに `cpu` を設定できる。下記は人物一人分の抜粋。

```json
{
  "id": "guest",
  "name": "客人",
  "stats": [4, 2, 3, 4, 5],
  "cpu": { "engine": "default", "strength": "strong" }
}
```

- `default` はベース麻雀の標準の思考処理。強さは `easy`、`normal`、`strong`。打ち筋の `stats` は鳴き、打点、守備、立直、速度の順。各項目は 1～5。`tactic` は必要に応じて `dora`、`pairs`、`honors`、`wait`、`flush` のいずれかを指定する。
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

下家は人物設定を引き継ぎ、対面は強さのみ、上家は思考エンジンのみを上書きする。起家にかかわらず順番は同じ。[seatPolicies](../src/engine/cpu-options.js) は各項目について対局側の指定、人物側の指定、卓の既定値の順で選ぶ。卓の既定は `default` とその対局の強さ。

## レベル2の JavaScript

作品内のモジュールを `game.json` の `cpuPolicies` に登録する。ID は作品内で一意にし、`default` と `stock` は避ける。下記は登録部分の抜粋。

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

### 関数が受け取る値

| 項目 | 内容 |
| --- | --- |
| `id`、`characterId` | 操作者から見た席の番号（1 が下家、2 が対面、3 が上家）と人物 ID |
| `strength`、`style`、`rules` | この席の強さ、打ち筋（`stats`、`tactic`）、卓の対局ルール。席ごとの強さは `strength` を参照する |
| `hand`、`drawn` | 自分の手牌の配列と、別扱いのツモ牌。ツモがなければ `null`。赤五は `m0`、`p0`、`s0` |
| `players` | 席番号順に `id`、`score`、`wind`、`riichi`、`discards`、`melds`。ツモ切りや鳴かれた牌も河に記録する |
| `event` | 直近の `type` と行動した席の `player`。ツモ・打牌などには `tile` が付く。ツモの `replacement` は嶺上牌かどうか |
| `firstDealer`、`roundWind`、`roundNumber` | 起家の席番号、場風（例「東」）、1 から始まる局番号 |
| `honba`、`riichiSticks`、`remaining`、`dora` | 本場、供託本数、残り枚数、公開中のドラ表示牌の配列 |
| `legalActions`、`defaultAction` | 合法手の配列と標準 CPU が選んだその中の一手 |

選択肢は `id`、`type`、`label` を持つ。`discard` と `riichi` には `tile` と `drawn`（ツモ切りかどうか）、`chi`、`pon`、`kan` には `tiles`、`calledIndex`、`from`（鳴いた牌の出所の席番号）が付く。ほかに `tsumo`、`ron`、`pass`、`abort`（九種九牌）がある。

## 実行と中断再開

[対局ワーカー](../src/engine/worker.js)の中から、独自 CPU の各席に専用の [Worker](../src/engine/cpu/policy-worker.js) を起動する。[座席別の処理](../src/engine/cpu/policy.js)は、各席へ配信した情報から上記の値だけをコピーする。未公開の他家の手牌、牌山、シナリオ定義、人が入力した名前は渡さない。モジュールは他の作品用 JavaScript と同様に公開前に内容を確認する。Worker による分離は処理の停止と状態の分離が目的で、任意の外部コードを安全に実行する仕組みではない。

- 不正な候補 ID を受け取った場合はその手だけ代替の判断を使う。初回読み込みを含めて応答が 1 秒を超えたとき、例外発生時、入れ子の Worker を使えない環境では、以降も同一対局中はその席で代替の判断を使い続ける。中断からの再開時には Worker を作り直す。
- `cpuPolicies` の各登録で `fallback` を省略するか `"default"` にすると、代替の判断には標準 CPU の選択を使う。練習用の `"tsumogiri"` では、和了できる場合もツモ切り、見送りの順に優先し、どちらもできない場合に標準 CPU の選択を使う。この指定は正常に応答するモジュールに渡す `defaultAction` には影響しない。
- 新たに席ごとの設定やシナリオを使う対局は第 3 版の中断データを使う。局の開始時点の山と人の選択に加えて、CPU の設定と採用済みの選択を席ごとに保存する。並行して複数席の返答が来ても、返答順によって内容は変わらない。
- 復元時は記録済みの選択を再計算せずに合法手と照合する。各席には途中の通知を再送し、手牌や河の状態を更新する。再開後に初めて選ぶ手はその時点の実装に従う。独自モジュール内の変数や乱数状態は保存しない。再開後も必要な判断材料は引数から求める。中断中の作品では登録済みのポリシー ID を維持する。
- 第 1 版・第 2 版の中断局はそれぞれ従来の CPU で復元する。

[座席別テスト](../tests/cpu-policy.test.js) は起家を変えた副露、食い替えの禁止、応答遅延と中断、代替の判断、過去の操作の照合を確認する。`node --test tests/cpu-policy.test.js` で実行する。

[星待麻雀の練習相手](../tests/games/journey/practice.js) はツモ切りと見送りを優先する。`node tests/cpu-policy.mjs` では Chromium と WebKit で [実際の対局ワーカーを起動し](../tests/cpu-policy.mjs)、この相手がツモ和了を見送った局を再開する。モジュールが応答しない場合と読込に失敗した場合にも新しい対局で同じ牌をツモ切りすること、正常なモジュールが和了を選べば採用されることを確認する。
