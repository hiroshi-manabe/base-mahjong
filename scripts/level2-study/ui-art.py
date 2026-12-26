"""Build the graphical UI fixtures with Pillow and fontTools (offline only).

Usage: python3 scripts/level2-study/ui-art.py [directory-containing-OTFs]
The input fonts and licenses are listed in third_party/notices.md.
The finished masks and labels are independent of the user's installed fonts.
"""
import json
from pathlib import Path
import re
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[2]
GAMES = ROOT / 'tests/games'
FONTS = {'slate': 'SourceHanSerifJP-Bold.otf', 'voltage': 'SourceHanSansJP-Heavy.otf'}
CELL = 64
COLUMNS = 30


def repertoire():
    # The atlas covers UI labels, not the story and dialogue of every game.
    chars = set(chr(cp) for cp in range(33, 127))
    for start, end in [('ぁ', 'ん'), ('ァ', 'ヶ'), ('０', '９')]:
        chars.update(chr(cp) for cp in range(ord(start), ord(end) + 1))
    chars.update('＋－％±−–—●◯○×▲▼↑↓←→↔⇒／・！？［］【】、。：「」『』〜～ー々※…①②③④')
    # The shared switcher names every installed game on each title screen.
    for folder in (ROOT / 'src/games', GAMES):
        for config in folder.glob('*/game.json'):
            entry = json.loads(config.read_text(encoding='utf-8'))
            chars.update(c for c in entry.get('label', entry['title']) if not c.isspace())
    sources = [ROOT / 'index.html']
    for folder in [ROOT / 'src', *(GAMES / game for game in FONTS)]:
        for source in folder.rglob('*'):
            if source.suffix in {'.js', '.css', '.json'} and not (
                    {'ui', 'base', 'tsukikage'} & set(source.relative_to(folder).parts)):
                sources.append(source)
    for source in sources:
        chars.update(c for c in source.read_text(encoding='utf-8') if ord(c) > 126 and not c.isspace())
    return ''.join(sorted(chars))


