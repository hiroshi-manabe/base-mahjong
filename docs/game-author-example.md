# 作品フォルダー一つで一局戦を作る

[灯台の卓の全ファイル](../tests/games/port/)は、四人打ちの一局戦を呼び出して順位を保存する小さな作品である。対局を中断した場合、同じ配席から再開するか、保存局を破棄して新しい一局を始められる。

## 起動と確認

この手順と同じ版のソースを用意し、リポジトリのルートで次のコマンドを実行する。[v1.7.1 の配布版](framework-release.md)には `art.image` がないため、その版では同梱の作例と手順を一緒に使う。まず作品定義と台本だけで試したい場合は[一局戦と二つの結末](first-game.md)を参照。

```sh
npm ci
npm run dev -- --mode framework
```

表示された URL に `?game=port` を付けて開く。確認には保存済みの進行がないブラウザを使う。

1. 「一局の旅に出る」から「出航する」を選ぶ。卓上メニューで第 1 航海の表示を確認し、「首位を表示」を押す。横幅に余裕があれば上部の短い表示からも同じメニューに入れる。
2. 再読込し、自分の手牌と航海番号が維持されることを確認する。表示の切り替えはこのサンプルでは保存しない。卓を離れ、破棄の確認でキャンセルすると再開できる。
3. 一局を終えて「船旅に戻る」を押す。タイトルへ戻ると、先ほどの入口に灯台と「到着済み」が付き、次は「灯台の港」が開く。再読込しても航海数は一度だけ増える。

## ファイルの役割

| ファイル | 変更して試せる箇所 |
|---|---|
| [game.json](../tests/games/port/game.json) | 作品、4 人の人物、モードと卓上拡張を登録する。`links[].label` は起動ボタン、`modes[].label` は「船旅に戻る」などのモード名に使う |
| [trip.js](../tests/games/port/trip.js) | `matches.play` の `format`、配席、卓上の見出し、保存する進行を決める。戻ってきたときは `matches.result` の順位と航海数を `progress.applyResult` で同時に確定する |
| [trip.css](../tests/games/port/trip.css) | モードから `import './trip.css'` で読み込む。スタイルの対象は作品の領域内に絞る |
| [beacon.svg](../tests/games/port/beacon.svg) | タイトルの `titleStatus` に `"./beacon.svg"` を登録し、モジュールで [`art.image('./beacon.svg')`](game-extension-api.md#登録済みの画像) を呼び、同じ画像を使う |
| [log.js](../tests/games/port/log.js) | 卓上の公開状態を購読し、目標または首位の名前を表示する。席番号 0 は自分。人物の ID は `match.lineup[席番号]` で取得する |

配色を変える場合、次の二項目を `game.json` の最上位に加える。人物画像は例えば `"art":{"standing":"./people/{id}.webp"}` と指定し、4 人分の画像を用意する。[素材とテーマの指定](game-customization.md)を参照。

```json
{
  "finishes": {"blue":["海色","#458fa3"]},
  "themes": [["pier","桟橋","blue","#143c46"]]
}
```

## 自分の作品にする

開発サーバーを止める。サンプルを `src/games/voyage/` にコピーし、コピー先の `game.json` の先頭の作品 ID を `"voyage"` に変更する。試験用の作品を同時に読み込む場合も ID は一意にする。次の例では新しい設定ファイルをリポジトリのルートに置く。

この作例では [`nameInput`](game-screens.md#アバターと名前入力) を省略し、端末の入力欄を使う。作品の登録を確認してからビルドする。

```sh
node --test tests/game-registry.test.js
printf '%s\n' '{"games":["voyage"]}' > voyage.json
BM_DEPLOYMENT=voyage.json npm run build:game
npm run preview
```

この設定では一作品を収録する。[公開前の確認](game-deployment.md#公開前の確認)に沿って、共通素材を含む配信ファイルとクレジットを照合する。[単独配信](game-deployment.md)と[対局条件・結果の形式](game-modes.md)、[卓上表示の API](game-extension-api.md#席と作品情報の表示)も参照。

## タッチ操作を調べる

ゲーム内回転用の外枠があるときは内側の文書を操作する。[ブラウザ試験](../tests/game-modes.mjs)の `checkPort` はデスクトップとタッチの両方で起動、再開、破棄の取り消し、結果受取、再入場を検証する。次は Playwright でタッチ対応の新規ページを用意した場合の例である。

```js
await page.goto(url + '?game=port');
await page.locator('#play-viewport, [data-cmd="mode"]').first().waitFor();
const game = await page.locator('#play-viewport').count()
  ? page.frameLocator('#play-viewport') : page;
await game.getByRole('button', {name:'一局の旅に出る'}).tap();
await game.getByRole('button', {name:'出航する'}).tap();
```
