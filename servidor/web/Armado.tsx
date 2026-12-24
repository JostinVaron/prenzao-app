// El De la Casa se arma pieza por pieza, con las fotos reales de cada ingrediente. Todo sale de la función pintar(t): la misma sirve para la página y para grabar el video.
import { useEffect, useRef, useState } from 'preact/hooks';
import KIT from './marca/kit.json';

const P = KIT.p as unknown as Record<string, [number, number, number, number]>;
export const ANCHO = 1300, ALTO = 940, DURA = 12.4;
const CX = ANCHO / 2, Y0 = 470; // esquina de arriba del sándwich ya cerrado
const lim = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (x: number) => { const p = lim(x); return p * p * (3 - 2 * p); };
const sale = (x: number) => 1 - (1 - lim(x)) ** 3;
/** pieza, x, y y giro finales (medidos sobre la foto), tamaño, cuándo cae */
type Pieza = [string, number, number, number, number, number];
const RELLENO: Pieza[] = [
  ['res', 330, 292, -.12, .52, .62], ['res', 760, 288, .1, .58, .72], ['res', 520, 298, .25, .56, .82], ['res', 930, 296, -.2, .5, .92], ['res', 200, 300, .3, .4, 1.0],
  ['pla2', 176, 254, -.5, .62, 1.42], ['pla1', 338, 246, .9, .5, 1.52], ['pla2', 874, 252, -.2, .62, 1.62], ['pla1', 1094, 250, .5, .42, 1.72],
  ['cho2', 520, 238, .1, .56, 2.12], ['cho1', 676, 244, .35, .52, 2.22], ['cho2', 430, 252, .8, .44, 2.32], ['cho1', 985, 240, -.3, .46, 2.42],
  ['toc1', 112, 246, -.1, .44, 2.82], ['toc2', 150, 288, .06, .4, 2.94], ['toc1', 985, 262, .42, .42, 3.06], ['toc2', 1118, 236, .1, .38, 3.18],
  ['mai1', 662, 306, .2, .9, 3.4], ['mai2', 762, 318, -.4, .9, 3.46], ['mai3', 305, 322, .8, .8, 3.52], ['mai4', 590, 312, 1.4, .7, 3.56], ['mai5', 890, 312, .3, .8, 3.6], ['mai1', 80, 226, .5, .8, 3.64], ['mai3', 1040, 298, -.6, .8, 3.68], ['mai2', 460, 330, .1, .7, 3.72],
];
const GOTAS: [number, number, number, number][] = [[262, 276, .44, 4.2], [782, 296, .34, 4.45], [1072, 270, .36, 4.6]]; // queso: x, y de arriba, tamaño, cuándo
const SALSA: [number, number, number][] = [[200, .26, 4.6], [390, .2, 4.76], [592, .3, 4.92], [790, .18, 5.08], [980, .2, 5.22]];
const HILOS: [string, number, number, number][] = [['hil1', 250, .9, -.04], ['hil2', 395, .8, .05], ['hil1', 560, 1.1, .02], ['hil2', 700, .9, -.06], ['hil1', 850, 1, .05], ['hil2', 990, .8, -.03]];
const BAJA = 5.6, SUBE = 6.35, CIERRA = 7.75, VUELA = 11.75; // la tapa cae, se estira el queso, se prensa, y sale volando

