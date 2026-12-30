# 牌を扱う手の表示

ツモ、打牌、副露、和了、荒牌流局のテンパイとノーテンで、手を表示するかどうかを別々に選べる。標準描画と物理描画のどちらでも使える。画像も拡張も指定しない動作では手を表示しない。ベース麻雀と月影麻雀では全て省いている。

| 場面 | `table.effects` の項目 | レベル2の登録先 | 手を添える対象 |
| --- | --- | --- | --- |
| ツモ | `drawHand` | `table.drawHand` | 補充を含むツモ牌に右手を添える |
| 打牌 | `discardHand` | `table.discardHand` | 手牌から河まで片手で1枚を運ぶ |
| チー・ポン・槓 | `meldHand` | `table.meldHand` | 自席の面子に右手を添える。加槓では追加する1枚を狙う |
| ロン・ツモ和了 | `winHand` | `table.winHand` | 和了者の立ち牌を両手で開く |
| 荒牌流局のテンパイ | `tenpaiHand` | `table.tenpaiHand` | 両手で手牌を開く |
| 荒牌流局のノーテン | `notenHand` | `table.notenHand` | 両手で手牌を伏せる |

例えば、ツモ和了で引いた1枚に手を添えるのは `drawHand`、和了が決まって手牌を倒すのは `winHand`。和了牌を光らせる [`win`](game-win-effects.md) も別に指定する。副露では河まで牌を取りに行かず、面子の置き場所で手を動かす。倒牌では既存の副露を除き、立っている列の長さに合わせて両手の間隔を変える。ロン牌や離して置いたツモ牌は両手の間隔の計算から外す。ツモ牌は列との間を空けたまま一緒に倒れる。三人打ちで暗槓への応答を待つ間は、抜き北の欄に仮置きした牌に手を添える。

## レベル1　画像の指定

作品のフォルダーに[検査用の手の画像](../tests/games/plain-table/hand.svg)を置き、`game.json` の `table.effects` に必要な項目を加える。例えば次の作品では打牌と副露に片手を、荒牌流局のテンパイに両手を出す。ノーテンの席は手を出さずに牌を伏せる。

```json
{
  "table": {
    "effects": {
      "discardHand": "./hand.svg",
      "meldHand": "./hand.svg",
      "tenpaiHand": "./hand.svg"
    }
  }
}
```

自分の席から卓の中央に向けて手を伸ばした姿を描く。指先は画像の上、手首は下に置き、背景は透明にする。手首が画面内で切れる場合は袖の部分を長くする。共通側が席に応じて回転する。上家・下家で牌を隠しすぎる場合は、指先で牌を持つように `grip` を調整する。

両手を出す場面では右手の画像を左右反転して左手にも使う。6項目とも指定方法は同じで、別の動作の設定は引き継がない。次の例は `drawHand` の値だけを示す。自分の手を省き、下家の角度を補正し、雀士 `a` に専用の画像を使う。

```json
{
  "image": "./hand.webp",
  "grip": [0.5, 0.16],
  "width": 5,
  "poses": { "reach": "./open.webp", "release": "./open.webp" },
  "seats": { "self": false, "right": { "angle": -8 } },
  "characters": {
    "a": { "image": "./glove.png", "seats": { "left": { "grip": [0.44, 0.12] } } }
  }
}
```

| 項目 | 単位と既定値 |
| --- | --- |
| `image` | 作品内の画像。パスは `./` から書く。画像だけを指定すると全段階で同じ絵を使う |
| `grip` | 牌や列に触れる画像上の点。左上を [0, 0]、右下を [1, 1] とし、既定は [0.5, 0.16] |
| `width` | 牌幅に対する画像幅の倍率。0.25〜20、既定は5。縦横比を維持する |
| `angle` | 各席の向きに加える時計回りの角度。−360〜360度、既定は0 |
| `opacity`、`shadow` | 不透明度は0〜1、既定は1。影は既定で `true`。影を描き込んだ絵では `false` にできる |
| `poses` | 手を伸ばす `reach`、牌を持つ `grip`、手を引く `release` の各画像。未指定分は `image`。各画像の指先を同じ位置に揃える |
| `seats` | `self` は自分、`right` は下家、`across` は対面、`left` は上家。三人打ちでは対面を使わない |
| `characters` | 作品の `players` にある雀士の ID ごとの指定 |

全体、雀士、席、雀士ごとの席の順に上書きする。どこかで `false` を指定した対象は画像を表示しない。`image` を差し替えると、それまでの `poses` は引き継がない。特定の席や雀士だけに `image` を指定することもできる。動作の開始時に基本画像を読み込めていない場合はその回の画像を省く。途中の姿勢の画像が未読込なら基本画像を使う。

## レベル2　毎フレームの描画

`extensions` に動作ごとに1件まで登録できる。レベル1の画像と併用できる。`table.renderer` の登録や物理描画への切り替えは不要。打牌だけに追加する例を示す。

