# レベル2の独自モードと対局の呼び出し

作品に物語、大会、課題対局などを追加できる。[課題対局](game-challenges.md)は JSON だけで作れる。独自の流れを持つモードは JavaScript または[物語の台本](game-scripting.md)で実装する。台本には必要な部分だけ JavaScript を組み込める。対局には共通の卓、ルール判定、CPU、発声、演出、精算を使う。章や報酬の条件は作品で決める。

[検証用の作品「星待麻雀」](../tests/games/journey/game.json)は二章の物語、人物別の挑戦、旅の手帳と[5つの課題](../tests/games/journey/stations.json)を持つ。手元で `npm run dev -- --mode framework` を実行し、表示された URL の末尾に `?game=journey` を付ける。通常のビルドにはこの作品を含めない。月影には独自モードを登録していない。

## ベースの物語「17番目の雀士」

通常の「ベース」のタイトルで選択できる。[対局条件](../src/games/base/game.json)と[台本](../src/games/base/number-17.story)を分け、共通の章画面と作品の立ち絵を使う。三章とも自分の席は01、CPU は標準。開始時の親は抽選する。

対局中と成績には作品の[プレイヤー名](mahjong-game-design.md#表示名と人物の区別)を使う。名前を変えても、台本内の呼びかけや肖像、発声は01のままになる。

| 章 | 下家・対面・上家 | 達成条件 | 結果 |
| --- | --- | --- | --- |
| いつもの卓 | 02・03・04 | 一局戦を終える | 第二章が開く |
| 挑戦者 | 17・04・02 | 一局戦で2位以内 | 第三章と17を解放 |
| 最後の一席 | 17・18・05 | 東風戦で1位 | 18を解放 |

成績は物語の画面上部で確認できる。条件に届かない場合は対局からやり直すか、開いた章を選び直す。中断した対局がある場合は、同じ入口から対局を再開する。解放済みの人物はフリー対局の自分と相手の両方の席に指定でき、抽選にも参加する。[操作試験](../tests/base-story.mjs)は `node tests/base-story.mjs` で実行する。

## 星待麻雀の利用例

| 入口 | 対局の条件 | 作品が結果を使う場面 |
| --- | --- | --- |
| タイトルの「物語」、フリー対局の最終結果の「物語へ」 | 章ごとに相手と卓のテーマを指定して一局戦 | 1位なら次の章または結末へ。ほかの順位では再戦を選べる |
| 雀士一覧の「この人に挑戦」 | 選択した人物を対面に置く | 自分と相手の最終順位で勝敗を決める。章の進行を変えない |
| 物語の「旅の手帳」 | 対局を行わない別モード | 呼び出し元から受け取った章、対局数、1位の回数を表示する |

対局から戻る場所と、モードを閉じたときに戻る場所は異なる。挑戦なら、卓からまず勝敗の画面に戻り、そこで「戻る」を押すと元の雀士の紹介欄に戻る。

## 登録と入口

画像タイトル（`artwork`）では独自モードを主な入口にしても、横向きと、指定した場合は縦向きのそれぞれにフリー対局の対局準備（`"command": "choose"`）を1か所以上置く。[タイトルから往復できる別ページ](game-screens.md)に置いてもよい。`quick` と `mode` だけでは対局準備に進めない。

`game.json` に `modes` を追加する。配列を同じ作品内の JSON ファイルに移し、`"modes": "./modes.json"` としてもよい。以下は [星待麻雀の登録](../tests/games/journey/game.json)の抜粋。

```json
{
  "modes": [
    {
      "id": "story", "label": "物語", "apiVersion": 1,
      "module": "./journey.story", "entries": ["start", "challenge"],
      "links": [
        { "screen": "title", "entry": "start" },
        { "screen": "book", "entry": "challenge", "label": "この人に挑戦" },
        { "screen": "final", "entry": "start", "label": "物語へ" }
      ]
    },
    {
      "id": "notebook", "label": "旅の手帳", "apiVersion": 1,
      "module": "./notebook.js", "entries": ["start"]
    }
  ]
}
```

- `id` は作品内、`entries` の各 ID はそのモード内で一意にする。同じモードの入口は進行と成績を共有する。別々に中断できるようにしたい場合はモードを分ける。
- `links` は任意。標準ボタンの設置先は `title`、`book`、`final` の3か所。ボタンの `label` を省くとモード名を使う。雀士一覧からは `params.characterId` に表示中の人物 ID が入る。[画像で作るタイトル](game-screens.md)では `command: "mode"` と `modeId`、`entry` で領域を直接指定できる。
- `challenges` と `module` はどちらか一方を指定する。前者には課題の配列または同じ作品内の JSON ファイルの相対パスを指定する。課題の選択、進行と結果の表示は共通の画面を使う。
- `module` は作品のルートからの相対パス。作品と一緒に検査・ビルドする信頼済みのモジュールに限る。共通側は登録された ID からモジュールを選び、必要なときに読み込む。HTML の描画領域や結果の項目制限は、同じページで動くコードを隔離する仕組みではない。
- [表示や演出の拡張](game-extension-api.md)の `extensions[].mode` は表示への関わり方を示す。独自モードとは別に指定できる。

### タイトルの入口に進行を表示する

[灯台の卓](game-author-example.md)では、モード名を「船旅」、開始ボタンを「一局の旅に出る」とした。対局後のボタンには「船旅に戻る」と表示される。同じモードの定義に次を加えると、保存した進行の `arrived` が真のときに限り、`pier` の入口に画像と短い文字を添えて `harbor` へ案内できる。

```json
{
  "titleStatus": {
    "entry": "pier", "key": "arrived",
    "states": [{"value":true,"label":"到着済み","image":"./beacon.svg","entry":"harbor"}]
  }
}
```

`entry` はすべて同じモードの `entries` に登録する。`key` は進行直下の一項目を指す。英字で始め、半角英数字と下線で 48 字以内にする。`value` は文字列、安全な整数、真偽値のいずれかで、型も一致するときに適用する。表示名は 32 字以内。`states` 内の画像と移動先は省略できる。未保存や該当なしの場合は元の入口を使う。通常と画像のタイトルで利用できる。中断局があればその入口に復帰する。

## 対局を呼び出す

JavaScript のモードでは、コンテキストを一つ受け取る関数を既定エクスポートにする。下の最小例を `story.js` に保存し、`module` に `./story.js` を指定すると使える。星待麻雀では[台本](../tests/games/journey/journey.story)から [対局条件と切符の描画](../tests/games/journey/ticket.js)を読み込み、章と挑戦の結果を分けている。

```js
export default function ({ layer, signal, progress, matches }) {
  const result = matches.result;
  if (result) {
    const next = { ...progress.read(), rank: result.player.rank };
    if (!progress.applyResult(result.matchId, next)) return;
  }

  const { rank } = progress.read();
  const message = document.createElement('p');
  message.textContent = rank ? '前回の順位　' + rank + '位' : '終列車の切符';
  const button = document.createElement('button');
  button.textContent = matches.suspended ? '再開' : '対局開始';
  button.addEventListener('click', () => {
    if (matches.suspended) return matches.resume();
    matches.play({
      player: 'minato', opponents: ['mio', 'saku', 'hotaru'],
      format: 'single', strength: 'normal', theme: 'night',
      statistics: 'separate',
    });
  }, { signal });
  layer.replaceChildren(message, button);
}
```

`matches.play(options, nextProgress)` は開始要求を受理すると `true` を返し、作品の画面を終了する。最終順位の確認後に同じ入口を**再び呼び出す**。読み込み直しても同じ経路で結果を受け取れるよう、対局中は呼び出し元の関数や Promise を維持しない。第2引数に進行全体を渡すと、対局開始と同じ書き込みで保存できる。省略すると現在の進行を維持する。

| 指定 | 値と省略時の動作 |
| --- | --- |
| `table` | [作品とモードで許可した形式](game-formats.md)のうち `yonma` または `sanma`。指定を省くと四人打ちが利用可能なら四人打ち、それ以外は三人打ち。モードの `formats` 配列で作品の対応形式を絞れる。実行時は `ctx.formats` で確認できる |
| `player`、`opponents` | アバターの人物 ID と相手の配列。四人打ちは下家・対面・上家の順の3要素、三人打ちは下家・上家の順の2要素。省略時は先頭の使用可能なアバターと抽選の相手。`null` の席は抽選する。相手の ID は互いに異なる必要がある。アバターは相手の一人と同じ ID にできる |
| `firstDealer` | 起家の席。自分を 0 として相手の配列順に 1〜3。三人打ちでは上家が 2。省略時は抽選 |
| `cpu` | 相手の配列順に[思考エンジンと強さ](game-cpu.md)を指定する。省略時と `null` の席では人物と卓の指定を引き継ぐ |
| `scenario` | [特殊対局の条件](game-scenario.md)。両形式で初局の配牌を指定できる。四人打ちはツモの指定、手牌や待ちの開示、交換や配り直しにも対応。課題の詳細または対局前の確認画面に条件が出る。省略時は通常の対局 |
| `format`、`strength` | 長さは `single`（一局戦）、`east`（東風戦）、`south`（半荘戦）。強さは `easy`、`normal`、`strong`。強さの選択に対応しない形式では `strength` を省く |
| `rules` | 四人打ち専用。[ルール一覧](#四人打ちで指定できるルール)から変更する項目だけ指定する。例は `{ openTanyao: false }` |
| `theme` | 作品内の卓のテーマ ID。省略時は先頭のテーマ。フリー対局の好みは上書きしない |
| `statistics` | 既定値 `separate` はモード専用の成績に記録。`none` は集計しない |
| `display` | [卓上の見出しと表示データ](game-extension-api.md#席と作品情報の表示)。例は `{label:"第1航海",details:"一局を終えて帰港する",data:{number:1}}`。再開時にも保持する |
| `attemptId` | 省略時は自動発行。JavaScript で指定する場合は挑戦ごとに異なる1〜128文字の文字列を使う。空白だけの値は不可。台本の `matches` と課題の `match` では指定不可 |

同じモードで対局中または未反映の結果があるとき、再度の開始要求は `false` になる。他の入口から開き直しても、保存された入口と引数を優先する。進行中の卓や局ごとの精算からさらに卓を起動する操作は用意していない。

### 対局人数ごとの対応

| 項目 | 四人打ち `yonma` | 三人打ち `sanma` |
| --- | --- | --- |
| 自分以外の席番号 | 1 下家、2 対面、3 上家 | 1 下家、2 上家 |
| `format` | 全3種。省略時は作品の `rules.length`、未指定なら `east` | 全3種。省略時は `east` |
| 牌と操作 | 136枚。チーあり、北抜きなし | 108枚。二〜八萬・チーなし、北抜きあり |
| `rules` | 下表の13項目 | 省略する。[固定ルール](sanma-rules.md#卓の選択)で35,000点持ち、40,000点返し、ツモ損あり |
| [特殊対局](game-scenario.md)の `scenario` | 配牌、ツモ、開示、交換、配り直し、席ごとの能力 | [初局の配牌](game-scenario.md#三人打ちの北抜き練習) `hands` のみ |
| [CPU](game-cpu.md) | `default`（強さを選択可）、`stock`（固定）、作品独自 | `sanma-default`（固定）、作品独自 |
| [課題](game-challenges.md) | 順位は1〜4位。抜きドラは指定不可 | 順位は1〜3位。抜きドラを指定可。三色同順は指定不可 |

どちらも台本・JavaScript・課題から呼び出せる。テーマ、中断と再開、成績の扱いは共通。対局の `strength` は作品の `formats` で強さの選択が有効な場合に指定できる。省略時はその形式の CPU 設定を使う。

### 四人打ちで指定できるルール

`game.json` の `rules` に、対局の `rules` を重ねる。次は両方で省略したときの[初期値](../src/engine/rules.js)と[点数の選択肢](../src/engine/scoring.js)。作品の既定の長さと強さには `rules.length`、`rules.level` を使う。対局ごとに変える場合は `rules` の外で `format`、`strength` として渡す。

| キー | 初期値 | 値と動作 |
| --- | --- | --- |
| `points` | `"25/30"` | 配給原点と返し点を千点単位で指定。`"25/30"`、`"25/25"`、`"30/30"`、`"20/25"` |
| `uma` | `"10-20"` | 順位ウマ。`"none"`、`"5-10"`、`"5-15"`、`"10-20"`、`"10-30"`。初期値は1位から +20、+10、−10、−20。オカは別途首位へ |
| `target` | `30000` | 終局点。`25000`、`30000`、`35000`、`40000`。返し点とは独立 |
| `redFives` | `true` | 萬子・筒子・索子の五を各1枚赤にする |
| `openTanyao` | `true` | 鳴いた手でも断么九を認める |
| `doubleRon` | `true` | ダブロンあり、三家和で流局。`false` は頭ハネ |
| `ippatsu` | `true` | 一発あり |
| `uraDora` | `true` | 立直和了時に裏ドラあり |
| `kiriage` | `false` | `true` で30符4翻・60符3翻を満貫に切り上げる |
| `bustEnd` | `true` | 局終了時に負点の人がいると終局。0点は続行 |
| `tenpaiRenchan` | 半荘戦のみ `true` | 荒牌流局時に親聴牌で連荘。`false` は親流れ |
| `extension` | 半荘戦のみ `true` | オーラスで親が流れ、首位が終局点未満なら次の場に延長 |
| `agariYame` | `true` | オーラスの親が終局点以上の首位なら和了止め。聴牌連荘なら聴牌止めも適用 |

真偽値は `true` または `false` で指定する。一局戦は和了・流局で終わるため、`tenpaiRenchan` と `extension` に `true` を指定すると開始前の検査でエラーになる。

## 雀士の登場と解放

作品内に登場する雀士は、後の章で初めて出会う人物も含めて最初から `game.json` の `players` に登録しておく。画面、成績、CPU が同じ人物 ID を使う。次は[星待麻雀の一覧](../tests/games/journey/game.json)から項目を絞った一人分の例。

```json
{
  "id": "rin",
  "name": "凛",
  "availability": {
    "visibility": "silhouette",
    "playable": false,
    "opponent": false,
    "hint": "物語の第二章で１位になると選べます。"
  }
}
```

| 項目 | 初期値と扱い |
| --- | --- |
| `visibility` | `visible`（既定）は人物紹介を表示、`silhouette` は匿名の枠と条件だけを表示、`hidden` は一覧から除外する。公開前はどちらの席の抽選にも含めない |
| `playable` | フリー対局の自分の席に指定・抽選できるか。公開済みの人物で省略すると真、ほかは偽 |
| `opponent` | 相手の席への指定・抽選と、一覧からの挑戦を許すか。省略時の扱いは `playable` と同じ |
| `hint` | 未解放の理由や条件を示す短い文。シルエットの段階でも表示するので、名前を伏せる場合は文面にも注意する |

開始時にアバター一人以上と異なる相手三人以上（三人打ち専用作品は二人以上）を選べることをビルド時に検査する。アバターの選択と相手の選択は独立している。席の交換は相手同士に限る。以前の希望席が条件に合わない場合、その席を抽選に戻す。対局中の配席と過去の成績は変えない。

後に対戦相手として解放する人物は `availability.opponent: false` で始める。常に自分専用にする人物には [`avatarOnly: true`](game-screens.md#アバターと名前入力) を指定する。物語で招待する相手にも使えず、両方の役割を解放する操作でも自分の席だけが対象になる。作品「ベース」の物語はフリー対局の初期アバター「00」とは別に、主人公を「01」に指定している。

独自モードでは `matches.play` に人物 ID を明記すれば未公開の人物をゲストや対戦相手として起用できる。その対局だけに適用される。指定を省略した席や `null` で抽選する席では未解放の人物を除く。作品独自の選択画面では、`ctx.players` に全登録人物が含まれるので、表示前に次の API で条件を確認する。

| JavaScript | 動作 |
| --- | --- |
| `ctx.roster.get(id)` | 現在の公開範囲、両方の席の可否、説明文を返す |
| `ctx.roster.reveal(id)` | 人物紹介を公開する。各席の設定は維持する |
| `ctx.roster.unlock(id)` | 人物紹介を公開し、両方の席で使えるようにする。第2引数が `'playable'` なら自分だけ、`'opponent'` なら相手だけ追加する。既存の権利は取り消さない |
| `ctx.roster.recruit(id)`、`ctx.roster.dismiss(id)` | このモードの仲間に加える、または外す。フリー対局の状態には影響しない |
| `ctx.roster.has(id)`、`ctx.roster.party` | 仲間かどうかと、加入順の人物 ID 一覧。仲間をどの席に配置するかは作品で決める |
| `ctx.roster.clearParty()` | モードの仲間を全員外す。最初から遊び直す場合などに使う |

変更は次の進行保存、対局開始、結果反映のいずれかで確定する。JavaScript のモードで画面だけを閉じる場合は、先に `ctx.progress.save(next)` を呼ぶ。[台本](game-scripting.md#仲間とフリー対局の解放)では入力待ちや終了時に自動で保存する。次の例は対局結果と解放を一度の保存で確定する。

```js
function settleChapter(ctx) {
  const result = ctx.matches.result;
  if (!result) return false;
  const next = ctx.progress.read();
  if (result.player.rank === 1) {
    ctx.roster.unlock('rin');
    next.cleared = true;
  }
  return ctx.progress.applyResult(result.matchId, next);
}
```

仲間は同じモードの各入口で共有する。公開・解放は同じ作品の全モードとフリー対局に反映する。解放の記録は、与えたモードの保存データ内で章の進行と分けて保持する。作品内の登録済みモードの記録を合算するため、進行を初期化しても解放は維持される。モードの削除、ID の変更、ブラウザの保存データの消去では引き継がれない。成績のバックアップに進行と解放は含まれない。

## 画面と進行の操作

| 引数 | 使い方 |
| --- | --- |
| `entry`、`params`、`players` | 入口 ID、引数のコピー、作品の人物の `id` と `name` の一覧 |
| `prefs` | 起動時の音量、消音、BGM、効果音、簡略演出の設定 |
| `layer`、`signal` | 専用の DOM 要素と `AbortSignal`。入力、タイマー、音声、購読を画面終了時に止める。非同期処理の再開時は `signal.aborted` を確認する |
| `navigation.canOpen(id, entry)` | 指定の入口を現在の呼び出し経路から開けるか確認する。別モードへの移動を記録する前に使う |
| `navigation.open(id, entry, params)` | 同じ作品の別モードを開く。`params` は省略可。未登録の入口、呼び出し中のモードへの循環は拒否する |
| `navigation.close()` | 一つ前の画面に戻る。共通の「戻る」と同じ。呼び出し元も再描画する |
| `progress.read()`、`progress.save(next)` | 進行のコピーを読む。初期値は `{}`。保存はオブジェクト全体を置き換える。引数と進行は JSON で保持できるオブジェクトを使う |
| `matches.suspended`、`matches.resume()` | 保存した挑戦の有無と再開操作。再開時に配席や起家を抽選し直さない |
| `matches.abandon(nextProgress)` | JavaScript のモード定義で `"allowAbandon":true` とした場合だけ利用可能。中断した対局を破棄し、同時に進行全体を置き換える。引数を省くと現在の進行を維持する |
| `matches.interruption` | 卓から直接戻った理由。中断は `suspended`、配牌前の取り消しは `cancelled`、読み込み等の失敗は `failed`。それ以外は `null`。再開可否は `suspended` で判定する |
| `matches.result`、`progress.applyResult(matchId, next)` | 未反映の確定結果と、進行の更新を確定する操作。結果がなければ `null`。対象外の ID、反映済みの結果には `false` を返す |
| `statistics.read()` | このモードの `{ matches, temporary }` を非同期で取得する。`temporary` は一時保存しかできなかったときに真 |
| `statistics.exportBackup()`、`statistics.importBackup(raw)` | 成績の JSON 文字列の書き出しと取り込み。いずれも非同期。取り込み時には追加件数を返す。進行や中断局は含まない |

画面の初期化にはモジュール取得を含めて2.5秒の期限がある。非同期の初期化関数は最初の画面を用意した時点で完了させ、長い進行は入力やタイマーに応じて行う。読み込み失敗時には共通の再試行と退出操作を残す。

## 中断、再開、成績

中断破棄は作品側で対象の試合を明示して確認を取る。[実装例](../tests/games/port/trip.js)では `matches.suspended` の間だけ操作を出し、`matches.abandon(saved)` が成功したときに次の対局を選べるようにする。破棄した試合は成績に加えない。確定済みの試合、対象のない状態、二重実行は `false`。他モード、既存の成績、解放済みの人物は維持する。棄権を大会の敗退に数える場合は、その情報を `nextProgress` に含める。台本用の中断位置にはこの操作を使えない。

一局の和了や流局ではまだ章を進めない。連荘や延長を含めて対局全体の最終順位が確定したら、共通側が結果を保存する。プレイヤーが最終結果を確認した後で、作品に読み取り専用の `matches.result` を渡す。

- `status` は `finished`。`attemptId` は開始要求の識別子、`matchId` は実際の対局の識別子。`gameId`、`modeId`、`rules`、`lineup`、`names` も含む。
- `standings` は順位順。各行の `id` は席、`characterId` は人物、`rank` は順位、`score` は持ち点、`points` は順位点を含む精算値。`player` は自分の行。
- `hands` には公開済みの局別の和了者、役、点数などを含む。[公開用の記録](../src/statistics/mode-record.js)から項目を選び、他家の非公開の手牌、牌山、CPU の内部状態は渡さない。配牌の指定は開始時の `scenario` で行う。進行中の局面の書き換えには対応しない。

### 確定結果の例

[中断と結果の試験](../tests/mode-session.test.js)で使う一局戦の `matches.result` から項目を抜粋した。下家が上家から8,000点をロンし、自分は2位になった。

```json
{
  "status": "finished", "gameId": "rail", "modeId": "story",
  "attemptId": "challenge-1", "matchId": "match-1",
  "rules": { "length": "single", "openTanyao": false },
  "lineup": ["me", "a", "b", "c"],
  "player": { "id": 0, "characterId": "me", "rank": 2, "score": 25000, "points": 5 },
  "standings": [
    { "id": 1, "characterId": "a", "rank": 1, "score": 33000, "points": 43 },
    { "id": 0, "characterId": "me", "rank": 2, "score": 25000, "points": 5 },
    { "id": 2, "characterId": "b", "rank": 3, "score": 25000, "points": -15 },
    { "id": 3, "characterId": "c", "rank": 4, "score": 17000, "points": -33 }
  ],
  "hands": [{
    "round": "東一局", "honba": 0, "wind": "東", "riichi": 0, "open": false,
    "draw": "", "delta": 0,
    "wins": [{
      "winner": 1, "loser": 3, "points": 8000, "han": 5, "yakuman": 0,
      "yaku": [{ "name": "清一色", "han": 5, "yakuman": 0 }]
    }]
  }]
}
```

`lineup` と `names` は席番号順。自分と CPU が同じ人物でも、`player` は常に席番号 0 の行になる。三人打ちは `rules.sanma === true` で判別する。

`hands` の `wind`、`riichi`（立直した打牌の順番、未成立なら 0）、`open`、`delta`（局の点数増減）は自分の記録。`wins` は流局なら空で、ダブロンなら2件ある。各和了の `points` は和了点、`winner` と `loser` は和了者と放銃者の席番号。ツモなら `loser` は `null`。自分の和了に限り `code`（和了形）と `turn`（自分の打牌数＋1）が付く。

### 再開時の処理

| 中断した時点 | 再開する処理 |
| --- | --- |
| 対局開始前 | 作品が保存した場面や選択内容を復元する |
| 配牌後 | 同じ配席、ルール、CPU の互換情報、中断局から復元する |
| 最終結果の確認前 | 保存した順位を再表示する。再対局や再精算はしない |
| 確認後、進行への反映前 | 未反映の結果をもう一度作品に渡す |
| 反映後 | 更新済みの場面から再開する。処理済みの結果は渡さない |

[保存処理](../src/games/mode-session.js)は、作品とモードごとに一組の進行、中断局、未反映の結果を扱う。`applyResult` は次の進行と処理済み ID を一回の書き込みで保存する。報酬もこの進行に含める。保存に失敗すると元の結果が残るため、別の保存領域への加算や外部送信をこの操作の前に行うと重複しうる。別タブで保存内容が変わった場合は古い内容の上書きを拒否する。

呼び出し経路はタブごとに保持する。別のタブで開く場合は同じモードの入口から再開する。成績は作品とモードごとに別のデータベースを使う。起動時の再登録では対局 ID が同じ記録を重複させない。モード別のバックアップは第2版で、作品とモードが一致する場合だけ取り込む。フリー対局は従来の第1版を使う。

## 最初の試作と合格条件

- [台本の変換](../tests/story-compiler.test.js)と[進行](../tests/story-runner.test.js)では命令と JavaScript の構文、選択の二重実行、結果の反映、読み直し時の表示と処理を確認する。
- [入口の検査](../tests/game-mode-links.test.js)では未登録の入口、重複、作品外のモジュールを拒否し、通常版の作品一覧に星待麻雀が入らないことを確認する。
- [中断と結果](../tests/mode-session.test.js)と[成績](../tests/mode-statistics.test.js)では不正な対局条件、保存失敗、別タブの更新、結果の二重反映、集計対象外の対局、バックアップの混入を検査する。
- `node tests/game-modes.mjs` ではフリー対局を中断し、雀士一覧から挑戦する。対局中と最終結果で再読込し、進行更新の失敗から復帰する。成績と元の中断局を確かめ、物語からも実際に対局する。[章の分岐](../tests/journey-scenes.mjs)は順位を指定して再戦、進級、結末を両方のテーマで確認する。
- `node tests/game-registration.mjs` では検証用ビルドの配信先で、フリー対局の最終結果から物語へ入り、元の最終結果と操作位置に戻れることを確認する。
- `node tests/challenge-play.mjs` は課題の選択、和了と報酬、開示内容、交換、配り直し、独自モードによる特殊対局の確認と再開を検査する。`node tests/cpu-policy.mjs` は作品専用の CPU を起動し、中断からの復元と応答停止時の代替処理を検査する。
