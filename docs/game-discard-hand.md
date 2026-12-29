# 打牌時の手の表示

打牌の直前に手を伸ばし、牌を持って河に置き、手を引く。標準描画と物理描画のどちらでも使える。ベース麻雀と月影麻雀は指定を省き、手を表示しない。

## レベル1　画像の指定

作品の `game.json` の `table.effects` に `discardHand` を加える。まず[検査用の手の画像](../tests/games/plain-table/hand.svg)を作品のフォルダーに置けば、次の指定で各席の動きを確認できる。

```json
{ "table": { "effects": { "discardHand": "./hand.svg" } } }
```

自分の席から卓の中央に向けて手を伸ばした姿を描く。指先は画像の上、手首は下に置き、背景は透明にする。手首が画面内で切れる場合は袖の部分を長くする。共通側が席に応じて回転する。上家・下家で牌を隠しすぎる場合は、指先で牌を持つように `grip` を調整する。

次の例は `discardHand` の値だけを示す。自分の手を省き、下家の角度を補正し、雀士 `a` に専用の画像を使う。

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
| `grip` | 牌の中心に合わせる画像上の点。左上を [0, 0]、右下を [1, 1] とし、既定は [0.5, 0.16] |
| `width` | 牌幅に対する画像幅の倍率。0.25〜20、既定は5。縦横比を維持する |
| `angle` | 各席の向きに加える時計回りの角度。−360〜360度、既定は0 |
| `opacity`、`shadow` | 不透明度は0〜1、既定は1。影は既定で `true`。影を描き込んだ絵では `false` にできる |
| `poses` | 手を伸ばす `reach`、牌を持つ `grip`、手を引く `release` の各画像。未指定分は `image`。各画像の指先を同じ位置に揃える |
| `seats` | `self` は自分、`right` は下家、`across` は対面、`left` は上家。三人打ちでは対面を使わない |
| `characters` | 作品の `players` にある雀士の ID ごとの指定 |

全体、雀士、席、雀士ごとの席の順に上書きする。どこかで `false` を指定した対象は画像を表示しない。`image` を差し替えると、それまでの `poses` は引き継がない。特定の席や雀士だけに `image` を指定することもできる。打牌開始時に基本画像を読み込めていない場合はその回の画像を省く。途中の姿勢の画像が未読込なら基本画像を使う。

## レベル2　毎フレームの描画

`extensions` に次の1件を登録する。レベル1の画像と併用できる。`table.renderer` の登録や物理描画への切り替えは不要。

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

初期化では `register`、`settings`、`signal` を受け取る。画像などの準備はこの間に行い、`register` を一度呼ぶ。[拡張の起動条件](game-extension-api.md)に従い、初期化の上限は2.5秒。打牌ごとの関数と `paint` は同期関数にする。

- 打牌ごとの `data` は `seq`、`player`、`seat`、`characterId`、`tile`、`riichi`、`tsumogiri`。三人打ちで上家の `player` は2、描画位置の `seat` は3。相手の手牌や理牌後の位置は渡さない。
- `null` または `undefined` を返すとその打牌はレベル1に任せる。`{ paint }` を返すと専用の2D Canvas に描ける。`frame.drawDefault()` はその呼び出し中に限りレベル1の絵を描く。独自の絵だけを使う場合は呼ばなくてよい。別の Canvas に描いた立体の手を `ctx.drawImage` で転写することもできる。
- `frame.phase` は `reach`、`flight`、`release`。`progress` は区間ごとに0〜1。`tileX`、`tileY` は牌の位置、`tileWidth` は手の拡縮の基準幅。座標は手牌欄を含む卓の左上からの CSS ピクセル。解像度の補正は共通側で行う。
- `x`、`y` は手の把持点で、運搬中は牌の位置に一致する。`angle` は席の向きと補正を含む時計回りの度数。`opacity` は出入りに伴う不透明度。独自描画ではこれらを使って位置、角度、不透明度を設定する。

共通側は各フレームの前に手の描画領域を消去する。例外や非同期の描画を検出した場合はその対局の手の拡張を停止し、指定があればレベル1に戻る。牌の移動、接地音、操作の受付は共通側で処理する。

## 確認方法

通常速度では元の手牌を維持して最長165 msで手を伸ばし、牌の移動後に最長230 msで手を引く。高速時は前後の時間を短くする。手の指定がない場合は前後の時間も加えない。演出の短縮、動きを減らす設定、強制配色、対局の再開時には手を省く。表示中に卓の位置や寸法が変わるリサイズや、対局の中断では手を消す。描画が遅れて手を伸ばす途中のフレームが抜けた場合は、その区間の終点を描き、牌を持った状態で打牌に進む。

[ブラウザー検査](../tests/discard-hands.mjs)は `node tests/discard-hands.mjs` で実行する。各席の打牌で把持点と絵の有無を確認する。手を外した状態でも[打牌の経路と隣の牌との境界](mahjong-game-design.md#動作中の牌同士の干渉)を調べる。手の絵で牌同士の干渉が隠れる場合がある。
