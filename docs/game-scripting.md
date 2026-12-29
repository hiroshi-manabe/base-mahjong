# 物語の台本と JavaScript

[独自モード](game-modes.md)の `module` に UTF-8 の `.story` ファイルを指定すると、会話、選択、対局、結果による分岐を台本に書ける。章の管理や対戦条件の計算など、作品固有の処理には JavaScript を使える。NScripter のラベルや行末記号を参考にした独自の書式で、既存の NScripter 作品や命令セットとの互換性はない。

## 短い台本を試す

作品の `game.json` に以下のモードを登録する。すでに `modes` がある場合は配列に一件追加する。

```json
{
  "modes": [{
    "id": "short", "label": "小話", "apiVersion": 1,
    "module": "./short.story", "entries": ["start"],
    "links": [{ "screen": "title", "entry": "start" }]
  }]
}
```

同じディレクトリに `short.story` を置く。次の例は専用の画像、音声、JavaScript を必要としない。

```text
*start
終列車まであと少し。一局打ちますか。@
select "打つ", *table, "駅へ戻る", *exit

*table
match single
if rank == 1 goto *win
今回は{{rank}}位。次の列車を待とう。@
goto *exit

*win
窓側の席を手に入れた。@

*exit
end
```

「小話」から「打つ」を選ぶと、一局戦の最終順位を確認した後で `match` の次の行に戻る。「駅へ戻る」はモードを閉じ、元の画面に戻る。[標準表示のテスト用台本](../tests/games/journey/short.story)には人物の表示も含めている。

## 書式と命令

空行、行頭と行末の空白、`;` で始まるコメント行は読み飛ばす。基本は一行一命令。引数は空白で区切る。空白やカンマを含む文字列は二重引用符で囲み、改行や引用符は JSON と同じく `\n`、`\"` と書く。

| 記述例 | 動作 |
| --- | --- |
| `*start` | ラベル。登録した各入口に同名のラベルを置く。大文字と小文字を区別する。途中のラベルにはそのまま進む |
| `澪「発車です」@`、`夜が明けた。@` | 一画面を表示して入力を待つ。標準表示では全体が「名前＋かぎ括弧」の場合に話者を分ける |
| `say "第一章\n星待駅"` | 引用符で本文を指定する。末尾の `@` は不要 |
| `select "乗る", *ride, "待つ", *wait` | 選択肢と移動先の組。本文の直後に同じラベル内で書けば同じ画面に表示する。単独でも使える |
| `goto *ride` | 指定ラベルに移る |
| `if result.player.score >= 30000 goto *bonus` | 左辺は後述の変数のパス、右辺は数値、二重引用符付き文字列、`true`、`false`、`null`。演算子の前後に空白が必要。条件が偽なら次の行に進む |
| `set cleared2 true` | `progress.cleared2` に真偽値を代入する。値には `if` の右辺と同じリテラルを使う。キーは一段のみで、`_story` は予約済み |
| `match single` | 一局戦を開始する。`east` は東風戦、`south` は半荘戦。作品で名前を付けた対局も呼び出せる |
| `mode notebook start` | 同じ作品の別モードを指定入口から開く。戻ると次の行に進む |
| `end` | この入口と引数の再開位置を消してモードを閉じる。ファイル末尾でも同様。作品が設定した進行は残る |

比較には `==`、`!=`、`<`、`<=`、`>`、`>=` が使える。等値判定では型も比較する。未設定の項目は `undefined` なので、未設定を含む判定や複数条件は JavaScript でフラグにまとめる。

本文と選択肢の `{{rank}}`、`{{progress.chapter}}` などは値に置き換わる。文字列、数値、真偽値以外は空文字になる。置換した値を再度展開する処理や、式の評価は行わない。

### 画面と音声

