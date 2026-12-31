# Table audio

**Voice synthesis · VOICEVOX Nemo**

The Japanese voice recordings in `public/audio/` were synthesized for this game using VOICEVOX Nemo Engine 0.26.0. Base assigns one of four voices to each character for チー, ポン, カン, リーチ, ロン, ツモ, テンパイ and ノーテン. A fifth voice reads the winning hand's yaku and dora. [VOICEVOX Nemo](https://voicevox.hiroshiba.jp/nemo/) · [Engine release](https://github.com/VOICEVOX/voicevox_nemo_engine/releases/tag/0.26.0)

| File | Voice library | Voice provider |
| --- | --- | --- |
| `calls/female-1.mp3` | 女声1 | 亜咲比 凛 |
| `calls/male-1.mp3` | 男声1 | レナード・ジン |
| `calls/female-2.mp3` | 女声2 | 透川ナナ |
| `calls/male-2.mp3` | 男声2 | かちょゴリラ |
| `yaku-ja.mp3` and individual `yaku/*.mp3` clips | 女声3 | ゆう |

Each file in `calls/` contains the eight declarations in the order above, one per second. The [Base game definition](https://github.com/hiroshi-manabe/base-mahjong/blob/main/src/games/base/game.json) assigns these recordings to the eighteen opponents and the personal avatar. The shared narrator supplies the North extraction cue as well.

## Tsukikage

The files in `public/audio/tsukikage/voice/` are original Japanese speech synthesized with **VOICEVOX Nemo**. The nine underlying [voice libraries and their providers](https://voicevox.hiroshiba.jp/nemo/) appear below. The [rendering script](https://github.com/hiroshi-manabe/base-mahjong/blob/bcadce022dcb55505a225c4eaacd5ab6c4c0a530/scripts/render-tsukikage-voice.mjs) sets pace, pitch, expression and resampling for the sixteen guests and the player’s dedicated avatar. These are synthetic performances. The providers recorded the voice libraries and did not play the game characters.

| Library | Provider | Character files |
| --- | --- | --- |
| 女声1 | 亜咲比 凛 | fox |
| 女声2 | 透川ナナ | crane |
| 女声3 | ゆう | kingfisher |
| 女声4 | ぬっぴぃ | ayano, snow |
| 女声5 | たけだまり | calico |
| 女声6 | 藤田昌代 | rabbit, kotone |
| 男声1 | レナード・ジン | traveler, stag, otter |
| 男声2 | かちょゴリラ | owl, wolf, wayfarer |
| 男声3 | 待ち人 | tanuki, bear, raven |

Each `<id>.mp3` starts with the eight calls in the order above. The player-only 旅の客 recording (`wayfarer.mp3`) ends there. Use `node scripts/render-tsukikage-voice.mjs --avatars-only` to regenerate it separately. For each of the sixteen guests, a greeting follows at 8 s and `<id>-dialogue.mp3` contains 30 phrases. The [cue sheet](https://github.com/hiroshi-manabe/base-mahjong/blob/bcadce022dcb55505a225c4eaacd5ab6c4c0a530/src/games/tsukikage/cues.json) indexes these by event, speaker and line. Both games use the same narrator for scoring.

## Spoken forms and license

The recordings follow the preferred readings and Tokyo-style pitch patterns in [Riichi Voice Lexicon](https://github.com/hiroshi-manabe/riichi-voice-lexicon/tree/8614683), including テꜜンパイ in the draw declarations. Dragons and individual winds use their tile names. When a wind scores as both round and seat wind, the announcer reads the double-wind cue once. The cue boundaries and accented kana are in [yaku-voice.js](https://github.com/hiroshi-manabe/base-mahjong/blob/bcadce022dcb55505a225c4eaacd5ab6c4c0a530/src/yaku-voice.js).

Use and redistribution of the voice clips are subject to the VOICEVOX Nemo terms. Credit **VOICEVOX Nemo** when using them, follow the voice library terms, and require anyone you authorize to use the clips to follow those terms and pass the same obligations on. [VOICEVOX Nemo terms](https://voicevox.hiroshiba.jp/nemo/term/)

## Mahjong tiles

The discards and draws in `src/audio/table-tiles.wav` use a recording of mahjong tiles landing on corkboard by **Detective_Lemons**. Four contacts were isolated, equalized and packed into one mono WAV. Three alternate on discards. Each combines the initial crack with a lower-pitched contact and a short table thump. A quieter fourth contact accompanies draws and the deal. [Original recording](https://freesound.org/people/Detective_Lemons/sounds/785585/) · [CC0 1.0 dedication](https://creativecommons.org/publicdomain/zero/1.0/)

The dedicated dora discard in `src/audio/dora-discard.wav` is mix B from the listening comparison. It combines the same [Detective_Lemons recording](https://freesound.org/people/Detective_Lemons/sounds/785585/) with a single domino strike from [Domino pieces 2 by Macif](https://freesound.org/people/Macif/sounds/329100/). Both sources are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The mix uses the domino contact around 1.505 s and mahjong contacts around 0.917 and 1.846 s, trimmed, filtered, resampled and mixed into a 200 ms mono clip at 48 kHz.

The game synthesizes the meld and riichi-stick impacts, menu notes, and the brushed two-note riichi cue with Web Audio.
