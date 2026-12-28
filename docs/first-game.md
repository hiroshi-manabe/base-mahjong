# 初めての作品を作る　一局戦と二つの結末

「宵待ち麻雀」では、夏祭りの一番太鼓を誰がたたくか、一局の順位で決める。作品の定義と台本の 2 ファイルで、対局の開始、中断と再開、二つの結末を試せる。

## 1. 作品を追加する

Node.js 24 を用意し、[v1.7.0 のソース一式](https://github.com/hiroshi-manabe/base-mahjong/archive/refs/tags/v1.7.0.zip)を展開する。[収録内容と更新時の注意](./framework-release.md)も参照。以下は macOS または Linux の例。展開したフォルダーの中で、`package.json` がある場所をターミナルで開く。

初回だけ、[作例](../examples/first-game/)を次のようにコピーする。既にコピー先がある場合は上書きしない。

```sh
npm ci
cp -R examples/first-game/lantern src/games/lantern
cp examples/first-game/lantern.json lantern.json
node --test tests/game-registry.test.js
npm run dev
```

表示された URL の末尾に `?game=lantern` を付けて開く（例 `localhost:5173/?game=lantern`）。「宵待ち麻雀」のタイトルが表示される。`src/games/` にコピーすると、起動時にベース麻雀・月影麻雀と並んで登録される。`examples/` に置いたままの作例は作品一覧に出ない。

## 2. 一局を中断し、結末まで進める

1. タイトルの「夏祭り」から「一局打つ」を選ぶ。自分が親で始まる。手牌を見てから、最初の打牌の前に同じタブを再読込する。同じ手牌と手番で再開する。
2. 卓上メニューで「保存して夏祭りに戻る」を押し、物語の「対局を再開」を選ぶ。続きを打ち、一局終了後の順位を確認して「夏祭りに戻る」を押す。
3. 最終順位が 1 位なら太鼓をたたく。2〜4 位なら提灯をともす。「次へ」でタイトルに戻り、もう一度遊べる。

両方の結末をすぐに確認するには、別のターミナルで `node --test tests/story-runner.test.js` を実行する。[作例のテスト](../tests/story-runner.test.js)は、コピー元の台本に 1〜4 位の結果を順に渡し、再開後も同じ結末になることを確認する。

## 3. タイトル、人物、台詞を変える

開発サーバーを Ctrl+C で止め、次のコピー先を編集する。変更後は `npm run dev` で再び起動し、新しい一局で確認する。

| コピー先 | 変更例 |
|---|---|
| [`src/games/lantern/game.json`](../examples/first-game/lantern/game.json) | `title` を「川辺の麻雀」に、`players` の茜の `name` を「澪」に変える。登場人物の ID はそのままにする。`modes[0].label` は入口の「夏祭り」と対局からの戻り先に使う。 |
| [`src/games/lantern/evening.story`](../examples/first-game/lantern/evening.story) | `*start` の次の行を `澪「川向こうまで響くように、太鼓をたたいてみたいな」@` に変える。かぎ括弧の前の話者名も人物の変更に合わせて書き換える。`match festival` が一局を開始し、`if rank == 1 goto *drum` が 1 位の結末に進む。それ以外は直後の行に進む。 |

配席は `game.json` の `modes[0].matches.festival` で人物 ID を指定する。`player` が自分、`opponents` が他家 3 人。例えば `"opponents": ["nagi", "kei", "akane"]` にすると、凪と茜の席が入れ替わる。

作品 ID を変える場合は、フォルダー名 `lantern`、`game.json` 最上位の `id`、次の配信設定の `games`、起動 URL の `?game=` を同じ未使用の ID にそろえる。保存データは作品 ID ごとに分かれる。

コーディング支援ツールに依頼する場合の例

> `src/games/lantern/game.json` と `src/games/lantern/evening.story` だけを編集し、冬祭りを舞台にした作品にしてください。題名、4 人の名前、冒頭の台詞、二つの結末を変えてください。作品と人物の ID、一局戦の設定、順位による分岐は維持してください。

台本を増やすには[スクリプトの仕様](./game-scripting.md)、JavaScript で独自の表示や保存処理を加えるには[灯台の卓の拡張例](./game-author-example.md)を参照。

## 4. 一作品だけをプレビューする

開発サーバーを止める。最初にルートへコピーした [`lantern.json`](../examples/first-game/lantern.json) は、収録する作品を `{"games":["lantern"]}` で指定する配信設定。`BM_DEPLOYMENT` にこのファイルを渡す。物語の本文は引き続き `evening.story` で編集する。

```sh
BM_DEPLOYMENT=lantern.json npm run build:game
npm run preview
```

`dist/` が作り直される。今度は表示された URL をそのまま開き、作品の切り替え欄がなく、自分の作品だけが起動することを確認する。ポートが変わるとブラウザの保存データも別になる。配信する場合は[公開前の確認](./game-deployment.md#公開前の確認)を行う。