| 記述例 | 動作 |
| --- | --- |
| `chapter "第二章" "挑戦者" "一局戦　2位以内で17を解放"` | 章番号、見出し、目標を指定する。目標を省略すると前の目標を消す。入力待ちは発生しない |
| `bg station` | モードの `backgrounds` または台本の `assets.backgrounds` から背景を選ぶ |
| `show mio left` | 人物を通常の表情で置く。位置は `left`、`center`（省略時）、`right`。台本専用の肖像がない場合、作品の立ち絵を使うには `chapter` が必要。章もなければ名前か ID を表示する |
| `face mio happy`、`hide mio` | 表示中の人物の表情を替える、または人物を消す |
| `bgm night`、`bgm off` | 曲を繰り返し再生する、または止める。対局開始時やモードを離れるときも停止する |
| `se bell` | 効果音を一度再生する |
| `fade 350` | 次の画面を350ミリ秒かけて表示する。簡略演出や視差効果の軽減を選択した場合は省略する |

画像は次の本文または選択肢で反映する。未指定の表情は `normal`、立ち絵がなければ人物名または ID を表示する。音声は作品側で登録した素材を使う。再読込後、ブラウザによっては次の操作まで再生が保留される。

### 章の背景と配色

夜景の明るい部分に章題が重なる場合は、次の例のように `game.json` の該当モードに背景と配色を追加する。JavaScript は不要。画像は作品のフォルダーを起点にして指定する。

```json
{
  "backgrounds": { "station": "./art/station.svg" },
  "chapterStyle": { "tone": "dark", "headingPanel": true, "circle": false }
}
```

```text
*start
chapter "第一章" "終列車" "駅で車掌に会う"
bg station
show mio center
澪「次は海の見える駅です」@
end
```