export function pintar(c: CanvasRenderingContext2D, k: CanvasImageSource, t: number, esc: number) {
  c.setTransform(esc, 0, 0, esc, 0, 0); c.clearRect(0, 0, ANCHO, ALTO);
  c.imageSmoothingQuality = 'high';
  const pon = (n: string, x: number, y: number, g = 0, sx = 1, sy = sx, a = 1, ay = .5) => { const q = P[n]; if (!q || a <= 0) return; c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(g); c.scale(sx, sy); c.drawImage(k, q[0], q[1], q[2], q[3], -q[2] / 2, -q[3] * ay, q[2], q[3]); c.restore(); };
  // golpes: cada cosa que cae hunde un poquito el pan
  let hunde = 0; for (const [, , , , z, en] of RELLENO) { const u = t - en - .36; if (u > 0 && u < .5) hunde += 7 * z * Math.exp(-u * 11) * Math.sin(u * 26); }
  const tapaCae = lim((t - BAJA) / .42), g1 = t - BAJA - .42, g2 = t - CIERRA - .3;
  const aplasta = (g1 > 0 ? .07 * Math.exp(-g1 * 8) * Math.cos(g1 * 17) : 0) + (g2 > 0 ? .13 * Math.exp(-g2 * 5.5) * Math.cos(g2 * 13) : 0);
  const vuela = t > VUELA ? ((t - VUELA) / .45) ** 2.2 : 0, entra = 1 - sale((t - .05) / .55);
  const dx = -vuela * ANCHO * 1.2 + entra * ANCHO * .9, ex = CX - 607 + dx, sy = 1 - aplasta, sx = 1 + aplasta * .35;
  c.save();
  // sombra sobre la mesa
  const sm = c.createRadialGradient(0, 0, 0, 0, 0, 1); sm.addColorStop(0, 'rgba(0,0,0,.62)'); sm.addColorStop(.6, 'rgba(0,0,0,.3)'); sm.addColorStop(1, 'rgba(0,0,0,0)');
  c.save(); c.translate(CX + dx, Y0 + 440); c.scale(640, 46); c.fillStyle = sm; c.fillRect(-1, -1, 2, 2); c.restore();
  // luz cálida del calor
  const calor = suave((t - CIERRA) / .8) * (1 - vuela), lz = c.createRadialGradient(CX, Y0 + 210, 60, CX, Y0 + 210, 640); lz.addColorStop(0, `rgba(230,84,4,${.12 + .16 * calor})`); lz.addColorStop(1, 'rgba(230,84,4,0)'); c.fillStyle = lz; c.fillRect(0, 0, ANCHO, ALTO);
  c.translate(CX + dx, Y0 + 440); c.scale(sx, sy); c.translate(-CX - dx, -Y0 - 440);
  const foto = suave((t - CIERRA - .27) / .1);
  if (foto < 1) {
    pon('base', ex + 607, Y0 + 324 + hunde, 0, 1);
    for (const [n, x, y, g, z, en] of RELLENO) {
      if (t < en) continue;
      const d = .36, p = lim((t - en) / d), u = Math.max(0, t - en - d), yf = Y0 + y + hunde;
      const cae = yf - (1 - p * p) * (yf + 260), bota = u > 0 ? -26 * Math.exp(-u * 7) * Math.abs(Math.sin(u * 13)) : 0;
      const gi = g + (1 - p) * (x % 2 ? 2.2 : -1.9) + (u > 0 ? .1 * Math.exp(-u * 8) * Math.sin(u * 22) : 0), cerca = z * (1 + .9 * (1 - p)), ap = u > 0 ? .16 * Math.exp(-u * 13) : -.1 * p * (p < 1 ? 1 : 0);
      if (p >= 1) pon('som', ex + x, yf + 8, 0, 1, 1, .4);
      pon(n, ex + x + (1 - p) * (x - 607) * .25, cae + bota, gi, cerca * (1 + ap), cerca * (1 - ap));
    }
    for (const [x, y, z, en] of GOTAS) { const p = sale((t - en) / 1.5); if (p > 0) pon('got', ex + x, Y0 + y + hunde, 0, z * (1.15 - .15 * p), z * (.12 + .88 * p), 1, 0); }
    const revela = (n: string, x: number, y: number, ancho: number, alto: number, a: number, b: number) => { // se derrama de un lado al otro y va escurriendo
      const q = P[n], u = t - a; if (u <= 0) return; const N = 26, w = q[2] / N;
      for (let i = 0; i < N; i++) { const e = sale((u - (i / N) * b) / .9); if (e <= 0) continue; c.drawImage(k, q[0] + i * w, q[1], w, q[3], x + (i * ancho) / N, y + hunde, ancho / N + .7, alto * (.1 + .9 * e)); }
    };
    revela('man', ex + 100, Y0 + 244, 1010, 84, 3.95, .7);
    for (const q of RELLENO) if (t > 4 && ['cho1', 'cho2', 'pla1', 'pla2'].includes(q[0]) && q[1] % 4 !== 2) pon(q[0], ex + q[1], Y0 + q[2] + hunde - 4, q[3], q[4]);
    revela('cas', ex + 150, Y0 + 212, 920, 66, 4.85, .75);
    for (const q of RELLENO) if (t > 4.8 && (q[0] === 'cho1' || q[1] === 874)) pon(q[0], ex + q[1], Y0 + q[2] + hunde - 8, q[3], q[4]);
    // la salsa de ajo cae en hilo y queda colgando del borde
    for (const [x, z, en] of SALSA) { const u = t - en; if (u <= 0) continue; const h = lim(u / .3); if (u < .55) { const l = Y0 + 210, a = u < .32 ? 1 : 1 - (u - .32) / .23; pon('sal', ex + x, l * h, 0, .2 + z * .2, (l * h) / P.sal[3], a, 1); } }
    // la tapa: baja, vuelve a subir estirando el queso, y cierra
    if (t > BAJA) {
      const alza = suave((t - SUBE) / .75) * (1 - suave((t - CIERRA) / .3)), bal = Math.sin((t - SUBE) * 2.1) * .012 * alza;
      const yt = Y0 + 194 - (1 - tapaCae * tapaCae) * (Y0 + 420) - alza * 232;
      if (alza > .02) for (const [n, x, z, g] of HILOS) { const y1 = Y0 + 268, y2 = yt - 14, l = y1 - y2, fino = lim(1.15 - alza * .5, .4) * z; if (l > 30) pon(n, ex + x + Math.sin(t * 3 + x) * 3 * alza, y1, g * alza, fino * .62, (l + 26) / P[n][3], 1, 1); }
      pon('tapa', ex + 607, yt, (1 - tapaCae) * .16 - .035 * alza + bal, 1, 1, 1, 1);
    }
  }
  if (foto > 0) { const pop = 1 + .03 * Math.exp(-Math.max(0, t - CIERRA - .4) * 3); pon('hero', ex + 607, Y0 + 440, 0, pop, pop, foto, 1); }
  c.restore();
  // migas y maíz que saltan con cada cierre
  for (const [g, n0, f] of [[g1, 5, 1], [g2, 10, 1.35]] as const) if (g > 0 && g < 1.3) for (let i = 0; i < n0; i++) { const s = i % 2 ? 1 : -1, v = 300 + ((i * 137) % 260), x = CX + s * (420 + ((i * 71) % 180)) + s * v * g * .8 * f, y = Y0 + 200 - v * 1.5 * g * f + 1500 * g * g; pon(`${i % 3 ? 'mig' : 'mai'}${1 + (i % 5)}`, x, y, g * 7 * s, .8, .8, 1 - lim((g - .9) / .4)); }
  // vapor de verdad, después de prensar
  const v0 = t - CIERRA - .2;
  if (v0 > 0 && !vuela) { c.globalCompositeOperation = 'screen'; for (let i = 0; i < 4; i++) { const f = ((v0 * .3 + i * .25) % 1), a = Math.sin(f * Math.PI) * .5 * lim(v0 / .5) * (1 - lim((t - VUELA + .4) / .4)); pon('vap', CX - 330 + i * 220 + Math.sin(f * 4 + i) * 26, Y0 + 60 - f * 210, (i - 1.5) * .06, .8 + f * .7, .62 + f * .5, a); } c.globalCompositeOperation = 'source-over'; }
}

