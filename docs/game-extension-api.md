# 作品の JavaScript 拡張

[作品の設計](game-customization.md)　·　[実装計画](game-customization-plan.md)

物語や大会の画面は [独自モード](game-modes.md)として `game.json` の `modes` に登録する。対局の呼び出しと結果の受け取りはモードの API を使う。会話と分岐には [台本と JavaScript の併用](game-scripting.md)も選べる。以下の `extensions` は対局や画面を構成する個々の表示や演出を扱う。

## 組み込み方

静的な作品定義はそのまま使い、`game.json` に必要な処理だけを追加する。次は役満の冒頭に光を重ねる例。`./halo.js` は作品フォルダー内の相対パスである。

```json
{
  "extensions": [
    {
      "id": "halo",
      "apiVersion": 1,
      "target": "win.yakuman.opening",
      "mode": "augment",
      "module": "./halo.js"
    }
  ]
}
```

[白卓](../tests/games/plain-table/game.json)には拡張がない。[白卓・演出](../tests/games/plain-plus/game.json)では役満と成績の二つを登録している。サンプル同士の作品IDは別になっている。同じ作品で演出を外す場合は `extensions` の該当要素だけを削除し、作品IDは変えない。

拡張は内容を確認して一緒にビルドする ES モジュールに限る。[定義の検査](../scripts/game-files.mjs)で登録IDの重複、対象と方法の組み合わせ、版、ファイルの存在を調べる。対象ごとの置換は一件まで。外部からコードをダウンロードして追加する機能はない。同じページの JavaScript にはブラウザによる隔離がないため、信頼できないコードを実行しない。

## 呼び出しと後始末

モジュールの既定エクスポートは一つの引数を取る関数とする。関数は非同期でもよい。`settings` は呼び出し時の作品名 `title`、画面の種類 `design`、現在のテーマ `theme`、背色 `finish`、テーマに設定があれば強調色 `accent` を含む。`data` と購読時の値は対象別に必要な項目だけを取り出した読み取り専用の値とする。

- `signal` はこの呼び出し専用の `AbortSignal`。描画には割り当てられた `layer`、または `table.renderer` と[手の描画](game-discard-hand.md)の場合は描画用の `ctx` だけを使う。共通側が中断時に領域と購読を破棄する。拡張が始めたタイマー、アニメーション、音声、領域外のイベントリスナーは `signal` の中断に合わせて拡張自身が止める。処理を再開するときは `signal.aborted` を確認する。
- 時間制限のある演出の `durationMs` はモジュールを読み込んだ後に残っている時間。共通側は拡張の終了を待たずに次の演出や操作へ進む。登録順に描画領域を用意し、読み込みの完了順で重なり順が変わらないようにする。
- 卓上操作と成績画面は初期化に限り2.5秒を上限とする。正常に開始した後は対局や画面を閉じるまで使える。`subscribe(callback)` は直近の状態と以後の更新を渡し、解除用の関数を返す。
- `replace` では別の領域に描き終わるまで標準表示を保つ。`layer.append(renderDefault())` とすれば、置換確定時にその場所へ共通部品が入る。元の操作やイベント処理は残る。挿入先は一つで、何度呼んでも同じ要素を返す。
- 読み込み失敗、初期化中の例外、期限超過があっても共通の操作と対局進行は続く。遅れて完了した置換を適用しない。失敗時は作品ID、登録ID、対象、処理段階を開発者コンソールに記録し、例外に含まれる局面や保存内容を出力しない。同期処理が長時間実行される場合や、拡張が独自に保持した参照による副作用までは防げない。

## 登録済みの画像

