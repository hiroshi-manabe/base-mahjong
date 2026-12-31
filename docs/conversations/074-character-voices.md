# 第74章　配席を替えても同じ人物の声を使う

2026年12月31日（日本時間）　·　[← 前章](073-notation.md)　·　[会話の目次](README.md)

「ベース」で対局者を替えても対面から同じ声が聞こえるという指摘を受け、発声に使った音源と、どの方向から聞こえるかを分けて確認した。

関連資料　[人物と宣言音声の対応](../game-customization.md#人物と宣言音声の対応)・[対局者のセリフ](../mahjong-game-design.md#対局者のセリフ)・[発声と定位の試験](../../tests/presentation.mjs)

<a name="turn-497"></a>

## 497　対面の声がいつも同じに聞こえる

**開発者**

> そういえば、ベース麻雀の声はキャラに属するようになってるかな。いつも対面が女性な気がする。

**Codex の回答要旨**

「ベース」の四人打ちで01と02の席を入れ替えて再生を調べた。立直とテンパイはどちらも対面が女声2、下家が男声1のままだった。「月影」はすでに人物に対応する音源を使っていた。

<details>
<summary>Codex の返信原文（英語）</summary>

Your impression is correct. **Base Mahjong currently assigns voices by seat**, regardless of which character occupies it.

| Seat | Voice |
|---|---|
| Self | 女声1 |
| Right（下家） | 男声1 |
| Opposite（対面） | 女声2 |
| Left（上家） | 男声2 |

I verified this in Chromium by swapping characters 01 and 02. Both riichi and tenpai announcements retained their seat-specific voices.

Tsukikage already assigns voices by character.

I’d recommend switching Base to character-specific assignments too. We could distribute the existing four voices among the 16 characters without generating any additional recordings. This would give each character a consistent identity across matches.

</details>

<a name="turn-498"></a>

## 498　声は人物に、音の左右は席に対応させる

**開発者**

> 席で声を割り当てるという仕組みはいらないんじゃないかな。

**Codex の回答要旨**

席の数だけ異なる声を使う利点は、同卓者を声で区別できることである。一方で同じ人物の声が配席によって変わる。各人物が専用の音源を使う方法と、複数の人物が同じ音源を使う方法を残し、発声の左右の位置だけを席に対応させる方針にした。

<details>
<summary>Codex の返信原文（英語）</summary>

I think we can remove it entirely.

The framework would support three options.

- **Character-specific voices** — each character has a dedicated voice.
- **Shared voices** — multiple characters reference the same recording set.
- **No voices** — declarations are silent.

Base could distribute its existing four voices among the 16 characters. Tsukikage would retain its current assignments.

I would keep stereo positioning seat-dependent, since that helps players identify where a declaration came from. The narrator would also remain independent.

The main advantage of seat-based assignment is guaranteeing distinct voices at the table. I think consistent character identity is more valuable, especially given the direction of this project.

</details>

編集注　返信にある16人は初期状態の対戦相手の人数。[ベースの設定](../../src/games/base/game.json)では、物語で解放する17・18と自分専用の00にも音源を指定した。

---

[← 前章](073-notation.md)　·　[会話の目次](README.md)
