# 宣言の位置と演出の進行

[拡張の呼び出し](game-extension-api.md) · [画面遷移と配牌](game-transitions.md) · [参考にした映像と測定条件](research/level2-layout.md)

## 宣言の位置と時間を指定する

`game.json` の `table.announcements` には変更する項目だけを書く。次は[碧岸麻雀](../tests/games/slate/game.json)の例。

```json
{
  "table": {
    "announcements": {
      "riichi": { "anchor": "seat", "durationMs": 900, "motion": "shrink" },
      "call":   { "anchor": "seat", "durationMs": 1450, "motion": "shrink" },
      "win":    { "anchor": "seat", "durationMs": 1400, "motion": "shrink" }
    }
  }
}
```

- `riichi.order` の既定値は `afterDiscard`。立直の宣言牌が着いた後、供託の確定前に発声する。`beforeDiscard` を指定すると、直前の手牌と河を表示したまま発声し、演出の終了後に横向きの宣言牌を置く。返答のボタンは打牌の演出後に出す。宣言牌でロンがあれば立直棒を出さない。簡易演出、動きを減らす設定、再開時には先行演出を加えない。
- 宣言者の席を指定すると、手前の立直表示も手前に出る。横向きの牌と重なる場合は、卓内に収まる範囲で表示枠を移動する。`table.riichi` に登録済みの置換も同じ枠と時間を使う。
- `call` はチー、ポン、カン。表示が終わるまで次の操作を保留する。副露の配置順や嶺上ツモの時期は共通の対局処理が決める。
- `win` はロン、ツモ。和了牌が光り始めた時点で、精算に移る前の卓上に文字を出す。槍槓の発声もロン。複数ロンでは同じ放銃牌を対象に和了者ごとに処理する。役満専用の冒頭演出は独立して扱う。
- 各指定の `anchor` は発声者側の `seat` または卓中央の `center`。`durationMs` は整数で 200～2000 ms。任意の `motion` は押印風の `stamp`（既定）または最初の最大250 msで2.2倍から等倍まで縮む `shrink`。拡張が文字を置き換えるときは、その内容の動きは作品側で描く。
- `table.announcementImages` は画像で発声を表示する任意の指定。キーは `riichi`、`chi`、`pon`、`kan`、`ron`、`tsumo`。対応する `announcements` の `riichi`、`call`、`win` の位置と時間を使う。画像を待って対局を止めず、未読込、失敗、強制配色時は文字を表示する。[碧岸の立直](../tests/games/slate/calls/riichi.svg)は文字と点棒を含む一枚の絵。和了時の点数や宣言者の情報は含めない。
- 省略した項目は従来の共通演出。簡易演出と動きを減らす設定では指定した長さや動きは使わない。立直前の思考時間、発声の音源、倒牌の接地や回転時間は変更しない。

卓上でのロン・ツモの宣言、役満の冒頭、個々の役の読み上げ、精算は別々の段階である。[役名画像と配置](game-results.md#役名と打点区分の画像)はレベル1、[読み上げごとの追加演出](game-extension-api.md#一つの役を読む間の演出)は `win.yaku` で指定できる。

## 卓上の進行に絵を重ねる

[雷閃麻雀](../tests/games/voltage/game.json)では `table.phase` に [pulse.js](../tests/games/voltage/pulse.js) を `augment` で登録する。発声中の本人の名札を縁取り、精算開始時には画面に短い光を入れる。[共通の処理](../src/games/phases.js)は下記の各時点で個別に呼び出す。

| data.phase | data.kind | data.target | 時間 |
| --- | --- | --- | --- |
| announce | riichi, chi, pon, kan | 卓上の発声枠 | 宣言の表示中 |
| contact | ron, tsumo, chankan | 実際に光る和了牌 | 和了牌の強調中 |
| reveal | tenpai, noten | 倒牌開始時の手牌列（副露を除く） | 倒牌開始から265 ms |
| result | ron, tsumo, draw, final | null | 結果表示開始から260 ms |

`data.player` は発声者の席番号（0が自分、1が下家、2が対面、3が上家）。`data.seat` はその席の名札。結果表示開始時には両方とも `null`。矩形は描画領域の左上から中心までの `x` と `y`、幅 `width` と高さ `height` を論理 CSS px で渡す。対象を取得できない場合は `null`。表示倍率や端末の回転を重ねて適用しない。卓上の描画領域は手牌欄を含み、結果の領域はダイアログに限定する。

`durationMs` は読み込み後の残り時間。入力を受け付けない領域で作画し、演出の完了をゲーム側からは待たない。終了、画面の非表示、寸法変更、対局の中断で中止する。簡易演出と動きを減らす設定では追加演出を呼ばない。卓の再開時の過去の宣言や和了を再生しない。流局時は各家が実際に倒牌する時点で一席ずつ通知する。他家の伏せ牌、以降の席の聴牌状況、選択候補を渡さない。

`physical` で他家が倒牌するときは、投影した各牌の外接矩形を合わせて `data.target` を決める。上家と下家では卓の両側に縦長の矩形ができる。通知時に一度だけ測定するため、倒牌中の変形は追跡しない。

## 確認方法

- `node --test tests/announcement-policy.test.js` で宣言ごとの指定、省略、時間範囲と不正な指定の拒否を確認する。
- `node tests/level2-phases.mjs` で対局を再開し、縮小中のポンと入力の保留、立直枠と宣言牌の位置、和了と精算の順序、四席の倒牌、動きを減らす指定を検査する。他家三席では拡張に渡す矩形と表示位置の差が各成分で1 CSS px以内であることも確認する。テスト用の作品は通常の作品一覧には含めない。
