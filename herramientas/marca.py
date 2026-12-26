#!/usr/bin/env python3
"""Trae la marca desde el repo prenzao-marca: letra, fotos, logo e íconos de la app.
Uso:  python3 herramientas/marca.py ../prenzao-marca
Nada se redibuja: el logo sale del SVG oficial y las formas, de los glifos de Prenzao Bold.
Necesita: pip install pillow cairosvg   (y `git lfs pull` en prenzao-marca)."""
import json, re, shutil, sys, io
from pathlib import Path
import cairosvg
from PIL import Image

MARCA = Path(sys.argv[1] if len(sys.argv) > 1 else '../prenzao-marca').resolve()
APP = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(MARCA / 'plantillas'))
import lib  # noqa: E402

C = json.loads((MARCA / 'color/paleta.json').read_text())['colores']
NAR, ESP, AJO = C['naranja_brasa']['hex'], C['espresso_tostado']['hex'], C['crema_ajo']['hex']
VB = (2523.6931, 2408.4201)
D = lib.cargar_logo_p1_paths()[0]
subs = ['M' + s.strip() for s in D.split('M') if s.strip()]

def png(svg, size, out=None, h=None):
    b = cairosvg.svg2png(bytestring=svg.encode(), output_width=size, output_height=h or size)
    im = Image.open(io.BytesIO(b)).convert('RGBA')
    if out:
        Path(out).parent.mkdir(parents=True, exist_ok=True)
        im.save(out)
    return im

def logo_svg(lado, ancho, tinta, fondo=None, redondo=0):
    e = ancho / VB[0]
    x, y = (lado - ancho) / 2, (lado - VB[1] * e) / 2
    f = f'<rect width="{lado}" height="{lado}" rx="{redondo}" fill="{fondo}"/>' if fondo else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lado} {lado}">{f}<g transform="translate({x},{y}) scale({e})"><path fill="{tinta}" fill-rule="evenodd" d="{D}"/></g></svg>'

# --- letra
for a, b in {'Prenzao-Bold': 'Prenzao-Bold', 'Prenzao-Regular': 'Prenzao-Regular', 'PrenzaoCondensed-Bold': 'PrenzaoCondensed-Bold',
             'PrenzaoPrecio-Bold': 'PrenzaoPrecio-Bold', 'PrenzaoPrensa[PRNS]': 'PrenzaoPrensa',
             'PrenzaoSans-Regular': 'PrenzaoSans-Regular', 'PrenzaoSans-Bold': 'PrenzaoSans-Bold'}.items():
    shutil.copy(MARCA / f'tipografia/fuentes/web/{a}.woff2', APP / f'public/letra/{b}.woff2')

# --- menú y fotos (recortadas a su silueta)
menu = json.loads((MARCA / 'datos/menu.json').read_text())
(APP / 'public/fotos/mini').mkdir(parents=True, exist_ok=True)
prods = []
for i, p in enumerate(menu['productos']):
    im = Image.open(MARCA / p['foto']).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v > 24 else 0)
    im = im.crop(a.getbbox())
    # dos tamaños: la caja muestra 33 platos a la vez y un celular modesto no debe cargar 33 fotos grandes
    im.thumbnail((480, 480), Image.LANCZOS); im.save(APP / f'public/fotos/{p["id"]}.webp', quality=80, method=6)
    im.thumbnail((220, 220), Image.LANCZOS); im.save(APP / f'public/fotos/mini/{p["id"]}.webp', quality=78, method=6)
    prods.append(dict(id=p['id'], cat=p['categoria'], nombre=p['nombre_carta'], precio=p['precio_cop'],
                      ingredientes=p['ingredientes_menu_nov'] or p['descripcion_carta_v4_3'], porConfirmar=bool(p['conflicto']),
                      ar=round(im.width / im.height, 3)))
(APP / 'src/marca/menu.json').write_text(json.dumps(prods, ensure_ascii=False, indent=1))

# --- logo por piezas (para armarlo en movimiento sin deformarlo)
piezas = [s for s in subs]
(APP / 'src/marca/logo.json').write_text(json.dumps({'vb': VB, 'd': D, 'piezas': piezas}))

