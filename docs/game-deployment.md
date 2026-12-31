# 作品を単独またはまとめて配信する

[作品の定義](game-customization.md)・[公開対象の検査](../scripts/game-deployment.mjs)・[起動時の作品選択](../index.html)

配信先ごとに、どの作品をビルドするか、タイトル画面に作品の選択欄を出すか、どの名前とアイコンでインストールするかを指定できる。同じ作品フォルダーを作品集と個別のサイトで使用できる。

## 月影麻雀だけを配信する例

リポジトリのルートで依存関係を導入した後、次のコマンドを実行する。例は macOS と Linux の場合。

```sh
BM_DEPLOYMENT=deployments/tsukikage.json npm run dev
```

画面の確認後に開発サーバーを終了し、配信用ファイルの生成と確認を行う。

```sh
BM_DEPLOYMENT=deployments/tsukikage.json npm run build:game
npm run preview
```

[設定例](../deployments/tsukikage.json)の最小構成は `{"games":["tsukikage"]}`。タイトルとアイコンには月影の定義を使う。作品の選択欄は出ない。配信時は `dist/` の中身をライセンス表示とともに、HTTP サーバーの同じディレクトリに置く。サブディレクトリへの設置も可能。

`npm run build:game` は Vite の出力に `LICENSE` と `third_party` を加える。会話アーカイブの生成は行わないため、文書を複製していない開発環境でも使用できる。`npm run build` は会話アーカイブまで、`npm run build:site` はさらにデモギャラリーまで生成する。単独配信には `BM_DEPLOYMENT` で収録対象を指定する。

## 公開前の確認

`third_party/` は未収録の作品の資料も含めて自動でコピーされる。配信者は `dist/` に実際に入ったファイルごとに、利用条件と必要な表記を確認する。

