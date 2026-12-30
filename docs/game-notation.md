# 用字と役名の指定

[作品の追加手順](game-customization.md)に従い、作品の `game.json` に `notation` を直接書く。レベル1で指定でき、同じ作品の全テーマ、三人打ちと四人打ちに共通で適用する。プレイヤー用の設定項目は増えない。ベースと月影は指定を省略し、従来の「翻」「么」と標準の役名を使う。

```json
{
  "notation": {
    "characters": { "翻": "飜", "么": "幺" },
    "yaku": { "chanta": "チャンタ", "ittsuu": "一通", "riichi": "リーチ" },
    "terms": { "win": "アガリ", "tenpai": "テンパイ" }
  }
}
```

## 適用順

1. `characters` で標準の文言に含まれる字をそろえる。キーは常に「翻」と「么」。値はそれぞれ「翻」「飜」と「么」「幺」のどちらか。片方だけ指定してもよい。
2. `yaku` と `terms` で指定した名前を使う。指定のない項目には1の結果を使う。指定した文字列に再度置換をかけない。例えば `chanta` に「混全帯么九」と明記すれば、「幺」を選んだ作品でもこの役だけ「么」を残せる。

| 標準 | 上の例での表示 |
|---|---|
| 3翻 | 3飜 |
| 么九牌 | 幺九牌 |
| 断么九 | 断幺九 |
| 混全帯么九 | チャンタ |
| 純全帯么九 | 純全帯幺九 |
| 立直・ダブル立直 | リーチ・ダブル立直 |
| 和了率 | アガリ率 |

説明文では登録済みの長い語を先に照合する。「立直」を変えても「ダブル立直」はそのまま残る。「ドラ」と「赤ドラ」「裏ドラ」なども別々に指定できる。語が説明文の一部にもなるため、文法と意味を保てる短い表記を選ぶ。特に「流局」は途中流局を含む場面にも出る。

## 指定できる名前

`terms` は次の6項目。標準で「テンパイ」と書く箇所も `tenpai` を指定した場合だけ同じ表記になる。

| キー | 標準 |
|---|---|
| `win` | 和了 |
| `tenpai` | 聴牌・テンパイ |
| `noten` | ノーテン |
| `drawGame` | 流局 |
| `exhaustiveDraw` | 荒牌流局 |
| `abortiveDraw` | 途中流局 |

`yaku` のキーと標準名は[用語表](../src/games/notation.js)の通り。`kanDora` は「カンドラ」にも適用する。

| キー | 標準 | キー | 標準 |
|---|---|---|---|
| `riichi` | 立直 | `doubleRiichi` | ダブル立直 |
| `ippatsu` | 一発 | `menzenTsumo` | 門前清自摸和 |
| `haitei` | 海底摸月 | `houtei` | 河底撈魚 |
| `rinshan` | 嶺上開花 | `chankan` | 槍槓 |
| `tanyao` | 断么九 | `pinfu` | 平和 |
| `iipeikou` | 一盃口 | `yakuhai` | 役牌 |
| `haku` | 役牌 白 | `hatsu` | 役牌 發 |
| `chun` | 役牌 中 | `roundEast` | 場風 東 |
| `roundSouth` | 場風 南 | `roundWest` | 場風 西 |
| `roundNorth` | 場風 北 | `seatEast` | 自風 東 |
| `seatSouth` | 自風 南 | `seatWest` | 自風 西 |
| `seatNorth` | 自風 北 | `sanshokuDoujun` | 三色同順 |
| `ittsuu` | 一気通貫 | `chanta` | 混全帯么九 |
| `chiitoitsu` | 七対子 | `toitoi` | 対々和 |
| `sanankou` | 三暗刻 | `sankantsu` | 三槓子 |
| `sanshokuDoukou` | 三色同刻 | `honroutou` | 混老頭 |
| `shousangen` | 小三元 | `honitsu` | 混一色 |
| `junchan` | 純全帯么九 | `ryanpeikou` | 二盃口 |
| `chinitsu` | 清一色 | `nagashiMangan` | 流し満貫 |
| `tenhou` | 天和 | `chiihou` | 地和 |
| `kokushi` | 国士無双 | `kokushi13` | 国士無双十三面 |
| `suuankou` | 四暗刻 | `suuankouTanki` | 四暗刻単騎 |
| `daisangen` | 大三元 | `daisuushii` | 大四喜 |
| `shousuushii` | 小四喜 | `tsuuiisou` | 字一色 |
| `ryuuiisou` | 緑一色 | `chinroutou` | 清老頭 |
| `suukantsu` | 四槓子 | `chuuren` | 九蓮宝燈 |
| `junseiChuuren` | 純正九蓮宝燈 | `dora` | ドラ |
| `redDora` | 赤ドラ | `uraDora` | 裏ドラ |
| `kanDora` | 槓ドラ | `northDora` | 抜きドラ |

## 表示とデータの区別

和了明細、待ちの案内、役一覧、ルール説明、成績、牌譜や課題などで、フレームワークが組み立てる文言に適用する。人物名、プレイヤー名、セリフ、物語、作者が明記した課題文はそのまま使う。読み仮名や発声は変わらない。役一覧で指定名と読み仮名が同じになる場合は、重複する読み仮名を省く。

得点計算、保存する役、課題の達成判定、音声や[役名画像](game-results.md#役名と打点区分の画像)の検索には引き続き標準の名前を使う。例えば課題や `scoreArt.yaku` には「混全帯么九」を指定する。画像に描いた文字は変わらないので、必要なら画像も用意する。画像を読み込めないときの文字表示には指定した役名を使う。

`npm run check-game -- <id>` で設定を確認する。未知のキー、空白だけの値、HTML や制御文字を含む値は使えない。狭い画面でも翻数や点数を読めるか、役一覧と和了明細の両方で確認する。[適用順と保存値の試験](../tests/notation.test.js)・[ブラウザーでの表示試験](../tests/score-art.mjs)
