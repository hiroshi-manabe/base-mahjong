# Third-party software notices

## Display typeface

All font subsets below are distributed under the SIL Open Font License, Version 1.1. The Mahjong Ink files in `src/art/ink/` are renamed WOFF subsets for calls and scoring, made from [this Google Fonts revision](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl).

| File | Original typeface | Copyright and bundled license |
| --- | --- | --- |
| `ja.woff` | [Kaisei Tokumin ExtraBold](https://github.com/google/fonts/tree/main/ofl/kaiseitokumin) 5.003 | [2020 The Kaisei Project Authors](Kaisei-OFL.txt) |
| `en.woff` | [Barlow Black](https://github.com/google/fonts/tree/main/ofl/barlow) 1.408 | [2017 The Barlow Project Authors](Barlow-OFL.txt) |
| `zh-Hans.woff`, `zh-Hant.woff`, `ko.woff` | Noto Serif [SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc), [TC](https://github.com/google/fonts/tree/main/ofl/notoseriftc) and [KR](https://github.com/google/fonts/tree/main/ofl/notoserifkr) Black 2.003, weight 900 | [2012 Google Inc.](NotoSerif-OFL.txt) and © 2017–2024 Adobe |
| `digits.woff` | [Source Sans 3](https://github.com/google/fonts/tree/main/ofl/sourcesans3) 3.052, weight 750 | [2010–2020 Adobe](SourceSans3-OFL.txt) and © 2023 Adobe |

The Japanese spelling of 断么九 uses a separate subset of Noto Serif TC Black in `yao.woff` for 么 (U+4E48), which Kaisei Tokumin lacks.

The Noto Serif and Source Sans 3 entries include the notices from both the Google Fonts license files and the original font metadata. Noto is a trademark of Google Inc. Adobe reserves the font name “Source”. The numeric subset is named Mahjong Ink Digits.

The controls also use [Yuji Syuku](https://github.com/google/fonts/tree/main/ofl/yujisyuku) in `public/fonts/tsukikage-display.woff` and [Kaisei Tokumin ExtraBold](https://github.com/Font-Kai/Kaisei) in `src/art/kaisei-kana.woff`. The single-glyph subset `public/fonts/tsukikage-pon.woff` contains 碰 (U+78B0) from [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng). [Copyright 2018 The Ma Shan Zheng Project Authors](Ma-Shan-Zheng-OFL.txt).

The offline generator for the Slate and Voltage score illustrations combines the Kaisei katakana with two subsets in `scripts/level2-study/fonts/`. It uses [Yuji Boku](https://github.com/google/fonts/tree/main/ofl/yujiboku) in `tsukikage-ink.woff` and takes 么 (U+4E48) from `ma-shan-zheng.woff`. The resulting SVGs contain outlines only. Yuji Syuku and Yuji Boku are by Yuji Kataoka of the [Yuji project](https://github.com/Kinutafontfactory/Yuji). [Copyright 2021 The Yuji Project Authors](Yuji-OFL.txt).

## Framework samples

The optional Slate sample uses [Source Han Serif JP](https://github.com/adobe-fonts/source-han-serif) 1.000 Bold for its graphical labels and glyph sheet and Medium for the subset font Slate Reading. The optional Voltage sample uses [Source Han Sans JP](https://github.com/adobe-fonts/source-han-sans) 1.004 Heavy for its title, labels and glyph sheet and Medium for the subset font Voltage Reading. Copyright © 2017 (Serif) and © 2014, 2015 (Sans) Adobe Systems Incorporated. Both families are licensed under the [SIL Open Font License, Version 1.1](SourceHan-OFL.txt). The reserved font name is Source.

## Riichi rules engine and computer opponents

This game includes @kobalab/majiang-core 1.4.1 and @kobalab/majiang-ai 1.3.0 by Satoshi Kobayashi. Both packages carry the following license. [majiang-core](https://github.com/kobalab/majiang-core) · [majiang-ai](https://github.com/kobalab/majiang-ai)

```text
MIT License

Copyright (c) 2021 Satoshi Kobayashi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Offline CPU training

The Strong setting includes small models trained for Base Mahjong on decisions from simulated matches with [haor/Mortal-S42, S42.8k](https://huggingface.co/haor/Mortal-S42/tree/524981f21a929e3c3b269f65af79b84163bd02ca). The [model card](https://huggingface.co/haor/Mortal-S42#license) identifies the external weights as Apache-2.0 and the external [Mortal](https://github.com/Equim-chan/Mortal) runtime as AGPL-3.0-or-later. Neither the external weights nor the runtime are bundled with Base Mahjong.

## Interface icons

The interface includes SVG icons from lucide-static 0.468.0. [Lucide](https://github.com/lucide-icons/lucide/tree/0.468.0)

```text
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

The original Feather portions carry the MIT license. [Feather Icons](https://github.com/feathericons/feather)

```text
MIT License

Copyright (c) 2013-2023 Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Build runtime

The production build includes Vite 8.4.2's browser module preload helper. [Vite](https://github.com/vitejs/vite)

```text
MIT License

Copyright (c) 2019-present, VoidZero Inc. and Vite contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The worker bundle also uses CommonJS interoperability helpers emitted by Rolldown 1.4.0. [Rolldown](https://github.com/rolldown/rolldown/tree/v1.4.0) · [Upstream notices](https://github.com/rolldown/rolldown/blob/v1.4.0/THIRD-PARTY-LICENSE)

```text
MIT License

Copyright (c) 2024-present VoidZero Inc. & Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

```text
MIT License

Copyright (c) 2020 Evan Wallace

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
