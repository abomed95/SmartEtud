# Convertit un texte en tracé SVG (contours de la police Liberation Serif Bold Italic, licence SIL OFL)
import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
f = TTFont('/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf')
gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
def path(text, size, tracking=0.0):
    pen = SVGPathPen(gs); x = 0; scale = size / upm
    for ch in text:
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (scale, 0, 0, -scale, x, 0))
        gs[g].draw(tp)
        x += gs[g].width * scale + tracking * size
    return pen.getCommands(), x - tracking * size
out = {}
for k, (t, s, tr) in {'casaf': ('CASAF', 64, 0.02), 'c': ('C', 40, 0)}.items():
    d, w = path(t, s, tr); out[k] = {'d': d, 'w': round(w, 2)}
json.dump(out, open(sys.argv[1], 'w'))
print({k: v['w'] for k, v in out.items()})
