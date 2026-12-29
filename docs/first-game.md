# 初めての作品を作る　一局戦と二つの結末

「宵待ち麻雀」では、夏祭りの一番太鼓を誰がたたくか、一局の順位で決める。作品の定義と台本の 2 ファイルで、対局の開始、中断と再開、二つの結末を試せる。

## 1. 作品を追加する

Node.js 24 を用意し、[開発版のソース一式](https://github.com/hiroshi-manabe/base-mahjong/archive/refs/heads/main.zip)を展開する。[v1.7.1](https://github.com/hiroshi-manabe/base-mahjong/archive/refs/tags/v1.7.1.zip) でも作例は動くが、このページの `check-game` と順位を渡す補助関数は開発版で追加した。[収録内容と更新時の注意](./framework-release.md)も参照。以下は macOS または Linux の例。展開したフォルダーの中で、`package.json` がある場所をターミナルで開く。

初回だけ、[作例](../examples/first-game/)を次のようにコピーする。既にコピー先がある場合は上書きしない。

```sh
npm ci
cp -R examples/first-game/lantern src/games/lantern
cp examples/first-game/lantern.json lantern.json
node --test tests/game-registry.test.js
npm run check-game -- lantern --source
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

## 自分の作品を検査する

| コマンド | 検査するもの |
|---|---|
| `node --test tests/game-registry.test.js` | 全作品の登録と定義。台本はファイルの存在までを確認する。 |
| `node --test tests/story-runner.test.js` | `examples/first-game/` にある**コピー元**の結末と台本ランナーの動作。 |
| `npm run check-game -- lantern --source` | **コピー先**の `src/games/lantern/` だけを登録し、定義から参照した素材の有無と、登録した全モードの `.story` をビルドと同じコンパイラで検査する。ブラウザは不要。 |
| `npm run check-game -- lantern` | 上記に加え、単独でビルドして初回の着席、最初の打牌、次の手番での再読込と再開を確認する。 |

例えばコピー先で `match festival` を `match festivl` に変えて `--source` を実行すると、`src/games/lantern/evening.story:6: Unknown match festivl` と表示される。元の名前に戻して再検査する。`use` で JavaScript が対局を定義する場合、その名前は実行時に判定する。JavaScript の import 先や単独版での読み込みも調べるには `--source` を外す。

```sh
npx playwright install chromium
npm run check-game -- lantern
```

ブラウザのインストールは初回だけでよい。通常は Chromium で作品にある対局人数をすべて試す。例えば[北の卓](game-formats.md#対局人数)は `npm run check-game -- north-table` で三人打ちだけを調べる。両方ある作品で一方を指定するには `--format sanma` または `--format yonma` を付ける。別のエンジンもインストール済みなら `BROWSERS=chromium,webkit npm run check-game -- lantern` で切り替えられる。

検査用の配信対象は指定した ID 一つで、`BM_DEPLOYMENT` や `dist/` は使わない。一時ディレクトリのビルドを `/play/` 以下で開き、固定解像度の作品は内側の画面を操作する。試験用のブラウザで消音、演出短縮、速度、鳴かれた牌の表示を設定する。配牌と相手の行動は実際の対局に任せ、鳴きを見送り、ツモ牌を切る。再開前後の手牌、自分の河、配席、ルール、操作履歴の件数を比較する。次の自摸までに終局した場合だけ、新しい局で最大 3 回まで試す。全結末や配信設定ごとの表示は別途確認する。[公開サイトの試験](../tests/game-smoke.mjs)はベース・月影の作品切り替えと四人打ちの旧中断局を対象とする。

[独自 CPU](game-cpu.md) のある作品では、`--source` はモジュールの登録とファイルの有無を確認する。関数を呼び出すには通常の検査を行う。検査中に読み込み失敗、`decide` または既定エクスポートの欠落、例外、応答期限切れ、ワーカーの通信失敗で代替に切り替わると、エンジン ID、席（自分から順に下家が 1）、理由を出力して検査が失敗する。合法な候補にない ID でその一手だけ代行した場合も検出する。通常の対局はどちらの場合も継続する。

`checked` はその席の思考関数を検査した範囲で正常に呼べたことを示す。未着席のエンジンは `unverified (not seated)`、着席しても判断の機会がなかった席は `unverified (no decisions)` と表示する。再開時の打牌の再現は新しい判断に数えない。未検証の席やモードは `--entry` で入口と相手を指定して別途確認する。

### 物語から着席する

標準の検査はタイトルからフリー対局を選ぶ。再開時は表示中の「つづきから」を優先する。[画像タイトル](game-screens.md)で `tools` を指定し、再開ボタンを絵の中に置かなかった場合は、タイトルのメニューを開いて「つづきから」を押す。入口を変える場合は、次の例を `package.json` と同じ場所に `entry.mjs` として保存し、`npm run check-game -- lantern --entry entry.mjs` を実行する。

```js
export async function start({frame}) {
  await frame.locator('[data-mode-id="story"]').click();
  await frame.locator('[data-story-choice="0"]').click();
}

// 物語の中断局は再読込だけで卓に戻る。
export async function resume() {}
```

`start` はタイトルから対局開始まで、`resume` は再読込から卓へ戻るまでを担当する。`resume` を省くと「つづきから」を押す。両方に Playwright の外側の `page`、作品を表示する `frame`、対局人数の `format`（`sanma` または `yonma`）を渡す。操作ファイルはローカルで実行するため、自分で内容を確認したものを使う。

### 自分の台本に順位を渡す

次は `use` のない作例で最初の選択肢から対局に進み、結果として順位だけを渡す試験。ルートに `endings.test.js` として保存し、`node --test endings.test.js` で実行する。台詞や選択肢を変えたら、検査する文言や番号も合わせる。

```js
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readPublishedGames } from './scripts/game-files.mjs';
import { program, reader } from './tests/fixtures/story-reader.mjs';

const game = readPublishedGames(['lantern']).games.lantern;
const mode = game.modes.find(m => m.id === 'story');
const source = await readFile('src/games/lantern/' + mode.module, 'utf8');
const script = await program(source, mode, game.players);
for (const rank of [1, 2, 3, 4]) {
  test(rank + '位の結末', async () => {
    const book = reader(script);
    const first = await book.mount({matches: {definitions: mode.matches}});
    await first.choices[0].choose();
    assert.deepEqual(book.plays, [mode.matches.festival]);
    const ending = await book.finish(mode, rank);
    assert.match(ending.text, rank === 1 ? /ばち/ : /提灯/);
  });
}
```

## 4. 一作品だけをプレビューする

開発サーバーを止める。最初にルートへコピーした [`lantern.json`](../examples/first-game/lantern.json) は、収録する作品を `{"games":["lantern"]}` で指定する配信設定。`BM_DEPLOYMENT` にこのファイルを渡す。物語の本文は引き続き `evening.story` で編集する。

```sh
BM_DEPLOYMENT=lantern.json npm run build:game
npm run preview
```

`dist/` が作り直される。今度は表示された URL をそのまま開き、作品の切り替え欄がなく、自分の作品だけが起動することを確認する。ポートが変わるとブラウザの保存データも別になる。配信する場合は[公開前の確認](./game-deployment.md#公開前の確認)を行う。
