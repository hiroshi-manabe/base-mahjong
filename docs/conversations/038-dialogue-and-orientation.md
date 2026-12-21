# 第38章　他家の吹き出しと名札、スマートフォンの縦横表示

2026年12月20〜21日（日本時間）　·　[← 前章](037-free-play.md)　·　[会話の目次](README.md)　·　[次章 →](039-tsukikage.md)

[16人のフリー対局](037-free-play.md#turn-271)で、自分の席にも対局者の絵を選べるなら、その人物は自分の打牌に合わせて話すのか。セリフを他家だけに絞り、吹き出しと名札の位置を見直した。さらに、河の牌のずれが目に付かないという指摘から、スマートフォンを横に持ったときにデスクトップの卓にどこまで近づけるかを検討した。

関連資料　[フリー対局を追加した変更](https://github.com/hiroshi-manabe/base-mahjong/commit/88919b9db711fa3a03f2e96901cfd28bec9c1dc2)・[自分の席のセリフの比較](../research/character-dialogue.md)・[他家の名札の配置](../research/seat-identity.md)・[スマートフォンの縦横表示と全画面](../research/mobile-orientation.md)

<a name="turn-272"></a>

## 272　「自分」の画像を選ぶ

**開発者**

> そういえば、「自分」の扱いについて、これまであまり考えていなかったな。キャラクターのどれかから画像を選ぶことができるみたいなのが普通かな。調べてみて。

**Codex の回答要旨**　自分の外見と対戦相手を別々に選ぶ例を比較した。自分専用の00を初期値にし、01〜16も選べるようにする案を出した。同卓する番号の重複は避け、シャッフルの対象は他家だけとした。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. **Choosing a character to represent yourself is quite common**, including in single-player mahjong games. What varies considerably is how that choice relates to the CPU opponents.

#### How other games handle it

| Game | Treatment of the human player |
|---|---|
| [麻雀雷神](https://majandofu.com/online-mahjong-majanrising) | Enter a player name and choose a character portrait during initial setup. You can change it later. CPU opponents are selected separately. |
| [麻雀天聖](https://media.jannavi.net/mahjong-tensei/) | A dedicated character-change function determines your appearance without affecting gameplay. |
| [雀魂](https://mahjong-item.jp/character-ikusei/) | Choose your active character from the roster in 寮舎. The character provides your appearance, voice and reactions. |
| [麻雀一番街](https://mahjong-item.jp/riichicity-character/) | Choose a character through your player profile. |
| [セガNET麻雀MJ](https://sega-mj.com/players/gameguide/manual/item/character/) | Equip a character as your avatar, with additional appearance customization. |
| [麻雀ファイトガール](https://dengekionline.com/articles/178036/) | Choose a character with distinctive voices and presentation. Character choice has no competitive advantage. |
| [東方幻想麻雀](https://thmj.dna-softwares.com/manpage/ja/gamemodes.html) | Select your character and CPU opponents together when setting up a free match. Special abilities are optional. |
| [MJ卓](https://mjtaku.app/iphone-app/manual.html) | You can even swap a CPU character into your own position. The portrait and voice change while the CPU strategy remains unchanged. |

Raijin is particularly relevant to us. Its review includes separate screenshots of [the player's character selection](https://majandofu.com/wp-content/uploads/2022/04/riginonline30.jpg) and [the opponent selection](https://majandofu.com/wp-content/uploads/2022/04/riginonline21.jpg).

#### Can two players use the same character?

Some games allow this. An early [雀魂 review](https://appget.com/appli/view/73084/) shows a CPU match populated by multiple copies of 一姫.

I couldn't establish a general convention for duplicate characters in single-player games with individually programmed CPU personalities.

#### My recommendation for Base Mahjong

Our current implementation treats all four seats symmetrically. That creates a slightly awkward situation where choosing a character for yourself also removes that character from the available opponents.

I would introduce **a dedicated player character, 00**, alongside the existing 16 characters.

| | Human player | CPU opponents |
|---|---|---|
| Default | 00 | Random selection from 01–16 |
| Available characters | 00–16 | 01–16 |
| Portrait and cut-ins | Selected character | Selected character |
| Dialogue | Selected personality | Selected personality |
| Playing-style chart | Hidden | Displayed |
| Playing decisions | Human | Character-specific AI |

I would make 00 a neutral, relatively quiet character with its own complete set of illustrations. Players who prefer a particular personality could still choose one of the other 16.

I'd also separate the controls visually.

```text
あなた
 [00]  キャラクター変更

対戦相手                   シャッフル
 [ランダム]  [ランダム]  [ランダム]
    下家        対面        上家
```

The player's choice would persist between matches. Shuffling would affect only opponents.

For Base specifically, I would continue avoiding duplicate numbers at the same table, since the numbers themselves serve as player identifiers.

This would also give us a useful architectural distinction for future Games. A character can provide artwork, dialogue and voice to either a human or a CPU, with its playing strategy activated only when controlled by the computer.

No implementation changes made yet.

</details>

**編集注**　この案は[次のやり取り](#turn-273)で見直した。

<a name="turn-273"></a>

## 273　自分と同じ外見の相手と対局できるか

**開発者**

> どちらかというと、既存のキャラクターから選べて、同じ外見のキャラとも戦えるのが主流じゃないかな？

**Codex の回答要旨**　雀魂で4人とも同じ姿の例や、麻雀一番街で3人が同じ姿の例を確認した。00の案を取り下げ、自分と同じ人物を対戦相手にも選べる案に改めた。CPU同士の重複は避ける。これが多数派かどうかは判断を保留した。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes, I think your intuition is closer to the convention in modern character-based mahjong games. I was putting too much weight on keeping every portrait unique.

I checked several concrete examples.

| Game | Same character as an opponent? |
|---|---|
| [Mahjong Soul](https://appget.com/c/wp-content/uploads/2019/04/73084-5-1.jpg) | Yes. This screenshot shows the player and all three CPUs using Ichihime. |
| [Riichi City](https://mahjong-item.jp/wp-content/uploads/2021/12/mahjong-ichibangai3189.jpg) | Yes. Three players share the same portrait. |
| [Saki Achiga Portable](https://w.atwiki.jp/sakiapsp/pages/35.html) | Yes. Free play explicitly permits duplicate character selection. |
| [Mahjong Tensei](https://www.web-jong.com/game/tensei/) | No. I tested it directly. The player's selected portrait was unavailable when choosing CPU opponents. |

The evidence supports your impression, although it doesn't establish a numerical majority across CPU-based games.

**I'd revise my recommendation for Base Mahjong accordingly.**

- Let the player choose any of 01–16.
- Allow CPU opponents to use the player's chosen character.
- Keep the three CPU opponents distinct for variety.
- Include all 16 characters in random opponent selection.
- Identify the human player consistently with 「あなた」.

There's another good reason for this approach. If someone particularly likes character 07, choosing its appearance shouldn't prevent them from experiencing its distinctive AI playing style as an opponent.

I would drop my earlier proposal for a dedicated 00 character.

</details>

<a name="turn-274"></a>

## 274　自分の名前の設定

**開発者**

> 名前設定はどうかな。

**Codex の回答要旨**　名前と外見を別々に設定する例を比較した。初期値は「あなた」とし、希望者は8文字までの名前を設定できる案を出した。同じ顔が並んでも席を区別できる。

<details>
<summary>Codex の返信原文（英語）</summary>

I'd recommend **an optional player name, independent of the selected character**. This is a well-established convention.

| Game | Player name handling |
|---|---|
| [Mahjong Raijin](https://majandofu.com/online-mahjong-majanrising) | Enter a player name, then separately choose a character. |
| [Mahjong Soul](https://mahjongsoul.com/startguide/) | Register a unique player name independently of the character. |
| [MJ Arcade](https://www.sega-mj.com/arcade/howto/custom/avator.html) | Separate nickname and avatar settings. |
| [Jong City](https://www.fuzz.co.jp/app/jongcity/manual/jongcity_manual.pdf#page=7) | Separate name and portrait settings. Up to seven full-width characters. |

##### My recommendation for Base Mahjong

- **Default name:** 「あなた」
- **Custom name:** Optional, up to eight characters, freely editable.
- **Appearance:** Independently selectable from 01–16.
- **Persistence:** Saved locally in the browser.
- **Display:** Consistent across the table, opening sequence, scoring and final standings.
- **Identification:** Retain a small 「自分」 marker where necessary.

For example, a table could look like this.

| Seat | Portrait | Display name |
|---|---|---|
| Self | 07 | たろう |
| Right | 03 | 03 |
| Opposite | 07 | 07 |
| Left | 12 | 12 |

This also makes allowing duplicate portraits much more natural.

I'd put the name editor inside the player's character selection screen. There's no reason to require registration or interrupt first-time play with a naming prompt.

</details>

**編集注**　[フリー対局の選択画面](../research/free-play.md#ベース麻雀での採用方針)では、自分の席にも01〜16を指定できる。他の席で選んだ番号を指定すると、2人を入れ替える。外見の重複と名前の設定はこの時点での提案である。

<a name="turn-275"></a>

## 275　対局中のセリフをどこに出すか

**開発者**

> あと、ゲーム中のセリフだけど、それがあるゲームでは、一般的にはどういうふうに表示されてるかな。

**Codex の回答要旨**　話者の顔のそばに吹き出しを置く例を調べた。デスクトップでは名札の周囲に発言用の場所を確保し、スマートフォンでは卓を隠しそうな場合に短い字幕にする案を出した。

<details>
<summary>Codex の返信原文（英語）</summary>

The most relevant pattern I found is **placing dialogue near the speaking character's portrait**. Modern games also use larger character panels, voice acting and cut-ins.

#### How other games handle dialogue

| Game | Presentation |
|---|---|
| [麻雀大会 (PC-98)](https://akiba-pc.watch.impress.co.jp/docs/column/retrosoft/2060873.html) | Small white speech bubbles beside each portrait. Multiple characters can speak simultaneously. Facial expressions change. |
| [ぎゅわんぶらあ自己中心派](https://note.com/beep21/n/n0a5fbc6cb812) | Manga-style speech bubbles containing remarks and thoughts, sometimes prompting reactions from other characters. |
| [偉人雀荘](https://sheepsoft.mntside.net/ijin-janso/) | A translucent panel with an enlarged portrait, character name and one or two lines of dialogue, positioned toward the speaker. |
| [SEGA MJ](https://sega-mj.com/players/gameguide/manual/mode/private_game/) | Short message strips along each player's side of the table. This example is player-triggered chat. The arcade edition also supports [CPU chat](https://www.sega-mj.com/arcade/howto/custom/chat.html). |
| [麻雀ファイトガール](https://www.famitsu.com/news/202303/30297105.html) | Animated character reactions and voice acting. Play continues during conversations. More elaborate presentation follows a win. |

##### Particularly useful screenshots

**麻雀大会** is still a remarkably good reference for this project.

- [Right player's speech bubble](https://asset.watch.impress.co.jp/img/ah/docs/2060/873/12_s.png)
- [Opposite player's speech bubble](https://asset.watch.impress.co.jp/img/ah/docs/2060/873/10_s.png)
- [Two characters speaking simultaneously](https://asset.watch.impress.co.jp/img/ah/docs/2060/873/11_s.png)

The dialogue occupies space already reserved for character portraits, leaving the playing area unobstructed.

**偉人雀荘** is an interesting modern equivalent.

- [Left player's dialogue](https://sheepsoft.mntside.net/ijin-janso/assets/shot_kakeai.jpg?v=2)
- [Opposite player's pon](https://sheepsoft.mntside.net/ijin-janso/assets/shot_pon.jpg?v=2)
- [Right player's dialogue on iPad](https://sheepsoft.mntside.net/ijin-janso/assets/shot_ipad_table.jpg?v=2)
- [Winner and opponent exchanging remarks](https://sheepsoft.mntside.net/ijin-janso/assets/shot_result.jpg?v=2)

Interestingly, the promotional screenshots show dialogue obscuring discards. The developer specifically addressed this problem in the [release notes](https://apps.apple.com/jp/app/id6789448242?platform=ipad). That's a useful lesson for Base Mahjong.

#### What I'd recommend for Base Mahjong

Our current implementation displays a character number and dialogue in the toolbar for up to 2.85 seconds. It's space-efficient, but the connection between the speaker and the text is relatively weak.

I'd move closer to the original 麻雀大会 approach.

| Situation | Recommended presentation |
|---|---|
| Casual conversation | Small speech bubble attached to the portrait |
| Repeated tsumogiri | Same bubble, with a subtle expression change if available |
| Dora discard | Same bubble with a restrained gold accent |
| Pon, chi, kan | Dialogue integrated into the character cut-in |
| Riichi | Dialogue integrated into the riichi illustration |
| Win | Winner's remark alongside the scoring illustration |
| Deal-in | Occasional reaction from the losing player |
| Yakuman | Dedicated dialogue with the existing special illustration |

For desktop, I'd reserve space around the portraits for speech bubbles. On phones, I'd use a compact portrait-and-name caption whenever a bubble would obstruct the table.

I'd also establish four invariants.

- Dialogue must never obscure tiles, scores or action buttons.
- The speaker must remain identifiable even when two players share a portrait.
- Casual dialogue must never delay gameplay.
- All dialogue must remain readable from the human player's orientation.

I particularly like the idea of **characters responding to one another**. That was one of the strengths of 麻雀大会, and it could make the 16 characters feel considerably more alive without requiring extensive new artwork or voice recordings.

</details>

**編集注**　牌と吹き出しの重なりを一律に禁止する案は、[次の指摘](#turn-276)を受けて改めた。

<a name="turn-276"></a>

## 276　吹き出しが一時的に牌と重なるのを許すか

**開発者**

> "Dialogue must never obscure tiles, scores or action buttons." これはそこまで絶対的なものじゃないんじゃないかな。そもそも、セリフはオフにもできるわけだし、偉人雀荘では半透明にしてるわけだし。初代麻雀大会はスマホ時代の参考にはあまりならないんだよね。昔のゲームで解像度は低いとはいえ、物理的なサイズは大きいし、麻雀牌が小さくなりすぎるとかいった問題とは無縁だしね。そもそも、最近のゲームではよくしゃべる（リーチとか和了や鳴きとかだけでなく、手の進行とか完全な雑談とかをする）やつは少ない気もする。イベント時にしゃべるだけなら、半透明の吹き出しで一時的に隠れるぐらいは大丈夫なんじゃないかな。ともあれ、いろいろなゲームについて調べてみて。

**Codex の回答要旨**　発声や和了などのイベント、手の進み具合への反応、雑談を分けて各作品を比較した。常に場所を空けておくと牌を小さくする必要がある。判断に必要な情報を確かめられ、操作もできる範囲で、一時的な半透明の重なりを許す案に改めた。

<details>
<summary>Codex の返信原文（英語）</summary>

I'd revise my earlier recommendation. **Brief, translucent dialogue overlapping the table is a reasonable design choice**, particularly on smartphones. Reserving permanent space for occasional dialogue would come at a considerable cost to tile readability.

The research also suggests that we should distinguish three kinds of character speech.

- **Declarations and major events** — riichi, calls, wins and deal-ins.
- **Situational reactions** — discarding dora, repeatedly discarding drawn tiles, slow hand development.
- **Casual conversation** — remarks unrelated to the immediate state of the game.

The third category appears relatively uncommon in modern mobile mahjong games.

#### 1. How much do modern games actually talk?

| Game | Major events | Situational reactions | Casual conversation |
|---|---|---|---|
| 雀魂 | Yes | Yes | Unconfirmed |
| 麻雀一番街 | Yes | Yes | Unconfirmed |
| セガNET麻雀 MJ | Yes | Limited evidence | Unconfirmed |
| 麻雀格闘倶楽部Sp | Yes | Yes, configurable | Unconfirmed |
| 雀龍門M | Yes | Yes | Unconfirmed |
| 麻雀ファイトガール | Yes | Extensive | Yes |
| 雀エボライブ | Yes | Yes | Unconfirmed |
| 偉人雀荘 | Yes | Yes | Character exchanges |
| ホロじゃん | Yes | Some evidence | Unconfirmed |
| ドマ式麻雀 | Yes | Limited | Unconfirmed |

This table includes voice acting. Evidence of spoken dialogue doesn't necessarily establish that matching subtitles appear. 「Unconfirmed」 means I couldn't establish the behavior from the available material.

##### 雀魂

Interestingly, it has considerably more situational dialogue than I initially thought.

Its unlockable SP voices include:

- Discarding dora
- Discarding the same tile consecutively
- Reaching tenpai for baiman or sanbaiman
- Reaching yakuman tenpai
- Ten or fewer tiles remaining

Some of these are audible exclusively to the player, which avoids revealing concealed information to opponents. [Character voice catalogue](https://vg-mjg.github.io/MajsoulData/jp/characters/200002/) · [Trigger verification and official tips](https://nekomimi.ws/~nikukyu/jantama/jt_chc.html)

##### 麻雀一番街 and 雀龍門M

Both have personality-driven reactions during ordinary play.

A [Riichi City player report](https://note.com/nemata3939/n/nd7130a66ffd2) describes an opponent commenting when discarding dora. [Famitsu's Janryumon M review](https://app.famitsu.com/20200814_1680138/) also describes reactions to dora discards and consecutive identical discards.

These provide useful precedents for our existing dialogue triggers.

##### 麻雀格闘倶楽部Sp

This is probably the most useful discovery for Base Mahjong.

In June 2025, Konami introduced an explicit choice between two presentation styles.

| シンプル | ワイワイ |
|---|---|
| Standard declarations | Personality-driven declarations |
| Extra discard voices disabled | Extra discard voices enabled |
| Minimal reactions | More expressive reactions |

[Official comparison graphic](https://eacache.s.konaminet.jp/game/mfc/mfc_sp/news/info/2025/0626/update/img/twitter2.jpg) · [Official announcement](https://p.eagate.573.jp/game/mfc/mfc_sp/news/info/2025/0626/update/index.html)

A [player-compiled voice catalogue](https://note.com/oboeyasuidesu/n/ndefc17660c42) also documents separate lines for ordinary draws, one-shanten, two-shanten, repeated tsumogiri and dora discards.

##### 麻雀ファイトガール

This is the clearest modern example of a genuinely talkative mahjong game.

Characters react to dangerous discards, safe discards, repeated tsumogiri, long thinking times, having their turns skipped, and drawing tiles that would have been useful earlier.

There are even unrelated remarks about school and homework. Players report that these occur when the hand isn't progressing.

[Konami's voice categories](https://p.eagate.573.jp/game/mfg/1/campaign/voicegacha/index.html) · [Player experience](https://note.com/fernery/n/n6dc923419746) · [Idle conversation report](https://note.com/agile_heron6542/n/n4ef9600ec22e) · [Dialogue catalogue](https://w.atwiki.jp/mfgkonami/pages/18.html)

This is an arcade game, however, with substantially more physical display space than a phone.

#### 2. How dialogue overlaps the table

Three mobile examples are particularly relevant.

##### 偉人雀荘 — translucent character panels

- [Left player's dialogue](https://sheepsoft.mntside.net/ijin-janso/assets/shot_kakeai.jpg?v=2)
- [Opposite player's pon](https://sheepsoft.mntside.net/ijin-janso/assets/shot_pon.jpg?v=2)
- [Right player's dialogue on iPad](https://sheepsoft.mntside.net/ijin-janso/assets/shot_ipad_table.jpg?v=2)
- [Winner and loser exchanging remarks](https://sheepsoft.mntside.net/ijin-janso/assets/shot_result.jpg?v=2)

The panel includes an enlarged portrait, character name and one or two lines of horizontal text. It sometimes covers substantial portions of the river and score display.

There is a useful caution here. A player complained about the overlap, and the developer acknowledged that the placement still needed improvement. Version 1.2.0 introduced an enlarged river viewer as a partial solution. [App Store review and developer response](https://apps.apple.com/jp/app/id6789448242?platform=ipad)

##### 雀エボライブ — smaller speech bubbles

[Actual gameplay screenshot](https://img.gameappch.com/image/app/09/09811/8.jpg)

This is particularly interesting because a dialogue bubble is visible **while the player is being offered Ron or Skip**.

The bubble appears near the character portrait. The game also generates reactions when four copies of a tile become visible or when the player draws dora. [Gameplay review](https://gameappch.com/app/?app=09811)

##### 4人打ち麻雀 — temporarily replacing score information

The developers deliberately moved pon, chi, kan and ron bubbles into the corresponding player's area of the central score display.

Their stated reasons were to keep discards visible and make the speaker immediately identifiable. This concerns declaration bubbles, but the layout principle is relevant. [Version 1.40 release notes](https://apps.apple.com/jp/app/4人打ち麻雀-オフラインで遊べる本格マージャン/id6798853688?platform=ipad)

#### 3. A timing issue specific to Base Mahjong

I also ran the current game in WebKit with a 375 × 502 viewport, corresponding to our narrow iPhone SE layout.

The existing captions last 2.85 seconds. I measured when the player could begin making a decision relative to the caption appearing.

| Event | Pon/Pass becomes available | Caption remains afterward |
|---|---:|---:|
| Opponent declares riichi | ~0.77 s | ~2.08 s |
| Opponent discards dora | ~0.18 s | ~2.67 s |
| Opponent discards dora, fast mode | ~0.07 s | ~2.78 s |

These are measurements from simulated hands at the specified viewport.

Currently this is harmless because dialogue appears in the toolbar. Moving the same captions onto the table without adjusting their behavior could make an event that lasts a fraction of a second obscure information for almost three seconds of decision-making.

#### 4. My revised recommendation

##### Dialogue frequency

I'd introduce three settings, borrowing the idea from 麻雀格闘倶楽部Sp.

| Trigger | オフ | 標準 | にぎやか |
|---|:---:|:---:|:---:|
| Riichi | — | ✓ | ✓ |
| Pon, chi, kan | — | ✓ | ✓ |
| Win and yakuman | — | ✓ | ✓ |
| Deal-in reaction | — | ✓ | ✓ |
| Dora discard | — | Occasional | ✓ |
| Repeated tsumogiri | — | — | ✓ |
| Stalled hand | — | — | ✓ |
| Casual conversation | — | — | ✓ |

I'd make **標準 the default**. Required mahjong declarations would remain enabled independently.

##### Visual presentation

I'd try something close to 偉人雀荘, with a lighter touch.

- A translucent dark speech bubble near the speaker.
- A portrait, display name and short horizontal text.
- No permanent space reserved for dialogue.
- Brief overlap with scores, concealed hands and older discards permitted.
- Automatic fading when the player needs to inspect the covered information.
- Larger character reactions during wins, when ordinary play has stopped.

##### Revised invariant

I would replace the earlier absolute prohibition with this:

> **Dialogue must not prevent the player from obtaining information or performing an action required for the current decision.**

That allows temporary overlap while protecting usability. In particular, I'd keep the latest actionable discard and available action buttons clearly visible.

For Base Mahjong, I'd prioritize maintaining large, realistic tiles and a natural table layout. Dialogue is an optional layer of presentation, and the table should retain its full playing area whether dialogue is enabled or disabled.

No implementation changes made yet.

</details>

<a name="turn-277"></a>

## 277　デスクトップとスマートフォンでの試作

**開発者**

> じゃあ、まずは、デスクトップとスマホでプレビューを見せて。

**Codex の回答要旨**　実際の卓の配置を使い、デスクトップとスマートフォンで場面ごとの表示を試せるようにした。吹き出しの背景の不透明度は80%、表示時間は1.9秒。

<details>
<summary>Codex の返信原文（英語）　·　試作は静止画を収録</summary>

Select **Play** to see the timing for each scene. Both previews use the actual game layout, with 80% opacity and a 1.9-second dialogue duration. The published game remains unchanged.

</details>

**編集注**　当時の試作で、下家がドラの五筒を切った場面と、対面が八筒で立直した場面を表示した。下の2枚と[次の試作](#turn-278)は同じ場面の静止画である。

![初案のデスクトップ。対面は右上にいて、下家の吹き出しが右側の手牌に重なる](images/turn-277-1.webp)

![初案のSE 3。3人の名札を上端に集めている](images/turn-277-2.webp)

<a name="turn-278"></a>

## 278　吹き出しの透明度、右上の対面と上端に集まった3人

**開発者**

> けっこういい感じだね。ただし、透明度はもうちょっと上げたほうがいいと思う。現状だと、半透明であること自体がわかりにくい。あと、これは前からの問題だけど、デスクトップで対面が右上の小さいところに追いやられているのはバランスが悪いと思っている。あと、SE 3の、上に3人が固まっているのもよくない。このあたりについて考えて、プレビューをお願い。

**Codex の回答要旨**　背景の不透明度を50%に下げ、文字は不透明のままにした。デスクトップでは対面を中央に移し、他家3人の顔を同じ大きさにした。SE 3では左右の人物をそれぞれの手牌の横に置いた。

<details>
<summary>Codex の返信原文（英語）　·　試作は静止画を収録</summary>

I reduced bubble opacity from **80% to 50%**, keeping the text fully opaque. The desktop now gives all three opponents equally sized portraits, with the opposite player centered. On the SE 3, the side portraits sit beside their respective hands. Select **Table** to inspect the layout without dialogue, or **Play** to see the timing.

</details>

**編集注**　[初案](#turn-277)と同じく、デスクトップは1,280 × 760、SE 3は375 × 502 CSS pxで表示した。

![修正後のデスクトップ。対面は上辺の中央に移り、右の吹き出しの下に牌が透けている](images/turn-278-1.webp)

![修正後のSE 3。上家と下家の名札が左右の手牌のそばに移った](images/turn-278-2.webp)

<a name="turn-279"></a>

## 279　プレイヤーが選んだ人物もしゃべるのか

**開発者**

> ところで、この手のゲームでは、プレイヤーの立場のキャラクターがしゃべることはないと思う。一応調べてみて。

**Codex の回答要旨**　プレイヤーが自分として打つ場合、選んだ人物が自動で話すと自分の意図と食い違うことがある。他作品の発声と雑談の例を比べ、ポンなどの発声や演出は全席に残し、自動のセリフは他家だけにする案を出した。

<details>
<summary>Codex の返信原文（英語）</summary>

Your intuition seems right for **automatic speech bubbles**, although several games give the player's own character situational voice lines.

| Game | Player’s own character |
|---|---|
| [偉人雀荘](https://sheepsoft.mntside.net/ijin-janso/) | The three selected opponents supply the conversation. No automatic player dialogue is documented. |
| [麻雀大会（PC-98）](https://akiba-pc.watch.impress.co.jp/docs/column/retrosoft/2060873.html) | Opponents display speech bubbles, jokes and bluffs. I found no evidence of equivalent player chatter. |
| [雀魂](https://www.reddit.com/r/mahjongsoul/comments/18udztk/) | Unlocked character voices react to events such as discarding a dora or three identical tiles consecutively. |
| [雀龍門M](https://app.famitsu.com/20200814_1680138/) | The player's customized voice can complain about particular discards. |
| [麻雀ファイトガール](https://www.famitsu.com/news/202303/30297105.html) | The player's character talks frequently, including tactical comments. The player is explicitly cast as her coach. |
| [セガNET麻雀MJ](https://sega-mj.com/players/gameguide/manual/item/voice/) | Customizable calls and greetings at the beginning and end of matches. |

The distinction I find particularly important is whether the player **represents themselves or directs an independent character**.

In Base Mahjong, the player chooses an appearance and makes their own decisions. Having their character spontaneously say 「お茶でもいかが？」 or 「ここで勝負です」 could attribute feelings or intentions to them that they don't actually have.

##### My recommendation for Base Mahjong

| Event | Player | CPU opponents |
|---|:---:|:---:|
| Standard calls (ポン・チー・リーチ・ロン, etc.) | ✓ | ✓ |
| Character cut-ins | ✓ | ✓ |
| Random conversation | — | ✓ |
| Frustration and dora-discard comments | — | ✓ |
| Additional riichi and winning dialogue | — | ✓ |

The current implementation actually allows all four seats to produce dialogue, including the human player. I would restrict spontaneous dialogue to the three CPU opponents, regardless of which character the player selects.

No changes made yet.

</details>

<a name="turn-280"></a>

## 280　セリフを他家に限り、名札の位置も変える

**開発者**

> じゃあ、セリフは他家だけということで、さっきのプレビューのレイアウトと合わせて実装して。今回はまだ公開しないでいい。

**Codex の回答要旨**　セリフを他家だけにし、吹き出しの下をタップできるようにした。対面と左右の名札も移した。公開は保留し、WebKitで牌の境目と影のテストが2件失敗していることを報告した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented locally. **Nothing has been published.**

- Only CPU opponents display dialogue, including win remarks. Your normal calls and cut-ins remain unchanged.
- Speech bubbles use 50% background opacity and allow taps through them.
- The opposite portrait is centered on desktop. Phone layouts distribute the opponents around their respective hands, with narrower portraits on the SE 3 to preserve tile space.

**Screenshots** — [Desktop](../base-play.webp) · [Phone](../base-mobile.webp) · [SE 3](images/turn-280-3.webp)

All 114 unit tests passed, along with layout checks across 45 viewport sizes in Chromium, Firefox, and WebKit. Two existing WebKit image-test failures involving tile seams and shadows remain unchanged.

Documentation and regression tests are updated.

</details>

**編集注**　以下は実装後の同じ局面。上家の10が「千点の先行投資だ」と話す間も、自分は「チー」と「見送り」を選べる。[吹き出しの背景の不透明度を80%から50%に下げ](../mahjong-game-design.md#対局者のセリフ)、文字の濃さは保った。自分の席にも鳴き・立直・和了の発声は残した。

![デスクトップ。対面の12が上辺中央に移り、上家の10の手牌が吹き出しの下に透けている。](../base-play.webp)

![縦画面。対面の12をドラ表示牌と本場・供託の間に置き、上家の10と下家の13を左右に分けた。](../base-mobile.webp)

---

**12月21日**

<a name="turn-281"></a>

## 281　WebKitで失敗した2件は画面にも現れるか

**開発者**

> そのWebKitで失敗してる2つのテストだけど、実際に描画に問題があるのか、テストのほうに問題があるのか、ちょっと調べてみて。

**Codex の回答要旨**　2件とも画面に現れる問題だった。牌を縮小するときに周囲の透明な画素が混ざり、幾何学的な隙間がなくても暗い線や下の影が見えた。縁の色を余白に延ばす試作では、判定基準を変えずに両方のテストを通過した。

<details>
<summary>Codex の返信原文（英語）</summary>

**Both failures reveal a real rendering issue.** They share the same underlying cause.

![Current rendering on the left and experimental correction on the right](images/turn-281-1.webp)

- **`meld-layout`** — The tiles have exactly zero geometric gap, but WebKit produces a two-pixel dark seam.
- **`river-shadows`** — The shadow is correctly positioned underneath the tiles. However, the slightly transparent tile edges allow it to show through.

The cause is WebKit sampling the transparent margins surrounding each tile image when scaling it down.

I experimented with extending the tile edge colors into those margins while preserving the rounded corners. **Both tests then passed in Chromium, Firefox, and WebKit**, without changing any test thresholds or tile geometry.

I'd recommend incorporating this correction into the tile rendering script and retaining both tests.

The experiment was performed in a temporary copy. The repository remains unchanged by this investigation.

</details>

<a name="turn-282"></a>

## 282　牌の画像生成を修正し、公開は保留

**開発者**

> じゃあ、その方針で牌の画像生成スクリプトを修正して。まだ公開はしないでいい。

**Codex の回答要旨**　牌の画像を生成し直し、角の丸みや寸法を保ったまま暗い線を解消した。3種類のブラウザで描画を検証し、再発を検出するテストを追加した。公開は引き続き保留した。

<details>
<summary>Codex の返信原文（英語）</summary>

Updated the [tile generation script](../../scripts/render-tiles.mjs) and regenerated the tile sheets. The fix prevents transparent margins from creating dark seams while preserving rounded corners and tile dimensions.

- Both previously failing WebKit tests now pass, with unchanged thresholds.
- All five relevant rendering tests pass in Chromium, Firefox, and WebKit.
- All 114 unit tests and the production build pass.

I also added a regression check and documented the cause and solution.

**Everything remains local and unpublished.**

</details>

**編集注**　[WebKitで白を6枚並べた例](../mahjong-game-design.md#河の牌面と卓上の影)では、隣の牌と接しているはずの場所に幅2 pxの暗い線が出た。画像を縮小するときに透明な余白が混ざるため、[牌の画像を作る処理](../../scripts/render-tiles.mjs)で、左右の端が不透明な部分だけその色を余白に4 px延ばした。[描画テスト](../../tests/meld-layout.mjs)では余白と縮小後の境目を調べる。

<a name="turn-283"></a>

## 283　捨て牌のずれが目に付かない

**開発者**

> あと、捨て牌をずらすって話あったじゃん。でも、実際のところ、現状では捨て牌は目に見える感じでずれてはいないよね。で、考えてみたんだけど、スマホではずらす余地は少ないかもしれない。で、デスクトップの麻雀ゲームではずらしていることが多いんじゃないかという気がする。デスクトップは臨場感重視、スマホでは機能性重視みたいなのがあるのかもしれない。このあたりについて、メジャーな3D・3D風ゲームについて調べてみて。

**Codex の回答要旨**　捨て牌の傾きはデスクトップ版で最大約0.33度まで小さくなり、1,440 × 900の画面で中心のずれは0.27〜0.34 CSS pxだった。スマートフォンでも傾きを付けている作品がある。遠近感のある卓と平行な卓を分けて調整する案を出した。

<details>
<summary>Codex の返信原文（英語）　·　比較画面は未収録</summary>

Your observation about Base Mahjong is accurate. The variation is still implemented, but it has become almost imperceptible.

My research suggests that **visible irregularity is relatively common in realistic mahjong games, including some smartphone versions.** The distinction between desktop and mobile is less clear-cut than I expected.

#### 1. Comparing the games

I measured the upper edges of six consecutive discards, excluding sideways riichi tiles. This helps distinguish individual tile rotation from the table's perspective.

The comparison below normalizes tile widths. The switch exaggerates vertical differences fivefold so that subtle variations become visible.

These are estimates from individual screenshots, with Base Mahjong measured directly from its projected geometry. They do not establish each game's internal randomization parameters.

##### Mahjong Soul (雀魂)

- [PC screenshot](https://www.4gamer.net/games/517/G051738/SS/005.jpg) — approximately 1.6° of individual rotation.
- [Smartphone replay](https://assets.st-note.com/img/1773961653-GKzg7nUoJECYrIsZD285hNlQ.jpg) — approximately 1.2°, with noticeable variation between neighboring tiles. The [author identifies themselves as a smartphone player](https://note.com/fast_phlox8840/n/n2d1f31468784).

Interestingly, [Famitsu's original browser-version review](https://www.famitsu.com/news/201904/26175224.html) specifically praised the slight gaps and irregular angles for contributing to realism.

##### Riichi City (麻雀一番街)

- [PC screenshot](https://www.4gamer.net/games/640/G064036/SS/002.jpg) — five nearly horizontal tiles followed by one tilted approximately 2°.
- [Mobile app review screenshot](https://appget.com/c/wp-content/uploads/2022/01/76678-s4.jpg) — several visibly tilted tiles, reaching approximately 2.9°. [Review](https://appget.com/appli/view/76678/)

This is particularly interesting because the tiles' centers remain remarkably well aligned. Most of the natural appearance comes from **rotation**, with very little positional displacement.

##### Tenhou (天鳳)

I compared the same hand from an [official replay](https://tenhou.net/mjlog.html) in two clients.

- [Desktop4K](https://tenhou.net/4/?log=2012060420gm-0009-10011-acfd4b57) — almost perfectly aligned.
- [Mobile-sized Web](https://tenhou.net/3/?log=2012060420gm-0009-10011-acfd4b57) — also almost perfectly aligned.

However, a [Tenhou table-skin designer](https://note.com/sasaki_non_0208/n/n19fe734457e9) explicitly describes randomized discard positions during ranked matches. Live ranked play may behave differently from replay playback. I couldn't independently establish its magnitude.

##### Maru-Jan

This is the clearest evidence of deliberate design intent.

The [official explanation](https://www.maru-jan.com/game/game_real.html) explicitly identifies slightly displaced discards as a realism feature. Its [illustration](https://www.maru-jan.com/image/game/game_real/image_02.jpg) shows considerably stronger irregularity than Mahjong Soul, including a tile tilted approximately 4°.

##### Other games

| Game | Observation |
|---|---|
| SEGA NET Mahjong MJ | Small variations in both [PC](https://majandofu.com/wp-content/uploads/2015/08/mj32.jpg) and [mobile](https://www.4gamer.net/games/226/G022696/20210719094/SS/008.jpg) examples. |
| Mahjong Fight Club | Fairly orderly rows in both [Sp](https://eacache.s.konaminet.jp/game/mfc/mfcsp/p/howto/taikyoku_kinou/img/img3.png) and [arcade](https://www.konami.com/products_master_kam/jp_publish/am_mfc_union/jp/ja/images/mfc_union_img4.jpg) examples. |
| Mahjong Raijin | Very consistent row alignment in the supplied screenshots and [another landscape example](https://www.gaming-city.com/images/cms/0029/2968/005.jpg?t=1599982184). |

The available images cannot reliably distinguish extremely small rotations from rendering artifacts in these three games.

#### 2. Why Base Mahjong looks so orderly

Looking back over our [design history](https://github.com/hiroshi-manabe/base-mahjong/blob/6f7fca6c9d45fae05b639c5300fab4dd5d87a9a3/docs/mahjong-game-design.md#L173), we progressively reduced the effect.

| Stage | Maximum rotation | Positional variation |
|---|---:|---:|
| Original prototype | ~2° | ~2% |
| First refinement | ~0.8° | ~0.8% |
| Current implementation | ~0.33° | 0.75% on selected tiles |

The first reduction addressed visible strips of felt between tiles. The subsequent 3D comparison led to another reduction.

At 1440 × 900, the current implementation moves affected tile centers by only **0.27–0.34 CSS pixels**. Even the most displaced corner moves about half a pixel.

Moreover, the positional variation follows a repeating pattern. The player's fourth and fifth tiles in each row receive the same displacement.

That combination explains why the effect is so difficult to notice.

#### 3. My recommendation for Base Mahjong

I would preserve the distinction you're proposing between immersive desktop presentation and functional mobile presentation, even though other games don't universally follow it.

| Parameter | Perspective desktop | Parallel mobile |
|---|---:|---:|
| Ordinary rotation | ±1.0–1.5° | 0° |
| Occasional stronger rotation | Up to ±2° | 0° |
| Perpendicular displacement | Up to 1–1.5% of tile width | 0 |
| Additional uniform spacing | None | None |
| Riichi tiles | Exactly sideways | Exactly sideways |

I would also preserve several existing conditions.

- A placed discard never moves afterward.
- Variation carries no information about the tile, tsumogiri, or player behavior.
- Adjacent faces remain visible, with no artificial shadows between them.
- Each row retains its established starting position.
- All 27 possible discards still fit.

**Riichi City is probably the most useful reference for this particular adjustment.** Its example demonstrates how individually tilted tiles can create a convincing human touch while retaining an orderly, readable river.

For the next preview, I would compare the current implementation, a restrained Mahjong Soul-inspired version, and a slightly stronger Riichi City-inspired version using exactly the same hand.

No game files have been changed or published.

</details>

**編集注**　[第26章の試作](026-desktop-perspective.md#turn-169)を見て、[記録170](026-desktop-perspective.md#turn-170)でデスクトップの捨て牌をわずかにずらすことにした。ここでは、実際の対局でその差を見分けられるかが話題になった。

<a name="turn-284"></a>

## 284　縦持ちで気軽に打てる卓と横持ちで奥行きを見せる卓

**開発者**

> 雀魂とか見てみたけど、これはユーザーにランドスケープモードにさせて、それでデスクトップ版と比較的近いUIでやってるっぽいな。これはひとつのやり方だけど、現状のベース麻雀は違うよね。スマホ版は、ポートレートのままで気軽に遊べるけど、専用のUIになって、デスクトップ版のような3Dっぽさは大幅に経る。これは選択の問題だな。ちょっと考えてみて。

**Codex の回答要旨**　縦持ちですぐ打てる配置を維持し、横持ちでは奥行きを強める案を出した。縦持ちでも個々の牌の厚み、丸み、反射や倒れる動きは残し、卓全体の遠近感や装飾を控えめにする。

<details>
<summary>Codex の返信原文（英語）</summary>

I think this is a fairly fundamental design decision for Base Mahjong.

There are two coherent approaches.

| | Landscape-first | Portrait-first |
|---|---|---|
| Primary objective | Immersion | Accessibility and convenience |
| Table perspective | Similar to desktop | Almost directly overhead |
| Visual consistency across devices | High | Lower |
| Playing with one hand | Difficult | Relatively easy |
| Starting a casual game | Requires rotating the phone | Immediate |
| Development complexity | More shared presentation | More specialized layouts |

Mahjong Soul and Riichi City appear to favor the former. Base Mahjong currently favors the latter.

#### Where Base Mahjong stands

What makes our situation interesting is that Base Mahjong is becoming a **reference implementation**. Supporting a genuinely usable portrait layout is valuable in itself. It's also one of the project's distinguishing features.

I would be reluctant to sacrifice that.

On the other hand, someone deliberately rotating their phone into landscape might reasonably expect a more immersive experience. Currently, even at 844 × 390, Base Mahjong uses the parallel projection.

#### My preferred direction

I would consider three presentation modes.

| | Portrait | Compact landscape | Desktop |
|---|---|---|---|
| Perspective | Overhead | Moderate | Full |
| Tile material and shading | Shared | Shared | Shared |
| Discard irregularity | None | Subtle | Clearly perceptible |
| Opponent hands | Parallel | Angled | Angled |
| Table rails | Minimal | Minimal | Visible |
| Character presentation | Compact | Medium | Full |

The compact landscape mode would be particularly interesting. We could move information and controls into the horizontal space beside the table, freeing vertical space for the actual playing surface.

Ideally, rotating the phone would feel like a natural transition between two ways of enjoying the same game.

#### One important distinction

I would separate **the realism of individual tiles** from **the realism of the table's geometry**.

Even in portrait mode, I would retain the rounded edges, thickness, reflections, shadows and physically informed tile animations we've developed. An overhead camera can still produce a convincing three-dimensional impression.

The elements I would deliberately simplify in portrait mode are perspective convergence, positional irregularity and decorative surroundings.

My recommendation is therefore to **retain portrait as a first-class experience, while exploring a genuinely immersive landscape mode for smartphones**. Desktop would remain the fullest expression of the realistic presentation.

That seems particularly appropriate for the kind of reference implementation Base Mahjong is intended to become.

</details>

**編集注**　横持ちの扱いについては[次の比較](#turn-285)で、スマートフォン専用の配置を作らずデスクトップと共通にする案に変わった。

<a name="turn-285"></a>

## 285　端末の回転を切っていてもゲームだけ横にできるか

**開発者**

> スマホのランドスケープモードでやる人はデスクトップ版に近いUIを求めているかもしれないな。そこでデスクトップ版との区別を維持する必要があるかどうかちょっと疑問だな。そのあたりについて調べてみて。あと、ポートレートとランドスケープ/デスクトップの区別を維持するとして、例えば、普段スマホの回転をオフにしている人が、このゲームの中で、切り替えボタンを押すことによって、スマホ側の回転設定とは別に、全画面・横表示みたいにすることを許すかどうか、みたいなのもあると思う。このあたりについても、他のゲームがどうしているか調べてみて。

**Codex の回答要旨**　横持ちのスマートフォンとデスクトップで卓の見せ方を共通にする案に改めた。端末の向きを固定していてもゲーム内で横表示を選べるようにし、局の途中で切り替えても手牌や保留中の操作を維持する。

<details>
<summary>Codex の返信原文（英語）</summary>

After looking into this, I would revise my previous recommendation. **I think Base Mahjong should have two fundamental layouts, with landscape phones and desktops sharing the same visual design.**

There is little reason to maintain a third, intermediate visual style.

#### 1. How other mahjong games handle landscape

| Game | Landscape phone vs. desktop | Portrait support |
|---|---|---|
| **Mahjong Soul（雀魂）** | Essentially the same perspective and composition | Browser version can rotate its own content |
| **Riichi City（麻雀一番街）** | Very similar perspective, table and controls | Landscape-only in the reviewed version |
| **SEGA NET Mahjong MJ** | Explicitly shares game-screen contents | Introduced in 2021, subsequently removed |
| **Tenhou（天鳳）** | Same Web layout adapted to available space. Desktop4K is a separate presentation | Supported |
| **Maru-Jan** | Mobile-specific adjustments to improve readability | Dedicated mobile presentation |

##### Mahjong Soul

Compare the [PC screenshot](https://www.4gamer.net/games/517/G051738/SS/005.jpg) with the [official smartphone tutorial screenshot](https://mahjongsoul.com/startguide/assets/img_tutorial_01.png).

The perspective, arrangement of players, central score display, dora indicators and control positions are remarkably consistent.

The Windows version has additional resolution and mouse controls, according to [Famitsu](https://www.famitsu.com/news/202403/28338254.html).

##### Riichi City

Its [PC screenshot](https://www.4gamer.net/games/640/G064036/SS/002.jpg) and [app review screenshot](https://majandofu.com/wp-content/uploads/2022/02/ichibangai8.png) follow a similar approach. The [review](https://majandofu.com/online-mahjong-ichibangai) specifically describes landscape-only gameplay.

##### SEGA NET Mahjong MJ

This is an especially interesting precedent.

- **May 2021:** Added portrait support, including [orientation selection buttons](https://pl.sega-mj.com/uploads/news/aae3de9e.jpg), an enlarged hand and swipe controls. Switching was unavailable during a match. [Official announcement](https://www.sega.jp/topics/detail/210528_3/)
- **December 2021:** Removed portrait support and returned to landscape-only gameplay. [Official announcement](https://pl.sega-mj.com/official_view/page?news_id=6625)

I couldn't establish why SEGA removed it.

The [current PC browser manual](https://sega-mj.com/players/gameguide/manual/operation/operation_pcbrowser/) explicitly states that the game screen shares its contents with the app version.

##### Tenhou

I compared the same [official replay](https://tenhou.net/3/?log=2012060420gm-0009-10011-acfd4b57) at desktop and mobile viewport sizes.

The Web client maintains the same basic table in landscape, moving its replay controls below the table in portrait. Its separate [Desktop4K client](https://tenhou.net/4/?log=2012060420gm-0009-10011-acfd4b57) provides the more realistic perspective.

#### 2. Playing in landscape with rotation lock enabled

**Mahjong Soul already provides a particularly relevant example of this.**

I tested its [browser version](https://game.mahjongsoul.com/) using mobile viewport emulation in Chromium and WebKit.

| Browser viewport | Observed game presentation |
|---|---|
| 375 × 502 | Landscape content rotated 90° |
| 375 × 667 | Landscape content rotated 90° |
| 667 × 375 | Normal landscape presentation |

These observations were made on the loading screen, before login.

There is also a [2023 report from an iPhone player](https://mahjongsoul.info/iphone_homeindicator/) describing actual gameplay with portrait orientation lock enabled and the browser version launched from the Home Screen. The phone remains in portrait orientation while Mahjong Soul displays its game sideways.

This is essentially what you're suggesting.

Other games provide additional precedents.

- [みんなの麻雀](https://play.google.com/store/apps/details?gl=JP&hl=ja&id=jp.co.unbalance.android.mjminna) supports both orientations and an orientation-lock setting.
- [清一色1000](https://apps.apple.com/jp/app/id1559676655) offers automatic, portrait-locked and landscape-locked modes.
- [雀奏](https://note.com/virtuarian/n/nc4d0577ffae5), a browser mahjong game, switches layouts during gameplay without interrupting the hand.
- [Cyracle Games](https://www.cyracle.com/ja/help/) explicitly provides a rotation button for landscape browser games on portrait phones.

#### 3. What browsers actually allow

There are two different ways to accomplish this.

| Capability | Android Chrome | iPhone Safari |
|---|---|---|
| True browser fullscreen | Supported | Unavailable for ordinary HTML content |
| Programmatic landscape lock | Supported under suitable conditions | Unsupported |
| Rotate the game itself by 90° | Possible | Possible |
| Play without changing the phone's rotation setting | Possible | Possible through game-level rotation |

Chromium implements landscape locking using Android's `SENSOR_LANDSCAPE`, which can operate even when automatic rotation is disabled. Ordinary browser tabs generally require entering fullscreen first. [Chromium implementation](https://github.com/chromium/chromium/blob/main/content/public/android/java/src/org/chromium/content/browser/ScreenOrientationProviderImpl.java#L156-L174) · [Android documentation](https://developer.android.com/guide/topics/manifest/activity-element#screen)

On iPhone, the reliable approach is to rotate the game within the browser's available display area. Safari's browser controls may remain visible. [WebKit fullscreen issue](https://bugs.webkit.org/show_bug.cgi?id=206854) · [Orientation API compatibility](https://github.com/mdn/browser-compat-data/blob/main/api/ScreenOrientation.json#L108-L158)

I haven't verified these behaviors on physical devices during this investigation.

#### 4. Implications for Base Mahjong

I also measured our current implementation.

| Viewport | Actual felt area | Current projection |
|---|---:|---|
| SE 3 portrait, browser controls visible | 375 × 361 | Parallel |
| SE 3 landscape | 569 × 276 | Parallel |
| Modern phone landscape | 746 × 289 | Parallel |
| iPad landscape | 1024 × 545 | Perspective |
| Desktop | 1440 × 659 | Perspective |

Measurements are in CSS pixels using the current local build.

Our [perspective layout](https://github.com/hiroshi-manabe/base-mahjong/blob/6f7fca6c9d45fae05b639c5300fab4dd5d87a9a3/src/desktop-layout.js#L19) currently requires at least 800 × 410 pixels of felt. Consequently, even relatively large landscape phones cannot enter it.

The [existing expansion button](https://github.com/hiroshi-manabe/base-mahjong/blob/6f7fca6c9d45fae05b639c5300fab4dd5d87a9a3/src/main.js#L292) requests fullscreen but does not change orientation.

#### 5. My recommendation

##### Two visual layouts

| | Portrait | Landscape / desktop |
|---|---|---|
| Camera | Overhead | Shared perspective camera |
| Discard variation | None | Natural irregularity |
| Opponent hands | Parallel | Angled |
| Tile materials | Shared | Shared |
| Table rails | Minimal | Shared, space permitting |
| Controls | Portrait-optimized | Responsive to available space and input method |

I would preserve the same camera geometry and visual character across landscape devices. Button sizes, toolbar placement, character portraits and information density would adapt continuously to available space.

##### Orientation controls

I would provide the following:

- **自動** — Follow the browser's current orientation. Default.
- **縦画面** — Keep the portrait layout.
- **横画面** — Use landscape presentation independently of the phone's rotation setting.

Additionally, I would make **「横画面でプレイ」** readily accessible from portrait mode, with a single tap requesting fullscreen and landscape presentation together.

On iPhone, the game would rotate its own content when necessary. An option to reverse the rotation direction would accommodate different ways of holding the phone.

Switching would remain available during a match, preserving the current hand and pending decisions.

---

I particularly like this direction for Base Mahjong. Someone casually playing on a train can remain in portrait mode. Someone who deliberately turns their phone sideways can enjoy substantially the same experience as a desktop player.

The distinction would be determined by **how the player wants to experience the game**, independently of which device they happen to own.

No implementation changes have been made.

</details>

<a name="turn-286"></a>

## 286　Safariで使える全画面表示の範囲

**開発者**

> Safariで全画面ができないのは痛いな。何がどこまでできる？

**Codex の回答要旨**　iPhoneのSafariの通常タブ、ホーム画面から起動する場合、iPadのSafariを分けて整理した。通常タブからの全画面表示には制約があるため、ゲーム内の回転とホーム画面への追加を別々に用意する案を出した。

<details>
<summary>Codex の返信原文（英語）</summary>

The situation is somewhat better than it sounds. **On iPhone, we can achieve an almost app-like fullscreen experience, but we cannot guarantee it with a single button inside an ordinary Safari tab.**

#### 1. What Safari allows

| Feature | iPhone Safari | iPhone Home Screen web app | iPad Safari |
|---|---|---|---|
| Programmatic fullscreen | ❌ | Already standalone | ✅ |
| Hide Safari's address bar | Manually | ✅ | ✅ |
| Hide Safari's toolbar | Manually | ✅ | ✅ |
| Guarantee a hidden status bar | ❌ | ❌ | ❌ |
| Force system landscape orientation | ❌ | ❌ | ❌ |
| Rotate the game independently | ✅ | ✅ | ✅ |
| Play with portrait lock enabled | ✅ | ✅ | ✅ |

The Fullscreen API has been available on iPad since Safari 16.4. The corresponding [iPhone WebKit issue](https://bugs.webkit.org/show_bug.cgi?id=206854) remains open, including a [report concerning iOS 27](https://bugs.webkit.org/show_bug.cgi?id=328773).

#### 2. Ordinary Safari

There is a manual option that is surprisingly easy to overlook.

- **iOS 26:** ページメニュー → その他 → ツールバーを非表示
- **iOS 27:** ページメニュー → ツールバーを非表示

[Apple's iOS 26 instructions](https://support.apple.com/ja-jp/guide/iphone/iphb3100d149/26/ios/26) · [iOS 27 instructions](https://support.apple.com/ja-jp/guide/iphone/iphb3100d149/27/ios/27)

This recovers some space, although a small address strip can remain. JavaScript cannot invoke this command directly.

#### 3. Home Screen web app — the best option

Since iOS 26, **any website can be added to the Home Screen as a standalone web app**, even without special implementation by the developer. [WebKit's announcement](https://webkit.org/blog/17333/)

You can already try this with the published Base Mahjong.

1. Open [Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/) in Safari.
2. Select **共有 → ホーム画面に追加**.
3. Enable **Webアプリとして開く**.
4. Launch it from the new icon.

Safari's address bar and toolbar disappear. No App Store distribution is required.

The remaining limitations are the system status bar and, on newer iPhones, the home indicator. The SE 3 is particularly favorable here because it has a physical Home button.

One important caveat is that Safari and Home Screen web apps have separate local storage. Our current saved matches and preferences will not automatically transfer. [WebKit's storage explanation](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/)

#### 4. Landscape with rotation lock enabled

This remains entirely feasible through game-level rotation, as demonstrated by Mahjong Soul.

For an SE 3, the theoretical difference is substantial.

| Situation | Available landscape dimensions |
|---|---:|
| Rotating content inside a 375 × 502 Safari viewport | 502 × 375 |
| Rotating content inside a 375 × 667 viewport | 667 × 375 |

That's approximately **33% more horizontal space** in the latter case, before accounting for system interface elements.

#### 5. What I would implement in Base Mahjong

- A proper web app manifest and dedicated Home Screen icon.
- A landscape button that operates independently of rotation lock.
- Automatic native fullscreen where supported.
- A compact presentation using the available viewport elsewhere.
- An unobtrusive explanation of how to add the game to the Home Screen on iPhone.
- Layouts that accommodate the status bar, camera cutout and home indicator.

The current implementation already uses `viewport-fit=cover`, dynamic viewport height and safe-area insets, so some groundwork is in place.

I would particularly prioritize **making the Home Screen version feel like a finished native application**, while preserving the convenience of ordinary browser play.

I verified the documentation and current implementation, although physical iPhone testing remains necessary. No changes have been made.

</details>

<a name="turn-287"></a>

## 287　横表示と保留していた変更をまとめて公開

**開発者**

> じゃあ、その方針で実装してみて。今回は公開までお願い。

**Codex の回答要旨**　横表示とホーム画面からの起動に対応し、保留していたセリフ、名札、牌の境目の修正と一緒に公開した。ChromiumとWebKitで公開版を確認した。iPhone実機での動作は未確認。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and published to [Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/).

- **Landscape mode** works even when the phone’s rotation lock is enabled.
- Landscape uses the desktop-style perspective when space permits.
- Orientation can change during play without losing the current decision.
- Added Home Screen installation support for iPhone.
- Included the pending dialogue, character layout and tile-rendering improvements.

On iPhone, use **Safari → Share → Add to Home Screen** to play without the address bar. Safari and the installed app keep separate saves.

All [GitHub checks and deployment](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/50651043512) passed. I also verified the live site in Chromium and WebKit. Physical iPhone testing remains unconfirmed.

</details>

**編集注**　[横表示と吹き出しを公開した変更](https://github.com/hiroshi-manabe/base-mahjong/commit/aa2d10a9c3a6c27ef69509a4a84b47990e404bb5)と、[横長の小画面での検証](https://github.com/hiroshi-manabe/base-mahjong/commit/be5cfcbdb64a0b8f97342dc666151cfbe3ddc9e2)を参照。[縦横表示の比較と採用方針](../research/mobile-orientation.md#ベース麻雀での採用方針)では、縦持ちの配置を残し、端末を縦向きに固定したまま横表示を選んだ場合はゲーム側で画面を90度回す。ブラウザへの全画面表示の要求と、[ホーム画面からの起動](../../public/manifest.webmanifest)は別々に扱う。

---

[← 前章](037-free-play.md)　·　[会話の目次](README.md)　·　[次章 →](039-tsukikage.md)
