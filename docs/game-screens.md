# タイトル、対局準備、雀士一覧を設定する

作品の `game.json` に `screens` を書く。設定が長ければ `"screens": "./screens.json"` のように同じ作品内のファイルを指定する。ファイル中には `screens` の値だけを書く。ファイルをさらに別のフォルダーに置いても、`./` で始まる画像のパスは `game.json` のあるフォルダーを基準にする。`art/` などで始まるパスは `public/` を基準にする。

ボタンの文字、点数や名前の表示、本文の書体を画面間で共用するには[UIの画像と本文の書体](game-ui.md)を参照。

## 画面ごとに部品を選ぶ

次の例では、タイトルと対局準備に異なる配置を使う。四人分の名前だけを持つ作品でも動作する。

```json
{
  "screens": {
    "title": { "template": "classic", "subtitle": "四人打ちリーチ麻雀" },
    "setup": { "template": "illustrated" },
    "book": { "template": "classic", "caption": "name" }
  }
}
```

`template` を省くと、作品の `design` を使う。両方を省略した場合は `classic` になる。タイトルと配席、配席と雀士一覧を同じ部品にそろえる必要はない。画面の選択を変えても、同じ作品の中断局・配席・成績を引き継ぐ。

| 画面 | `classic` | `illustrated` |
| --- | --- | --- |
| `title` | 牌の印とタイトル、対局ボタンを中央に配置。`emblem` で印の牌3枚、`subtitle` で副題を指定 | 背景にタイトルと操作を重ねる。`background` は背景、`preview` は先に読み込む小さい絵、`seal` は落款。`subtitle` は副題。`featured` に雀士一覧のボタンに並べる人物IDを最大4件、`bookSubtitle` に補足を指定 |
| `setup` | 対局形式に牌を表示。`images` の `single`、`east`、`south` で各形式の画像に変更できる | 横長の選択欄に `images` の各画像を表示。`background` で背景、`seatBackground` で抽選席の背景を指定 |
| `book` | 一覧と、同じ人物を対局相手に指定するときの簡易プロフィール | 立ち絵、略歴、台詞などをまとめた紹介欄。`heading` で一覧の見出しを指定 |

- 作品名は `game.json` の `title`、雀士一覧の表示名は `rosterTitle` で設定する。`setup` と `book` の `caption` は `name` が名前、`style` が打ち筋の表示。顔に番号がある「ベース」では打ち筋を使う。
- 立ち絵や表情、台詞、音声は作品の人物・素材の定義から取得する。台詞がない場合は選択欄を省く。録音がある行だけ試聴できる。メニューからの閲覧は配席を変更しない。配席から開いた場合は決定操作で確定する。
- 自分の席はアバターとして扱う。候補の表示や紹介欄では、CPUの打ち方や傾向のグラフを省く。同じ人物を相手として選ぶ場合は通常の紹介欄を使う。
- ルールやCPUの選択、アバターの選択、相手三人の重複防止、ランダム抽選、成績への移動は共通処理に任せる。画面に任意の式やHTMLを埋め込む機能はない。

実例は[ベース](../src/games/base/screens.json)と[月影](../src/games/tsukikage/screens.json)を参照。

## タイトルからすぐ打つ

`classic` と `illustrated` は `screens.title` に `"quick": "single"` を追加すると、通常のボタンに加えて「すぐ打つ・一局戦」が出る。`east`（東風戦）、`south`（半荘戦）も指定できる。`artwork` は対応する操作領域に `"command": "quick", "format": "single"` のように指定する。作品例は[碧岸](../tests/games/slate/game.json)と[雷閃](../tests/games/voltage/game.json)。

配席やルールは卓選択と同じ設定を使い、形式だけを今回の対局に適用する。ランダムの席はその場で抽選する。保存中の対局を置き換える場合は確認する。取り消すとタイトルで再開を選べる。[画面遷移](game-transitions.md)は卓選択を経由せずに `start` へ進む。

## 絵にボタンを重ねる

`title.template` を `artwork` にすると、中央のタイトル領域の絵と操作位置を指定できる。読み上げやキーボード操作に使うラベルは画像の有無にかかわらず必要になる。作品選択、向き切替、消音、設定などの共通操作は絵の外に残す。

次は[藍の卓の定義](../tests/games/artwork/screens.json)から横画面の一部を取り出した例。`screens.json` に書く場合の形を示す。

```json
{
  "title": {
    "template": "artwork",
    "landscape": {
      "canvas": [1080, 560],
      "background": "./landscape.svg",
      "controls": [
        {
          "command": "choose",
          "label": "フリー対局",
          "rect": [670, 146, 320, 94],
          "images": { "normal": "./start.svg", "pressed": "./down.svg" }
        },
        { "command": "resume", "label": "つづきから", "rect": [670, 265, 320, 94] },
        { "command": "stats", "label": "成績", "rect": [670, 384, 320, 94] }
      ]
    }
  }
}
```

