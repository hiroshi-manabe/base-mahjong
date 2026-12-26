# 対局画面の比較試験

[観察と判断](../../docs/research/level2-layout.md)に対応する開発用の試験。対局の入力は [比較用の中断局](../../tests/fixtures/game-scenes.mjs) と [四槓の中断局](../../tests/fixtures/kan-hand.js) を使う。比較先の画面や映像はゲームの入力に使わない。

## UIの画像と本文の書体

[作品別の指定](../../docs/game-ui.md)と[画面ごとの集計方法](../../docs/ui-coverage.md)を参照。`npm run ui:coverage -- --baseline --shots test-results/ui-before` と `npm run ui:coverage -- --strict --shots test-results/ui-after` で同じ局面を保存する。各作品のシートと見出し画像は `python3 scripts/level2-study/ui-art.py /path/to/fonts` で再生成できる。

## 画面遷移を操作して比べる

`npm run dev -- --mode framework --port 5184` で[碧岸の開局](http://127.0.0.1:5184/tests/transitions.html?game=slate&scene=start)と[雷閃の和了](http://127.0.0.1:5184/tests/transitions.html?game=voltage&scene=win)を開く。通常の開局、直接開始、ロン、ツモ、役満、流局、次局、中断と再開、メニューの9区間がある。各区間で実際の画面を動かす。[各時刻の意味](../../docs/game-transitions.md#確認)と[比較資料](../../docs/research/game-transitions.md)を参照。

## 牌の材質の比較

同じサーバーで[碧岸の四槓](http://127.0.0.1:5184/tests/level2.html?game=slate&scene=kan&theme=shell&level=1&fit=1)または[雷閃の打牌](http://127.0.0.1:5184/tests/level2.html?game=voltage&scene=table&theme=bolt&level=1&fit=1)を開く。いずれもレベル1。上部のテーマ欄で碧岸は「青碧」と「真珠」、雷閃は「雷光」と「稲妻」を切り替えると同じ中断局からやり直せる。碧岸では一筒の絵柄、手牌の地模様、山と他家の背、ドラ表示牌を比べる。雷閃では左右の手牌の模様と捨て牌の照明を比べる。

[画像の指定方法](../../docs/game-customization.md#牌の表と裏の画像)を参照。`node tests/tile-materials.mjs` で対局中の切り替え、画像取得の失敗と再試行、標準描画への復帰を検査する。`node tests/game-registration.mjs` ではビルド後のサブディレクトリから読み込む。

## 再現

開発用依存関係と Playwright の Chromium、WebKit を用意する。リポジトリ直下で次の順に実行する。

```sh
node scripts/level2-study/capture.mjs
STUDY_LEVEL=1 node scripts/level2-study/capture.mjs
node scripts/level2-study/readings.mjs
node scripts/level2-study/layers.mjs
node scripts/level2-study/report.mjs
node scripts/level2-study/check-layers.mjs
node scripts/level2-study/verify.mjs
node scripts/level2-study/probe-check.mjs
node scripts/level2-study/fixed-check.mjs
```

- `output/level2-study/score-art.html` は役名55種、打点区分15種、ドラ枚数43種を両作品で並べて表示する。画像の高さは14～86 pxで変更できる。作品別のSVGを直接参照するため、リポジトリ内で開く。
- `readings.mjs` はロン、ツモ、役満を両作品・両設定で実際に進め、静止画用にブラウザの時計を止めて役ごとに進め、打点の合計と精算も撮る。役名、翻数、点数が左右で一致することを確かめる。発声にかかった時間の測定には使わない。役別の比較を省く場合はこの手順を省略できる。以前の `readings.json` があれば引き続きその記録を使う。
- 役名画像を再生成する場合は Python 3 と fontTools を用意し `python3 scripts/level2-study/score-art.py` を実行する。同梱の[フォントとライセンス](../../third_party/notices.md)を参照。生成物と[設定](../../docs/game-results.md)は試験作品側に置く。通常のビルドや対局時には生成しない。
- `output/level2-study/layers.html` は設定のみと拡張ありを並べる。静止画では拡大、連続画像では再生と手動送りができる。流局の代表画像は倒牌後、再生は倒牌開始から。ロン・ツモでは卓上の文字が安定した時点を別に撮影し、同期再生は最初の役と和了形が表示されてから止める。画面遷移だけが映った最後のフレームを保持してしまう場合があるため、両側で役名と牌列の画素を確認する。資料の時刻に合わせるための後続の撮影分は寸法比較に残す。全件を再撮影する場合は通常と `STUDY_LEVEL=1` の2回を順に実行する。以前の撮影結果を別の場所に保存してあれば `layers.mjs` の引数にそのディレクトリを渡すと「前回と今回」で静止画を比較できる。前回の画像は生成物にだけ複製する。
- `npm run dev -- --mode framework` の開発サーバーから `/output/level2-study/layers.html` を開くと「試遊」から同じ種類の中断局を開ける。試遊は各作品の指定寸法で始まる。リーチ等は再生し、結果は対応する和了や流局の直前から操作する。ファイルを直接開く場合は試遊リンクを出さない。
- `output/level2-study/index.html` を開く。左は資料から測った矩形、右は試作の実画面。画像は隣接するフォルダから読み込む。表の行を押すとその部分を強調する。「配置図」は両方を矩形で示し、「重ね合わせ」は資料を実線、試作を破線で示す。比較用に残した拡張前の撮影結果がある場面では「拡張前」「拡張後」を切り替えられる。初期表示は拡張後。
- 動きのある資料は「同期再生」または左右のボタンで比較する。速度は1倍、0.5倍、0.2倍。撮影した標本の間は直前の画面を保持する。基準は宣言文字の表示開始または対面の倒牌開始。文字より先に光る標本がある場合だけ「試作の和了牌」でその時点に戻る。
- `capture.mjs` の引数には再撮影する ID の正規表現を渡せる。例は `'slate-pon-pon|voltage-win-win'`。ID は [plan.mjs](plan.mjs) で組み立てる。撮影記録には `-framework` を付け、旧版の接尾辞なしの記録を上書きしない。再撮影後は `report.mjs` を再実行する。
- 試遊リンクを使うときは別途 `npm run dev -- --mode framework --host 127.0.0.1 --port 5184` を起動する。[論理寸法と表示方向](http://127.0.0.1:5184/tests/level2-fixed.html) は実際に打牌できる。作品の変更と「局面を戻す」は再開、その他の切り替えは同じ局面で行う。撮影は資料の縦横比で行い、測定用の CSS は注入しない。作品定義の方向と論理寸法で動かす場合は [碧岸](http://127.0.0.1:5184/?game=slate) または [雷閃](http://127.0.0.1:5184/?game=voltage) を開く。

## 作品ごとの河と打牌

碧岸は山あり、通常の捨て牌の向きに小さな変化を付ける。雷閃は山なし、整列、[円弧](../../tests/games/voltage/arc.js)の描画を追加する。[作品の指定](../../docs/game-customization.md#卓の牌の描画を選ぶ)と[測定結果](../../docs/research/level2-layout.md#遠近表示の河を切り替えた場合)を参照。上記のサーバーで `/tests/level2.html?game=slate&scene=discard` または `/tests/level2.html?game=voltage&scene=discard` を開く。「もう一度」で同じ打牌を再生できる。「卓上拡張」は配置全体の切り替えであり、河だけの比較には使わない。

```sh
node --test tests/physical-*.test.js
node tests/physical-paint.mjs
node tests/physical-rivers.mjs
```

`node scripts/level2-study/tilt-check.mjs test-results/physical/reference` で、立った牌、山の上下段、倒牌中の無地の牌を3Dと疑似3Dで比較する。C++17と ImageMagick 7 が必要。対局視点を `play`、側面を `side` とし、それぞれの `-ref.png`、`-browser.png` と姿勢別の `-check.json` を同じ出力先に保存する。対局時にC++の描画は使わない。

最初のブラウザ検査は Chromium、Firefox、WebKit で部分描画と全体描画を比較し、次の検査は Chromium、WebKit で対局への組み込みを確認する。素材の復号、打牌の操作、四席の副露と倒牌、表示を省く設定、Canvas の喪失と標準表示への復帰を含む。

## 資料の単位と扱い

[天鳳](tenhou.json) と [MJ](mj.json) の `width`、`height` は注記に記載した画面範囲。`boxes` の各配列は左上を原点とした x, y, 幅, 高さ。`frames` の時刻は最初の標本からのミリ秒で、その時点で観察できた範囲だけを記録する。`durationMs` または `rangeMs` は注記に示す区間の長さ。試作では Chrome の画面キャプチャとフレームごとの DOM 計測を時刻で対応付けた。`skew` は両時刻の差。外接枠は輪郭や斜面の形、重なりで隠れた部分を区別しない。試作の文字はテキスト範囲の矩形、捨て牌は牌の配置要素で、画像の不透明画素の範囲とは異なる。

`node scripts/level2-study/report.mjs --serve` でループバック上のポート5185からも閲覧できる。`--serve` の後に手元の資料の親ディレクトリを指定した場合のみ、`bm-tenhou-study/media.json` と `bm-mj-study/media.json` の記録を照合し、該当する画像か映像の1コマを左に表示する。資料のファイルはリポジトリ外に置く。対応表は各資料の `label` をキーとし、値にファイル名 `file` と基準位置 `x`、`y`、動画の観測開始秒 `start`、静止時の秒 `time` を持つ。静止画列なら `frames` の各項目に `at` と `file` を指定できる。動画には FFmpeg と ffprobe が必要。サーバーは外部資料をレポート本体に書き込まない。`node scripts/level2-study/verify.mjs http://127.0.0.1:5185/` で手元の資料を含む読み込みも確認できる。

## 手牌・河・山の枚数を合わせた比較

`node scripts/level2-study/wall-scenes.mjs test-results/wall` で[序盤・鳴き選択・終盤の3時点](../../docs/research/long-rivers-and-walls.md#遠近表示を強めた場合の再測定)に対応する碧岸の画面と座標を `early`、`call`、`late` の PNG と JSON で保存する。比較用の表示データを使い、Chromium、1024 × 768、デバイスピクセル比1に固定する。各席の枚数、操作欄とドラ表示牌の位置、場面が変わっても手牌・手前の山・最初の捨て牌の座標が変わらないことを検査する。出力には他製品の画像を含めない。

## 山の同一幢数での比較

[山の投影と光沢の再測定](../../docs/research/long-rivers-and-walls.md#山の投影と光沢の再測定)では手前7幢、右17幢、奥7幢、左0幢の計62枚を使う。碧岸の通常局面で山の描画にだけ残り48枚、王牌14枚、開始位置10、反時計回りを指定する。点数表示の残り枚数、手牌、河は元の局面のまま。外部の画像や映像は不要。

```sh
node scripts/level2-study/wall-check.mjs test-results/wall
node scripts/level2-study/wall-reference.mjs test-results/wall/wall-3d.png test-results/wall/wall-side.png
node scripts/level2-study/probe-check.mjs
```

1本目は Chromium と WebKit で上下段の側面と内側の反射を検査し、指定したディレクトリ（既定は `test-results/wall`）に `chromium.png` と `webkit.png` を出力する。2本目は C++17 と ImageMagick 7 を使うオフラインの3D描画。第1引数は対局視点（既定は `test-results/level2-study/wall-3d.png`）、第2引数は指定した場合だけ出力する側面図。3Dでは卓面の縮尺を縦横でそろえているため、右の山の中央付近で反射の方向と側面の帯を比較する。3本目は河27枚と大明槓4組を含む配置の検査に使う。

## 卓全体の3D基準画像

[卓全体の同一投影による比較](../../docs/research/long-rivers-and-walls.md#卓全体を同じカメラで投影した場合)を再現する。オフライン描画には C++17 と ImageMagick 7、卓布と点数表示などを重ねる処理には Chromium を使う。対局の配布物にレンダラーや比較画像は含めない。

```sh
out=test-results/solid
node scripts/level2-study/wall-scenes.mjs test-results/wall
node scripts/level2-study/solid-scene.mjs "$out"
for scene in early call late early-lean call-lean late-lean meld
do
  node scripts/level2-study/solid-reference.mjs "$out/$scene.json" "$out/$scene-model.png" "$out/$scene-side.png"
done
node scripts/level2-study/wall-scenes.mjs "$out" --solid
node --test tests/solid-scene.test.js
```

`early`、`call`、`late` はブラウザと同じ枚数と牌種の局面。`-lean` は自家の手牌だけ上端を卓の中央へ38°傾ける。`meld` は四席に副露のある別の検証用配置で、自家の手牌を傾けている。`-model.png` は透明背景の牌と影、`-side.png` は左から卓を見た正投影で、画像の右側が自家。`-stats.json` の矩形は左上を原点とする x、y、幅、高さで、丸める前の角を含む。検査では全136枚について接地、積み重ね、交差、画面内への収まりを確認する。合成時には序盤の自家の初打で側面の帯を測る。照明を変更した場合は色の閾値も見直す。

3Dでの表示は静止画の比較用。手牌の列と山はそれぞれ卓面上で先に位置を定め、中央表示だけは河との間隔を確保するためブラウザ版の93%で重ねる。比較対象の河は各家3段まで。通常の対局で必要になる長い河と二段目の槓は、ブラウザ版の配置試験で別に検証する。

## 牌の表裏と角の比較

[表裏の丸みと反射](../../docs/research/long-rivers-and-walls.md#牌面と牌背の丸みと反射)を調べる静止画用の実験。前節と同じ環境で実行する。画像の検査には WebKit も使う。

```sh
out=test-results/shape
node scripts/level2-study/shape-models.mjs "$out"
node scripts/level2-study/wall-scenes.mjs "$out" --stage
node scripts/level2-study/shape-study.mjs "$out"
node scripts/level2-study/shape-check.mjs "$out"
node --test tests/solid-scene.test.js
```

出力した `shapes.html` は単独で開ける。外部資料を必要としない。`shape-study.mjs` の追加引数 `--still=画像.jpg`、`--reference=フレーム.png` は手元で資料を対照する場合のみ使う。対象は調査記録の静止画とデモ映像の45秒、各1024 × 768。資料を含む `private-comparison.html` は公開しない。

- Corners では上家の二筒の大明槓を含む局面で、外周の角半径と縁の丸みを3通り比較する。4倍表示は同じカメラの範囲を高密度に再描画する。
- Seams の Discards では、Touching で牌の間隔と河のずれを取り除き、Tight face で表側の縁だけを変更する。Far seat と Left seat では牌面の左右を同じ丸みに保ち、上下の縁を3通り変える。Flip test は表裏同形のまま同じ位置のドラ表示牌を裏返した対照。Filtering は同一の描画結果にぼかし、鮮鋭化、明度補正を適用する比較。
- 3D vs pseudo-3D は、卓全体を一度に描いた基準画像と、同じ姿勢の無地の牌を個別に描き、ブラウザで合成した画像を比較する。後者は各牌の模様をアフィン変換し、影を卓布に先に描く。奥行き順と上下段を使って重ねる。固定姿勢ごとに画像を作るため、任意位置への移動や交差、描画時間は評価できない。`ENGINE=webkit` で合成に WebKit を使える。
- Gloss は卓全体の牌背の反射を変更する。Indigo test を選ぶと右端の比較対象は地色も変更する。Hand tilt では手牌を7通り傾け、左からの正投影と対局視点で比較する。

任意の角度を調べる場合は、卓布を用意した同じ出力先で次を実行する。

```sh
node scripts/level2-study/shape-models.mjs "$out" --playerHandTilt=32.5
node scripts/level2-study/shape-study.mjs "$out" --custom
```

`custom-table.png`、`custom-pseudo.png`、`custom-side.png` が出力される。`solidScene(state, {playerHandTilt, tileShape, polish, finish, touching})` の角度は直立が0°、牌面を上に寝かせた状態が90°。`tileShape` の `corner` は平面形状の角半径、`roll` と `drop` は表側の縁の幅と深さで、いずれも短辺に対する比率。表側の上下だけを変えるときは `endRoll` と `endDrop`、裏側を変えるときは `backRoll` と `backDrop` を指定する。向きは牌の模様を正立させたときを基準にする。`polish` は従来の反射が0、比較案が1。`finish` は牌背の色。これらは検証用の指定で、対局用の作品定義には追加していない。

## 縁の方向別の3D比較

[表の左右と上下で丸みを変える仮説](../../docs/research/long-rivers-and-walls.md#3dで縁の丸みを方向別に変えた比較)を調べる。C++17 と ImageMagick 7 で各区画を一度に描画する。疑似3Dと後処理は使わない。

```sh
out=test-results/edge-fit
node scripts/level2-study/edge-trace.mjs "$out"
node --test tests/edge-fit.test.js
```

外部資料は描画に不要。9区画と49種類の組み合わせに加えて、絵柄を除外する基準用に無地の牌も描く。2回目以降は変更分だけを描き直す。指定例 `node scripts/level2-study/edge-trace.mjs "$out" s60e60 s60e75 s75e105` では3種類に限定する。名前は短辺を1000としたときの左右の縁の幅（s）と上下の縁の幅（e）。幅と深さの組は [edge-scene.mjs](edge-scene.mjs) の `sections` を参照。

全組み合わせの計測には手元の資料を使う。1024 × 768 の [shot2f.jpg](https://cdn.tenhou.net/img/shot2f.jpg) と[デモ](https://cdn.tenhou.net/img/demo1024x768.mp4)から同じ解像度で取り出した `demo-45.png`（45秒）、`demo-125.74.png`（125.74秒）を同じディレクトリに置き、環境変数 `reference` にその場所を指定する。使用したフレームやデコード時の色変換により数値が変わることがある。

```sh
node scripts/level2-study/edge-fit.mjs "$out" "$reference"
```

上下の縁を7.5～14%の範囲で0.25ポイント刻みに調べるときは、次の2行を実行する。左右は6%と7.5%の2通り。上下の深さは幅の1.2倍。既存の出力を残して `end-metrics.json` と手元用の `edge-ends.html` を作る。スライダーで描画済みの27段階を切り替え、Magnify edges で境目を拡大する。比較用に10.5%と14%を常に表示する。

```sh
node scripts/level2-study/edge-trace.mjs "$out" --ends
node scripts/level2-study/edge-fit.mjs "$out" "$reference" --ends
```

上限を14%に拡張した際、外周の角半径（短辺の11.2%）を超える縁を描くため、全27段階で水平断面を角丸長方形にした。各高さで左右の後退量を X、上下を Y、外周の角半径を R とし、断面の角半径を R − X とする。上下の丸みを大きくしても外周は変わらない。初回の上限10.5%の試験とは四隅の接続が異なる。両方式の描画結果は `end-traces` と `traces` に分けて保存する。次の検査は外部資料を使わず、縁と角の接点、法線、接線付近の交差を確認する。

```sh
c++ -std=c++17 -O2 -pthread scripts/level2-study/edge-check.cpp -o "$out/edge-check"
"$out/edge-check"
```

`metrics.json` に区画ごとの明度誤差、幅、上下左右に0.25 pxずらした場合の比較を出力する。`edge-fit.html` は資料の切り出しを含むため手元の比較専用。Show measured pixels で隣接部を青、露出した縁を橙で示す。Overlay で同じ位置の画像を切り替えられる。選定用の3区画と確認用の6区画は形状の評価に対する区分で、カメラの推定と位置合わせには両方を使っている。
