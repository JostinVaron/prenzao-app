#!/usr/bin/env python3
"""Trae la marca desde el repo prenzao-marca: letra, fotos, logo e íconos de la app.
Uso:  python3 herramientas/marca.py ../prenzao-marca
Nada se redibuja: el logo sale del SVG oficial y las formas de plantillas/lib.py.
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
for a, b in {'Prenzao-Bold': 'Prenzao-Bold', 'PrenzaoCondensed-Bold': 'PrenzaoCondensed-Bold',
             'PrenzaoPrecio-Bold': 'PrenzaoPrecio-Bold', 'PrenzaoPrensa[PRNS]': 'PrenzaoPrensa',
             'PrenzaoSans-Regular': 'PrenzaoSans-Regular', 'PrenzaoSans-Bold': 'PrenzaoSans-Bold'}.items():
    shutil.copy(MARCA / f'tipografia/fuentes/web/{a}.woff2', APP / f'public/letra/{b}.woff2')

# --- menú y fotos (recortadas a su silueta)
menu = json.loads((MARCA / 'datos/menu.json').read_text())
prods = []
for i, p in enumerate(menu['productos']):
    im = Image.open(MARCA / p['foto']).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v > 24 else 0)
    im = im.crop(a.getbbox())
    im.thumbnail((460, 460), Image.LANCZOS)
    im.save(APP / f'public/fotos/{p["id"]}.webp', quality=80, method=6)
    prods.append(dict(id=p['id'], cat=p['categoria'], nombre=p['nombre_carta'], precio=p['precio_cop'],
                      ingredientes=p['ingredientes_menu_nov'] or p['descripcion_carta_v4_3'], porConfirmar=bool(p['conflicto']),
                      ar=round(im.width / im.height, 3)))
(APP / 'src/marca/menu.json').write_text(json.dumps(prods, ensure_ascii=False, indent=1))

# --- logo por piezas (para armarlo en movimiento sin deformarlo)
piezas = [s for s in subs]
(APP / 'src/marca/logo.json').write_text(json.dumps({'vb': VB, 'd': D, 'piezas': piezas}))

# --- siluetas de botón (9 partes): cápsula I y cápsula O
def capsula(fn, W, H, **k):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" preserveAspectRatio="none"><path d="{fn(0,0,W,H,**k)}"/></svg>'

(APP / 'src/marca/capsula.svg').write_text(re.sub(r'(\.\d)\d+', r'\1', capsula(lib.capsula_I, 240, 96, waist_ratio=0.045)))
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
