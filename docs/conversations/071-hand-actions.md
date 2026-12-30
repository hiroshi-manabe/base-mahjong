# 第71章　ツモで手を出さない作品でも、副露や倒牌では出すか

2026年12月30日（日本時間）　·　[← 前章](070-discard-timing.md)　·　[会話の目次](README.md)　·　[次章 →](072-dialogue-scenes.md)

打牌時には牌を持つ手を表示できるようになっていた。副露にも手を添える作品があるかを調べるうち、同じ席でもツモと鳴きで表示が違う例が見つかった。和了と流局では両手を出す席と出さない席を比べ、作品ごとに六つの動作を選ぶ案を出した。

関連資料　[ツモ・副露・倒牌で手を出す場面](../research/hand-actions.md)・[牌を扱う手を出す場面](../mahjong-game-design.md#牌を扱う手を出す場面)・[作品ごとの設定](../game-discard-hand.md)・[参照作品の記号](../research/games.md)

<a name="turn-486"></a>

## 486　ツモで手を使わないなら、副露でも使わないか

**開発者**

> そういえば、手のアニメーションだけど、副露時にも出したりするゲームはあるかな。また調べてみて。

> あ、間違って閉じた。

> たぶん、ツモに手を使わないゲームで副露に使うことはないんじゃないかな？ 感覚だけど。

**Codex の回答要旨**

ゲームFの同じ対局で、手前が四筒を引くときに手は出ず、一萬のポンを白のポンの隣に寄せるときに手が出た。面子を置く場所だけで短く動かせるため、ツモ、打牌、副露の手を独立して選べるようにする案を出した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記、ゲームBの副露3例は資料未照合</summary>

Interestingly, I found several counterexamples. **Some games animate hands during calls even though they omit them during ordinary draws.**

I checked the following footage frame by frame.

| Game | Ordinary draw | Discard | Meld |
|---|---|---|---|
| Game B | No | Yes | Yes |
| Game F | No, for the local player | Yes | Yes |
| Game C | Opponents only, in the footage checked | Yes | Yes |

#### Game B

- Chi at 4:02 — A cat paw pushes the exposed sequence into position.
- Pon at 0:04 — A human hand arranges the three red dragons.
- Kan at 2:09–2:14 — The player draws seven circles without a hand animation, then uses a hand to place the concealed kan. Another gesture accompanies the subsequent added kan.

#### Game F

This is particularly clear in the same recording.

- [5:35](../research/sources.md#s230) — Four circles appears in the draw slot without a hand.
- [5:49](../research/sources.md#s230) — A hand pushes the one-character pon alongside the existing white dragon pon.

#### Game C

The same recording shows hand animations for [pon](../research/sources.md#s465), [concealed kan](../research/sources.md#s465), and [chi](../research/sources.md#s465). Interestingly, [the local player's draw](../research/sources.md#s465) has no hand gesture, while [the opponent's draw](../research/sources.md#s465) does.

#### What this suggests for Base Mahjong

All three games share an important technique. The meld appears near its destination already assembled, and a hand briefly slides it into its final position. I didn't see a hand reach across the table to retrieve the discarded tile.

I'd therefore support three independently configurable effects in the framework.

- **Draw** — optional, independently configurable by seat.
- **Discard** — the existing implementation.
- **Meld** — a short placement gesture, with separate handling for added kans.

The meld animation seems considerably easier to implement convincingly than the discard animation. Its travel distance is short, its destination is predictable, and the gesture can be confined to the caller's own area.

I'd keep all three disabled in Base and Tsukikage for now, while making them available to game authors.

</details>

*編集注　ゲームBのチー・ポン・槓の3例は資料番号を照合できていない。返信中の観察と時刻を残し、[比較記録](../research/hand-actions.md)で副露の根拠にしたのはゲームFとゲームCの例に限った。*

<a name="turn-487"></a>

## 487　和了と流局で両手を出す席

**開発者**

> 和了や流局時の倒牌では手は出ないかな。

**Codex の回答要旨**

ゲームCのツモ和了では、和了牌が既に表向きになった後で両手が立ち牌13枚にかかった。ゲームFの流局ではテンパイの一席だけに両手が出た。和了、流局のテンパイ、ノーテンを分けると、前の三つと合わせて六つになる。ここではベースと月影のどちらでも手を出さない案を維持した。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記</summary>

Yes. **Several games use both hands to reveal the tiles at a win, and some also do so at an exhaustive draw.**

| Game | Winning hand reveal | Tenpai at draw | Noten at draw |
|---|---|---|---|
| Game B | No | No | No |
| Game C | Both hands | None observed | None observed |
| Game F | Hand visible | Both hands | No |
| Game K (mobile) | Yes | Unverified | Unverified |

These observations apply to the footage checked. Other modes and versions may differ.

#### Game C

The clearest example is [this tsumo at 0:12](../research/sources.md#s098).

- **12.45 s** — The winning tile is already lying face up.
- **12.62 s** — Both hands enter from below.
- **12.85 s** — The fingers span the thirteen standing tiles.
- **13.09 s** — The tiles begin tipping forward.
- **13.55 s** — The hands withdraw.

[This ron recording](../research/sources.md#s326) also shows both hands revealing an opponent's concealed tiles while leaving the existing meld untouched.

#### Game F

[The exhaustive draw at 11:14](../research/sources.md#s230) is particularly interesting.

The right player is tenpai. Both hands appear and turn the tiles face up. The other three players are noten, and their tiles turn face down automatically.

#### Game B and Game K (mobile)

Game B shows the tiles turning without visible hands in both [this ron](../research/sources.md#s097) and [this exhaustive draw](../research/sources.md#s084).

Game K (mobile) explicitly uses animated 3D hands to reveal winning hands, according to [a hands-on review](../research/sources.md#s277).

#### Recommendation for Base Mahjong

I'd expand the framework's optional hand animations to cover six independently configurable situations.

| Action | Suggested gesture |
|---|---|
| Draw | One hand |
| Discard | One hand |
| Meld | One hand |
| Winning reveal | Both hands |
| Tenpai reveal | Both hands |
| Noten concealment | Optional, normally omitted |

The existing 265 ms tile rotation could remain the basis of the reveal, with hands approaching beforehand and withdrawing afterward. The contact points would need to adapt to the number of concealed tiles.

I particularly like Game F's distinction between tenpai and noten. It naturally draws attention to the players whose tiles are being revealed.

I'd still leave the effects disabled in Base and Tsukikage by default.

</details>

*編集注　ゲームCのロンは[試遊記事の映像 S404](../research/sources.md#s404)で、右の北のポンを残して10枚が開く。流局は[編集された大会映像 S233](../research/sources.md#s233)で、対局端末の表示は未確認。265 msは[本作での倒牌の時間](../mahjong-game-design.md#流局時に牌を倒す支点)である。*

---

[← 前章](070-discard-timing.md)　·　[会話の目次](README.md)　·　[次章 →](072-dialogue-scenes.md)