let hoja: Promise<HTMLImageElement> | null = null;
const cargar = () => (hoja ??= new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { hoja = null; mal(); }; i.src = '/sitio/kit.webp'; }));
export function Armado() {
  const ref = useRef<HTMLCanvasElement>(null), t0 = useRef(0);
  const [va, setVa] = useState(false);
  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d')!;
    let k: HTMLImageElement | null = null, raf = 0, ve = true, vivo = true, antes = 0;
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const medir = () => { const w = Math.min(1560, Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1))); if (w && cv.width !== w) { cv.width = w; cv.height = Math.round((w * ALTO) / ANCHO); } };
    const cuadro = (ya: number) => { raf = 0; if (!k || !vivo) return; if (antes) t0.current += Math.min(.05, (ya - antes) / 1000); antes = ya; pintar(c, k, quieto ? 10 : t0.current % DURA, cv.width / ANCHO); if (ve && !document.hidden && !quieto) raf = requestAnimationFrame(cuadro); };
    const sigue = () => { if (!raf && k) { antes = 0; raf = requestAnimationFrame(cuadro); } };
    const o = new IntersectionObserver(([e]) => { ve = e.isIntersecting; if (ve) sigue(); }, { threshold: .05 }); o.observe(cv);
    const r = new ResizeObserver(() => { medir(); sigue(); }); r.observe(cv);
    const v = () => { if (!document.hidden) sigue(); }; document.addEventListener('visibilitychange', v);
    medir(); void cargar().then((i) => { if (!vivo) return; k = i; setVa(true); sigue(); }).catch(() => { /* sin imagen: queda la foto */ });
    return () => { vivo = false; cancelAnimationFrame(raf); o.disconnect(); r.disconnect(); document.removeEventListener('visibilitychange', v); };
  }, []);
  return <div class={`armado ${va ? 'va' : ''}`}><img src="/fotos/prenzado-de-la-casa.webp" alt="" fetchpriority="high" /><canvas ref={ref} role="img" aria-label="Un prenzado De la Casa armándose ingrediente por ingrediente" onClick={() => { t0.current = 0; }} /></div>;
}
