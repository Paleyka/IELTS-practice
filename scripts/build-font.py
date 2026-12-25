"""Собирает заголовочный шрифт Cutout: Golos Text Black, «вырезанный ножницами».

pip install fonttools brotli shapely
python3 scripts/build-font.py <папка с golos-text-*-wght-normal.woff2>
"""
import random
import sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from shapely import affinity
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

SRC = sys.argv[1]
OUT = 'assets/fonts/cutout.woff2'
SOLID = set('ADOPQR0АОРЯЮ')  # как в аппликации, без внутренних просветов
PUNCT = set('.,!?&-–—:;\'’()/«»"+%№… 0123456789')


def flatten(ops):
    contours, cur = [], []
    for op, a in ops:
        if op == 'moveTo':
            cur = [a[0]]
        elif op == 'lineTo':
            cur.append(a[0])
        elif op == 'qCurveTo':
            pts = list(a)
            if pts[-1] is None:
                pts = pts[:-1]
                start = ((pts[-1][0] + pts[0][0]) / 2, (pts[-1][1] + pts[0][1]) / 2)
                cur, pts = [start], pts + [start]
            for i, ctrl in enumerate(pts[:-1]):
                end = pts[-1] if i == len(pts) - 2 else ((ctrl[0] + pts[i + 1][0]) / 2, (ctrl[1] + pts[i + 1][1]) / 2)
                p0 = cur[-1]
                for t in (k / 8 for k in range(1, 9)):
                    cur.append(tuple((1 - t) ** 2 * p0[j] + 2 * t * (1 - t) * ctrl[j] + t * t * end[j] for j in (0, 1)))
        elif op in ('closePath', 'endPath') and len(cur) > 2:
            contours.append(Polygon(cur))
            cur = []
    return contours


def cut(contours, char, rng, upm):
    k = upm / 1000
    biggest = max(contours, key=lambda c: c.area)
    ccw = biggest.exterior.is_ccw
    body = unary_union([c.buffer(0) for c in contours if c.exterior.is_ccw == ccw]).buffer(10 * k, join_style=2)
    holes = [c.buffer(0) for c in contours if c.exterior.is_ccw != ccw]
    fine = char in PUNCT
    parts = list(body.geoms) if body.geom_type == 'MultiPolygon' else [body]
    cx, cy = body.centroid.x, body.centroid.y
    turn, sx, sy = (0, 1, 1) if fine else (rng.uniform(-2.6, 2.6), rng.uniform(.84, .92), rng.uniform(.96, 1.1))

    def rough(poly, tolerance, jitter):
        pts = list(orient(Polygon(poly.exterior).simplify(tolerance * k)).exterior.coords)[:-1]
        return Polygon([(x + rng.uniform(-jitter, jitter) * k, y + rng.uniform(-jitter, jitter) * k) for x, y in pts]).buffer(0)

    shape = unary_union([rough(p, 12 if fine else 30, 5 if fine else 15) for p in parts])
    if char not in SOLID:
        for hole in holes:
            shape = shape.difference(rough(affinity.scale(hole, .72, .72), 10, 6))
    shape = affinity.scale(affinity.rotate(shape, turn, origin=(cx, cy)), sx, sy, origin=(cx, 0))
    if char == 'I':  # точка над I, как в образце
        x0, y0, x1, y1 = shape.bounds
        gap = Polygon([(x0 - 50, y1 * .74), (x1 + 50, y1 * .78), (x1 + 50, y1 * .85), (x0 - 50, y1 * .82)])
        shape = shape.difference(gap)
    return shape


rng = random.Random(7)
glyphs, metrics, cmap = {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (500, 0)}, {}
for subset in ('latin', 'cyrillic'):
    font = instantiateVariableFont(TTFont(f'{SRC}/golos-text-{subset}-wght-normal.woff2'), {'wght': 800})
    upm, table, source = font['head'].unitsPerEm, font.getBestCmap(), font.getGlyphSet()
    for code in sorted(table):
        char = chr(code)
        upper = char.upper()
        letter = char.isalpha() and len(upper) == 1 and (code < 128 or 0x400 <= code <= 0x451)
        if code in cmap or not (letter or char in PUNCT) or ord(upper) not in table:
            continue
        # Строчные коды — второй вариант той же заглавной, чтобы повторы букв отличались.
        name, original = f'u{code:04X}', table[ord(upper)]
        pen = DecomposingRecordingPen(source)
        source[original].draw(pen)
        contours = flatten(pen.value)
        out = TTGlyphPen(None)
        if contours:
            shape = cut(contours, upper, rng, upm)
            for poly in (shape.geoms if hasattr(shape, 'geoms') else [shape]):
                poly = orient(poly, -1)
                for ring in (poly.exterior, *poly.interiors):
                    pts = [(round(x), round(y)) for x, y in ring.coords[:-1]]
                    out.moveTo(pts[0])
                    for p in pts[1:]:
                        out.lineTo(p)
                    out.closePath()
        glyphs[name] = out.glyph()
        metrics[name] = (round(source[original].width * (1 if char in PUNCT else .94)), 0)
        cmap[code] = name

fb = FontBuilder(upm, isTTF=True)
fb.setupGlyphOrder(list(glyphs))
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n: (w, glyphs[n].xMin if glyphs[n].numberOfContours else 0) for n, (w, _) in metrics.items()})
fb.setupHorizontalHeader(ascent=round(upm * .95), descent=round(-upm * .25))
fb.setupNameTable({'familyName': 'Cutout', 'styleName': 'Regular', 'licenseDescription': 'SIL Open Font License 1.1. Derived from Golos Text.'})
fb.setupOS2(sTypoAscender=round(upm * .95), sTypoDescender=round(-upm * .25), usWinAscent=round(upm * 1.05), usWinDescent=round(upm * .3))
fb.setupPost()
fb.font.flavor = 'woff2'
fb.save(OUT)
print(len(cmap), 'glyphs')