```json
{ "id": "hand", "apiVersion": 1, "target": "table.discardHand", "mode": "augment", "module": "./hand.js" }
```

次の `hand.js` は立直の宣言牌に限り、手の画像に金色の輪を加える。

```js
export default function ({ register }) {
  register(data => {
    if (!data.riichi) return;
    return {
      paint(ctx, frame) {
        frame.drawDefault();
        ctx.globalAlpha = frame.opacity;
        ctx.strokeStyle = '#f6c454';
        ctx.beginPath();
        ctx.arc(frame.x, frame.y, frame.tileWidth * 0.62, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
  });
}
```

初期化では `register`、`settings`、`signal` を受け取る。画像などの準備はこの間に行い、`register` を一度呼ぶ。[拡張の起動条件](game-extension-api.md)に従い、初期化の上限は2.5秒。動作ごとの関数と `paint` は同期関数にする。

- 全ての `data` に `seq`、`player`、`seat`、`characterId` が入る。三人打ちで上家の `player` は2、描画位置の `seat` は3。
- 打牌には従来通り `tile`、`riichi`、`tsumogiri` を渡す。ほかの5動作には `action` と `kind` を渡し、牌種や手牌の内容は渡さない。ツモは `draw` と `draw`、副露は `meld` と `chi`・`pon`・`kan` のいずれか、和了は `win` と `ron`・`tsumo` のいずれか。流局は両方とも `tenpai` または両方とも `noten`。
- `null` または `undefined` を返すとその動作はレベル1に任せる。`{ paint }` を返すと専用の2D Canvas に描ける。`frame.drawDefault()` はその呼び出し中に限り、その片手のレベル1の絵を描く。独自の絵だけを使う場合は呼ばなくてよい。別の Canvas に描いた立体の手を `ctx.drawImage` で転写することもできる。
- 打牌の `frame.phase` は `reach`、`flight`、`release`。ほかの5動作では `reach`、`contact`、`release`。接触時の画像指定はどちらも `poses.grip`。ツモと副露は1フレームに1回、`frame.side` は `right`。倒牌は同じ席の1フレームに `left` と `right` の各1回呼ばれる。左右はその席から見た向き。打牌には `side` を渡さない。
- `progress` は区間ごとに0〜1。`tileX`、`tileY` は手を合わせる対象の位置、`tileWidth` は手の拡縮の基準幅。座標は手牌欄を含む卓の左上からの CSS ピクセル。解像度の補正は共通側で行う。
- `x`、`y` は手の把持点で、運搬中は牌の位置に一致する。`angle` は席の向きと補正を含む時計回りの度数。`opacity` は出入りに伴う不透明度。独自描画ではこれらを使って位置、角度、不透明度を設定する。

共通側は各フレームの前に手の描画領域を消去する。例外や非同期の描画を検出した場合は、その対局では該当する動作の拡張だけを停止し、指定があればレベル1に戻る。牌の移動、接地音、操作の受付は共通側で処理する。

## 確認方法

打牌は通常速度では元の手牌を維持して最長165 msで手を伸ばし、牌の移動後に最長230 msで手を引く。高速時は前後の時間を短くする。手の指定がない場合は前後の時間も加えない。描画が遅れて手を伸ばす途中のフレームが抜けた場合は、その区間の終点を描き、牌を持った状態で打牌に進む。

ツモは最長300 ms。副露牌は所定の位置に置き、宣言と同時に手だけを動かす。手の表示は[宣言の既定時間](mahjong-game-design.md#打牌の接地から副露までの間隔)に合わせ、標準ではチー・ポンが500 ms、槓が600 ms。「ゆっくり」では各100 ms長く、「速い」では全て350 msとする。作品の `table.announcements.call.durationMs` がこれより短い場合は手もその時間に収める。和了と流局で両手を出すときは110 msで手を伸ばし、265 msで牌を倒し、135 msで手を引く。

演出の短縮、動きを減らす設定、強制配色、対局の再開時には手を省く。表示中に卓の位置や寸法が変わるリサイズや、対局の中断では手を消す。上の例でテンパイとノーテンが混じる[流局](../tests/fixtures/exhaustive-draw.json)を試し、次に `tenpaiHand` を `notenHand` に書き換える。両手の出る席だけが入れ替わり、倒す向きと副露の位置は変わらないことを確認する。[手を出す場面の比較](research/hand-actions.md)も参照。

[ブラウザー検査](../tests/discard-hands.mjs)は `node tests/discard-hands.mjs` で実行する。各席のツモと打牌、ポン、ロン、ツモ和了、荒牌流局を確認する。縦画面の混在例ではツモをレベル2、テンパイをレベル1で指定し、打牌とノーテンの手が出ないことを確認する。手を外した状態でも[打牌の経路と隣の牌との境界](mahjong-game-design.md#動作中の牌同士の干渉)を調べる。手の絵で牌同士の干渉が隠れる場合がある。
