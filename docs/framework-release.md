# ベース麻雀 v1.7.1　作品制作のための配布版

初めて作品を作るときは [v1.7.1 のソース一式（ZIP）](https://github.com/hiroshi-manabe/base-mahjong/archive/refs/tags/v1.7.1.zip)を展開し、同梱の [docs/first-game.md](first-game.md) を開く。[同じ版の手順をブラウザで読む](https://github.com/hiroshi-manabe/base-mahjong/blob/v1.7.1/docs/first-game.md)こともできる。Node.js 24 と `npm ci` を使う。文書、作例、依存関係の固定ファイルを同じ版でそろえる。

## 収録内容

v1.7.1 では [麻雀牌 v1.3.0](https://github.com/hiroshi-manabe/mahjong-tiles/releases/tag/v1.3.0) の彫りあり版から 26 種の絵柄を更新し、[牌画の MIT ライセンス](../third_party/mahjong-tiles-LICENSE.txt)を同梱した。赤五は従来どおりポッチなしの SVG を使う。v1.7.0 から移行する場合は、作品定義や保存データの変更は不要。新版で再ビルドし、配信先に `dist/third_party/` の内容も反映する。

[v1.6.0](https://github.com/hiroshi-manabe/base-mahjong/releases/tag/v1.6.0) は作品制作の仕組みを導入する前のゲームの配布版として残している。v1.7.1 は四人打ち・三人打ちの本編「ベース」「月影」と、独自作品向けのフレームワークをまとめた版である。

- [宵待ち麻雀](../examples/first-game/)で、作品定義と台本から一局戦を起動し、順位で二つの結末に分岐する。作例はコピーしたときだけ作品一覧に加わる。
- [灯台の卓](game-author-example.md)で、JavaScript による卓上の表示と進行の保存を試せる。作品の登録試験では名前入力の指定を省略できる。ベースと月影については引き続き併用方式を確認する。
- [デモギャラリー](https://hiroshi-manabe.github.io/base-mahjong/demo/)の 5 作品で画面や演出の変更例を確認できる。[同梱の実装例と起動方法](demo-gallery.md)も参照。公開サイトは今後も更新される。

## 互換性の範囲

| 対象 | 更新時の扱い |
|---|---|
| [作品定義](game-customization.md)と[単独配信](game-deployment.md) | `formatVersion: 1` の文書化された設定、相対パスの素材、配信対象を指定する `BM_DEPLOYMENT` を制作の基本とする。既存の定義に任意項目を追加する場合は、省略時の動作を維持する。 |
| [独自モード](game-modes.md)と[表示の拡張](game-extension-api.md) | `apiVersion: 1` は個々の拡張の契約を表す。試行段階の機能は変更されうる。内部の DOM 構造、CSS クラス、非公開モジュール、検証用ツールの互換性は保証しない。 |
| 保存済みの局と物語 | 作品定義、拡張 API、保存形式、[CPU の判断](game-cpu.md)はそれぞれ別に管理する。定義を読み込めても、操作履歴を同じ局面に復元できるとは限らない。[台本](game-scripting.md)の停止位置にも注意する。 |

詳細は[登録、互換性、対象外](game-customization.md#登録互換性対象外)を参照。

## 自分の作品を新版へ移す

1. 動作中の版、作品の素材、配信設定を残し、別のフォルダーに新版を展開する。自作の `src/games/<id>/`、追加素材と配信設定を移す。新版の共通処理と `package-lock.json` を使う。
2. `npm ci` と `node --test tests/game-registry.test.js` を実行する。作例なら `BM_DEPLOYMENT=lantern.json npm run build:game` の後、`npm run preview` で起動する。自作の配信設定に合わせてファイル名を置き換える。
3. テスト用ブラウザで旧版の対局を中断してから、同じオリジンと作品 ID で新版を起動する。手牌、手番、配席、再開後の CPU の行動、終了時の順位と物語の分岐を確認する。人物 ID や打ち筋を変える場合は旧版の局を再生する方法も用意する。
4. 台本の停止位置に互換性がなくなる場合は `options.js` の `version` を変更する。版の不一致で再開は止まる。保存済みの進行を引き継ぐには移行処理が必要になる。最後に[公開前の確認](game-deployment.md#公開前の確認)を行う。
