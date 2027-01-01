"""Regenerate the bundled score lettering from local Google Fonts files."""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
import subprocess

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[1] / 'src/art/ink'

# PostScript suffix, original file, weight, SHA-256 of the upstream TTF.
FACES = {
    'ja': ('JA', 'KaiseiTokumin-ExtraBold.ttf', 800,
           'bf44bb3e23cc703bfb19111833f78e651998d0a2b1863eff9e88cecb38a8bc53'),
    'en': ('EN', 'Barlow-Black.ttf', 900,
           'fc4f74e8475b181003f7597450c62d630622b417e367a6842972b286c49f9440'),
    'zh-Hans': ('SC', 'NotoSerifSC[wght].ttf', 900,
                '050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9'),
    'zh-Hant': ('TC', 'NotoSerifTC[wght].ttf', 900,
                '0077e18f57c6908f4a000969880940bdb0dad057c0e8d98b49dc364c3d1b09c6'),
    'ko': ('KR', 'NotoSerifKR[wght].ttf', 900,
           '11f8d5de6f1b79195efba3828aaa2ec95c1178f5ae976fb23c8d53250a9938f3'),
    'digits': ('Digits', 'SourceSans3[wght].ttf', 750,
               '042fe2cc0b933e328410d7acbd0aa6a1873dca5aef81875f4bc214b08825c7b9'),
}


def write_face(font, tag, text, filename=None):
    suffix, _, weight, _ = FACES[tag]
    options = subset.Options()
    options.recalc_average_width = True
    options.ignore_missing_unicodes = False
    options.drop_tables.append('STAT')
    # Keep the authors, copyright, trademark and OFL. Give these modified
    # faces their own names, including the digits with a reserved source name.
    options.name_IDs = [0, 5, 7, 8, 9, 10, 11, 12, 13, 14]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(text=text)
    subsetter.subset(font)
    family = 'Mahjong Ink ' + suffix
    postscript = 'MahjongInk-' + suffix
    for key, value in {1: family, 2: 'Regular', 3: postscript, 4: family, 6: postscript}.items():
        font['name'].setName(value, key, 3, 1, 0x409)
    font.flavor = 'woff'
    path = OUTPUT / ((filename or tag) + '.woff')
    font.save(path)
    with TTFont(path) as saved:
        if 'fvar' in saved or saved['OS/2'].usWeightClass != weight:
            raise ValueError(f'{path}: expected static weight {weight}')
        if set(saved.getBestCmap()) != set(map(ord, text)):
            raise ValueError(f'{path}: unexpected character coverage')
        print(path.name, postscript, len(saved.getBestCmap()), 'characters', path.stat().st_size, 'bytes')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sources', type=Path)
    args = parser.parse_args()
    corpus = json.loads(subprocess.check_output(['node', HERE / 'corpus.mjs']))
    OUTPUT.mkdir(exist_ok=True)
    for tag, (_, filename, weight, digest) in FACES.items():
        path = args.sources / filename
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f'{path}: unexpected SHA-256')
        with TTFont(path, recalcTimestamp=False) as font:
            if 'fvar' in font:
                instantiateVariableFont(font, {'wght': weight}, inplace=True)
                # Compile the static layout tables before subsetting to match
                # the positioning in the original fixed-weight trials.
                instance = BytesIO()
                font.save(instance)
                font = TTFont(instance, recalcTimestamp=False)
            write_face(font, tag, corpus[tag])
            if tag == 'zh-Hant':
                # Japanese needs just this one TC character for 断么九.
                write_face(font, tag, '么', 'yao')


if __name__ == '__main__':
    main()