1. `canvas` は基準の幅と高さ。`rect` はその絵の左上から測った横位置、縦位置、幅、高さの順。操作領域は絵の内側に収め、互いに重ならないようにする。辺同士は接してもよい。
2. `landscape` は必須。縦長の画面用に別の絵を用意するときは、同じ形式で `portrait` を指定する。指定がなければ縦でも `landscape` を使う。余白を除いた領域に縦横比を保って収める。
3. `command` は `choose`（対局準備、必須）、`quick`（直接開始、`format` 必須）、`resume`（再開）、`book`（雀士一覧）、`stats`（成績）、`help`（遊び方）、`yaku`（役一覧）、`credits`（クレジット）、`theme`（卓のテーマ）、`mode`（[独自モード](game-modes.md)）のいずれか。`mode` には `"modeId": "story", "entry": "start"` のように登録済みのモードと入口を指定する。別の向きの絵にしか配置していない入口は通常のボタンで補う。`theme` には同じ項目に `"theme": "ink"` のように作品のテーマIDも指定する。操作の重複は不可。異なるテーマは並べられる。
4. `images` は `normal`（通常）、`pressed`（押下）、`disabled`（無効）、`selected`（選択中）の画像を必要な分だけ指定する。例の「成績」のように絵にボタンを描き込む場合は `normal` を省く。上に透明なボタンを置く。中断局がないときは再開を無効にする。
5. 絵に置かなかった再開・雀士一覧・成績・遊び方・役一覧・クレジットの各操作は必要に応じて下部に出る。どれか一つでも絵を読み込めない、または縮小後の操作領域の短辺が32 CSS px 未満になる場合は、中央の操作を文字ボタンで並べる。

自由な座標で配置する対象はタイトルの中央領域に限る。対局中の操作、配席や成績の全画面を同じ方式で記述する機能はない。

## アバターと名前入力

フリー対局では、自分と相手の候補を同じ `players` から別々に選ぶ。自分専用の人物を設ける場合は、次のような項目を加える。新規設定では先頭の使用可能なアバターが初期値になる。すでに保存した選択と中断局には影響しない。

```json
{ "id": "00", "name": "00", "avatarOnly": true }
```

自分専用の人物は、自分の席の選択画面に通常の雀士と分けて表示する。対戦相手の候補、雀士一覧、相手別成績には含めない。人物の画像と発声は他の人物と同じ規則で用意する。CPU用の `style`、`stats`、`cpu`、`tactic`、挨拶や対局中の会話は指定しない。物語で対戦相手としても使いたい人物には[解放条件](game-modes.md)を使う。

![ベースのアバター選択画面。375×502 CSS px。00を16人の雀士の上に配置する](base-personal-avatar.png)

作品の `game.json` では名前の入力方法を指定できる。例は漢字の候補を8字に限定する。

```json
{ "nameInput": { "mode": "hybrid", "layout": "ja", "kanji": "月影星夜風花雪空" } }
```

| `mode` | 動作 |
| --- | --- |
| `native` | 端末の入力欄を開く。`nameInput` 全体の省略時も同じ。 |
| `grid` | 作中の文字盤のみ。タップ、クリック、矢印キーと決定で操作する。 |
| `hybrid` | 文字盤で開き、「直接入力」と「文字盤に戻る」で編集中の名前を引き継ぐ。 |

現在の配列は `ja`（既定）。かな、カナ、英大文字、英小文字、数字と記号、漢字の各ページを用意した。濁点、半濁点、小書きのキーは末尾の文字を変更する。`kanji` は重複のない漢字50字までで、省略すれば共通の候補、空文字列なら漢字ページを省く。候補外の文字も直接入力と保存に使える。

![月影で「月影の客」と入力した例。667×285 CSS px。画面の左に名前と保存ボタン、右に作品の漢字50字を配置する](tsukikage-name-grid.png)

別の言語の文字盤を追加するときは、[配列の定義](../src/games/name-keyboard.js)の `nameKeyboards` に見出し、操作名、各ページの列数と文字、変換キーの対応を登録する。入力方法にかかわらず[保存する名前](../src/player-name.js)の上限は8文字、UTF-16で80単位。作品ごとの表示名、配席、過去の記録の関係は[表示名と人物の区別](mahjong-game-design.md#表示名と人物の区別)を参照。

## 確認

[検証用の藍の卓](../tests/games/artwork/)は通常の作品一覧に含まれない。リポジトリのルートで `npm run dev -- --mode framework` を起動し、表示されたURLに `?game=artwork` を付けて開く。

- `node --test tests/game-screens.test.js` で画面指定、未定義の操作、重複、ラベル、領域の範囲と重なりを検査する。
- `node --test tests/name-keyboard.test.js tests/game-registry.test.js` で文字の変更と作品定義を検査する。`node tests/player-name.mjs` で名前の入力と中断再開を確認する。
- `node tests/game-screens.mjs` で横長・縦長の画面を切り替える。絵とボタンの一致、端の操作と領域外のタップ、画像失敗時の再開、配席画面を確認する。
- 既存二作品の画面は[フリー対局](../tests/free-play.mjs)と[月影](../tests/tsukikage.mjs)でも確認する。後者は `npm run build` の後に実行する。