- [ ] **コードと依存関係**　[本体の MIT ライセンス](../LICENSE)と、電脳麻将の majiang-core・majiang-ai、Lucide 等の[ライセンス表示](../third_party/notices.md)を配信物に残す。
- [ ] **共通音声**　人物の声を指定しなくても `dist/audio/` に `yaku-ja.mp3`、`yaku/*.mp3` が入る。単独公開時に[宣言音声](game-customization.md#人物と宣言音声の対応)は作品が使う音源だけを含める。[音声の出典](../third_party/audio.md)と [VOICEVOX Nemo の利用規約](https://voicevox.hiroshiba.jp/nemo/term/)を確認する。共通音声は作品の発声設定にかかわらず、クレジットの「共通基盤・同梱素材」に「音声合成　VOICEVOX Nemo」と表示する。独自のクレジット画面を作る場合も、同梱物と照合する。
- [ ] **卓と牌**　[書体と同梱の OFL](../third_party/notices.md#display-typeface)、[卓布・背景](artwork.md)、[牌画](../third_party/tiles.md)、[打牌・ドラ切りの効果音](../third_party/audio.md#mahjong-tiles)を確認する。効果音は JavaScript に、牌画は HTML にも埋め込まれる。著作権表示と許諾文を含む[牌画の MIT ライセンス](../third_party/mahjong-tiles-LICENSE.txt)を配信物に残す。
- [ ] **作品別の素材**　`dist/` 内の `art/`、`audio/`、`games/`、`assets/` を[人物画](character-art.md)、[キャラクター音声](../third_party/audio.md#tsukikage)、[楽曲・試聴音源](../third_party/music.md)と照合する。CC BY 4.0 の曲は作者、出典、ライセンス、編集内容を確認する。
- [ ] **追加・差し替え**　独自素材の作者、入手先、改変・配信の条件を記録し、必要な表示を配信ページや `third_party/` に加えて再ビルドする。ゲーム内の楽曲表示は作品の [`music.credits`](../src/games/tsukikage/music.json) で更新する。
- [ ] **配信先での表示**　`npm run preview -- --base /play/` で表示された URL を開く。タイトルの「クレジット」とリンク先を確認し、同じ `/play/` 以下で `LICENSE`、`third_party/audio.md`、`third_party/notices.md`、`third_party/mahjong-tiles-LICENSE.txt` 等の本文を取得できるか調べる。ゲーム内の「ライセンス・素材の詳細」は本家の GitHub を開くので、独自に追加した表示への案内も用意する。

## 作品のクレジット

`game.json` の `creditsTitle` はクレジット欄での作品名に使う。素材名や作者は `credits` の配列に追加する。作品名の下に配列順で表示する。楽曲の出典・許諾条件は従来どおり `music.credits` に書く。

```json
{
  "creditsTitle": "川辺の麻雀",
  "credits": [
    { "label": "人物画", "text": "制作部" },
    { "label": "素材の詳細", "text": "作品別の出典", "url": "third_party/river.md" }
  ]
}
```

`label` と `text` は必須の文字列。HTML は書かない。任意の `url` には HTTPS の公開先か、配信する `third_party/` 以下の相対パスを指定する。後者はビルド前に対応するファイルを用意する。配列は `"credits": "./credits.json"` のように作品内の別ファイルにも置ける。

共通欄には牌画や音声などを残す。三人打ち専用作品では四人打ちの順位評価や「強い」の学習相手を表示しない。ベースと月影の原画はそれぞれの作品に登録している。追加作品にこの二作品の表記は引き継がれない。

## 公開する作品と切り替え

`BM_DEPLOYMENT` には JSON ファイルのパスを指定する。次の設定では二作品の選択欄を表示せず、それぞれへ直接リンクする。

```json
{
  "games": ["base", "tsukikage"],
  "defaultGame": "tsukikage",
  "switcher": false
}
```

| 項目 | 指定内容 |
| --- | --- |
| `games` | 必須。配信する `src/games/<id>/game.json` の ID を一つ以上指定する。重複、未登録 ID、検証用の `tests/games` の作品は受理しない。 |
| `defaultGame` | 初期表示の作品。省略時は `games` の先頭の ID。リスト外の指定はエラー。 |
| `switcher` | 省略時は `true`。複数作品を含む場合に選択欄を表示する。単独配信では常に非表示。 |
| `site` | 下表のサイト情報。各項目は省略できる。 |

- 登録済み ID の `?game=base` や `?game=tsukikage` は、その作品を開く。未知の ID は初期表示の作品に戻す。URL からファイルパスやモジュールを指定することはできない。
- 選択欄がある場合、`?game=` の指定がなければ前回選んだ作品を優先する。単独配信と `switcher: false` の配信では前回の選択を読み書きせず、URL の指定がなければ常に初期表示の作品を開く。対局記録や中断局は従来どおり作品ごとに保存する。
- 特定の作品だけで選択欄を隠すには、その作品の `game.json` 直下に `"switcher": false` を追加する。その作品を開いても前回の選択は更新しない。ほかの作品の選択欄には載る。配信設定で非表示にした場合、作品側で再表示はできない。
- 選択欄を隠しても、配信した作品は直接 URL から利用できる。配信しない作品は `games` から除外する。

## サイト情報

| `site` 内の項目 | 反映先と省略時の動作 |
| --- | --- |
| `title` | ブラウザのタイトルとウェブアプリの名称。省略時は配信する作品名を「・」で連結する。初期表示以外の作品ではブラウザのタイトルにその作品名も付ける。 |
| `shortName` | ホーム画面用の短い名前。省略時は `title`。 |
| `description` | HTML の説明文とマニフェストの説明文。省略時は `title`。 |
| `themeColor` | `#RRGGBB` 形式のテーマ色、インストール画面とアプリアイコンの背景色。省略時は `#101a1e`。 |
| `icon` | `public/` を基準とした SVG ファイル名。ブラウザのアイコンと、ホーム画面用 PNG の生成に使う。省略時はインストール用に初期表示の作品の `mark` を使用し、ブラウザのアイコンは作品に合わせて切り替える。 |
| `loadingTitle` | 起動時の見出し。省略時は選択した作品のタイトル。文字を画像に置き換える作品ではロゴを優先する。 |
| `loadingLogo` | 起動時と対局準備中に使うロゴ。省略時は選択した作品の `mark`。`public/` を基準に SVG・WebP・PNG・JPEG を指定する。 |
| `loadingMessage` | 起動時の進捗案内。省略時は「ゲームを読み込み中…」。 |

原画の SVG は外部ファイルや環境依存フォントを参照せず、文字はパスにしておく。ビルド時に Apple 用の 180 px、マニフェスト用の 192 px と 512 px、マスク可能な 512 px の PNG を生成する。起動 URL とスコープは設置先からの相対パス `./` を使う。

## 配信物と確認方法

`BM_DEPLOYMENT` 指定時は、起動用の一覧、各作品の定義と拡張、対局ワーカーと CPU 用ワーカーを同じ公開対象から作る。作品が参照するファイルと、卓、牌、書体、読み上げ、旧中断局の互換表示等に使う共通素材を収録する。例えば、月影の選曲画面も利用する `audio/base/table-preview.mp3` は月影だけの配信にも含める。開発用の会話アーカイブとデモギャラリーは生成しない。

開発サーバーでは `public/` 全体を参照できる。配信対象を確認するときはビルドした `dist/` で行う。独自の JavaScript からファイルを読み込む場合は、ビルドが参照を解決できるようにモジュールからインポートする。前回の配信にあったファイルがサーバーに残らないように配信先も更新する。

`BM_DEPLOYMENT` を指定しないときは、従来どおり `src/games` の全作品が対象となり、`npm run build` は会話アーカイブ、`npm run build:site` はデモギャラリーも生成する。

- [定義と収録ファイルの検査](../tests/game-deployment.test.js)は `node --test tests/game-deployment.test.js` で行う。
- [ブラウザでの動作確認](../tests/game-deployment.mjs)は `node tests/game-deployment.mjs` で行う。月影だけを一時ディレクトリにビルドし、サブディレクトリに設置してタッチ画面で対局を開始する。複数作品については設定の異なる配信先で、直接 URL と再訪時の表示を確認する。
