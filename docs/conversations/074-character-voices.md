# 第74章　配席を替えても同じ人物の声を使う

2026年12月31日（日本時間）　·　[← 前章](073-notation.md)　·　[会話の目次](README.md)　·　[次章 →](075-call-selection.md)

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

<a name="turn-499"></a>

## 499　人物ごとの宣言と試聴

**開発者**

> じゃあ、その方針で、席で声を割り当てる仕組みはなくして、ベースもキャラごとに声を割り当てるようにして。公開までお願い。

**Codex の回答要旨**

「ベース」の対戦相手18人と自分専用の00に、4種類の宣言音源を割り当てた。座席は再生時の左右の定位に使う。雀士一覧にも試聴を追加した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and [published](https://hiroshi-manabe.github.io/base-mahjong/?game=base).

- Removed seat-based voice assignment from the framework.
- Assigned Base’s 18 characters and player avatar 00 permanent voices using four existing voice sets.
- Voices now follow characters when seats change. Stereo positioning still follows the seat.
- Added voice previews to Base’s character directory.

Tsukikage retains its existing character voices. Older saves without character IDs use avatar 00’s voice.

All 827 unit tests and 68 browser and layout suites passed. I also verified all four voice sets on the live site.

[GitHub change](https://github.com/hiroshi-manabe/base-mahjong/commit/bd74229) · [Deployment checks](https://github.com/hiroshi-manabe/base-mahjong/actions/runs/52888772857)

</details>

<a name="turn-500"></a>

## 500　初回の配役

**開発者**

> 男女の割り当てはどうなってる？

**Codex の回答要旨**

対戦相手18人に男声と女声を9人ずつ割り当てた。00は女声1。初回の割り当てでは人数の均衡を優先していた。

<details>
<summary>Codex の返信原文（英語）</summary>

Base’s 18 opponents are evenly split between **9 female voices and 9 male voices**.

| Voice | Character IDs |
|---|---|
| Female 1 | 00, 01, 08, 09, 15 |
| Female 2 | 03, 06, 11, 14, 18 |
| Male 1 | 02, 07, 12, 16, 17 |
| Male 2 | 04, 05, 10, 13 |

The player-only avatar **00** has Female 1.

The assignment is fixed per character, regardless of seating. I balanced the numbers without assigning explicit genders to the characters themselves.

</details>

<a name="turn-501"></a>

## 501　配役とセリフの照合

**開発者**

> ところで、男女の割り当てと、それぞれのキャラのセリフの口調とかは整合性が取れてるかな。ちょっと確認してみて。

**Codex の回答要旨**

対局中のセリフ972件と物語の発言16件を確認した。08の「僕」や「ぞ」が目立ったため、口調が中立的な12と音源を入れ替える案を出した。03の口調はそのままでよいと判断した。

<details>
<summary>Codex の返信原文（英語）</summary>

I checked all 972 dialogue lines and 16 story lines. **There’s one noticeable mismatch and one borderline case.**

| Character | Voice | Assessment |
|---|---|---|
| 08 | Female 1 | Noticeable mismatch. Uses 僕 twice and ぞ eight times. |
| 03 | Female 2 | Slightly masculine phrasing, but still plausible. |
| Other 16 | Various | No significant inconsistencies. |

**08** has lines such as 「響け、僕の声！」「よし、張ったぞ！」「声を返すぞ、リーチ！」. This could work as a deliberately boyish female character, but that characterization was never intentional.

**03** has 「たまには声も出すさ」「やあ、また君か」. I think these are acceptable.

My recommendation is to **swap the voices of 08 and 12**. Character 12 has gender-neutral dialogue, so this would preserve the 9–9 balance without rewriting any lines.

No changes made yet.

</details>

<a name="turn-502"></a>

## 502　どちらを残すか

**開発者**

> 声を変えるのもセリフを変えるのもだいたい同じ意味だよね。

**Codex の回答要旨**

「ベース」のセリフは文字表示で、書き換えに再録音は必要ない。08の勢いのある言い回しを残すため、音源を入れ替える案を選んだ。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. Since Base’s dialogue is text-only, changing the lines is just as easy as changing the voice assignment.

The difference is which aspect of the character we preserve. For 08, I slightly prefer swapping voices with 12 because 「僕」 and 「ぞ」 contribute to 08’s energetic personality. But either approach is reasonable.

</details>

編集注　500の表は[初回の設定](https://github.com/hiroshi-manabe/base-mahjong/blob/ce3fd6a/src/games/base/game.json)。その後、08を男声1、12を女声1に変更した。立ち絵と演出の対応は[08と12の比較](../base-numbered-poses.webp)と[設計ガイド](../mahjong-game-design.md#名札と演出の肖像)を参照。

<a name="turn-503"></a>

## 503　08と12の音声を入れ替え、立ち絵と演出用の画像を合わせる

**開発者**

> じゃあ、08と12の声を入れ替えて。あと、キャラの画像も女性は女性の設定がいいな。髪を長くしたりリボンをつけたりする必要はないけど、例えば短髪の女性が同じように全身白タイツを着たときみたいな感じで。筋骨隆々ではない感じ。

**Codex の回答要旨**

08を男声1、12を女声1に変更し、口調を維持した。女声を使う対局者9人とアバター00は、番号の付いた白い姿を保ち、腕や肩の形を調整した。

<details>
<summary>Codex の返信原文（英語）</summary>

Implemented and [published](https://hiroshi-manabe.github.io/base-mahjong/?game=base).

- **08** now uses Male 1, and **12** uses Female 1. Their dialogue remains unchanged.
- All nine female opponents and avatar 00 have updated standing portraits, reaction icons, and riichi, call, win, and yakuman illustrations.
- The faceless, numbered white-suit design remains, with softer shoulders and slimmer arms. No hair or accessories added.

[Compare 08 and 12](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/base-numbered-poses.webp) · [View all ten updated characters](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/base-numbered-figures.webp)

All 831 unit tests and 68 browser and layout suites passed. The live artwork and voice assignments were also verified.

</details>

<a name="turn-504"></a>

## 504　02のロンの絵

**開発者**

> 02のロンとかのやつ、やっぱりちょっと男性っぽい気がするな。

**Codex の回答要旨**

02と08には同じ演出用の画像を使っている。02の発声に割り当てたのは男声1だった。

<details>
<summary>Codex の返信原文（英語）</summary>

02 is actually assigned Male 1, so the masculine appearance is intentional. 02 and 08 share the same action illustrations.

Did you mean **12**, or do you feel that even the male characters are a little too muscular?

</details>

<a name="turn-505"></a>

## 505　ロンの声と役の読み上げ

**開発者**

> あれ、声は女じゃなかった？

**Codex の回答要旨**

公開版でも02のロンは08と同じ男声1だった。役名と点数を読む女声は和了者によらず共通で、宣言の声とは別に聞こえる。

<details>
<summary>Codex の返信原文（英語）　·　試聴用の音声は未収録</summary>

I checked the live game. **02’s 「ロン」 uses Male 1**, the same recording as 08.

The audio comparison above plays 02 first, then 12.

One possible source of confusion is that the subsequent yaku and score announcements use a shared female narrator, regardless of who wins.

</details>

---

[← 前章](073-notation.md)　·　[会話の目次](README.md)　·　[次章 →](075-call-selection.md)