- `backgrounds` のキーは英小文字か数字から始まる48文字以内の英小文字・数字・`_`・`-`。章のない場面でも使える。画像の縦横比を保って画面を覆うため、縦画面では左右、横画面では上下が切れる場合がある。
- `chapterStyle` は標準の章画面にだけ適用する。`tone` は `light`（既定）か `dark`。背景画像を読み込めない場合の地色、見出しの文字色、会話と選択肢の配色が変わる。`headingPanel` で章番号・題・目標の下地を付ける（既定 `false`）。`circle` で人物の後ろの円を表示する（既定 `true`）。三項目は個別に変更できる。
- `show` は台本の `assets.portraits.mio` があれば、その表情、`normal`、人物名または ID の順で表示を試みる。専用の肖像を登録していないときだけ、章画面でテーマの立ち絵または作品の `art.standing` を使う。立ち絵の取得に失敗した場合も人物名または ID を表示する。発言欄の肖像と立ち絵は別に確認する。[人物画の比率と切り取り](game-customization.md#人物画と卓布の縦横比)も参照。

## 名前を付けた対局

固定の配席や難易度は、`game.json` の該当するモードに `matches` を追加して指定する。同じ条件での再挑戦にも同じ名前を使える。次は[ベース麻雀の定義](../src/games/base/game.json)と[台本](../src/games/base/number-17.story)から第二章を簡略化した例。

```json
{
  "matches": {
    "challenger": {
      "player": "01", "opponents": ["17", "04", "02"],
      "format": "single", "strength": "normal"
    }
  }
}
```

```text
*start
chapter "第二章" "挑戦者" "一局戦　2位以内で17を解放"
17「もうサイコロ振っていい？」@
match challenger
if rank > 2 goto *retry
unlock 17
set cleared2 true
フリー対局で17を選べるようになった。@
end
*retry
今回は{{rank}}位。@
select "もう一度打つ", *start, "戻る", *exit
*exit
end
```

標準の表示では `chapter` を指定すると、章番号、章題、目標を会話と並べて表示する。`show` に作品の人物 ID を指定すると立ち絵を使い、本文の `名前「セリフ」` の名前が表示中の人物と一致すれば、発言欄にその人物の肖像を添える。`face` で `normal`、`happy`、`sad` を切り替える。台本用の肖像を別途指定した人物はそちらを優先する。

四人打ちの相手は下家・対面・上家の順に指定する。三人打ちを使う場合は[モードの対局条件](game-modes.md#対局を呼び出す)に `"table": "sanma"` を指定し、下家・上家の順にする。JavaScript 部分では `ctx.formats` が対応形式の配列となる。未解放の17を下家に指定しても、`unlock` を実行するまではフリー対局で選択できない。`set` で記録した章の達成状況と人物の解放状態は、次の本文を表示するときに結果の受領と一緒に保存する。

- 条件は[独自モードの対局条件](game-modes.md#対局を呼び出す)と共通。`attemptId` は指定できない。新しい対局ごとに自動発行し、中断した対局では開始時の配席とルールを使う。
- 名前は英小文字か数字から始め、英小文字・数字・`_`・`-` で48文字以内とする。`single`、`east`、`south` と `constructor` は使えない。
- `use` で読み込む JavaScript 側の `matches` も併用できる。同一モードで両方に同じ名前を定義すると、台本の開始時にエラーとなる。

## 仲間とフリー対局の解放

[人物の初期設定](game-modes.md#雀士の登場と解放)を `game.json` に書き、条件を満たした場面で次の命令を使う。登録されていない人物 ID は台本の変換時に報告する。

| 命令 | 動作 |
| --- | --- |
| `reveal rin` | 人物紹介を公開する |
| `recruit rin`、`dismiss rin` | このモードの仲間に加える、または外す |
| `unlock rin` | フリー対局で自分と相手の両方に指定できるようにする |
| `unlock rin playable`、`unlock rin opponent` | 自分または相手の片方だけ解放する。いずれも人物紹介を公開する |

以下は星待麻雀の人物で使える例。仲間に加えた時点で凛を自分の席に指定し、勝利した場合だけフリー対局でも選べるようにする。加入と配席は別の操作なので、席を決めるのは `match` に渡す条件の側になる。

```text
use "./guest.js"
*start
reveal rin
recruit rin
凛「ここは私に任せてください」@
match guest
if rank != 1 goto *leave
unlock rin
フリー対局で凛を選べるようになった。@
*leave
dismiss rin
end
```

```js
// guest.js
export default {
  matches: {
    guest: ({roster}) => ({
      player: roster.has('rin') ? 'rin' : 'minato',
      opponents: ['mio', 'saku', 'hotaru'], format: 'single',
    }),
  },
};
```

`js` ブロックからも `roster.unlock('rin')` のように操作できる。解放機能の導入前に保存した章を引き継ぐ場合、`use` 先の `migrateRoster(ctx)` で旧進行から解放状態を設定できる。再開する本文の前に追加した命令は通常の復元では実行されないため、この関数で補う。保存に失敗して再実行しても同じ状態になるようにする。[星待麻雀の移行例](../tests/games/journey/ticket.js)を参照。

## JavaScript の組み込み

一度だけ使う処理は `js { ... }` に書く。改行と `await` が使える。各ブロックは独立した非同期関数で、ローカル変数を次のブロックへ渡す必要があれば `progress` か `view` に記録する。ブロックの `return` はその関数だけを終了する。

```text
*start
match east
js {
  const lead = result.standings[0].score - result.player.score;
  progress.close = rank === 2 && lead <= 1000;
}
if progress.close == true goto *close
最終順位は{{rank}}位。@
end

*close
あと少しで首位だった。@
end
```

| 変数 | 内容 |
| --- | --- |
| `progress` | モード内で共有する進行の作業用オブジェクト。章、達成状況、報酬などを代入する。`_story` は予約名 |
| `view` | 入口と引数ごとに復元する表示状態。`bg`、`actors`、`bgm`、`chapter` は組み込み命令が使う。章は `{number, title, goal}` の形式で、目標の省略時は `goal` が空文字になる。作品固有の項目を追加できる |
| `result`、`rank` | 当該経路の直近の[確定結果](game-modes.md#中断再開成績)と自分の最終順位。結果がなければ両方とも `null`。局単位の記録は `result.hands` |
| `entry`、`params`、`players` | 入口 ID、入口の引数、人物の ID と名前。雀士一覧からの挑戦なら `params.characterId` が対象 |
| `roster` | [人物の公開・解放と仲間の操作](game-modes.md#雀士の登場と解放)。`ctx.roster` と同じオブジェクト |
| `statistics`、`layer`、`signal` | モードの成績、描画先、終了の通知。非同期処理後に `signal.aborted` を確認する |
| `ctx` | 上記の値と `helpers`、`assets`、`art`、`chapterStyle`、`navigation`、`prefs`、`effects` を持つ。台本の外の関数にはこのオブジェクトを渡す |

### 共通処理と素材を別ファイルに置く

最初のラベルより前に一度だけ `use "./options.js"` と書く。台本から見た相対パスで `.js` または `.mjs` を指定し、通常の ES モジュールとして既定エクスポートを読み込む。必要な項目だけ定義すればよい。

```text
use "./options.js"

*start
bg station
show mio right
bgm night
se bell
fade 300
澪「次は海の見える駅です」@
match train
stamp 乗車済
js { progress.stars = ctx.helpers.stars(rank); }
切符に{{progress.stars}}個の星がついた。@
end
```

以下の素材名は作品内のファイルに合わせる。画像や音声を用意しない場合は `assets` を省略できる。

```js
export default {
  matches: {
    train: ({progress}) => ({
      player: 'minato', opponents: ['mio', 'saku', 'hotaru'],
      format: 'single', theme: progress.chapter === 2 ? 'dawn' : 'night',
    }),
  },
  commands: {
    stamp({progress}, name) { progress.stamp = name; },
  },
  helpers: { stars: rank => 4 - rank },
  assets: {
    backgrounds: { station: new URL('./station.webp', import.meta.url).href },
    portraits: { mio: {
      normal: new URL('./mio.webp', import.meta.url).href,
      happy: new URL('./mio-happy.webp', import.meta.url).href,
    } },
    music: { night: new URL('./night.mp3', import.meta.url).href },
    sounds: { bell: new URL('./bell.wav', import.meta.url).href },
  },
};
```

- `matches` には[対局条件](game-modes.md#対局を呼び出す)またはそれを返す関数を置く。対局の新規開始時にだけ関数を呼ぶ。
- `commands` は `(ctx, ...args)` で呼ぶ。引数は数値に見えても文字列。独自命令を追加でき、`bg` などの演出命令も同名の関数で差し替えられる。関数が返した Promise の完了後に次の行を実行する。
- `render(ctx, {text, choices, resume})` を指定すると画面を作品側で描ける。本文と各 `choice.text` は文字列として扱い、選択時に `choice.choose()` を呼ぶ。`resume` は中断局の再開画面で真。描画時の `ctx.signal` はその画面の選択確定時にも中断される。イベント登録に `{signal: ctx.signal}` を渡す。画面の初期化は入力を待たずに完了させる。
- 台本も通常の JavaScript と同じ権限で動く。作品のソースとしてレビューし、ビルドに含める。保存データやプレイヤーの入力をコードとして実行する機能はない。

### 作品に登録済みの画像を使う

モードの `backgrounds` は標準表示と独自の `render` のどちらでも `ctx.assets.backgrounds` から引ける。`options.js` にも `assets.backgrounds` や `chapterStyle` を指定すると、キーが重なる項目だけ JavaScript 側が優先される。例えば結果画面と同じ絵を駅の背景にする場合は、上の `backgrounds` を省き、作品で `"art": {"result":"./art/station.svg"}` を登録して次のように書ける。

```js
export default {
  assets: ({art}) => ({ backgrounds: { station: art.result } }),
};
```

`assets` の関数はモードを開くときと復元するときに同期で呼ぶ。独自の `render(ctx, frame)` でも `ctx.art.standing('mio')` で立ち絵、`ctx.art.portrait('mio','happy')` で表情の URL を取得できる。[卓上拡張と共通の画像 API](game-extension-api.md#登録済みの画像)を使うと、同じファイルをもう一度 Vite に取り込まずに済む。

## 保存と更新

`progress` と `view` は JSON で保存できる値に限る。本文や選択肢で入力を待つとき、別モードを開くとき、対局開始時、終了時に進行を保存する。画面の復元時には背景、人物、曲を再設定する。表示に到達する前の命令、効果音、フェードは繰り返さない。

対局開始の記録と台本の再開位置は一回で保存する。対局を中断した場合は同じ卓に戻る。最終結果の確認後は次の保存時に結果の受領と進行の更新をまとめて行う。対局が連続する場合は次の開始操作を待つ。保存前に中断すると JavaScript が再実行される場合がある。報酬は `progress` に書き込み、外部送信が必要なら対局 ID などで重複を防ぐ。

再開位置は入口と引数の組ごとに、ラベル、ラベル内の停止命令の通し番号、種類で記録する。対局名と呼び出すモードも照合する。本文の修正や別のラベル内での行追加は位置を変えない。同じラベル内に停止命令を追加すると番号が変わりうるため、継続したい場面に個別のラベルを付ける。互換性を失う変更では `options.js` の `version`（既定値 1）を変更して誤った位置からの再開を防ぐ。版や停止位置が一致しない場合は保存を上書きせずに停止する。自動移行は行わない。

## 星待麻雀での確認

`npm run dev -- --mode framework` を実行し、表示された URL に `?game=journey` を付ける。通常のビルドには検証用の星待麻雀を含めていない。

1. タイトルの「物語」から「話す」を選ぶ。選択肢や会話の途中で再読込し、続きを確認する。
2. 「対局開始」で一局戦を行う。1位なら次章、ほかの順位なら再挑戦となる。「旅の手帳」を開いて戻ると元の画面を再表示する。
3. 初期の雀士一覧には四人と名前のない枠がある。第二章に進み、凛と岳のプロフィールを確認する。まだフリー対局では選べない。
4. 第二章で「話す」から「凛と交代」を選ぶ。自分の席が湊から凛に変わり、対局を中断してもその席で再開できる。
5. 第二章で1位になった後、「もう一度旅に出る」で湊に戻る。フリー対局では凛と岳を自分にも相手にも選べる。
6. 雀士一覧の「この人に挑戦」で相手を選ぶ。対面との順位を比較し、章の進行を保ったまま人物別の結果が残ることを確認する。

[台本](../tests/games/journey/journey.story)には章、会話、対局後の集計、選択肢を置いた。[切符の表示と対局条件](../tests/games/journey/ticket.js)は `use` で読み込む。`legacyMatch(ctx)` は旧 JavaScript 版で開始した対局に台本の再開位置がない場合に、対応する `match` のラベル名を `*` なしで返す。[手帳](../tests/games/journey/notebook.js)は独立した JavaScript モードで、表示中の切符から `ctx.navigation.open` で開く。

[コンパイラ](../scripts/story-compiler.mjs)は入口、ラベル、分岐先、組み込み命令の引数の数、JavaScript の構文を検査する。`use` がない台本ではビルド時に対局名も検査する。未登録の命令や `use` がある台本の未登録の対局名は実行時に検出する。開発時のコンソールで台本のファイル名と行を確認できる。一度に1,000命令を実行しても入力待ちなどに到達しない場合は処理を止める。

```sh
node --test tests/story-compiler.test.js tests/story-runner.test.js tests/mode-session.test.js tests/roster*.test.js
node tests/base-story.mjs
node tests/game-modes.mjs
node tests/game-registration.mjs
```
