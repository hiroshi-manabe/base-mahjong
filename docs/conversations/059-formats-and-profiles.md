# 第59章　三人打ちの公開と対局形式ごとの打ち筋表示

2026年12月26日（日本時間）　·　[← 前章](058-sanma-engine.md)　·　[会話の目次](README.md)　·　[次章 →](060-author-trials.md)

ベースと月影の三人打ちは共通の打ち方を使う。四人打ち向けの傾向図があるだけでは、三人打ちでも人物ごとに打ち方が違うと読める。別の作品が異なる思考エンジンを使う場合も考え、どの席で何を選べるかを作品と対局形式ごとに定義した。

関連資料　[本編の三人打ち](https://github.com/hiroshi-manabe/base-mahjong/commit/c8ab766)・[対局人数とCPU](../game-formats.md)・[作品の単独配信](../game-deployment.md)・[設定を分けた変更](https://github.com/hiroshi-manabe/base-mahjong/commit/8053c1d)

<a name="turn-419"></a>

## 419　ベースと月影のフリー対局に三人打ちを追加する

**開発者**

> じゃあ、その方針で、一気に全部実装して公開まで持っていって。

**Codex の回答要旨**　対面を空け、抜き北の表示を卓の広さに応じて切り替える三人打ちを公開し、両作品で対局を確認した。成績は人数別に記録し、中断できる対局は両形式合わせて各作品1件とした。三人打ちのCPUは全員同じ打ち方で強さも固定だった。

<details>
<summary>Codex の返信原文（英語）</summary>

Three-player mahjong is implemented, published, and verified live in both games.

**[Play Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/) · [Play Tsukikage](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage)**

Choose **フリー対局 → 三人打ち** to play.

- Three-seat layout with the opposite seat vacant.
- Individual extracted North tiles on larger tables, compact counters on smaller screens.
- Optional North extraction, including ron opportunities.
- Three-player scoring, CPU opponents, saved matches, and separate statistics.
- Updated rules, help screens, and documentation.

[Mobile screenshot](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/sanma-base.png) · [Desktop screenshot](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/sanma-tsukikage.png) · [Rules](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/sanma-rules.md)

All **564 unit tests** and the [GitHub Actions release checks](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/51955081844) passed. I also verified actual gameplay on the public site.

The sanma CPU currently uses a shared, fixed-strength strategy. Each game retains one suspended match, shared between three-player and four-player play.

</details>

![対局人数を選択する画面](../sanma-room.png)

![ベースの三人卓](../sanma-base.png)

![月影の三人卓](../sanma-tsukikage.png)

![三人打ちの流局時の点数移動](../sanma-draw.png)

<a name="turn-420"></a>

## 420　雀士一覧の打ち筋が四人打ち用だと伝える案

**開発者**

> 三麻の打ち方が同じなら、少なくとも、ベース麻雀とかのUI上でそうでないかのように誤解させるようなところはなくしたほうがいいよね。どうかな。もちろん、ユーザーが独自エンジンで差し替えて実装するとかに対してはオープンで。

**Codex の回答要旨**　三人打ちでは対局設定や相手選択で強さや打ち筋を隠していたが、雀士一覧の傾向図には四人打ち用との説明がなかった。人物ごとの絵や声は残し、打ち筋と強さの設定は使用中の思考エンジンの機能に合わせて表示する案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

I agree. **The UI should only advertise differences in playing style that the active CPU engine actually implements.**

I checked both Base Mahjong and Tsukikage. The current implementation already handles most of this correctly.

| Screen | Current sanma behavior |
|---|---|
| Match setup | Hides CPU strength and explains that all opponents share a strategy |
| Opponent selection | Hides playing styles and tendency charts |
| During play | Hides style labels and charts |
| Statistics | Hides the strength filter |
| Character gallery | **Still displays playing styles without specifying that they apply only to four-player mahjong** |

The gallery is the main remaining source of confusion. I'd add a short explanation alongside its charts.

> 打ち方とグラフは四人打ちのものです。三人打ちでは全員が共通の打ち方をします。

I'd retain character-specific dialogue, voices, illustrations and expressions in sanma.

###### Framework design

I would also separate three independent capabilities.

- Character-specific playing styles
- Adjustable CPU strength
- Character-specific dialogue and presentation

The UI should respect the capabilities declared by the active engine. A custom sanma engine could then enable individual playing styles or strength settings without having to rewrite the UI.

Currently, sanma calls its built-in CPU directly, bypassing the existing four-player engine replacement mechanism. Extending that mechanism would be worthwhile for a reference implementation.

I'd make this a general design principle for Base Mahjong. **Character identity and CPU behavior are independent, and the UI must accurately describe which differences affect gameplay.**

I haven't changed the implementation yet.

</details>

<a name="turn-421"></a>

## 421　打ち筋の個人差を作品と対局形式ごとに決める

**開発者**

> 三人打ちと四人打ちのそれらの打ち方は、言ってみれば、作品としてのベース麻雀と月影等に特有のこととも言える気がするな。もちろん、デフォルトのエンジンがそうなっているという事情ではあるんだけど、作品によっては、使うエンジンによって、それぞれに打ち方の癖をつけたり、逆に、どちらにも打ち方の癖がなかったりも考えられそうだ。ちょっとこのへん考えてみて。

**Codex の回答要旨**　思考エンジンの機能に応じて、雀士ごとに打ち筋を変えるか、強さを選べるかを作品と人数ごとに決める案を示した。傾向図の軸も変更できるようにし、全員同じ打ち方なのに個人差を表示してしまう設定は検出すべきとした。

<details>
<summary>Codex の返信原文（英語）</summary>

I think the distinction you're making is important. **Whether characters have individual playing styles should be a property of the Game（作品）and its CPU configuration, rather than a property of three-player or four-player mahjong.**

The current behavior of Base and Tsukikage is simply one possible combination.

###### Possible configurations

| Game | Four-player | Three-player |
|---|---|---|
| Base Mahjong | Individual styles | Shared strategy |
| Tsukikage | Individual styles | Shared strategy |
| Character-focused game | Individual styles | Individual styles |
| Competitive training game | Shared strategy | Shared strategy |
| Sanma-focused game | Shared strategy | Individual styles |
| AI comparison game | Different engines | Different engines |

All of these should be legitimate configurations.

###### How I would structure the framework

I'd separate three layers.

**1. CPU engine**

The engine declares what it supports.

- Three-player and/or four-player mahjong
- Adjustable strength
- Playing style parameters
- Available personality parameters and their meanings

**2. Game configuration**

The Game determines how to use those capabilities. For example, Base Mahjong could conceptually declare the following.

```json
{
  "cpu": {
    "yonma": {
      "engine": "default",
      "characterStyles": true,
      "strengthSelection": true
    },
    "sanma": {
      "engine": "sanma-default",
      "characterStyles": false,
      "strengthSelection": false
    }
  }
}
```

A Game could deliberately use identical strategies even when its engine supports individual styles.

Individual characters should also be able to have different profiles depending on the format. A character who specializes in calling might have considerably different parameters in sanma, where chi is unavailable.

**3. Presentation**

The framework determines which information is appropriate to display from the effective configuration.

| Feature | Display condition |
|---|---|
| Character portrait, biography, dialogue | Defined by the Game |
| Playing style label | Individual styles are enabled |
| Tendency chart | Applicable profile data exists |
| CPU strength selector | Adjustable strength is enabled |
| Explanation of shared strategy | The Game uses a shared strategy |

The character gallery should also support switching between four-player and three-player profiles when both exist.

###### One further consideration

The current five chart axes — 鳴き・打点・守備・立直・速さ — are themselves specific to our default CPU implementation.

A different engine might use entirely different parameters, such as:

- Risk tolerance
- Preference for particular yaku
- Placement awareness
- Opponent modelling
- Willingness to extract North

I would therefore make the chart definitions customizable at Level 1, with completely custom visualizations available at Level 2. Authors should also be free to provide only a textual description.

The framework should validate that the selected engine actually supports the requested configuration. Silent fallback to a shared strategy while continuing to display individual playing styles would be particularly undesirable.

###### My recommendation

I would adopt the following as a framework design principle.

> **Character identity, playing strategy, CPU strength and their presentation are independently configurable. The Game defines their relationship for each supported mahjong format.**

For Base and Tsukikage, I would retain the current CPU behavior, move the relevant assumptions into their Game configurations, and clarify the four-player scope of their character profiles.

This would also provide a good opportunity to extend the existing CPU replacement mechanism to sanma. Developing a stronger or more personalized sanma CPU could remain a separate future project.

</details>

<a name="turn-422"></a>

## 422　三人打ちや四人打ちに絞った作品の構成を考える

**開発者**

> そうだね。あと、三人麻雀だけとか、四人麻雀だけとか、そういう作り方にも対応できたほうがいいと思う。

**Codex の回答要旨**　対応する人数を作品ごとに指定し、モードごとにさらに絞る案を示した。1形式だけなら人数の選択を省き、相手の人数、ルール、役の一覧、成績もその形式に合わせる。指定のない既存作品は四人打ち専用とする想定だった。

<details>
<summary>Codex の返信原文（英語）</summary>

Agreed. I'd make the **supported mahjong formats part of the Game definition itself**.

For example, a sanma-only Game could declare:

```json
{
  "formats": {
    "sanma": {
      "cpu": {
        "engine": "custom-sanma",
        "characterStyles": true,
        "strengthSelection": true
      }
    }
  }
}
```

Base and Tsukikage would declare both `yonma` and `sanma`.

###### Expected UI behavior

| Feature | Yonma only | Sanma only | Both |
|---|---|---|---|
| Player-count selector | Hidden | Hidden | Available |
| Rules and help | Yonma | Sanma | Both |
| Yaku reference | Yonma | Sanma | Format-specific |
| Character profiles | Yonma | Sanma | Format-specific |
| Statistics | Yonma | Sanma | Switchable |
| Free match opponent slots | 3 | 2 | 2 or 3 |

A sanma-only Game should feel like a game designed specifically for sanma. Players should have no reason to suspect that the underlying framework also supports yonma.

I'd also allow individual game modes to support a subset of the Game's formats. For example, free play could support both, while a story mode exclusively uses yonma.

For backward compatibility, existing Games without a `formats` declaration would default to yonma only.

This would give us a fairly clean hierarchy.

- **Framework** — Provides supported formats, rules engines, CPU interfaces and shared UI components.
- **Game（作品）** — Chooses formats, engines, characters and presentation.
- **Mode（モード）** — Chooses the applicable formats and match conditions.
- **Theme（テーマ）** — Customizes visual and audio presentation.

I'd include this in the same framework revision as the CPU capability separation. The two changes fit together naturally.

</details>

<a name="turn-423"></a>

## 423　作品切り替えの非表示と単独配信を区別する

**開発者**

> そうだね。あと、細かいところだけど、他作品を選ぶというのもオフにできるようになってるかな。

**Codex の回答要旨**　当時はタイトルの作品切り替えを非表示にできなかった。複数作品を個別のURLから開く配信と、1作品だけを含める配信を区別し、公開先ごとに切り替えの有無やサイト名、アイコン、読み込み画面を指定する案を示した。

<details>
<summary>Codex の返信原文（英語）</summary>

No. The current framework always displays the Game switcher on the title screen. There is no configuration option to disable it.

I'd support three publishing configurations.

| Configuration | Behavior |
|---|---|
| Multiple Games, switcher enabled | Current Base Mahjong website |
| Multiple Games, switcher disabled | Individual Games accessible through direct URLs |
| Single Game | No switcher, no other Games included in the build |

The third option is particularly important for independent developers. It should also allow customization of the browser title, favicon, loading screen, web app manifest and site metadata.

I'd make this a **deployment-level configuration**, with an optional per-Game override for switcher visibility. That way, the same Game could be published independently or as part of a collection without modifying its definition.

I'd include this in the upcoming framework revision as well.

</details>

<a name="turn-424"></a>

## 424　作品別の対局形式とCPU設定、単独配信に対応する

**開発者**

> じゃあ、ここまでの内容について、実装と文書化をお願い。

**Codex の回答要旨**　作品とモードごとの対応人数、打ち筋と強さの個別設定、三人打ち用CPUの差し替え、作品切り替えの非表示や単独配信に対応して公開した。ベースと月影のCPUは変えず、雀士一覧で四人打ちの個性と三人打ちの共通の打ち方を区別した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented, documented, and published.

- **Game formats** — Authors can support four-player mahjong, three-player mahjong, or both. Individual modes can further restrict the available formats.
- **CPU customization** — Playing styles and adjustable strength are independently configurable. Custom three-player CPU engines and character-specific charts are supported.
- **Character galleries** — Base and Tsukikage now clearly distinguish four-player personalities from their shared three-player strategy.
- **Independent publishing** — Authors can hide the game switcher, distribute a single game, and customize site branding and loading screens.

The existing CPU behavior in Base and Tsukikage remains unchanged.

###### Documentation

- [Game formats and CPU configuration](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/game-formats.md)
- [Character profiles and charts](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/game-profiles.md)
- [Standalone publishing](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/game-deployment.md)

All **581 unit tests** and [GitHub Actions release checks](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/51962912044) passed. Both games were verified live.

[Play Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/) · [Play Tsukikage](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage)

</details>

---

[← 前章](058-sanma-engine.md)　·　[会話の目次](README.md)　·　[次章 →](060-author-trials.md)
