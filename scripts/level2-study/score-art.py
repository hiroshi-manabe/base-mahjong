"""Regenerate the two studies' transparent score wordmarks with python3 + fontTools.

Font subsets and OFL notices are listed in third_party/notices.md. The SVGs
only contain outlines. Each game's score-art.json maps labels to the SVGs.
"""

import json
import math
import re
from pathlib import Path
from xml.sax.saxutils import escape

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.teePen import TeePen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[2]
FONTS = [
    TTFont(ROOT / name)
    for name in ("src/art/kaisei-kana.woff", "scripts/level2-study/fonts/tsukikage-ink.woff",
                 "scripts/level2-study/fonts/ma-shan-zheng.woff")
]
# Yuji Boku's 1 has a diagonal stem and flat top like its 7. Give a single
# dora a vertical brushstroke with a base, also used in counts 10 through 19.
ONE = ("M84 487 Q50 496 63 530 Q201 595 280 653 Q349 677 366 618 "
       "Q347 435 344 79 Q548 100 551 30 Q548 -2 478 0 Q265 15 71 -8 "
       "Q30 -5 41 35 Q67 68 232 71 L241 536 Q137 492 84 487 Z")


def labels():
    # Match the names used by the engine, plus the combined double-wind cues.
    source = (ROOT / "src/yaku-voice.js").read_text(encoding="utf-8")
    records = re.findall(r"'([^']+)': \[\d+, \d+, '([a-z0-9-]+)'\]", source)
    if not records:
        raise ValueError("No yaku recordings found")
    for text, slug in records:
        section = "dora" if re.search(r"ドラ \d+$", text) else "yaku"
        yield section, text, slug
    for name, slug in (("和了", "win"), ("満貫", "mangan"), ("跳満", "haneman"),
                       ("倍満", "baiman"), ("三倍満", "sanbaiman"),
                       ("数え役満", "kazoe-yakuman"), ("役満", "yakuman")):
        yield "limits", name, slug
    for count, numeral in enumerate("二三四五六七八九", 2):
        yield "limits", numeral + "倍役満", f"yakuman-{count}"


def outlines(text, slant):
    path = SVGPathPen(None, ntos=lambda n: str(round(n)))
    bounds = BoundsPen(None)
    pen = TeePen(path, bounds)
    x = 0
    for char in text:
        if char == " ":
            x += 130
            continue
        if char == "1":
            parse_path(ONE, TransformPen(pen, (1.2, 0, slant * 1.2, -1.2, x, 50)))
            x += 755
            continue
        for font in FONTS:
            glyph = font.getBestCmap().get(ord(char))
            if glyph:
                break
        else:
            raise ValueError(f"Missing character {char}")
        # Keep the baseline and sidebearings of the brush script. Its Latin
        # numbers have a much lower cap height, so bring them up to kana size.
        scale = (1200 if char.isdigit() else 1000) / font["head"].unitsPerEm
        face = font.getGlyphSet()[glyph]
        matrix = (scale, 0, slant * scale, -scale, x, 50 if char.isdigit() else 0)
        face.draw(TransformPen(pen, matrix))
        x += face.width * scale
    return path.getCommands(), bounds.bounds


def wordmark(game, text, limit):
    arcade = game == "voltage"
    ink, (x0, y0, x1, y1) = outlines(text, .18 if arcade else 0)
    if arcade:
        colors = [(0, "#fff8b5"), (.26, "#fffad3"), (.48, "#ffdc43"),
                  (.5, "#ffad1e"), (.8, "#ffe449"), (1, "#fff69a")]
        layers = [("#3ee6ff", 143, 36), ("#0a1854", 125, 36),
                  ("#09133d", 112, 0), ("#ae3320", 54, 24),
                  ("#fff4ad", 35, -3), ("url(#light)", 20, 0)]
    else:
        colors = ([(0, "#fff9db"), (.55, "#ffebb0"), (1, "#e6bd70")] if limit else
                  [(0, "#ffffff"), (.45, "#f9fffa"), (1, "#a4eddf")])
        layers = [("#061a27", 87, 15), ("#0f3746", 78, 0),
                  ("#377876", 24, 6), ("url(#light)", 10, 0)]
    # Allow for rounded joins and the vertical offset of the deepest bevel.
    padding = max(width for _, width, _ in layers) // 2 + 12
    left, top = math.floor(x0) - padding, math.floor(y0) - padding
    width = math.ceil(x1) + padding - left
    height = math.ceil(y1) + padding - top + max(dy for _, _, dy in layers)
    stops = "".join(f'<stop offset="{t}" stop-color="{c}"/>' for t, c in colors)
    strokes = "\n".join(
        f'  <use href="#ink" y="{dy}" fill="{color}" stroke="{color}" stroke-width="{size}"/>'
        for color, size, dy in layers)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="{left} {top} {width} {height}" width="{width / 8}" height="{height / 8}" stroke-linejoin="round">
  <title>{escape(text)}</title>
  <defs>
    <linearGradient id="light" x2="0" y2="1">{stops}</linearGradient>
    <path id="ink" d="{ink}"/>
  </defs>
{strokes}
</svg>
"""


def generate(game):
    output = ROOT / "tests/games" / game / "score-art"
    output.mkdir(exist_ok=True)
    result = {"layout": "panel" if game == "slate" else "header", "yaku": {}, "dora": {}, "limits": {}}
    for section, text, slug in labels():
        image = output / f"{slug}.svg"
        image.write_text(wordmark(game, text, section == "limits"), encoding="utf-8")
        relative = "./score-art/" + image.name
        if section == "dora":
            name, count = text.split()
            result[section].setdefault(name, {})[count] = relative
        else:
            result[section][text] = relative
    partial = output.parent / "score-art.json"
    partial.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    for game in ("slate", "voltage"):
        generate(game)
