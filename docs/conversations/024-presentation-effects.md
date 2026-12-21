# 第24章　流局時の発声と文字、和了牌の演出と局面ごとの音楽

2026年12月16日（日本時間）　·　[← 前章](023-round-rules.md)　·　[会話の目次](README.md)　·　[次章 →](025-kan-and-rivers.md)

[第10章](010-timing-and-guide.md#turn-084)で、流局時に各家が手牌を開いてから点棒が移るまでの進行を見直した。今回は四人が順に発声する間、どの席にどの文字が残るかを調べた。和了の例に挙がった雷は、作品によっては配牌や向聴数の改善にも使われていた。

関連資料　[12製品の比較調査](../research/presentation-effects.md)・[荒牌流局時の手牌公開と点棒移動](../mahjong-game-design.md#荒牌流局時の手牌公開と点棒移動)・[月影麻雀の流局画面](../draw.webp)・[調査時点の宣言順と発声の処理](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/6a9568722e06a127ed5e976f2c55ccb8a7f80a4f/src/win-show.js#L364-L399)

<a name="turn-154"></a>

## 154　「テンパイ」「ノーテン」の声と同時に文字が出るか

**開発者**

> /goal ところで、流局時の「テンパイ」「ノーテン」等の発声時に、同時に文字で表示するソフトがどれだけあるかを知りたい。また、それに限らず、いろいろな場面でどのような効果があるか（例えば、当たり牌に雷が落ちるとか。これは例であって、いろいろなものが考えられる）について、メジャーな麻雀ゲームを対象として、網羅的な調査をしてほしい。

**Codex の回答要旨**　12製品を対象に31の場面を調べた。荒牌流局の映像を確認した6製品11局のうち、5製品で聴牌を示す文字が出た。「テンパイ」「ノーテン」の両方が出たのは麻雀ファイトガールの1局だった。東家から順に四席の表示が増え、自動字幕の語順も一致した。ただし音声を直接聴いて発声と文字が重なる時間を確かめることはできなかった。

<details>
<summary>Codex の返信原文（英語）</summary>

I investigated **12 major mahjong products**, covering 31 situations from entering a match through final settlement.

[Full research report in Japanese, with timestamped video references](../research/presentation-effects.md)

### 1. Tenpai and noten declarations

I examined 11 exhaustive draws across six games. Five games displayed tenpai text. Only **麻雀ファイトガール** showed both tenpai and noten explicitly in the observed footage.

[麻雀ファイトガール at 30:24](https://www.youtube.com/watch?v=4MGWW6pyjy8&t=1824s) is particularly relevant to 月影麻雀. Each seat receives its own declaration in East–South–West–North order, with gold テンパイ and blue ノーテン.

The automatic captions match all four declarations. I couldn't independently hear the soundtrack because audio capture returned silence, so precise audiovisual synchronization remains unverified.

Separately, FFXIV officially [introduced both labels](https://jp.finalfantasyxiv.com/lodestone/topics/detail/a4e218620c071ac211fb713bde888de90461f1fd) and [subsequently differentiated their colors](https://jp.finalfantasyxiv.com/lodestone/topics/detail/064c7ea5033f95701d333f0d1bcf189ba13d9c0e).

### 2. Particularly interesting effects

| Game | Effect |
|---|---|
| [麻雀雷神 HD](https://www.youtube.com/watch?v=3nem7Jxgk1A&t=98s) | Darkens the table and strikes the winning discard with lightning. |
| [MJ ARCADE](https://www.sega-mj.com/arcade/howto/custom/effect.html) | Lightning for favorable starting hands and shanten improvements, gold dora frames, danger indicators and pre-win whiteouts. |
| [セガNET麻雀 MJ](https://game.watch.impress.co.jp/docs/kikaku/1392481.html) | A dramatic tsumo animation for valuable or victory-securing hands. |
| [雀魂](https://mahjongsoul.com/news/40) | Prioritizes individual yakuman animations when multiple yakuman occur. |
| [麻雀格闘倶楽部Sp](https://p.eagate.573.jp/game/mfc/mfc_sp/howto/bgm/shippu/index.html) | Separate music for personal riichi, opponent riichi and subsequent riichi. |
| [麻雀一番街](https://note.com/frankmahjong/n/nb32113dd374d) | Individually designed typography, transitions, music and sound effects for yakuman. |
| [ホロじゃん](https://gamewith.jp/gamedb/18786/articles/65574) | Thematically connected riichi and winning animations. |

### 3. My recommendation for 月影麻雀

I would retain the current four-seat declaration system and develop the presentation further in three areas.

- **Draws:** Distinguish tenpai and noten visually, emphasize the speaking seat, and retain completed declarations until settlement.
- **Wins:** Introduce effects anchored to the actual winning tile, with intensity determined by hand value and circumstances.
- **Match progression:** Differentiate ordinary play, riichi, competing riichi, all-last and settlement through music and restrained visual changes.

The research is recorded locally in the research index and design guide. I made no gameplay changes or public release.

</details>

*編集注　返信中の操作式の比較図と調査所要時間は省略した。[11局の映像と表示の一覧](../research/presentation-effects.md#流局の映像)と[麻雀ファイトガールの字幕との照合](../research/presentation-effects.md#麻雀ファイトガールでの照合)を参照。ドマ式麻雀は公式の更新記録で確認したため、映像を比較した6製品には含めていない。*

<a name="turn-155"></a>

## 155　流局、和了、局面ごとの演出を公開

**開発者**

> じゃあ、その3つとも、その方針で実装してみて。公開までお願い。

**Codex の回答要旨**　流局では発声中の席を照らし、テンパイを金、ノーテンを青で精算まで表示した。ロンでは和了牌に雷を落とし、ツモでは月の光輪を出した。オーラスや立直、精算に合わせて曲と卓の色を変え、追っかけ立直では拍を保ったまま曲の別の部分に移るようにして公開した。

<details>
<summary>Codex の返信原文（英語）</summary>

All three improvements are implemented, published, and verified on the live site.

**[Play 月影麻雀](https://hiroshi-manabe.github.io/base-mahjong/)**

| Scene | Changes |
|---|---|
| Exhaustive draw | Gold テンパイ, blue ノーテン, illuminated speaker portraits, and persistent declarations through settlement. |
| Winning hand | Lightning strikes the winning discard, while tsumo produces a lunar halo. Effect intensity varies with hand value and circumstances. |
| Match progression | Distinct music and subtle table colors for all-last, riichi, competing riichi, and settlement. |

The second riichi switches musical passages while preserving the beat. The additional audio adds approximately 884 KB to the optional preload.

All 83 unit tests passed. Browser tests passed in Chromium, Firefox, and WebKit, and I verified the deployed game using saved matches.

[Draw preview](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/design/draw-focus.webp) · [Ron preview](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/design/ron-focus.webp) · [Tsumo preview](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/design/tsumo-focus.webp) · [Research and design decisions](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/presentation-effects.md)

</details>

*編集注　[三つの演出を加えた変更](https://github.com/hiroshi-manabe/base-mahjong/commit/fdde0fb266db2f805256b3066f839df3ab18a52a)と[比較調査の採用方針](../research/presentation-effects.md#ベース麻雀での採用方針)を参照。*

---

[← 前章](023-round-rules.md)　·　[会話の目次](README.md)　·　[次章 →](025-kan-and-rivers.md)
