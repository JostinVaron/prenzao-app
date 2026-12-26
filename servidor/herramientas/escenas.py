"""Las fotos aprobadas por Jostin (zip del 24-dic-2026) → la página. Uso: python escenas.py carpeta_del_zip
Solo se empareja el fondo liso con el color exacto de la página; la comida no se toca."""
import sys, os, glob, cv2, numpy as np
from PIL import Image
D, S = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'web', 'estatico', 'sitio')
E, O = (36, 27, 19), (225, 165, 38)
def fondo(f, meta):
    i = cv2.imread(f).astype(np.float32)[:, :, ::-1]
    # el fondo no es un solo valor: se calcula suave, a partir de los pixeles que sí son fondo
    q = cv2.resize(i, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA)
    b = np.median(q[:12].reshape(-1, 3), 0); d = np.abs(q - b).max(2); m = (d < 9).astype(np.float32)
    k = 0.6 * q.shape[1] / 4; num, den = cv2.GaussianBlur(q * m[..., None], (0, 0), k / 3), cv2.GaussianBlur(m, (0, 0), k / 3)[..., None]
    base = np.where(den > .02, num / np.maximum(den, .02), b); base = cv2.resize(base.astype(np.float32), i.shape[1::-1], interpolation=cv2.INTER_CUBIC)
    dist = np.linalg.norm(i - base, axis=2); w = np.clip(1 - dist / 70, 0, 1); w = cv2.GaussianBlur(w * w * (3 - 2 * w), (0, 0), 1.2)[..., None]
    out = i + (np.array(meta, np.float32) - base) * w
    # el ruido del fondo se calma del todo, para que no haya costura con la página
    liso = cv2.GaussianBlur((dist < 5).astype(np.float32), (0, 0), 3)[..., None] ** 3
    return Image.fromarray(np.clip(out * (1 - liso) + np.array(meta, np.float32) * liso, 0, 255).astype(np.uint8))
def saca(i, n, anchos, q=(56, 76)):
    for a in anchos:
        x = i.resize((a, round(i.height * a / i.width)), Image.LANCZOS) if a < i.width else i
        x.save(f'{S}/{n}-{a}.avif', quality=q[0], speed=3); x.save(f'{S}/{n}-{a}.webp', quality=q[1], method=6)
        print(n, x.size, *(os.path.getsize(f'{S}/{n}-{a}.{e}') // 1024 for e in ('avif', 'webp')))
g = lambda p: glob.glob(f'{D}/{p}*.jpg')[0]
queso = fondo(g('01_'), E); saca(queso, 'queso', (1200, 1920)); saca(queso.crop((760, 40, 2360, 1640)), 'queso-c', (720, 1100))
saca(fondo(g('03_'), E).crop((120, 230, 2600, 1330)), 'plancha', (760, 1400))
b = fondo(g('04_'), O); saca(b.crop((60, 330, 1757, 2120)), 'bolsa', (640, 1100))
queso.save('/tmp/queso.png'); b.save('/tmp/bolsa.png')
