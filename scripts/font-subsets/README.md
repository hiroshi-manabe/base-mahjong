# Regenerating the Mahjong Ink fonts

Run this offline when the built-in call or scoring labels need more characters. The game, Vite build and CI use the checked-in WOFFs in [src/art/ink](../../src/art/ink).

1. Download the six original TTFs from [Google Fonts at revision d50d12f](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl). Put them together in a directory outside the repository, retaining the filenames below. [build.py](build.py) checks each upstream SHA-256 before preparing static instances in memory.

   | Directory under `ofl/` | Filename | Weight | Output |
   | --- | --- | --- | --- |
   | `kaiseitokumin` | `KaiseiTokumin-ExtraBold.ttf` | 800, static | `ja.woff` |
   | `barlow` | `Barlow-Black.ttf` | 900, static | `en.woff` |
   | `notoserifsc` | `NotoSerifSC[wght].ttf` | `wght=900` | `zh-Hans.woff` |
   | `notoseriftc` | `NotoSerifTC[wght].ttf` | `wght=900` | `zh-Hant.woff`, `yao.woff` |
   | `notoserifkr` | `NotoSerifKR[wght].ttf` | `wght=900` | `ko.woff` |
   | `sourcesans3` | `SourceSans3[wght].ttf` | `wght=750` | `digits.woff` |

2. Use Node.js and Python 3 with FontTools 4.61.1. From the repository root, run the following commands with the path to your local TTF directory.

   ```sh
   python3 -m pip install fonttools==4.61.1
   python3 scripts/font-subsets/build.py /path/to/fonts
   git diff --stat -- src/art/ink
   ```

[corpus.mjs](corpus.mjs) collects the common, table, result and yaku labels for each language, plus characters used when composing round titles and score displays. Only `digits.woff` provides ASCII numerals. Japanese uses the single TC glyph in `yao.woff` for 么 (U+4E48) in 断么九, 混全帯么九 and 純全帯么九. The same glyph remains in the full Traditional Chinese subset.

The generator checks character coverage and weight after writing each file. It renames the subsets and keeps the copyright and license records. See [third-party notices](../../third_party/notices.md#display-typeface) for the original font credits and licenses.
