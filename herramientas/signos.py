#!/usr/bin/env python3
"""Signos de la app (volver, más, menos...): son los glifos de Prenzao Bold, tal cual.
Los íconos de los puestos los dibuja Jostin: basta con dejar caja.svg, cocina.svg, domicilios.svg o negocio.svg en src/marca/iconos.
Uso: python3 herramientas/signos.py ../prenzao-marca"""
import json, sys, math
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
MARCA = Path(sys.argv[1] if len(sys.argv) > 1 else '../prenzao-marca').resolve()
APP = Path(__file__).resolve().parent.parent
F = TTFont(MARCA / 'tipografia/fuentes/Prenzao-Bold.ttf'); GS = F.getGlyphSet(); CM = F.getBestCmap()

def glifo(c, x, y, h, w=None, giro=False, ancla='c'):
    """Glifo c con alto h, apoyado en y (arriba). Escala uniforme: la letra nunca se deforma."""
    g = GS[CM[ord(c)]]; b = BoundsPen(GS); g.draw(b); x0, y0, x1, y1 = b.bounds
    e = h / (y1 - y0); an = (x1 - x0) * e
    ox = x - an / 2 if ancla == 'c' else x
    p = SVGPathPen(GS, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.'))
    t = (e, 0, 0, e, ox - x0 * e, y - y0 * e) if giro else (e, 0, 0, -e, ox - x0 * e, y + y1 * e)
    g.draw(TransformPen(p, t)); return p.getCommands()

A = 'a'
I = {}
# signos sueltos: son la letra misma
S = {'atras': '<', 'ver': '>', 'mas': '+', 'menos': '-', 'x': '×', 'ojo': '!', 'pregunta': '?'}
for k, c in S.items():
    g = GS[CM[ord(c)]]; b = BoundsPen(GS); g.draw(b); x0, y0, x1, y1 = b.bounds
    e = min(84 / (y1 - y0), 84 / (x1 - x0)); I[k] = [(A, glifo(c, 50, 50 - (y1 - y0) * e / 2, (y1 - y0) * e))]
# el visto: dos cápsulas de la I cruzadas en su base
I['listo'] = [(A, 'M14 50C19 43 27 43 32 49L41 60C42 61.500 44 61.500 45 60L70 25C75 18 84 17 89 22C94 27 94 34 89 41L54 86C48 93.500 38 94 32 87L13 66C9 61 9.500 55.500 14 50Z')]
(APP / 'src/marca/signos.json').write_text(json.dumps(I))
print(len(I), 'signos')
