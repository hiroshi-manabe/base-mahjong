# デモギャラリー

[デモ一覧を開く](https://hiroshi-manabe.github.io/base-mahjong/demo/) · [実装ノート](https://hiroshi-manabe.github.io/base-mahjong/demo/guide.html)

本編は「ベース」と「月影」の2作品。ギャラリーには、作者がどこを変更できるかを対局しながら確認するための5作品を収録する。各作品のタイトル左上にある「デモ一覧」でギャラリーへ戻れる。横画面固定の作品では端末を横に持つ。スマートフォンでも同じ比率で画面全体を縮小するため、牌や補助表示は小さくなる。

自分の作品を作るには、デモ一覧の上部か各実装ノートの設定例の下にある「[麻雀ゲームを作る](first-game.md)」を開く。一局の順位で結末が変わる物語を例に、作品の登録から単独配布用のビルドまでを試せる。

## ローカルでの確認

依存関係を `npm ci` で導入してから実行する。

```sh
npm run build:site
npm run preview:gallery
```

プレビューサーバーの `/demo/` が入口。`/demo/guide.html` の「設定の抜粋を見る」で、ビルドに使った各作品の設定を開ける。コードを変更したら本編を含めて再度ビルドする。ギャラリーだけを更新する場合は `npm run build:gallery` を使う。いずれのコマンドもローカルの出力先を更新する。

| 作品 | 遊んで確認する箇所 | 定義と実装 |
| --- | --- | --- |
| 星待麻雀 | 「物語」で対局者を交代。「課題対局」では三色同順の練習、放銃の回避などの課題に挑む | [台本](../tests/games/journey/journey.story)・[対局条件](../tests/games/journey/ticket.js)・[5つの課題](../tests/games/journey/stations.json) |
| 碧岸麻雀 | 横画面 1024 × 768。四辺の山牌、卓の視点、点差表示 | [卓の設定](../tests/games/slate/game.json)・[点差](../tests/games/slate/scores.js) |
| 雷閃麻雀 | 横画面 1144 × 582。実況、立直と和了の演出 | [作品定義](../tests/games/voltage/game.json)・[打牌時の光](../tests/games/voltage/arc.js) |
| 彩光麻雀 | 同牌・安全牌の強調、ドラ表示牌、打点によって変わる演出 | [補助機能・演出の設定](../tests/games/atelier/game.json) |
| 藍の卓 | タイトルの縦横切り替え、ボタンの画像と操作領域 | [画面定義](../tests/games/artwork/screens.json) |

星待麻雀の[課題対局](game-challenges.md)は設定で作り、[物語](game-scripting.md)では台本と JavaScript を併用する。碧岸と雷閃は[部分的な拡張](game-extension-api.md)を使い、彩光と藍の卓は設定と素材だけで動く。5作品ともオンライン対局や本編との成績の合算は行わない。

## ビルドと保存先

| コマンド | 対象 |
| --- | --- |
| `npm run build` | 本編の2作品と会話アーカイブ。従来どおり `dist/` を作り直す。既存の `dist/demo/` は消える |
| `npm run build:site` | 本編を作り直し、その後で一覧・実装ノート・デモ本体・ライセンスを `dist/demo/` に追加する |
| `npm run dev -- --mode framework` | 全検証用作品、比較画面、開発用の検査機能を含むローカル開発環境。ギャラリーの配布物には使わない |

[収録作品の定義](../gallery/entries.mjs)に指定した作品だけを、[ビルド処理](../scripts/build-gallery.mjs)で別に読み込む。CSS や台本からの参照も含め、作品と同梱する素材を確認する。追加時は一覧用の説明と実装例を用意し、[収録対象と起動のテスト](../tests/gallery.mjs)も更新する。配布用に本編と組み合わせる場合は `dist/` ごと配信する。[GitHub Pages の公開処理](../.github/workflows/pages.yml)では `npm run build:site` で両方を組み立てる。

5作品とも環境設定または自分の席の「名前変更」で端末から直接入力する。名前は作品ごとに保存し、すでに中断した対局には反映しない。自分と相手に同じ人物を選択できる。作品ごとの[文字盤と自分専用アバターの設定](game-screens.md#アバターと名前入力)は本編の2作品を参照。

デモでは `base-mahjong.demo.<作品ID>.v1.` で始まるキーに設定や進行を保存し、成績は `base-mahjong.demo.stats.<作品ID>` 以下の別の IndexedDB に保存する。開発中の保存データは自動移行しない。デモの起動に本編の選択履歴を利用しない。[保存領域を分ける理由](mahjong-game-design.md#本編とデモの保存領域)を参照。開発用の全作品版は従来のキーを使うため、本編を試すサーバーとはポートを分ける。

## 検証と画像の更新

`npm run build:site` 後に `node tests/gallery.mjs` を実行する。テストは配布物を一時ディレクトリにコピーし、共通のサブパスで Chromium と WebKit から開く。デモ5作品で名前変更と中断時の名前の保持を確認する。本編と開発版の中断局を用意し、デモ全作品で別の中断局を再開して打牌する。デモ一覧への復帰、課題の進行、成績の保存先、対象外の作品へのリンク、本編に戻ったときの状態を確認する。

一覧の列車は星待麻雀の[背景画](../tests/games/journey/rail.svg)。ほかの4枚は [Playwright による撮影](../scripts/capture-gallery.mjs)で作成する。Chromium を導入した環境で `node scripts/capture-gallery.mjs` を実行し、[出力画像](../gallery/previews)を目視確認してから再ビルドする。牌姿は確認用の固定した山を使う。撮影処理はゲームの実行時には不要。
