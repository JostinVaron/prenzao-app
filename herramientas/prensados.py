#!/usr/bin/env python3
"""Íconos «prensados»: cada uno se arma SOLO con piezas de la marca.
Los dos panes salen del logo P1, los signos del relleno son glifos de Prenzao Bold y la gota es la oficial.
Uso: python3 herramientas/prensados.py ../prenzao-marca"""
import json, sys, math
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
MARCA = Path(sys.argv[1] if len(sys.argv) > 1 else '../prenzao-marca').resolve()
APP = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(MARCA / 'plantillas'))
import lib  # noqa: E402
F = TTFont(MARCA / 'tipografia/fuentes/Prenzao-Bold.ttf'); GS = F.getGlyphSet(); CM = F.getBestCmap()

def glifo(c, x, y, h, w=None, giro=False, ancla='c'):
    """Glifo c con alto h, apoyado en y (arriba). Escala uniforme: la letra nunca se deforma."""
    g = GS[CM[ord(c)]]; b = BoundsPen(GS); g.draw(b); x0, y0, x1, y1 = b.bounds
    e = h / (y1 - y0); an = (x1 - x0) * e
    ox = x - an / 2 if ancla == 'c' else x
    p = SVGPathPen(GS, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.'))
    t = (e, 0, 0, e, ox - x0 * e, y - y0 * e) if giro else (e, 0, 0, -e, ox - x0 * e, y + y1 * e)
    g.draw(TransformPen(p, t)); return p.getCommands()

import re
def pan(x, y, w, abajo=False):
    """Pan del logo, con su proporción exacta (2523,69 × 352)."""
    e = w / 2523.6931; h = 352.0003 * e
    out = []; i = 0
    for t in re.findall(r'[A-Za-z]|-?\d+\.?\d*', lib.PAN_P1_D):
        if t.isalpha(): out.append(t); i = 0
        else:
            v = float(t) * e
            v = v + x if i % 2 == 0 else (y + h - v if abajo else y + v)
            out.append(f'{v:.2f}'); i += 1
    return ' '.join(out)
gota = lambda x, ybase, alto, arriba=True: lib.gota_v4(x, ybase, alto / 234.6667, arriba)
cap = lambda x, y, w, h: lib.capsula_O(x, y, w, h)
H = 100 * 352 / 2523.6931  # alto del pan a 100 de ancho = 13.95
A, B = 'a', 'b'            # tono principal y segundo tono
I = {
 # puestos
 'caja':       [(A, pan(0, 4, 100)), (B, cap(4, 41, 26, 18)), (B, glifo('$', 50, 22, 56)), (B, cap(70, 41, 26, 18)), (A, pan(0, 82, 100, True))],
 'cocina':     [(A, pan(0, 4, 100)), (B, gota(24, 77, 38)), (B, gota(50, 77, 54)), (B, gota(76, 77, 38)), (A, pan(0, 82, 100, True))],
 'domicilios': [(A, pan(0, 10, 100)), (B, cap(3, 29, 94, 12)), (A, pan(0, 46, 100, True)), (B, glifo('O', 24, 65, 31)), (B, glifo('O', 76, 65, 31))],
 'negocio':    [(A, pan(0, 4, 100)), (B, glifo('I', 22, 49, 28)), (B, glifo('I', 47, 36, 41)), (B, glifo('I', 77, 22, 55)), (A, pan(0, 82, 100, True))],
 # cómo se lo lleva
 'aqui':       [(A, pan(8, 20, 84)), (B, cap(10, 37, 80, 13)), (A, pan(8, 55, 84, True)), (B, cap(0, 76, 100, 11))],
 'llevar':     [(B, glifo('U', 50, 0, 62, giro=True)), (A, pan(0, 38, 100)), (B, cap(3, 57, 94, 14)), (A, pan(0, 76, 100, True))],
 # apoyo
 'turnos':     [(A, pan(0, 4, 100)), (B, glifo('1', 24, 25, 50)), (B, glifo('2', 58, 25, 50)), (A, pan(0, 82, 100, True))],
 'whatsapp':   [(A, pan(0, 4, 100)), (B, gota(24, 70, 40)), (B, gota(50, 70, 40)), (B, gota(76, 70, 40)), (A, pan(0, 82, 100, True))],
}
# signos sueltos: son la letra misma
S = {'atras': '<', 'ver': '>', 'mas': '+', 'menos': '-', 'x': '×', 'ojo': '!', 'pregunta': '?'}
for k, c in S.items():
    g = GS[CM[ord(c)]]; b = BoundsPen(GS); g.draw(b); x0, y0, x1, y1 = b.bounds
    e = min(84 / (y1 - y0), 84 / (x1 - x0)); I[k] = [(A, glifo(c, 50, 50 - (y1 - y0) * e / 2, (y1 - y0) * e))]
# el visto: dos cápsulas de la I cruzadas en su base
I['listo'] = [(A, 'M14 50C19 43 27 43 32 49L41 60C42 61.500 44 61.500 45 60L70 25C75 18 84 17 89 22C94 27 94 34 89 41L54 86C48 93.500 38 94 32 87L13 66C9 61 9.500 55.500 14 50Z')]
(APP / 'src/marca/prensados.json').write_text(json.dumps(I))
W = 5 * 130; svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {130*4}"><rect width="{W}" height="{520}" fill="#EFDBB4"/>']
for i, (k, ps) in enumerate(I.items()):
    svg.append(f'<g transform="translate({i%5*130+15},{i//5*130+15})">' + ''.join(f'<path fill="{"#30261D" if t=="a" else "#E65404"}" fill-rule="evenodd" d="{d}"/>' for t, d in ps) + '</g>')
import cairosvg; cairosvg.svg2png(bytestring=(''.join(svg) + '</svg>').encode(), write_to='/tmp/prensados.png', output_width=1100)
print(len(I), 'íconos')