# --- formas de la app: salen de los glifos de Prenzao Bold, no de recursos aparte
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
_f = TTFont(MARCA / 'tipografia/fuentes/Prenzao-Bold.ttf'); _g = _f.getGlyphSet(); _c = _f.getBestCmap()
def glifo(c, t):
    q = SVGPathPen(_g, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); _g[_c[ord(c)]].draw(TransformPen(q, t)); return q.getCommands()
F = APP / 'src/marca'
caja = lambda w, h, d: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" preserveAspectRatio="none">{d}</svg>'
# botón = la I acostada, con su cintura (704 x 234)
F.joinpath('capsula.svg').write_text(caja(704, 234, f'<path d="{glifo("I", (0, 1, 1, 0, 4, -47))}"/>'))
# plato = el guion, donde descansa la comida (382 x 172)
F.joinpath('guion.svg').write_text(caja(382, 172, f'<path d="{glifo("-", (1, 0, 0, -1, -58, 434))}"/>'))
# hueco = la contraforma en gota de la O
hueco = glifo('O', (1, 0, 0, -1, -265, 465)).split('Z')[1] + 'Z'
F.joinpath('hueco.svg').write_text(caja(128, 234, f'<path d="{hueco}"/>'))
# costado = la I de pie: el panel de la cocina
F.joinpath('costado.svg').write_text(caja(234, 704, f'<path d="{glifo("I", (1, 0, 0, -1, -47, 700))}"/>'))
# bol = la panza de la D: la masa de la portada de Caja
F.joinpath('bol.svg').write_text(caja(575, 704, f'<path d="{glifo("D", (1, 0, 0, -1, -47, 700)).split("Z")[0]}Z"/>'))
# lengua = un trazo que nace del borde y se funde con la unión cóncava de la N y la L; termina abierto, como la I
L = '<path d="M0,100V0C24,7 48,7 72,3C98,-1 130,0 147,36C161,66 186,100 240,100Z"/>'
for n, t in {'sube-izq': '', 'sube-der': 'translate(240,0) scale(-1,1)', 'baja-izq': 'translate(0,100) scale(1,-1)', 'baja-der': 'translate(240,100) scale(-1,-1)'}.items():
    F.joinpath(f'lengua-{n}.svg').write_text(caja(240, 100, f'<g transform="{t}">{L}</g>'))
# renglón = trazo con cintura: grueso en las puntas, delgado en el centro
F.joinpath('renglon.svg').write_text(caja(400, 8, '<path d="M4,1C40,1 90,3 200,3C310,3 360,1 396,1C401,1 401,7 396,7C360,7 310,5 200,5C90,5 40,7 4,7C-1,7 -1,1 4,1Z"/>'))
gota = lib.gota_v4(64, 234.67, 1.0)
(APP / 'src/marca/gota.json').write_text(json.dumps({'vb': [128, 234.67], 'd': gota}))

# --- íconos PWA
pub = APP / 'public'
png(logo_svg(1000, 640, AJO, NAR, 220), 192, pub / 'icon-192.png')
png(logo_svg(1000, 640, AJO, NAR, 220), 512, pub / 'icon-512.png')
png(logo_svg(1000, 560, AJO, NAR), 512, pub / 'icon-maskable.png')
png(logo_svg(1000, 640, AJO, NAR), 180, pub / 'apple-touch-icon.png')
(pub / 'icon.svg').write_text(logo_svg(1000, 700, AJO, NAR, 220))

# --- íconos Android
res = APP / 'android/app/src/main/res'
for d, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    png(logo_svg(1000, 640, AJO, NAR, 200), int(48 * k), res / f'mipmap-{d}/ic_launcher.png')
    png(logo_svg(1000, 600, AJO, NAR, 500), int(48 * k), res / f'mipmap-{d}/ic_launcher_round.png')
    png(logo_svg(1080, 460, AJO), int(108 * k), res / f'mipmap-{d}/ic_launcher_foreground.png')
    g = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -7 248 248"><path fill="#fff" d="{gota}"/></svg>'
    png(g, int(24 * k), res / f'drawable-{d}/ic_stat_prenzao.png')
png(logo_svg(1000, 470, AJO), 1152, res / 'drawable-nodpi/logo_prenzao.png')  # zona segura del arranque de Android 12
print(len(prods), 'productos;', len(piezas), 'piezas de logo')
