# Music in Base Mahjong

## Title, last hand, riichi and results

These excerpts are from recordings by **PeriTune / むつき醒 (Sei Mutsuki)**. All were published before March 2026 and are used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [artist’s licensing notice](https://peritune.com/blog/2026/03/01/terms-update/). Both games use the same scene recordings. The edits include excerpting, fades, level changes, sequencing and conversion to 32 kHz stereo MP3.

| Source recording | Use |
| --- | --- |
| [Shizima3 (Piano Solo)](https://peritune.com/blog/2018/06/17/shizima3/) | The first 16 bars of the piano loop play on the title screen. Short piano phrases mark an opponent’s win, a draw and the end of a match. |
| [Amenoshita3](https://peritune.com/blog/2020/08/13/amenoshita3/) | The first accepted riichi loops bars 1–16 (0.43–30.43 s). A second accepted riichi switches to bars 17–32 (30.43–60.43 s) at the same beat within the phrase. Both passages are at the original 128 BPM. |
| [Oboro2](https://peritune.com/blog/2019/04/10/oboro2/) | The last scheduled hand uses the first 16 bars of the 85 BPM loop. Playback starts at the koto pickup at 20.58 s. A separate excerpt at 59.20 s marks a local win. |
| [Win2 from Win & Lose 1–3](https://peritune.com/blog/2016/11/12/winlose1-3/) | The orchestral fanfare marks first place. Its cadence marks a local mangan or higher. |

The title recording is in `public/audio/scenes/title-v1.mp3` at 80 kb/s. The three in-game loops and five short phrases are in `public/audio/scenes/suite-v2.mp3` at 96 kb/s. This arrangement lets the browser prepare every in-game musical cue before the first draw. The shorter limit-win cue uses part of the same first-place fanfare.

## Oboro

Music by PeriTune / むつき醒 (Sei Mutsuki), published April 8, 2019. The game uses the composer’s 2:21 loop of this shakuhachi, koto and piano arrangement. `public/audio/music/table.mp3` is the original `PerituneMaterial_Oboro_loop.mp3` from the artist’s free loop download, renamed without altering the audio. The game lowers its playback level to leave room for the players’ voices. [Track and loop download](https://peritune.com/blog/2019/04/08/oboro/)

The recording is licensed under Creative Commons Attribution 4.0 International. PeriTune confirms that this license continues to apply to works released through February 2026. Retain the creator credit, source and license links, and indicate changes if you adapt the work. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [PeriTune’s licensing notice](https://peritune.com/blog/2026/03/01/terms-update/)

## Shizima and Sakuya3

Tsukikage also offers [Shizima](https://peritune.com/blog/2017/08/28/shizima/) and [Sakuya3](https://peritune.com/blog/2016/10/18/sakuya3/) by **PeriTune / むつき醒 (Sei Mutsuki)**. The full loop files are the original MP3 recordings from the linked downloads, renamed `public/audio/tsukikage/shizima.mp3` and `public/audio/tsukikage/sakuya3.mp3`. The short previews are excerpts with fades and MP3 re-encoding. Both works predate March 2026 and are used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [artist’s licensing notice](https://peritune.com/blog/2026/03/01/terms-update/).

## Airport Lounge

Music and recording by Kevin MacLeod (incompetech.com), ISRC USUAN1100806. The game uses the complete track, re-encoded as a 112 kb/s stereo MP3 and played at reduced volume. [Artist’s track page and attribution](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100806) · [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

## Table music previews

The settings panel uses the first eight seconds of PeriTune’s Oboro and Kevin MacLeod’s Airport Lounge, credited above. The excerpts in `public/audio/base/table-preview.mp3` and `public/audio/base/lounge-preview.mp3` include a 450 ms fade-out and were converted to 32 kHz stereo MP3 at 96 kb/s. Tsukikage shares the Oboro excerpt and includes two more eight-second samples in `public/audio/tsukikage/*-preview.mp3`. These edits apply only to the previews.

## Playback

With audible BGM enabled, a new or resumed game waits for the selected recording. Playback uses a local blob and can loop offline. The browser can retain complete recordings between visits. Menus pause playback and results stop the table music. With scene music enabled, the title begins after a user gesture. The optional in-game cues are prepared alongside the selected recording. If they are unavailable, the selected track remains available for table play.