def glyph(font, char):
    # The same baseline for every tile counter avoids vertical shifts during
    # score changes. Allocate common half-width characters a 0.6 em advance.
    size = CELL * 3
    ink = Image.new('L', (size * 2, size * 2))
    draw = ImageDraw.Draw(ink)
    if char == '▾':
        draw.polygon([(size + x*size/100, size + y*size/100)
                      for x, y in ((-26, -12), (26, -12), (0, 17))], fill=255)
    elif char == 'ꜜ':
        draw.line([(size, size*.60), (size, size*.91)], fill=255, width=size//14)
        draw.polygon([(size*.8, size*.8), (size*1.2, size*.8), (size, size)], fill=255)
    else:
        draw.text((size, 1.37*size), char, font=font, anchor='ms', fill=255)
    x1, y1, x2, y2 = ink.getbbox()
    # Only centre narrow characters horizontally. CJK punctuation, including
    # full-width brackets and stops, keeps its original sidebearings.
    narrow = char.isascii()
    cx = (x1 + x2) / 2 if narrow else size
    scale_x = min(1, (.27 if narrow else .465) * size / max(x2 - cx, cx - x1))
    scale_y = min(1, .93*size / (y2 - y1))
    cy = max(y2 - .465*size/scale_y, min(size, y1 + .465*size/scale_y))
    area = (cx - size/2/scale_x, cy - size/2/scale_y,
            cx + size/2/scale_x, cy + size/2/scale_y)
    return ink.resize((CELL, CELL), resample=Image.Resampling.BOX, box=area)


def sprites(folder, path, chars):
    font = ImageFont.truetype(str(path), 3*CELL)
    available = TTFont(path).getBestCmap()
    rows = (len(chars) + COLUMNS - 1) // COLUMNS
    atlas = Image.new('L', (COLUMNS * CELL, rows * CELL))
    for i, char in enumerate(chars):
        if ord(char) not in available and char not in '▾ꜜ':
            raise ValueError('Missing UI glyph: ' + char)
        mask = glyph(font, char)
        x, y = i % COLUMNS, i // COLUMNS
        atlas.paste(mask, (x * CELL, y * CELL))
    output = Image.new('RGBA', atlas.size, 'black')
    output.putalpha(atlas)
    output.save(folder / 'sprites.webp', lossless=True, method=6)
    fields = dict(image='./ui/sprites.webp', columns=COLUMNS, characters=chars,
                  widths={',': .36, '.': .33, ':': .36, ';': .36, '|': .31})
    (folder / 'sprites.json').write_text(json.dumps(fields, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{folder.parent.name}: {len(chars)} glyphs on {output.size}')


def outline(font, text, cx, baseline, em, track=0, slant=0):
    # Centred wordmark, with optical tracking independent of the UI type size.
    scale = em / font['head'].unitsPerEm
    glyphs = font.getGlyphSet()
    cmap = font.getBestCmap()
    letters = [glyphs[cmap[ord(c)]] for c in text]
    width = sum(g.width for g in letters)*scale + (len(text)-1)*track
    x = cx - width/2 - slant*em*.35
    pen = SVGPathPen(None, ntos=lambda v: str(round(v*10) / 10).removesuffix('.0'))
    for shape in letters:
        shape.draw(TransformPen(pen, (scale, 0, slant*scale, -scale, x, baseline)))
        x += scale*shape.width + track
    return pen.getCommands()


def voltage_title(font):
    # Update the existing drawing in place. The title and both menu sizes
    # share the same paths, so the file remains a single standalone image.
    title = GAMES / 'voltage/title.svg'
    source = title.read_text(encoding='utf-8')
    for key, args in {
        'title': ('雷閃麻雀', 0, 0, 139, 4),
        'latin': ('VOLTAGE', 1, 54, 30, 9),
        'choose': ('フリー対局', 168, 51, 32, 1.6, .13),
        'resume': ('つづきから', 168, 52, 29, 1.6, .13),
        'quick': ('すぐ打つ・一局戦', 168, 52, 25, .6, .10),
        'caption': ('四人打ちリーチ麻雀', 942, 496, 18, 7),
    }.items():
        match = rf'(<path [^>]*id="{key}"[^>]* d=")[^"]*'
        source, count = re.subn(match, lambda m: m[1]+outline(font, *args), source)
        if count != 1:
            raise ValueError(f'Missing or repeated title layer: {key}')
    title.write_text(source, encoding='utf-8')


def label(font, game, text, logo=False):
    # Jewel-coloured split enamel and a fine gold edge for Slate.
    # A cut-metal highlight and a hard magenta drop edge for Voltage.
    arcade = game == 'voltage'
    if logo:
        stops = [(0, '#10334b'), (.5, '#114e60'), (.52, '#126978'), (1, '#0a3a47')]
        layers = [('#a57942', 54, 18), ('#fff4cf', 55, 0), ('url(#enamel)', 6, 0)]
    elif arcade:
        stops = [(0, '#ffffff'), (.47, '#fbffdd'), (.48, '#ffcf26'), (1, '#ffffa0')]
        layers = [('#ff296a', 82, 41), ('#0e1945', 74, 5), ('url(#enamel)', 0, 0)]
    else:
        stops = [(0, '#f4ffff'), (.62, '#ffffff'), (1, '#a3ebd9')]
        layers = [('#06463e', 84, 13), ('url(#enamel)', 12, 0)]
    width = len(text)*1120
    ink = outline(font, text, width/2, 920, 960, 92, .13 if arcade else 0)
    colors = ''.join(f'<stop offset="{t}" stop-color="{c}"/>' for t, c in stops)
    paint = '\n'.join(
        f'  <use href="#ink" y="{y}" fill="{c}" stroke="{c}" stroke-width="{w}"/>'
        for c, w, y in layers)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 1120" width="{width//10}" height="112" stroke-linejoin="round">
  <title>{text}</title>
  <defs>
    <linearGradient id="enamel" x2="0" y2="1">{colors}</linearGradient>
    <path id="ink" d="{ink}"/>
  </defs>
{paint}
</svg>
'''


def main():
    fonts = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / 'Library/Fonts'
    chars = repertoire()
    for game, name in FONTS.items():
        folder = GAMES / game / 'ui'
        folder.mkdir(exist_ok=True)
        sprites(folder, fonts / name, chars)
        font = TTFont(fonts / name)
        words = {'free': 'フリー対局', 'start': '対局開始', 'resume': 'つづきから'}
        if game == 'slate':
            words['title'] = '碧岸麻雀'
        else:
            voltage_title(font)
        for key, text in words.items():
            (folder / (key+'.svg')).write_text(label(font, game, text, key=='title'), encoding='utf-8')


if __name__ == '__main__':
    main()
