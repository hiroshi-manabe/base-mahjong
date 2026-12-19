# ドラの重複とドラ切り

## 調査目的

自分の手牌で赤ドラと表ドラが重なる場合、通常のドラと区別する表示があるかを調べた。ドラを切る瞬間の音、発声、光については、河に置いた後も続くドラ表示と分けて扱った。

## 各製品の実装

- 雀魂では[公式FAQ](https://mahjongsoul.com/faq)にドラの発光について説明がある。[三人麻雀の対局記録、東一局12巡目](https://note.com/okuohouko/n/ncf56b0633fc4#FE7456D9-4751-44DC-8D1A-41F5EA969C92)では東の加槓で四筒が表示され、赤五筒がドラ2になる。画像上で倍率を示す数字は確認できない。[キャラクターの解説](https://nekomimi.ws/~nikukyu/jantama/jt_chc.html)には契約後のドラ切りの発声が記載されている。
- 麻雀一番街の[対局画像、東四局14巡目](https://note.com/okuohouko/n/nd96a7e123395#0140efc8-5cee-489f-ba5f-25842b9b7170)では、四索の表示に対して赤五索と赤五筒がある。前者はドラ2、後者はドラ1で、いずれも倍率の数字は見当たらない。[2022年のプレイ記録](https://note.com/nemata3939/n/nd7130a66ffd2)にはドラ切りの音声への言及がある。
- セガNET麻雀MJの[公式アシスト説明](https://sega-mj.com/players/gameguide/manual/operation/assist/)では副露牌や河も含めてドラを黄色で示す。着地の瞬間だけ変化するかは未確認。
- 麻雀格闘倶楽部Spには[発光の設定](https://p.eagate.573.jp/game/mfc/mfcsp/p/news/info/2019/1016/update/webpage.html)があり、[ポン・槓時の発光対象の修正](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2025/1030/update/index.html)も公表されている。ドラ切りの打牌音の違いは[アーケード版の解説](https://w.atwiki.jp/gcmatome/pages/3346.html)と[旧iPhone版のレビュー](https://iphoneac.com/mahjong3.html)に基づく。現行Spで同じ音かは未確認。
- 麻雀ファイトガールの[台詞資料](https://w.atwiki.jp/mfgkonami/pages/23.html)にはドラ切りの項目がある。[麻雀雷神の紹介](https://www.mahjong.red/game/rising/)には黄色の強調がある。[天鳳のプレイ記事](https://note.com/birsoromyukaba/n/n2f5b2666eab3)からは同様の自動強調を確認できなかった。

## 比較と考察

静止画で赤牌の色と倍率表示の有無は確認できるが、反射の周期や強度差は判定できない。ドラ3以上に専用の表示を設ける根拠は得られなかった。ドラ切りは音や台詞で区別する例がある。着地時だけ光らせる方式が一般的かは確認できなかった。

## 月影麻雀での採用方針

[手牌のドラとドラ切り](../mahjong-game-design.md#手牌のドラとドラ切り)に従い、ドラ1とドラ2以上の二段階にする。着地時に打牌音の高域を強調する。150ミリ秒の反射は本作で試した表現で、専用の発声は加えない。[動作試験](../../tests/river-motion.mjs)では重複した表示牌と赤牌を組み合わせて四席で確認する。

## 参考資料・調査日

2026年12月19日（日本時間）。出典は各項目に併記した。公式資料以外は掲載画像の観察または第三者の記述に基づく。版や設定が不明な場合、全環境に共通する仕様とはみなさない。
