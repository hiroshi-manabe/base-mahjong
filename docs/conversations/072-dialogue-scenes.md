# 第72章　鳴きの間と、打牌への反応を出す時機

2026年12月30日（日本時間）　·　[← 前章](071-hand-actions.md)　·　[会話の目次](README.md)　·　[次章 →](073-notation.md)

打牌を遅くした後、着地から鳴きまでの間が短く感じられた。間を調整した後にドラのポンを調べると、その間だけ捨てた人のセリフが出て、鳴いた人の反応が出ないことが分かった。暗槓・加槓で他家から牌を受け取ったような文が出た例も記録した。

関連資料　[対局のテンポ](../mahjong-game-design.md#対局のテンポ)・[対局者のセリフ](../mahjong-game-design.md#対局者のセリフ)・[比較と発生件数](../research/character-dialogue.md)

<a name="turn-488"></a>

## 488　ツモ、打牌、副露、倒牌の手を個別に設定する

**開発者**

> じゃあ、その方針で、6種類それぞれ独立に設定できるようにして。レベル1とレベル2の両方で。ベースと月影では手は出さないということで。公開までお願い。

**Codex の回答要旨**

ツモ、打牌、副露は片手、和了と流局の倒牌は両手を使う。[六つの動作](../game-discard-hand.md)の設定をレベル1とレベル2に追加した。ベースと月影ではいずれも手を出さない。[変更記録](https://github.com/hiroshi-manabe/base-mahjong/commit/d3b5fcb)

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented and [published](https://hiroshi-manabe.github.io/base-mahjong/).

All six hand animations are independently configurable at both Level 1 and Level 2.

| Action | Gesture |
|---|---|
| Draw | One hand |
| Discard | One hand |
| Meld | One hand |
| Winning reveal | Both hands |
| Tenpai reveal | Both hands |
| Noten concealment | Both hands |

**Base and Tsukikage keep all six disabled**, as requested.

Watch the 11-second demo · [Configuration guide](https://github.com/hiroshi-manabe/base-mahjong/blob/main/docs/game-discard-hand.md)

All 801 unit tests and GitHub Actions checks passed after two job retries. I also verified both live games in Chromium and WebKit.

</details>

<a name="turn-489"></a>

## 489　打牌を遅くした後の鳴きの速さ

**開発者**

> そうそう、捨て牌のスピードをゆっくりにしたら鳴きが速すぎて不自然になった。この二つはバランスを取らないといけないようだ。

**Codex の回答要旨**

標準速度での着地から他家の鳴きまでの時間を約200ミリ秒にした。チー・ポンの宣言は500ミリ秒、槓は600ミリ秒に延ばした。比較映像の撮影時に牌の表面と本体の動きがずれる問題も見つかった。[変更記録](https://github.com/hiroshi-manabe/base-mahjong/commit/8a0a0f4)

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented and [published the timing adjustment](https://hiroshi-manabe.github.io/base-mahjong/).

| Timing | Before | After |
|---|---:|---:|
| Discard animation | 300 ms | 300 ms |
| Pause before CPU calls | ~30 ms | ~200 ms |
| Chi / Pon announcement | 360 ms | 500 ms |
| Kan announcement | 450 ms | 600 ms |

The slow setting uses longer pauses. Fast and abbreviated modes retain their previous timing. Player input remains responsive.

Watch the before-and-after comparison at normal speed

I also documented the timing relationship and added regression tests. All 804 unit tests and seven CI jobs passed. I verified all three calls in both games on the live site.

One separate issue remains. Chromium occasionally renders the moving tile face and body out of sync. The comparison uses a browser setting that avoids this artifact. The underlying rendering code is unchanged.

</details>

<a name="turn-490"></a>

## 490　移動中に牌面と本体がずれる

**開発者**

> じゃあ、そのChromiumで牌の表面と本体がずれる問題も調べて、対応しておいて。公開までお願い。

**Codex の回答要旨**

牌面と本体に同じ位置と時刻を使うようにした。Chromiumの録画から取得できた127フレームでずれは見つからなかった。打牌と鳴きの時間配分は維持した。[変更記録](https://github.com/hiroshi-manabe/base-mahjong/commit/d54a109)

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Fixed and published to [Base Mahjong](https://hiroshi-manabe.github.io/base-mahjong/).

Chromium was rendering the tile face and body on separate animation paths, allowing them to drift apart. They now share the same position and timing.

Watch the before-and-after comparison

I also added a regression test that examines actual rendered frames. All 805 unit tests and seven release jobs passed. Live-site recordings showed no separation in 127 measured frames, although some frames were skipped during capture.

The discard speed and call timing remain unchanged.

</details>

<a name="turn-491"></a>

## 491　ドラをポンしたとき、誰が何を言うか

**開発者**

> そういえば、発話の場面についてまた網羅的な研究をしたい。現状では、ゲーム内で一般的に注意を惹くようなイベントが場面として設定されていなかったりする。例えば、ドラポンとかはそういうタイプのものだと思う。後は、場面の詰めが甘い。例えば、リーチ後に手牌の進行に関するようなセリフがあったり、暗槓とか加槓で人からもらってきたようなコメントをしたり。調査をお願い。

**Codex の回答要旨**

同じ打牌に対する捨てた側と鳴いた側の感想を区別した。立直後の選択の余地、槓の4枚目の出所、公開情報の範囲、卓のルールと局面の四点を確認する案を出した。発生件数はCPU同士の対局で測ったもので、発話を再生した回数とは異なる。

<details>
<summary>Codex の返信原文（英語）　·　参照先は記号表記、ローカル資料は未収録</summary>

I found that the biggest problem is **the game chooses a line before it has established whether the speaker could reasonably say it.**

I researched 12 mahjong games, reviewed all 984 dialogue entries in Base and Tsukikage, reproduced the problems in Chromium, and simulated 10,073 hands.

Full research report — 44 dialogue situations and recommendations · Reproduction scripts and measurements

#### 1. Confirmed problems

These lines actually appeared during controlled browser tests.

| Situation | Character | Dialogue |
|---|---|---|
| Forced dora discard after riichi | Base 11 | 手放す勇気も必要です |
| Forced dora discard after riichi | Base 12 | この一打でいこう |
| Concealed kan after riichi | Base 12 | 形を変えてみるよ |
| Concealed kan after riichi | Base 14 | この牌をちょうだい |
| Concealed kan after riichi | 烏丸 | ちょいと拝借 |
| Added kan | Base 02 | はい、もらいっ！ |

I also found lines mentioning four players during sanma, and expectations of ura dora when that rule is disabled.

The ordinary discard path already suppresses hand-development chatter after riichi. However, dora discards and kans bypass that check. All five types of calls also share the same dialogue category.

#### 2. What other games do

The most useful reference was **Game E (mobile)**. Its [documented voice inventory](../research/sources.md#s279) distinguishes several surprisingly specific situations.

- Making a call
- Having your discard called
- Having your turn skipped by someone else's call
- Declaring chase riichi
- Being chased after declaring riichi
- Discarding against another riichi while already in riichi yourself

[Game G](../research/sources.md#s504) has even published corrections for inappropriate dialogue during draws and dealer continuations.

[Game B](../research/sources.md#s275) and [Game F](../research/sources.md#s435) also have specialized reactions to repeated discards, dora and various developments during play.

I couldn't verify a dedicated automatic dora-pon reaction in the surveyed games. Nevertheless, I think it would be particularly effective here.

#### 3. Which situations deserve attention?

The CPU simulations produced the following frequencies. Each percentage represents hands containing at least one occurrence at any seat.

| Situation | Four players | Three players |
|---|---:|---:|
| Chase riichi | 25.9% | 42.5% |
| Dora discard after riichi | 15.6% | 19.2% |
| Concealed kan | 5.3% | 6.8% |
| Added kan | 4.2% | 2.0% |
| Call on a riichi declaration tile | 3.4% | 2.5% |
| **Dora pon** | **2.3%** | **1.2%** |
| Concealed kan after riichi | 1.2% | 1.3% |
| Direct open kan | 1.1% | 1.5% |
| Third North extraction by one player | — | 6.4% |

These measure opportunities for dialogue. Human play and actual dialogue frequencies will differ.

Dora pon seems especially suitable because it is conspicuous and relatively rare.

#### 4. My recommendation

I would introduce the following distinctions first.

| Situation | Example dialogue |
|---|---|
| ドラポン | ドラが三つ並んだ |
| 自分のドラをポンされた | そこに二枚あったか |
| 大明槓 | その一枚、いただき |
| 暗槓 | 四枚そろった |
| 加槓 | もう一枚、重ねます |
| 追いかけリーチ | 追いついた！ |
| 追いかけられた | 追いつかれたか |
| リーチ後のドラ切り | あっ、ドラ… |
| 槓ドラが副露に乗った | そこに乗ったか！ |
| 北抜き3枚目 | これで三枚目！ |

I'd also change how competing events are handled. Currently, when a CPU discards a dora that another CPU pons, the discarder's dialogue appears for approximately **0.2 seconds** before disappearing. The caller then remains silent because of the shared 4.7-second cooldown.

I'd treat that sequence as one opportunity for incidental dialogue, favoring the completed dora pon.

Finally, I'd establish four invariants.

- Dialogue must remain consistent with the speaker's available choices.
- Dialogue must correctly identify who supplied the tile.
- Dialogue must never reveal concealed game information.
- Every line must be compatible with the current rules and game state.

The framework should recognize a broad range of situations while keeping actual conversation relatively sparse.

No implementation or publication changes have been made.

</details>

編集注　[実装した場面の一覧](../game-effects.md#対局者の台詞)では、ドラポンのほか、赤五だけがドラのポン、手出しとツモ切りのドラ切りなどを分けた。原文の例は調査時の候補で、実際のセリフは人物ごとに異なる。

---

[← 前章](071-hand-actions.md)　·　[会話の目次](README.md)　·　[次章 →](073-notation.md)
