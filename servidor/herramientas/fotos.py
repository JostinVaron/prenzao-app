"""Prepara las fotos de los platos para cualquier celular: dos tamaños, dos formatos, con la sombra ya pintada.
La sombra pintada en la foto no le cuesta nada al teléfono; hecha con filtros traba los equipos sencillos.
Uso: python3 herramientas/fotos.py   (lee web/fuente/fotos, escribe web/estatico/fotos y web/marca/fotos.json)"""
import base64, io, json, pathlib
from PIL import Image, ImageFilter
R = pathlib.Path(__file__).resolve().parent.parent / 'web'
SAL, d, tot = R / 'estatico/fotos', {}, {}
SAL.mkdir(parents=True, exist_ok=True)
for f in sorted((R / 'fuente/fotos').glob('*.webp')):
    im = Image.open(f).convert('RGBA'); im = im.crop(im.getbbox())
    w, h = im.size; b = max(w, h) * .018; y = int(b * 1.5); m = int(b * 2.2)
    lona = Image.new('RGBA', (w + 2 * m, h + m // 2 + y + m), (48, 38, 29, 0))
    s = Image.new('RGBA', lona.size, (48, 38, 29, 0)); s.putalpha(0)
    a = Image.new('L', lona.size, 0); a.paste(im.getchannel('A').point(lambda v: int(v * .42)), (m, m // 2 + y)); s.putalpha(a.filter(ImageFilter.GaussianBlur(b)))
    lona = Image.alpha_composite(s, Image.alpha_composite(Image.new('RGBA', lona.size, (0, 0, 0, 0)), (lambda t: (t.paste(im, (m, m // 2)), t)[1])(Image.new('RGBA', lona.size, (0, 0, 0, 0)))))
    W, H = lona.size
    for suf, lado in (('', 800), ('-s', 340)):
        k = min(1, lado / max(W, H)); x = lona.resize((round(W * k), round(H * k)), Image.LANCZOS)
        for ext, op in (('avif', dict(quality=52, speed=3)), ('webp', dict(quality=74, method=6))):
            p = SAL / f'{f.stem}{suf}.{ext}'; x.save(p, **op); tot[suf + ext] = tot.get(suf + ext, 0) + p.stat().st_size
    q = lona.resize((14, max(6, round(14 * H / W))), Image.LANCZOS); o = io.BytesIO(); q.save(o, 'webp', quality=30, method=6)
    d[f.stem] = [W, H, base64.b64encode(o.getvalue()).decode()]
(R / 'marca/fotos.json').write_text(json.dumps(d, separators=(',', ':')))
n = len(d); print(n, 'fotos.', {k: f'{v/n/1024:.1f} KB' for k, v in tot.items()}, 'miniaturas', (R / 'marca/fotos.json').stat().st_size)
