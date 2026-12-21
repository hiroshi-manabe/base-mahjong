# 第26章　デスクトップの卓の遠近感、河の間隔と捨て牌の向き

2026年12月17日（日本時間）　·　[← 前章](025-kan-and-rivers.md)　·　[会話の目次](README.md)　·　[次章 →](027-tile-sides.md)

[第19章](019-river-depth.md#turn-134)で河の牌に厚みを付け、隣り合う牌の隙間を詰めた。その後、デスクトップでは左右の手牌が斜めに立っているのに河の列が平行で、同じ卓の上に見えにくいという指摘があった。視点を変えた試作を見た後、別の人の河との間にどれだけ余白を取るか、同じ河の中で捨て牌の位置や向きをどこまでそろえるかを検討した。

関連資料　[変更前の卓](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/3782d279aecc66053d24542fbf09fdbfc6fa8663/src/board.css#L670-L710)・[4作品の比較](../research/desktop-perspective.md)・[デスクトップの遠近感と河の間隔](../mahjong-game-design.md#デスクトップの遠近感と河の間隔)・[27枚分の確保](020-river-overflow.md#turn-142)

<a name="turn-165"></a>

## 165　斜めに立つ左右の手牌と、平面的に見える河

**開発者**

> さて、このへんで、麻雀ソフトのデスクトップレイアウト分析プロジェクトを立ち上げたい。現状のデスクトップレイアウトだけど、上家や下家の牌が斜めに立っているのに、河とかが平面的で、違和感がある気がするんだよね。既存ソフトがこのあたりをどう処理しているかを広く調査してほしい。

**Codex の回答要旨**　16作品の17通りの卓を比べた。遠近感のある卓では、中央に近い河の傾きは左右の手牌より小さい。月影麻雀で左右の手牌（4.94度）と河の消失点をそろえると、河の最も内側は約1.46度傾くと見積もった。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I compared **17 table layouts across 16 mahjong titles**, including desktop games, browser clients and several relevant arcade and mobile references.

Open the complete research report, with screenshots, source links and interactive measurement guides

#### 1. What feels unnatural in Tsukikage

Your observation is supported by the measurements.

At 1440 × 900, the side hands lean outward by 4.94°, while the rivers and central score panel remain perfectly rectangular. The near and far discard rows are both exactly 282 pixels wide.

The exposed melds make this particularly noticeable. They lie on the same surface as the discards, yet follow a different projection.

#### 2. How other games handle it

I found two main approaches.

**Consistent perspective.** The side hands lean noticeably, the rivers lean more gently, and the central panel has a subtle taper.

- [Mahjong Soul](https://www.4gamer.net/games/517/G051738/SS/005.jpg)
- [Riichi City](https://www.4gamer.net/games/640/G064036/SS/002.jpg)
- [SEGA NET Mahjong MJ](https://sega-mj.com/players/gameguide/manual/image/screenshot/110/01.jpg)
- [Tenhou Windows replay](https://cdn.tenhou.net/img/shot2f.jpg)
- [Mahjong Fight Girl](https://www.4gamer.net/games/660/G066032/20230130008/SS/023.jpg)
- [Mahjong Raijin HD](https://prtimes.jp/i/1348/78/resize/84b8ce98b49410300d8f36bc8b79ad2f.jpg)

**Parallel projection.** The hands, melds and rivers remain aligned with the screen. Tile thickness, rounded edges and shading provide depth.

- [Maru-Jan](https://www.maru-jan.com/image/game/4k/image_01_ss.jpg)
- [Tenhou HTML5](https://tenhou.net/mjlog.html), verified directly using its official replay sample
- [Mahjong Tensei](https://mj-dragon.com/common/images/game/tensei-g1.jpg)
- [Mahjong Fight Club Sp](https://eacache.s.konaminet.jp/game/mfc/mfcsp/p/howto/screenshot/v3_taikyoku_01.jpg)
- [FFXIV Doman Mahjong](https://reki.wtf/blog/images/2019-07-14-dangerous-tiles.avif)

I found no clear example in the sampled views that combines Tsukikage’s particular degree of rack convergence with completely parallel rivers.

#### 3. How much perspective would be appropriate?

The important finding is that **the rivers should lean considerably less than the side hands**. Their proximity to the center naturally produces a smaller angle.

Extending Tsukikage’s existing rack directions to a common vanishing point suggests approximately 1.46° of convergence for the innermost side rivers. That amounts to only 5.5 pixels of horizontal displacement across six tiles.

#### 4. My recommendation

I would prioritize **mild, consistent perspective** for the desktop layout, given your preference for Raijin.

The next comparison should cover three versions of the same actual game position.

1. The current layout.
2. A completely parallel layout retaining the existing three-dimensional tile bodies.
3. A shallow perspective shared by opponents’ hands, melds, rivers, riichi sticks and the central score housing.

The player’s hand, score text, portraits and controls should remain screen-aligned.

One important tradeoff is that genuine perspective introduces small differences in apparent tile size between near and far positions. We should evaluate that visually before reconsidering our existing tile-size invariants.

The report distinguishes screenshot estimates from directly measured values. I also kept historical releases, replays and mobile references separate where appropriate. No game code has been changed or published.

</details>

*編集注　165・166で案内した操作式の調査資料と測定用のCSVは未収録。[当時の配置](#turn-167)は最初の試作と比較できる。*

<a name="turn-166"></a>

## 166　雀魂、麻雀一番街、天鳳、麻雀雷神の角度と牌の大きさ

**開発者**

> 雀魂・麻雀一番街・天鳳・麻雀雷神あたりが参考になりそうだ。セガNET麻雀MJはちょっと雰囲気が違うし、麻雀ファイトガールはリアル路線じゃないな。4つのゲームについて、実際にどういうアングルが採用されているかとか、牌の大きさ（河・手牌）とかを調べてみて。

**Codex の回答要旨**　麻雀雷神の添付画面では、上家の手牌は鉛直から6度、河の内側は2.2度傾いていた。手前と奥の捨て牌の幅の比は約1.05倍だった。卓上の寸法をそろえたまま、奥行きに応じて表示上の寸法が変わる案を勧めた。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I examined all four games in greater detail, including your original Raijin screenshots. **Raijin is a particularly interesting reference because it achieves convincing perspective while preserving almost the full shape of the discard faces.**

Open the full comparison report, including interactive size comparisons and angle diagrams · Measurement data (CSV)

#### 1. Viewing angles

I measured the edges of the tiles directly from screenshots. The first two angles below are measured from screen vertical. Camera elevation is an estimate based on the projected tile dimensions, with 90° representing a directly overhead view.

| Game | Side hands | Inner river | Estimated camera elevation |
|---|---:|---:|---:|
| [Mahjong Soul](https://www.4gamer.net/games/517/G051738/SS/005.jpg) | 18.2° | 5.0° | 45–50° |
| [Riichi City](https://www.4gamer.net/games/640/G064036/SS/002.jpg) | 12.9° | 3.5° | 40–45° |
| [Tenhou Windows](https://cdn.tenhou.net/img/shot2f.jpg) | 11.0° | 2.8° | 45–55° |
| **Raijin — your screenshot** | **6.0°** | **2.2°** | **75–85°** |
| [Raijin — widescreen](https://www.gaming-city.com/images/cms/0029/2968/005.jpg?t=1599982184) | 6.4° | 2.4° | 75–85° |
| Tsukikage — current desktop | 4.94° | 0° | 66° for rivers |

The precise camera parameters are unpublished. The elevation estimates assume a conventional perspective camera and equal physical tile dimensions.

Interestingly, [Raijin’s original 2010 iPad release](https://prtimes.jp/i/1348/78/resize/84b8ce98b49410300d8f36bc8b79ad2f.jpg) used considerably stronger perspective, with side hands at 10.8°.

##### An important detail in your Raijin screenshot

I measured three separate edges on the left side.

- Standing hand — **6.0°**
- Outermost edge of the third discard row — **5.0°**
- Innermost edge of the first discard row — **2.2°**

The inclination changes continuously across the river. This is particularly useful evidence for designing our projection.

#### 2. Tile sizes

These are approximate horizontal pitches in pixels, measured at each source image’s original resolution. They include normal spacing between adjacent tiles.

| Game | Resolution | Near river | Far river | Player hand | Opposite hand |
|---|---:|---:|---:|---:|---:|
| Mahjong Soul | 1200×675 | 38.5 | 33.3 | 59.2 | 29.4 |
| Riichi City | 1920×1080 | 62.5 | 56.8 | 99.0 | 51.4 |
| Tenhou Windows | 1024×768 | 38.0 | 34.7 | 46.5 | 32.0 |
| Raijin | 1640×1230 | 74.4 | 70.7 | 107.0 | 68.8 |
| Raijin widescreen | 800×450 | 29.5 | 27.9 | 52.5 | 27.1 |
| **Tsukikage** | **1440×900** | **47** | **47** | **82** | **37** |

For Tenhou, I also checked the [official Windows gameplay demonstration at 1:18](https://www.youtube.com/watch?v=KRYMGHOeOtw&t=78s). Its measurements agree closely with the replay image. The HTML5 client uses a separate parallel layout.

#### 3. Relative tile sizes

Normalizing the measurements reveals some more useful differences.

| Game | Near / far river | Player / near river | Opposite / far river |
|---|---:|---:|---:|
| Mahjong Soul | 1.16× | 1.54× | 0.88× |
| Riichi City | 1.10× | 1.58× | 0.90× |
| Tenhou Windows | 1.10× | 1.22× | 0.92× |
| Raijin | 1.05× | 1.44× | 0.97× |
| Raijin widescreen | 1.06× | 1.78× | 0.97× |
| **Tsukikage** | **1.00×** | **1.74×** | **0.79×** |

This reveals another potential issue in our current layout. **The opponents’ hands are relatively small.** At 1920×1080, Tsukikage’s opposite-hand pitch falls to just 73% of the discard pitch.

#### 4. How much the tile faces are compressed

I also compared vertical and horizontal spacing for the same short dimension of a discarded tile.

| Game | Vertical / horizontal spacing |
|---|---:|
| Mahjong Soul | 70% |
| Riichi City | 66% |
| Tenhou Windows | 74% |
| Raijin | 97% |
| Raijin widescreen | 98% |
| Tsukikage | 91% |

This helps explain why Raijin's tiles remain so easy to read. Its table is viewed from relatively high above, with gentle perspective.

#### 5. My recommendation for Tsukikage

I would use Raijin as the primary reference for the next desktop layout study.

| Parameter | Proposed starting range |
|---|---:|
| Side-hand inclination | 6–8° |
| Near / far discard width | 1.05–1.08× |
| Vertical compression ratio | 0.90–0.97 |
| Opposite hand / far discard | 0.90–0.97× |
| Player hand / near discard | 1.45–1.75× |

The river inclination should follow from the shared projection and its distance from the table center.

One design decision deserves particular attention. Genuine perspective requires revisiting our existing invariant that all four rivers have identical apparent tile sizes. We could preserve equal dimensions in table coordinates and allow their projected sizes to vary naturally with depth, while keeping every occupied position stable throughout play.

I'd explore that visually before changing the invariant.

No game code or repository documentation has been changed during this investigation.

</details>

*編集注　[比較調査](../research/desktop-perspective.md)では、上家の手牌の列と河の1段目の傾きを別々に測った。月影麻雀の変更前の画面（1,440 × 900、各家の河が11枚の局面）では、手牌が鉛直から約5度、河が0度だった。*

<a name="turn-167"></a>

## 167　同じ東三局を4通りの視点で比べる

**開発者**

> じゃあ、とりあえずおすすめを中心にモックを作ってみて。

**Codex の回答要旨**　河と他家の手牌・副露に共通の遠近感を持たせた。左右の手牌が約7度傾き、手前の捨て牌が奥より約5〜6%広くなる1案目を勧めた。自分の手牌と中央の点数は正面から読める形を維持した。

<details>
<summary>Codex の返信原文（英語）</summary>

I’d recommend **自然な遠近（推奨）**, the first mock. It uses a common perspective for the rivers, opponents’ hands and melds, while keeping your own hand and the score display easy to read.

Switch between the four versions below. Click anywhere on the table to zoom in, then switch versions to compare the same area.

The recommended version uses a roughly 7° side-hand angle and makes near discards about 5–6% wider than distant ones. I think this resolves the original visual inconsistency without sacrificing much readability.

**Full-resolution previews of the recommended version**

- 1440 × 900 — early hand
- 1440 × 900 — late hand
- 1920 × 1080 — late hand

These are static layout mockups using the actual game artwork. The live game remains unchanged.

</details>

*編集注　切り替え式の比較画面から、四席の河に15枚ずつ置いた試作（1,440 × 900）を収録した。以下の番号は提示順。3案目では自家の最初の九萬と上家の河の間に卓面がほとんど見えない。*

| 1　自然な遠近（推奨） | 2　真上に近い視点 |
| --- | --- |
| ![手前の捨て牌が奥より少し広い](images/desktop-camera-soft.webp) | ![倒した牌の側面が細く、牌面が縦に長い](images/desktop-camera-high.webp) |
| **3　奥行き強め** | **4　当時の公開版** |
| ![左右の手牌と河の列が手前に向かって広がる](images/desktop-camera-strong.webp) | ![左右の手牌は斜めで河は縦横に平行](images/desktop-camera-base.webp) |

<a name="turn-168"></a>

## 168　1枚ずつの捨て牌のずれと、各家の河の間の余白を調べる

**開発者**

> 1と3は好みの問題という感じがあるな。ちょっと3寄りだけど、その前にもうひとつのポイントがある。こういうリアル路線だと、河の牌は微妙にずらしたりしてリアル感を出すことがあると思うから、それを調べてほしい。あと、デスクトップ版みたいにある程度余裕がある場合は、河の牌の大きさよりも、それぞれの人の河の間とかにある程度余裕を持たせたりして、ごちゃっと感を減らすことが優先されたりすると思う。そのへんも調べてみて。

**Codex の回答要旨**　雀魂と麻雀一番街では、同じ段でも角度が少し違う牌があった。麻雀雷神では牌を大きく表示しながら四席の河の間に余白を取っていた。3案目の配置を計算し直すと、3段までは牌を縮めずに余白が取れた。27枚分を確保した場合には重なりが残った。

<details>
<summary>Codex の返信原文（英語）</summary>

Both of your observations are supported by existing games. I’d give **more space between players’ rivers** the higher priority for Tsukikage.

#### 1. Slightly irregular discard placement

Several games deliberately appear less mechanically aligned than our current implementation.

| Game | Observed behavior |
|---|---|
| [雀魂](https://www.4gamer.net/games/517/G051738/SS/005.jpg) | Individual tiles rotate by roughly ±1–1.5°. Slight positional variation and small gaps. |
| [麻雀一番街](https://www.4gamer.net/games/640/G064036/SS/002.jpg) | Most tiles are straight, with occasional rotations around 2°. |
| [天鳳](https://cdn.tenhou.net/img/shot2f.jpg) | Very regular in replays. A [table designer](https://note.com/sasaki_non_0208/n/n19fe734457e9) reports randomized placement in ranked games. |
| [麻雀雷神](https://www.gaming-city.com/images/cms/0029/2968/005.jpg?t=1599982184) | Very regular rows. I couldn't establish intentional individual rotation. |

Interestingly, [Famitsu's 2019 review of 雀魂](https://www.famitsu.com/news/201904/26175224.html) specifically praises the slightly irregular angles and gaps for making the game feel realistic. An independent [image-recognition study](https://qiita.com/xenepic/items/4d083a37d1cb02d07aac) also encountered these variations.

#### 2. Space between different players’ rivers

I measured the visible clearance at the four corners surrounding the central scoreboard, using ordinary discard widths as the unit.

| Game | Approximate clearance |
|---|---:|
| 雀魂 | 0.35–0.55 tiles |
| 麻雀一番街 | 0.03–0.30 tiles |
| 天鳳 | 0–0.06 tiles |
| 麻雀雷神 | **0.25–0.68 tiles** |
| 月影麻雀 mock ③ | Nearly zero at several corners |

The Raijin result is particularly interesting. Both your 4:3 screenshot and the [16:9 reference](https://www.gaming-city.com/games/869) show similar spacing.

Raijin also has proportionally larger discards than 雀魂 and 麻雀一番街 in the sampled 16:9 screens. Large tiles and generous spacing can coexist.

#### 3. My recommendation for Tsukikage

Keep version ③'s stronger perspective as the starting point.

- **Between rivers:** Aim for approximately 0.3–0.5 tile widths of visible felt.
- **Within rivers:** Preserve the tightly packed arrangement.
- **Individual rotation:** Experiment with occasional rotations around ±1°, keeping each tile permanently fixed once placed.
- **Riichi:** Keep declaration tiles precisely sideways.

I tested alternative positioning mathematically without reducing the tile size. Even allowing for sideways declarations, the first three rows could retain minimum separations of approximately 12 px at 1440 × 900 and 16 px at 1920 × 1080.

The 27-discard case still needs a different overflow arrangement.

One important tradeoff is that individual rotation conflicts with our existing requirement that adjacent tile faces touch. I'd compare a generously spaced, perfectly aligned version against a subtly irregular version before reconsidering that requirement.

Detailed measurements, methodology and reference images

No changes to the game yet.

</details>

*編集注　他作品の数値は各画像から読み取った概算。カメラの角度や乱数の使い方、画面の広さによって何を優先するかは各社の仕様として確認していない。12 px と16 px は試作の配置計算で得た値で、公開版の下限ではない。*

<a name="turn-169"></a>

## 169　同じ余白を取り、整列した河とわずかにずらした河を比較する

**開発者**

> じゃあ、3をベースに、それぞれの河の間に余裕を持たせたうえで、牌をきっちり並べたやつと、微妙にずらしたやつの両方をモックで見せて。

**Codex の回答要旨**　3案目と同じ視点と牌の寸法で、各家の河の間に余白を取った。捨て牌をそろえる案と、位置を少しずらして角度を最大約2度変える案を比較した。どちらも立直宣言牌は真横に置いた。

<details>
<summary>Codex の返信原文（英語）</summary>

Both mockups use version ③’s perspective, with more space between the four rivers and the original tile dimensions preserved.

- **きっちり整列** — precisely aligned tiles.
- **わずかにずらす** — subtle positional variations and rotations of up to approximately 2°.

Click the central scoreboard to enlarge all four rivers, then switch versions to compare.

**Full-resolution 1920 × 1080 previews** — Precisely aligned · Subtly irregular

I slightly prefer the irregular version. The wider separation makes the individual variations feel natural while keeping each player's discards easy to identify.

These remain mockups. The live game is unchanged.

</details>

*編集注　比較画面から同じ局面の2案（1,440 × 900）を収録した。自家の1段目の上辺や上家の河の外縁で違いが分かる。*

| きっちり整列 | わずかにずらす |
| --- | --- |
| ![各家の河を離し、同じ段の捨て牌の辺をそろえた](images/desktop-river-precise.webp) | ![河の間に卓面が見え、隣り合う牌の向きが少しずつ違う](images/desktop-river-casual.webp) |

<a name="turn-170"></a>

## 170　デスクトップでは奥行きを強め、捨て牌をわずかにずらす

**開発者**

> じゃあ、デスクトップ版は3をベースに、河の間に余裕を持たせて、牌は微妙にずらすほうで実装してみて。公開までお願い。

**Codex の回答要旨**　デスクトップでは3案目を採用し、四家の河の間を広げた。捨て牌に小さな位置のずれと最大1.8度の傾きを付け、置いた後は動かさないようにした。立直宣言牌は正確に横向きにした。狭い画面の配置は維持した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published [the updated game](https://hiroshi-manabe.github.io/base-mahjong/).

- Stronger desktop perspective based on mock ③.
- More space between the four rivers.
- Subtle, fixed discard offsets and rotations of up to 1.8°. Riichi tiles remain perfectly sideways.
- Existing compact layouts preserved.

All 83 unit tests and the cross-browser checks passed. I also verified that the live game renders identically to the local production build.

![Updated desktop table](images/turn-170-1.webp)

[Commit](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/d31d154) · [Design notes](https://github.com/hiroshi-manabe/tsukikage-mahjong/blob/main/docs/research/desktop-perspective.md) · [Mock comparison](https://hiroshi-manabe.github.io/base-mahjong/conversations/#turn-169)

</details>

*編集注　各家の河を離す条件と、同じ河の中で許容するずれの扱いは[設計ガイド](../mahjong-game-design.md#デスクトップの遠近感と河の間隔)を参照。後に[ずれを小さくした理由](029-tile-rendering.md#turn-192)を確認した。*

*追記　[この変更](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/d31d154e5307481df4fd3f3934ed6e253597825f)の後、斜めに見た牌に側面がないことが気になり、[次章で牌の形と点数表示を見直した](027-tile-sides.md#turn-171)。*

---

[← 前章](025-kan-and-rivers.md)　·　[会話の目次](README.md)　·　[次章 →](027-tile-sides.md)