描画用の拡張（`table.geometry` を除く）、[独自モード](game-modes.md)、[台本の描画](game-scripting.md#作品に登録済みの画像)に渡す `art` は、現在の作品の画像 URL を返す。未登録の画像・人物・ポーズは `null` になる。URL は画像要素の `src` にそのまま渡せる。配信先のサブディレクトリや作品 ID を追加する必要はない。

| 呼び出し | 対象 |
| --- | --- |
| `art.standing(id)` | テーマの立ち絵、指定がなければ `art.standing`。人物 ID は `art.ids` の別名を適用する前の値 |
| `art.portrait(id, pose)` | `art.portraits`。ポーズは `face`（省略時）、`happy`、`sad`、`rest`、`call`、`riichi`、`win`、`yakuman`。番号を合成する肖像には画像 URL がない |
| `art.result` | 作品の `art.result` に指定した画像 |
| `art.image('./beacon.svg')` | この作品で登録済みの画像の相対パス。`game.json` があるフォルダーを起点にする。別作品のパス、未登録のファイル、外部 URL は対象外 |

例えばタイトルのレイヤーに `"image": "./art/logo.svg"` を指定し、同じロゴを `table.stage` にも描く場合は次のように書く。実際の配置では、文字や手牌と重ならない位置を選ぶ。

```js
export default function ({ layer, art }) {
  const src = art.image('./art/logo.svg');
  if (!src) return;
  const image = new Image();
  image.src = src;
  image.alt = '';
  image.style.width = '10%';
  layer.append(image);
}
```

[灯台の卓の定義](../tests/games/port/game.json)と[モード](../tests/games/port/trip.js)も同じ灯台の絵を参照している。作品定義と Vite の `import` や `new URL(..., import.meta.url)` の両方から同じ素材を指定すると、ビルドで別のファイルや埋め込み画像が作られる場合がある。モジュール専用の素材は従来通り `import` できる。

## API 版1で登録できる対象

| 対象と方法 | 入力と用途 | サンプル |
| --- | --- | --- |
| `profile.chart`　`replace` | [人物別の打ち方](game-profiles.md)のグラフ。表示するグラフがある場合に `data` で人物 ID の `id`、`format`（`yonma` または `sanma`）、任意の `style`、項目名 `axes`、値 `stats` を渡す。人物や人数を変更すると前の描画を終了する | [北の二人](../tests/games/triad/chart.js) |
| `screen.transition`　`augment` | [画面の出入り、着席、局名、配牌](game-transitions.md#レベル2での追加描画)の区間名と表示時間を受け取り、入力を受けない層に描画する | [方位目盛](../tests/games/slate/transition.js)・[走査線](../tests/games/voltage/transition.js) |
| `table.stage`　`augment` | 常設の描画領域で公開情報を購読する。和了時には対象の位置と時間を取得できる | [実況と和了牌の光](../tests/games/voltage/stage.js) |
| `table.phase`　`augment` | [宣言、和了牌の強調、倒牌、結果の開始](game-phases.md)に合わせて座席や対象の位置を取得する | [名札の縁取り](../tests/games/voltage/pulse.js) |
| `table.geometry`　`replace` | `physical` の卓で論理寸法・人数から配置目標を返す同期関数。通常の演出用の引数は渡さない | [設定例と例外の範囲](game-geometry.md#レベル-2-での配置指定) |
| `table.discardHand`　`augment` | [打牌時の手](game-discard-hand.md)。手を伸ばす、牌を運ぶ、手を引く各段階の描画。1作品につき1件まで | [画像と追加描画の検査](../tests/discard-hands.mjs) |
| `table.drawHand`、`table.meldHand`、`table.winHand`、`table.tenpaiHand`、`table.notenHand`　`augment` | [ツモ・副露・倒牌時の手](game-discard-hand.md)。各対象につき1件まで。動作と席を受け取り、倒牌では両手を片手ずつ描く。牌種は渡さない | [描画例](../tests/games/plain-table/action-hand.js) |
| `table.renderer`　`augment` | [遠近表示の河](#打牌の動きと追加描画)で、打牌の進み方を変えたり動く牌に絵を重ねたりする。1作品につき1件まで | [雷閃の円弧](../tests/games/voltage/arc.js) |
| `result.win`、`result.settlement`、`result.final`　`replace` | [和了形、役、点棒移動、最終順位](game-results.md)の確定値を使って本文を置き換える | [碧岸](../tests/games/slate/result.js)・[雷閃](../tests/games/voltage/result.js) |
| `win.yaku`　`augment` | 読み上げる役ごとに和了者の絵の上、見出しの下に装飾を追加する。操作は受け付けない | [朝日](../tests/games/slate/reading.js)・[放電](../tests/games/voltage/reading.js) |
| `win.yakuman.opening`　`augment` | `data.kind` は `ron` または `tsumo`。`winner` は席番号、`yakuman` は倍数、`counted` は数え役満のとき真。冒頭の絵に入力を受けない領域を重ねる | [光を重ねる](../tests/games/plain-plus/halo.js) |
| `table.discard`　`observe` | `data` に対局内の通し番号 `seq`、捨てた席 `player`、牌 `tile`、宣言牌かどうか `riichi`、その席で[代替の判断](#対局中の通知)を継続中かどうか `cpuFallback` が入る。`tileName(code)` で牌名を取得し、`caption(text)` で短い字幕を出せる | [文字実況](../tests/games/kyokuten/commentary.js) |
| `table.tools`　`augment` | 対局操作欄に領域を追加する。`subscribe` で全席の `id`、`name`、`wind`、`score`、`cpuFallback` を受ける。`id` は 0 が自分、1 が下家、四人打ちでは 2 が対面、3 が上家。三人打ちでは 2 が上家 | [点差](../tests/games/senpu/scores.js)・[挨拶](../tests/games/hanakari/stickers.js) |
| `table.waitPreview`　`replace` | 自分が確認中の打牌候補または現在の待ち。作品とプレイヤーが有効にした項目だけを `data` に渡す。牌名は `tileName` で取得する。操作と配置は共通側が管理する | [項目一覧と例](game-wait-panel.md#レベル-2-で内容を差し替える) |
| `table.riichi`　`replace` | `data` に `player`、`wind`、`name`、小型表示のとき真となる `compact` が入る。宣言牌を避けて確保した領域の中だけを差し替える | [テーマ色を使った立直表示](../tests/games/yako/riichi.js) |
| `replay.panel`　`augment` | 牌譜の一覧表示に領域を加える。`subscribe` で現在の手順、表示中の手牌、開示中の牌山を受け、`seek`、`play`、`pause` で再生を操作する | [再生中の局の配牌に戻る例](replay.md#作品からの指定) |
| `stats.screen`　`replace` | 成績画面の本文を置換する。`subscribe` で集計値を受け、`actions` で共通操作を呼ぶ。閉じる操作は共通側に残る | [成績の見出しと絞り込み](../tests/games/plain-plus/stats.js) |

### 席と作品情報の表示

`table.tools` の `actions` から[卓上の共通操作](game-hand-controls.md#レベル-2-から利用する)を呼び出せる。設定で配置できるボタンは [controlLayout](game-control-layout.md) を使うと、操作禁止、退避、メニューからの選択を共通処理で扱える。

[部品名による卓の装飾](game-table-parts.md)、[手牌欄の行構成](game-rack.md)、[選択肢の個別配置と局名・持ち点表示](game-action-layout.md)、[打牌候補・待ちの情報と配置](game-wait-panel.md)はレベル 1 で指定できる。卓の内部要素を探す処理は不要。作品固有の進行や応答だけを拡張に分けられる。

`table.tools`、`table.stage`、`table.discard` はコンテキストの `match` で次の読み取り専用の値を受け取る。

| 項目 | 内容 |
|---|---|
| `gameId`、`modeId`、`entry` | 作品、モード、入口の ID。フリー対局は後二つが `null` |
| `table`、`lineup` | `yonma` または `sanma` と、席番号順の人物 ID。自分と相手に同じ人物を選べるので、席の判別には席番号を使う |
| `data` | モードから `matches.play` の `display.data` に明示した JSON オブジェクト。省略時は空のオブジェクト。進行や対局の保存データ全体は渡さない |

`display` は `label`（80 字以内）、`details`（見出しがあるときだけ、1,000 字以内）、`data` の任意の組み合わせ。JSON にした全体で UTF-8 の 4,096 バイト以内。見出しだけなら JavaScript の拡張は不要。対局開始時の値を中断局と一緒に保存する。

`table.tools` と `table.stage` では `hud.show({label,details,action})` で拡張ごとに一件を更新する。見出しは必須。詳細と操作一つは省略できる。操作には 32 字以内の `label` と、メニューを閉じてから呼ぶ関数 `run` を指定する。`hud.clear()` と拡張の終了で表示を消す。上部に空きがあるときは短い見出しを置く。卓上メニューでは画面の大きさにかかわらず各項目の全文と操作を確認できる。更新した表示は再開時に購読値から作り直す。

```js
// table.tools の購読値は席の配列
export default function ({match, hud, subscribe}) {
  subscribe(players => {
    const me = players.find(p => p.id === 0);
    hud.show({label:me.name + '　' + me.score + '点', details:match.lineup[me.id]});
  });
}
```

[灯台の卓の表示切替](../tests/games/port/log.js)は `table.stage` の例。この場合は `subscribe(({players, remaining, event, resume, reducedMotion}) => { … })` のように、局面から席の配列を取り出す。`resume` は保存局面の復元時や文書が非表示のときに真になる。点数や残量の表示は更新し、以前の音や効果は再生しない。`reducedMotion` はゲームの簡易演出または OS の動き軽減が有効な場合に真になる。

### 対局中の通知

`table.stage` と `table.tools` では各席の `players[id].cpuFallback`、`table.discard` では打牌者の `data.cpuFallback` を確認する。独自 CPU が停止し、その対局で[代替の判断](game-cpu.md#実行と中断再開)に切り替わった席では真になる。例えば、その人物の独自戦術を前提とした解説を止めることができる。自分の席、通常の動作中、候補 ID の不一致で一手だけ代替した場合は偽。中断から再開すると登録済みの CPU を再び使うため、以前の通知を保持せず購読値から判定し直す。呼び出し回数、失敗の理由、例外の内容は渡さない。

同じ打牌の再描画、立直棒の確定、中断局の再開で過去の打牌を重ねて通知しない。通常の字幕は次の打牌や宣言、画面を隠したとき、または1.45秒の経過で消す。宣言牌を通知するときは字幕を抑制する。通知には他家のツモ、手牌、待ち、操作候補、牌山を渡さない。

役満は和了者ごとに一回の演出とする。複合役満でも一回で、役の再生、結果からの再開、通常和了では呼び出さない。動きを減らす設定では役満の追加演出を省き、立直は標準の簡易表示を使う。スキップしても発声、精算、次局の開始を拡張から要求する必要はない。

### 一つの役を読む間の演出

`{ "id":"light", "apiVersion":1, "target":"win.yaku", "mode":"augment", "module":"./reading.js" }` を登録する。共通の[役名画像と明細](game-results.md#役名と打点区分の画像)はそのまま使える。

- `data.kind` は `ron` または `tsumo`、`winner` は和了者の席番号。`name` は読み上げの識別名、`label` は画像を使わない場合の表示名、`han` と `yakuman` はこの役の翻数と役満の倍数（該当しない方は0）、`value` は「2 翻」などの表示文字列。`limit` は手全体の打点区分で、満貫未満は「和了」。
- `index` は0から始まる発声の番号、`total` は発声回数、`rows` は明細の行番号の配列（0始まり）。例えば `name` が「ダブ東」なら `label` は「場風 東・自風 東」などで、2行を1回で読む。配列を含め読み取り専用。
- 表示開始時に呼ぶ。音声の読み込みや先行する発声の終了を待っている間も同じ役が表示される。音声出力の開始を保証する通知ではない。音声を切った場合にも呼び、短縮表示と動きを減らす設定では省く。役の再生では再び先頭から呼ぶ。
- 次の役、精算、スキップ、中断の時点で `signal` を中断し領域を破棄する。表示時間は最低表示時間と音声の長さで変わるため `durationMs` は未定義。拡張から共通の進行を待たせることはできない。精算本文を差し替える場合は別の `result.win` を使う。

### 成績

購読時の `tab` は0から始まるタブ番号、`title` はその見出し。`filters` は現在の絞り込み条件。対象の対局数 `matches`、局数 `hands`、順位別の回数 `ranks`、平均順位 `avgRank`、平均得点 `avgScore`、和了率 `winRate`、放銃率 `lossRate` が入る。該当する分母が0の平均・割合は `null` となる。

- `actions.setFilter(key, value)` は `format`、`strength`、`opponent`、`recent` と、共通の選択肢にある文字列値を受ける。
- `actions.showTab(index)` は0〜4のタブを選択する。絞り込みとタブ選択は無効な値や終了後の要求には `false` を返す。
- `actions.exportBackup()` は絞り込み前の全対局を共通機能で書き出す。取り込みや個別履歴の表示には `renderDefault()` で共通部品を組み込む。

## 遠近表示の卓の設定

レベル1では `game.json` の `table.rendering.mode` を `"physical"` にすると、遠近表示の河、山牌、副露、手牌を Canvas 2D で描く。[碧岸麻雀](../tests/games/slate/game.json)では `wall: "tiles"` を併用し、積んだ牌を上下別々に描く。山の表示有無は従来どおり `table.wall` で決まる。平行表示では設定にかかわらず従来の描画を使う。投影方法を指定するには別途 `table.projection` を設定する。

河と山、他家の手牌と副露は同じ視点から投影する。自家の手牌と副露は操作欄の幅を維持するため、同じ形状・材質を別の視点から描く。手牌の傾きは直立を0度、牌面を上にして倒した状態を90度とする。山の裏や他家の伏せ牌について牌種の情報は受け取らない。[描画と検査の範囲](mahjong-game-design.md#卓上の牌と操作欄の投影)を参照。

投影条件は対局開始前に配置計算にも渡す。通常の表示では描画モジュールを読み込まない。対象の作品でモジュールを2.5秒以内に取得できない場合や、Canvas の初期化・描画に失敗した場合は、同じ局のまま標準の描画で続ける。失敗した対局の途中で描画方法を再変更しない。平行表示への切り替えは失敗に含めない。

各項目は省略でき、入れ子の中も項目単位で[既定値](../src/games/render-options.js)を補う。不明な項目や範囲外の値はビルド時にエラーになる。

| `table.rendering` 内の項目 | 既定値 | 指定範囲と意味 |
| --- | --- | --- |
| `mode` | `classic` | `classic` は従来の描画、`physical` は遠近表示の卓と自家の操作欄の牌に疑似3Dを使用 |
| `camera.pitch` | 24 | 15〜42度。真上からの傾き |
| `camera.verticalScale` | 1 | 0.8〜1。山のない遠近卓の投影後の縦倍率。山を置く場合は山に合わせて算出する。中央表示と自家の操作牌の寸法は独立 |
| `camera.focal` | 1 | 0.7〜2。卓の基準焦点距離に掛ける倍率 |
| `tile.aspect`、`tile.thickness` | 1.34、0.72 | 短辺を1とした長辺（1.25〜1.45）と厚さ（0.55〜0.8） |
| `handView` | `"solid"` | `"face"` は操作中の自家の手牌を正面から表示する。手牌の間隔、ツモ牌、入力範囲、副露、他家、河は変えない。`"solid"` は通常の立体表示 |
| `handTilt` | 38 | 0〜55度。自家の手牌を立てた状態から卓の中央に向けて傾ける角度 |
| `material.back`、`material.ivory` | `null`、`"#fffaf0"` | 背色と牌本体の色を `#RRGGBB` で指定。背色の `null` はテーマに従う。利用者が明示的に選んだ背色を優先する |
| `material.sideRound`、`material.endRound` | 0.06、0.08 | 短辺を1とした牌面の左右の縁（0.02〜0.1）と上下の縁（0.02〜0.14）の丸み |
| `material.gloss` | 1 | 0〜2。光沢の強さ |
| `material.faceGloss`、`material.backGloss` | `material.gloss` | 0〜2。表・裏の光沢を個別に指定 |
| `material.faceTexture`、`material.backTexture` | 画像なし | 表の地模様と裏の共通画像。作品内の `./` で始まる画像パス |
| `material.markings` | 標準の絵柄 | 牌種コードから画像パスへの対応。赤五と白を含む37種から選択 |
| `light.brightness`、`light.shadow` | 1、1 | 明るさ（0.65〜1.4）と卓布に落ちる影の濃さ（0〜1.5） |
| `placement` | `natural` | `natural` は通常の捨て牌の位置と角度に小さなずれを加える。`aligned` は整列。立直宣言牌はどちらも横向き |
| `maxWidth` | 1024 | 320〜2048の整数。内部描画領域の長辺の上限（画素）。卓の論理寸法や端末の画素比とは別に指定する |
| `samples` | 3 | 2または3。1画素を2 × 2点または3 × 3点で計算する。倒牌中の牌だけ途中の姿勢を1点で計算する |
| `motion.duration` | 300 | 80〜300の整数（ms）。打牌の開始から接地までの時間。高速では55 msを上限とする |
| `motion.callPause` | false | 遠近表示の物理描画で、鳴きやロンを手動で見送れる場合に限り、返答まで打牌を仮置きする。通常は本来の位置より打牌者側へ短辺の32%、狭いときは16%ずらす。返答後は卓に接したまま100 msで整列する。接触音は最初の着地時に一度だけ鳴らす |
| `motion.lift` | 0.3 | 0.05〜0.45。短辺を1として、既定の持ち上げ高さに指定値と0.3との差を加える。手牌や山を越えるのに必要な高さを優先する |

## 打牌の動きと追加描画

他家の手出しの始点だけを変える場合は、レベル1の [`table.opponentTedashi`](game-customization.md#他家の手出しの始点) を指定する。描画拡張の登録は不要。

レベル2では `table.rendering.mode` が `"physical"` の作品に限り、次のように `extensions` に1件だけ登録できる。[雷閃麻雀の定義](../tests/games/voltage/game.json)と[円弧の描画例](../tests/games/voltage/arc.js)を参照。

```json
{ "id": "arc", "apiVersion": 1, "target": "table.renderer", "mode": "augment", "module": "./arc.js" }
```

モジュールの既定エクスポートは `{ register, settings, signal }` を受け取り、初期化中に `register(callback)` を1回呼ぶ。初期化は非同期でもよく、上限は2.5秒。初期化完了前に始まった打牌は共通側の動きのまま終了する。

各打牌の開始時に `callback(data)` に渡すのは、公開された打牌の `seq`、`player`、`tile`、`riichi` と、速度調整後の `durationMs` に限る。`data` は読み取り専用。戻り値は次の関数の一方または両方を持つオブジェクトとする。その打牌だけ拡張を使わない場合は何も返さない。

- `ease(t)` は牌を持ち上げて着地点の真上まで運ぶ区間の進み方を指定する。全体の経過率が0.93125に達するまでを0〜1に換算した値を受け取り、0以上1以下の有限数を返す。共通側が始点と接地時点を固定し、直前の位置より経路を逆行しないようにする。最後の牌1枚分の落下と、仮置き後の整列は共通側が処理する。
- `paint(ctx, frame)` は入力を受けない専用の Canvas に描く。`frame.progress` は速度曲線を反映した打牌全体の進み具合（0以上1未満）。`frame.x`、`frame.y` は投影した牌面の外接矩形の中心、`frame.width`、`frame.height` はその幅と高さ。座標と寸法の単位は Canvas 内部の画素で、原点は左上。各フレームで描画領域を消去し、呼び出し後に描画状態を復元する。`ctx` は呼び出しの間だけ使う。

`callback`、`ease`、`paint` は同期関数とする。例外、Promise の返却、範囲外の進み具合などを検出した場合は、[拡張の実行処理](../src/games/render-hooks.js)がその対局の当該拡張を停止する。途中まで描いた追加画像を消し、共通側で打牌を続ける。

短縮表示や動きを減らす設定では、打牌時の移動と追加描画を省く。対局の再開時に過去の打牌を再生しない。飛行経路を安全に確保できない場合も、共通側で牌を所定の位置に置く。打牌音は接地を描いた最初のフレームで一度鳴らす。表示を省いた場合は確定時に鳴らす。拡張側で同じ音を重ねる必要はない。

## 検証

[卓の設定と打牌拡張の検査](../tests/physical-options.test.js)は `node --test tests/physical-options.test.js` で実行する。既定値、設定の範囲、重複登録、初期化前の打牌、公開情報の範囲、描画中の例外と対局終了時の後始末を確認する。[ブラウザの検査](../tests/physical-rivers.mjs)では操作、背色の優先順位、四席の副露、倒牌の最初と最後の画素、打牌中と自家の手牌の描画領域の喪失、標準表示への復帰を確認する。

[単体テスト](../tests/game-effects.test.js)を `node --test tests/game-effects.test.js`、[対局と表示のテスト](../tests/game-effects.mjs)を `node tests/game-effects.mjs` で実行する。後者は試験用の作品を含む開発サーバーを起動する。通常の作品一覧に試験用の作品は含めない。

同じ配牌で親が天和と国士無双を和了したとき、拡張の有無や失敗にかかわらず最終持ち点と成績が一致することを確認する。通常の和了では役満用モジュールを取得しない。卓上操作ではブラウザが最前面として扱う要素と実際のボタンを照合し、成績では表示を差し替えた後も共通の集計条件を変更でき、該当作品のデータを書き出せることを確認する。

## 卓上演出の比較実験

`npm run dev -- --mode framework` で起動し、表示された開発サーバーの `/tests/level2.html` を開く。[比較画面](../tests/level2.html)の上部で作品と局面を選ぶ。局面の切り替えは再配牌または中断局からの再開となる。比較画面内での対局、成績、設定はメモリーにだけ保持する。

[レベル1の演出を比較する手順](game-effects.md#試し再生)では、満貫未満、満貫、役満のロンとツモ、立直宣言牌へのロンと槍槓の局面を指定できる。和了牌の演出を選ぶと、レベル2での重複を避けるためレベル1に戻る。

- **四槓**　最初のツモで止まる。カンの候補で一萬、東、一索、一筒の順に選ぶと、4回の暗槓と嶺上ツモを確認できる。残り69枚から65枚まで、表示牌は1枚から5枚まで変化する。
- **手動**　残り29枚の中盤から自由に打てる。**一局戦** は新しい配牌で始まる。**ホーム** は各作品のタイトルを開く。横幅が狭い場合は家のアイコンで表示する。
- **打牌・リーチ・ポン・ロン・ツモ・役満・流局**　同じ[中断局](../tests/fixtures/game-scenes.mjs)を復元し、対局画面のボタンを操作してその場面へ進む。「もう一度」で繰り返せる。

上部の選択欄で同じ中断局を開き直す。「L1 作品設定」は拡張を一件も登録しない。「L2 ＋演出」は全登録を有効にする。「標準卓＋演出」は従来の試験で、投影指定だけを残して卓の設定と `table.stage`、`table.phase`、`table.renderer`、手の描画の全6項目、`table.geometry` を外す。作品の登録方式は共通で、レベルの切り替えはこの開発画面だけにある。

`/tests/level2.html?game=slate&scene=kan&theme=shell&level=1&fit=1` のように指定できる。`theme` は作品のテーマIDで、省略時は先頭のテーマを使う。`themeOptions.<ID>.material` で上表の `faceGloss`、`backGloss`、`faceTexture`、`backTexture`、`markings` を[上書きできる](game-customization.md#牌の表と裏の画像)。`level=1` を省けば拡張あり。`stock=1` は標準卓。寸法ボタン（`fit=1`）では作品指定の横長の論理画面を表示領域に合わせ、解除すると可変寸法に戻す。寸法ボタンの切り替えでは局を読み直さない。[撮影と比較の手順](../scripts/level2-study/README.md)も参照。

| 作品 | 静的な指定 | JavaScript の例 |
| --- | --- | --- |
| [彩光麻雀](../tests/games/atelier/game.json) | 点差、同牌、現物、和了時の強調、人物画、立直棒と音、ドラ、待ち、残高の推移 | 登録なし |
| [碧岸麻雀](../tests/games/slate/game.json) | 四辺の山、下側の操作帯、横専用の1024 × 768、操作・発声画像、宣言者側での縮小表示 | 点差照会、役ごとに昇る朝日、和了明細、隣接順位との点差 |
| [雷閃麻雀](../tests/games/voltage/game.json) | 横専用の1144 × 582、両隅の操作帯、操作画像、各家を向く点数、手前の操作、和了牌の強調と同時に出す発声 | 文字実況、翻数による放電の色の変更、席札の強調、放銃牌への光と自家のツモ牌を挟む演出、四席を保った最終順位 |

### 卓上の常設領域

[table.stage の実装](../src/games/table-stage.js)は対局中、入力を受けない描画領域を用意する。`subscribe` に渡すのは全席の公開点数、局・本場、残り枚数、嶺上ツモの回数、表の表示牌、直近の出来事など。打牌と立直のときだけ出来事に牌種を含める。ツモ牌の種類、牌山の配列、他家の手牌、操作候補は渡さない。再開時は山の状態を復元し、以前の発声や発光は繰り返さない。山は[作品の設定](game-customization.md#山牌と情報の開示)だけで使用できる。

`subscribe` は購読時の最新状態と以後の更新を渡す。読み込み中に通過した全イベントの再送はない。残り枚数や点棒は通知のたびに値を読み直す。`resume` が真なら最初から発声させず、表示だけを合わせる。通常対局、モード内の対局とも復元した手番で確認する。

| 項目 | 読み方 |
| --- | --- |
| `players`、`turn` | 各席の `id, name, wind, score, cpuFallback` と現在の手番。手番がないときは `null`。 |
| `roundWind, handNumber, honba, riichiSticks, phase` | 場風、局、本場、供託本数、局面の段階。 |
| `remaining, replacements, dora` | 残り枚数、補充の回数（三麻の北抜きを含む）、公開中のドラ表示牌。 |
| `event.seq, event.type, event.player` | 通知の連番、種類、該当者がいれば席番号。自分の `0` と該当者なしを区別する。 |
| `deal, draw, discard, riichi` | 配牌、ツモ、打牌、立直宣言。`event.tile` があるのは `discard` と `riichi` だけ。立直宣言牌を二度数えない。 |
| `chi, pon, kan, nuki, dora` | 鳴き、槓、北抜き、ドラ表示牌の追加。`chi` は四麻、`nuki` は三麻のみ。 |
| `ron, tsumo, drawGame, end` | ロン、ツモ和了、流局、対局終了。和了の演出時は `win` に `kind, winner, loser, tier, durationMs` が入る。復元時などは `null`。 |
| `resume, reducedMotion` | 復元中または文書が非表示のときに前者が真。簡略演出または端末の視差効果軽減が有効なら後者が真。 |

- [特殊対局](game-scenario.md#残量と演出の購読)では、自分の残り回数を `abilities.exchange` と `abilities.redeal`、その局面での使用可否を `abilities.available.exchange` と `abilities.available.redeal` で取得する。成立した操作名は `abilities.used`（自分は `scenario`、CPU は `draw` の通知）、対象席は `event.player`。未使用時と `resume` 時の `used` は `null`。残量制の席には `abilities.charges[番号]` があり、今回の増減は `abilities.refilled` と `abilities.spent`。交換牌、他家の待ち、ツモ予告、抽選結果は含めない。通常対局には `abilities` はない。
- `locate(part, seat)` は `seat`、`discard`、`win` を指定して名札、直近の捨て牌、和了牌の位置を取得する。結果は領域内の中心 `x, y` と `width, height`。位置を取得できない場合や領域外なら `null`。
- `locate('hub')`、`locate('dora')`、`locate('counters')` は計器、ドラ表示牌の列、本場・供託の位置。`locate('score', id)` は得点ボタン、`locate('rack', id)` は他家の手牌の外接矩形で、副露は含まない。席はプレイヤー ID で指定する。三人卓の左は 2。`locate('control', 'menu')` などは名前付きの常設操作が描画領域内にある場合に取得できる。
- `contacts()` は[物理描画の牌同士の接触](game-geometry.md#実際の配置の確認)を検査する。描画がない場合は `null`。
- `geometry()` は[計算した卓面の寸法](game-geometry.md)を返す。購読値には `turn`（手番の ID、未設定時は null）と `riichiSticks`（供託本数）も含む。リサイズ時には描画後に位置を取り直す。
- 和了の通知を受けた時点で共通側の強調時間と対象を使う。自家の手牌欄まで含める場合は、同期的に `winOverlay()` で一時領域とその領域内の対象を受け取る。描画を引き受けた場合だけ `claimWinLight()` を呼び、受理されたときに共通の光を省く。短縮表示、動きを減らす設定、中断を優先する。宣言や精算への移行は共通側で決める。
- [枚数の検査](../tests/level2-trials.test.js)は `node --test tests/level2-trials.test.js`、[実際の対局での検査](../tests/level2-trials.mjs)は `node tests/level2-trials.mjs` で実行する。[比較の手順](../scripts/level2-study/README.md)には資料と同じ画面比での撮影方法を記載した。
