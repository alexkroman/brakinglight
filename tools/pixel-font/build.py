import sys, json, base64, os
BOLD = os.environ.get('BOLD') == '1'
sys.path.insert(0, '.')
from glyphs import G
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
PX = 125            # units per pixel: 8 px to the em, so at font-size 8n px a pixel is n px
ASC, DESC = 7, 2
names = {' ': 'space'}
order = ['.notdef']; cmap = {}; glyphs = {}; metrics = {}
def mk(rows):
    pen = TTGlyphPen(None)
    for y, row in enumerate(rows):
        x = 0
        while x < len(row):
            if row[x] != '#': x += 1; continue
            x1 = x
            while x1 < len(row) and row[x1] == '#': x1 += 1
            top = (ASC - y) * PX; bot = top - PX
            pen.moveTo((x * PX, bot)); pen.lineTo((x * PX, top)); pen.lineTo((x1 * PX, top)); pen.lineTo((x1 * PX, bot)); pen.closePath()
            x = x1
    return pen.glyph()
glyphs['.notdef'] = mk(['###','#.#','#.#','#.#','#.#','#.#','###']); metrics['.notdef'] = (4 * PX, 0)
def embolden(rows):
    w = len(rows[0]) + 1
    return [''.join('#' if (x < len(r) and r[x] == '#') or (x > 0 and r[x - 1] == '#') else '.' for x in range(w)) for r in rows]
for ch, rows in G.items():
    if BOLD and ch != ' ': rows = embolden(rows)
    n = names.get(ch, 'uni%04X' % ord(ch)); order.append(n); cmap[ord(ch)] = n
    glyphs[n] = mk(rows); metrics[n] = ((len(rows[0]) + 1) * PX, 0)
fb = FontBuilder(PX * 8, isTTF=True)
fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=ASC * PX + PX // 2, descent=-(DESC * PX + PX // 2))
fb.setupNameTable({'familyName': 'Brake Pixel', 'styleName': 'Bold' if BOLD else 'Regular'})
fb.setupOS2(sTypoAscender=ASC * PX + PX // 2, sTypoDescender=-(DESC * PX + PX // 2), usWinAscent=ASC * PX + PX // 2, usWinDescent=DESC * PX + PX // 2, sxHeight=5 * PX, sCapHeight=7 * PX)
fb.setupPost()
if BOLD: fb.font['OS/2'].usWeightClass = 700; fb.font['OS/2'].fsSelection = 0x20; fb.font['head'].macStyle = 1
fb.font.flavor = 'woff'
out = 'brake-bold' if BOLD else 'brake'
fb.save(out + '.woff')
b = open(out + '.woff', 'rb').read()
open(out + '.b64', 'w').write(base64.b64encode(b).decode())
print(len(b), 'bytes')
# the canvas table: what clean() lets through (printable ASCII, upper case)
if BOLD: sys.exit()
tab = {ch: ' '.join(r) for ch, r in G.items() if ord(ch) < 127 and not ch.islower()}
open('glyphs.json', 'w').write(json.dumps(tab, ensure_ascii=False))
