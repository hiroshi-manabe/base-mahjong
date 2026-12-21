# 四人打ちCPUの比較

[判断の根拠と対戦成績](../../docs/base-cpu.md)・[比較した実装](../../docs/research/cpu-decisions.md)

## 通常の対戦試験

プロジェクトのルートから実行する。Node.js と `npm ci` で入るパッケージを使う。Python とモデルは不要である。

```sh
npm run benchmark:cpu -- strong normal 32 0 east 0 2
```

左から方針A、方針B、牌山の種の組数、最初の種、形式、点数設定の番号、並列数を指定する。2組以上とする。上の例では種0〜31を使い、各組で席を入れ替えるので64対局になる。設定の番号と各方針は[検証方法](../../docs/base-cpu.md#検証方法)を参照。

卓の規則を一部変更して比較する場合は `CPU_RULES` にJSONオブジェクトを指定する。両方の方針に同じ規則を適用する。例えば、次の半荘戦では赤牌と喰いタンを使わず、25,000点持ち・25,000点返しでオカとウマを付けない。

```sh
CPU_RULES='{"redFives":false,"openTanyao":false,"points":"25/25","uma":"none"}' \
  npm run benchmark:cpu -- strong normal 32 0 south 0 2
```

[卓の設定](../../src/engine/rules.js)のうち `length` と `level` は引数で指定する。それ以外の項目は選択した対局形式と精算の初期値に上書きする。[持ち点、ウマ、終局点](../../src/engine/scoring.js)は画面で選べる値に限る。追加した設定は出力の `overrides` に残る。誤記や一局戦での延長指定などはエラーになる。外部モデルとの比較では `CPU_RULES` による変更を受け付けない。

- 進行状況は標準エラーに出す。表示されるポイントはその時点のAの平均である。
- 最後に標準出力へJSONを出す。`results` はA、Bの順。`seats` は担当した延べ席数、`hands` は延べ席・局数。`rank` は平均順位、`first` と `last` は1位率と4位率。`win`、`dealIn`、`riichi`、`open` は和了、放銃、立直、副露の局あたりの割合。率の単位は%。`winValue` は和了時の平均素点で、積み棒と供託は含まない。
- `meanDifference` はAの平均最終ポイントからBの平均を引いた差。`paired95` は同じ種を使う2対局を1標本にした近似95%信頼区間。種の数が少ない場合の区間は参考値である。
- `drawMs` は自分のツモ時、`responseMs` は自分が立直していないときの他家の打牌への応答時間。中央値、95パーセンタイル、99パーセンタイル、最大値の順でミリ秒。画面の演出時間は含まない。実行環境、並列数、初期化などの影響を受ける。
- `CPU_PAIRS` に新しいファイル名を指定すると、種と入れ替え後までの集計値を1組1行のJSONで保存する。完了順なので、別の試験と照合するときは `seed` で対応を取る。`result[0].score` と `result[1].score` は4席分ずつの合計である。差を4で割ると1組の標本値になる。既存のファイルへは書き込まない。

## 公開した集計値の確認

[組ごとの集計表](../../docs/research/cpu-pairs.csv)は先頭行を見出しとし、1行を席替えした2対局とする。`series` は[対戦成績](../../docs/base-cpu.md#対戦成績)の試験名、`seed` は組の種。`points_gap` はAとBの平均最終ポイントの差、`rank_a` はAの平均順位、`first_a` と `last_a` はAの1位回数と4位回数である。AとBはいずれも各組4席分ある。両方針の順位の合計は20、1位と4位の回数の合計はそれぞれ2である。`seat_hands_each` は片方の方針が受け持った延べ席・局数、`wins` と `deal_ins` はそれぞれの和了数と放銃した局数である。

Pythonの標準ライブラリだけで平均最終ポイントの差と区間を再計算できる。元のモデルや対局記録は必要ない。

```sh
python3 - <<'PY'
import csv, math, statistics
from collections import defaultdict

gaps = defaultdict(list)
with open('docs/research/cpu-pairs.csv') as f:
    for row in csv.DictReader(f):
        gaps[row['series']].append(float(row['points_gap']))
for name, values in gaps.items():
    mean = statistics.mean(values)
    margin = 1.96 * statistics.stdev(values) / math.sqrt(len(values))
    print(name, 2 * len(values), *(round(x, 3) for x in (mean, mean - margin, mean + margin)))
PY
```

## 南四局のチーと見送り

```sh
node scripts/cpu-lab/offer.mjs 4096 200000
```

[固定局面](../../docs/base-cpu.md#同じ手牌で選択が変わる例)で、首位まで500点と9,000点の両方を試す。引数は局面ごとの牌山の数と最初の種。省略時は各16組、開始は200,000。4席とも「ベース」の01、強い、赤なしの半荘戦とする。

[対戦処理](offer.mjs)では、ドラ表示牌を南、南家の配牌を `m23467p23477s34z1`、親の配牌の1枚を五索に固定した。1巡目のツモは東家から北、西、白、發とし、全員がツモ切りして誰も鳴かない。親が次に手牌から五索を切る。これ以外の牌を無作為に配分し、同じ配牌・牌山で南家がチーを申し出た場合と見送った場合の2通りを終局まで進める。五索への他家の応答、それ以後の打牌、連荘や西入も通常どおり処理する。後続局の牌山は局とその局の繰り返し回数でそろえる。

点差ごとに1行のJSONを出す。南家のCPUが選んだ応答を `choice` に記録し、牌山の種や実験で強制する応答によって変わらないことを確認する。`completed` は実際にチーが成立した回数。`chi` と `pass` には南家の最終1位回数、開始局の和了回数、平均最終ポイントを記録する。`difference` はチー側から見送り側を引いた平均最終ポイントの差、`paired95` は組ごとの差から計算した近似95%信頼区間。先にロンやポンなどが成立してチーできなかった場合も両方の結果が一致することを検査し、差を0として含める。

## Mortal-S42との比較

外部モデルを対戦相手にする場合だけ、別のディレクトリに[haor/Mortal-S42 の検証版](https://huggingface.co/haor/Mortal-S42/tree/524981f21a929e3c3b269f65af79b84163bd02ca)を用意する。四人打ち半荘用である。ベース麻雀のブラウザ版、CI、標準の対戦試験からは取得・起動しない。

[配布元の手順](https://huggingface.co/haor/Mortal-S42)に従い、重みと3個の圧縮テーブルの実体、依存パッケージ、Rust製の拡張を用意する。検証ではApple Silicon、CPython 3.12、PyTorch 2.8.0、CPU、単一スレッド、学習済み重み `s42-inference.pth`（SHA-256 `e5f6955b6f19007fd65315e53291b36994493046bc118b991b959e9dc596d660`）を使用した。

この版でのビルド上の注意点を記す。変更は外部モデルの作業用コピーに限る。

- `runtime/Cargo.toml` と `Cargo.lock` にある `exe-wrapper` の実体が欠けていた。検証では `runtime/exe-wrapper/Cargo.toml` に同名・版0.1.0・edition 2024のパッケージと、ロックファイルどおり `anyhow = "1"` と `dunce = "1"` を宣言した。`src/main.rs` は `fn main() {}` とした。このパッケージは推論には使わない。
- macOSでは付属の検査用実行ファイルのリンクが失敗したため、`build_runtime.py` のCargo呼び出しに `--lib` を追加し、Python拡張だけをビルドした。観測処理、推論、重みは変更していない。

外部モデルのディレクトリを `MORTAL_S42`、依存関係をインストールしたPython実行ファイルを `PYTHON` に指定する。モデルのスモークテストを先に実行する。

```sh
"$PYTHON" "$MORTAL_S42/inference.py" --smoke --device cpu
npm run benchmark:cpu -- strong s42 2 79000 south 0 1
```

[変換処理](s42.mjs)は卓から席ごとに配信された通知をMJAI形式に変換する。他家の配牌とツモは未知牌にする。[Python側](s42.py)で `is_oracle` が無効であることと未知牌を再確認する。各局の開始時に局、席、持ち点、積み棒、供託を渡す。直前の局の手順を持ち越さない。立直後に和了も槓もできない場合のツモ切りは自動で処理する。入力待ちのある局面では、通知を最後まで反映してから応答を求める。立直宣言と宣言打牌の選択は別の応答である。

形式は `south` に限る。設定のうち点数の単位、ウマ、終了条件などがすべて外部モデルの観測に入るわけではない。最終結果は両者とも同じベース麻雀の審判で計算する。並列数を増やすとワーカーごとにモデルを読み込むため、通常は1から始める。

## 判断の学習を再実行する

通常の利用ではリポジトリ内の[係数](../../src/engine/cpu/weights.json)を使う。以下は開発時の手順で、上のMortal-S42の準備が必要になる。学習用の対局では、比較用の `search`（「強い」から学習した評価とそれに伴う押し引きの補正を外したもの）と `s42` を2人ずつ座らせる。各対局の初期牌山はベース麻雀側で作る。外部の牌譜は使わない。

```sh
mkdir -p test-results/learning
CPU_EXAMPLES=test-results/learning/seats.jsonl \
  npm run benchmark:cpu -- search s42 768 91000 south 0 1
node scripts/cpu-lab/examples.mjs test-results/learning/features test-results/learning/seats.jsonl
"$PYTHON" scripts/cpu-lab/train.py test-results/learning/features test-results/learning/weights.json
```

- `CPU_EXAMPLES` は外部モデルが担当した席への通知とその応答を1対局1行で保存する。大きいため、保存時は並列数を1にする。範囲を分けて実行する場合、重複のない複数ファイルを `examples.mjs` の末尾に列挙できる。種の重複、入れ替え漏れ、他家の配牌やツモの混入を検出すると停止する。
- [特徴量の作成](examples.mjs)では席ごとに通知を順番に反映し、応答を選ぶ時点の手牌、既知牌、得点状況などから[ゲームと共通の入力](../../src/engine/cpu/features.js)を作る。局の結果は使わない。打牌候補は手出しとツモ切りで同じ牌が残る場合にまとめ、赤五と通常の五は分ける。鳴きと立直では人物の傾向を中間値にした探索で候補を評価する。
- 中間データは `counts.json` と3本の32ビット浮動小数点数の配列である。各行の先頭4要素は判断番号、種、選択結果（1か0）、候補の番号、その後が入力値である。先頭4要素は推論の入力に使わない。
- [学習](train.py)にはNumPyとCPU版のPyTorchを使う。同じ種の2対局は必ず同じ組に置き、種が11の倍数の組を検証用に分ける。11は、作品を切り替える2、席の組み合わせを変える3のどちらとも互いに素である。打牌は候補ごとに同じ重みを使う2層の中間層と、全候補を比較する最大値の集約を使う。検証用の交差エントロピーが最小の時点を保存する。チー・ポンと立直は別々のロジスティック回帰を使う。係数は小数第5位まで書き出す。
- 出力先は新規のディレクトリとファイルを指定する。学習結果は実行環境によって丸めなどに差が出る場合がある。ゲームへの組み込み前に係数と入力の対応、[固定局面](../../tests/cpu-search.test.js)と[学習部分の検査](../../tests/cpu-advice.test.js)を確認し、学習・検証のどちらにも使わなかった種で対戦成績を比較する。既存の保存局の再現性も確認する。

配布するのはベース麻雀の実装でこの対戦から求めた係数である。Mortal-S42のモデル本体、推論器、学習の中間データは含まない。[外部モデルと付属ランタイムの出典](https://huggingface.co/haor/Mortal-S42#license)を参照。

## ルールによる放銃時の支払いの変化

```sh
node scripts/cpu-lab/rescore.mjs test-results/learning/seats.jsonl
```

同じ記録から、役満を除くロン和了を1件ずつ取り出す。和了形、放銃者、立直、一発、槍槓、河底、ドラ表示牌を固定し、元の和了点を再現できることを確認してから、赤五を通常の五に置き換えた場合、裏ドラを数えない場合、両方を変更した場合を再計算する。積み棒と供託を除き、親の和了点は1.5で割る。立直（一発以外）、一発、仕掛け、門前ダマに分けて、件数、4通りの平均値、元の平均値に対する比率を出す。ルールに応じて打ち方を変えたときの成績とは異なる。
