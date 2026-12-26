// Inventario que se lleva solo. No guarda «cuánto hay»: lo calcula desde el último conteo, sumando lo que llegó y restando lo que
// dicen las recetas de cada pedido que entró a la cocina. Así dos celulares sin internet nunca descuentan dos veces lo mismo,
// y cambiar o cancelar un pedido corrige el inventario sin que nadie haga nada.
import { ingredientesDe } from './carta';
import { sinPagar } from './cuentas';
import { bajar, corto } from './redaccion';
import { llano } from './texto';
import type { Canal, Insumo, MovInv, Pedido, Producto, Sede } from './tipos';

const DIA = 86400_000;
export type Uso = Map<string, number>;
/** Lo mínimo de un pedido para saber qué gastó. */
export interface Gastado {
  at: number;
  dia: string;
  sede: string;
  canal: Canal;
  l: { p: string; n: number; sin: string; x: string[] }[];
}

export function gastado(o: Pedido): Gastado | null {
  // no gasta lo que nadie cocinó: por aceptar, esperando el pago, o cancelado antes de salir
  if (o.deleted || o.status === 'nuevo' || sinPagar(o) || (o.status === 'cancelado' && !o.log.some((x) => x.status === 'listo'))) return null;
  return {
    at: o.entro ?? o.createdAt,
    dia: o.dayKey,
    sede: o.sede,
    canal: o.channel,
    l: o.items.map((r) => ({
      p: r.productId,
      n: r.qty,
      sin: llano(
        (r.note ?? '')
          .split(',')
          .filter((x) => /^\s*sin /i.test(x))
          .join(','),
      ),
      x: (r.extras ?? []).map((e) => e.productId),
    })),
  };
}
/** Qué insumos gastó, según las recetas de hoy. «Sin tomate» no descuenta tomate. */
export function usoDe(g: Gastado, prod: Map<string, Producto>, ins: Map<string, Insumo>, factor?: Map<string, number>): Uso {
  const u: Uso = new Map(),
    sumar = (i: string, n: number) => u.set(i, (u.get(i) ?? 0) + n * (factor?.get(i) ?? 1));
  for (const r of g.l)
    for (const p of [r.p, ...r.x])
      for (const x of prod.get(p)?.gasta ?? []) {
        const i = ins.get(x.i);
        if (i && !(p === r.p && r.sin && r.sin.includes(llano(i.nombre)))) sumar(x.i, x.n * r.n);
      }
  for (const i of ins.values()) if (i.porPedido?.includes(g.canal)) sumar(i.id, 1);
  return u;
}

export interface Existencia {
  hay: number;
  contado?: number;
  dudoso?: boolean;
}
/** Cuánto hay ahora mismo en una sede. Sin un primer conteo no se inventa: queda sin dato. */
export function existencia(i: Insumo, sede: string, movs: MovInv[], gs: { at: number; sede: string; u: Uso }[], factor = 1): Existencia | null {
  const m = movs.filter((x) => x.insumo === i.id && !x.deleted && (x.sede === sede || x.a === sede)).sort((a, b) => a.at - b.at);
  const c = m.filter((x) => x.tipo === 'conteo' && x.sede === sede).pop();
  if (!c) return null;
  let hay = c.n;
  for (const x of m)
    if (x.at > c.at && x.tipo !== 'conteo') hay += x.tipo === 'compra' ? x.n : x.tipo === 'traslado' ? (x.a === sede ? x.n : -x.n) : -x.n;
  for (const g of gs) if (g.sede === sede && g.at > c.at) hay -= (g.u.get(i.id) ?? 0) * factor;
  return { hay: Math.round(hay * 100) / 100, contado: c.at, dudoso: hay < 0 };
}

// ------------------------------------------------------------------ cuánto se va a gastar
const semana = (dia: string) => {
  const [y, m, d] = dia.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
};
const finde = (d: number) => d === 0 || d === 5 || d === 6;
export interface Demanda {
  media: number;
  desv: number;
  dias: number;
}
/**
 * Lo que se gastará un día de la semana: nivel del negocio × fuerza de ese día.
 * · La fuerza de cada día sale de su propia historia, arrimada a la de los días parecidos mientras haya pocos datos.
 * · El nivel pesa más lo reciente (la mitad cada 14 días), ya sin el efecto del día: así un viernes no parece un crecimiento.
 */
export function modelo(hist: { dia: string; n: number }[], hoy: string): (para: number) => Demanda {
  const [y, m, d] = hoy.split('-').map(Number),
    t0 = Date.UTC(y, m - 1, d);
  const l = hist
    .map((h) => {
      const [a, b, c] = h.dia.split('-').map(Number);
      return { q: semana(h.dia), n: h.n, e: (t0 - Date.UTC(a, b - 1, c)) / DIA };
    })
    .filter((h) => h.e > 0);
  if (!l.length) return () => ({ media: 0, desv: 0, dias: 0 });
  const pesada = (f: (h: (typeof l)[number]) => number, v: (h: (typeof l)[number]) => number) => {
    let w = 0,
      s = 0;
    for (const h of l) {
      const k = f(h);
      w += k;
      s += k * v(h);
    }
    return w ? s / w : 0;
  };
  const rec = (h: { e: number }, mitad: number) => 2 ** (-h.e / mitad);
  let fza: number[] = Array(7).fill(1);
  // dos vueltas: con la fuerza se limpia el nivel, y con el nivel limpio se afina la fuerza
  for (let v = 0; v < 2; v++) {
    const razon = l.map((h) => {
      const nivel = pesada(
        (x) => 2 ** (-Math.abs(x.e - h.e) / 10),
        (x) => x.n / fza[x.q],
      );
      return { q: h.q, e: h.e, r: nivel ? h.n / nivel : 1 };
    });
    const tipo = [false, true].map((f) => {
      let w = 1,
        s = 1;
      for (const x of razon)
        if (finde(x.q) === f) {
          w += 0.5;
          s += 0.5 * x.r;
        }
      return s / w;
    });
    fza = fza.map((_, q) => {
      let w = 1.2,
        s = 1.2 * tipo[finde(q) ? 1 : 0];
      for (const x of razon)
        if (x.q === q) {
          const k = 2 ** (-x.e / 42);
          w += k;
          s += k * x.r;
        }
      return Math.max(0.05, s / w);
    });
  }
  const nivel = pesada(
    (h) => rec(h, 14),
    (h) => h.n / fza[h.q],
  );
  const err = Math.sqrt(
    pesada(
      (h) => rec(h, 28),
      (h) => (nivel ? (h.n / fza[h.q] / nivel - 1) ** 2 : 0),
    ),
  );
  // con pocos datos se admite más duda: nunca se promete de más
  return (para) => ({ media: nivel * fza[para], desv: nivel * fza[para] * Math.max(err, l.length < 7 ? 0.35 : 0.1), dias: l.length });
}
export const demanda = (hist: { dia: string; n: number }[], para: number, hoy: string) => modelo(hist, hoy)(para);
/** Qué parte de la venta del día ya pasó a esta hora, según a qué horas vende esta sede. */
export function curva(horas: number[], s: Pick<Sede, 'abre' | 'cierra'>): (h: number) => number {
  const t = horas.reduce((a, x) => a + x, 0),
    ab = Number(s.abre?.slice(0, 2) ?? 12),
    c0 = Number(s.cierra?.slice(0, 2) ?? 22),
    ci = c0 <= ab ? c0 + 24 : c0,
    largo = Math.max(1, ci - ab);
  const plano = (h: number) => Math.min(1, Math.max(0, (h - ab) / largo));
  if (t < 30) return plano;
  return (h) => {
    let a = 0;
    for (let k = 0; k < 24; k++) {
      const x = (k + 4) % 24,
        hh = x < 4 ? x + 24 : x;
      a += hh + 1 <= h ? horas[x] : hh < h ? horas[x] * (h - hh) : 0;
    }
    return Math.min(1, a / t);
  };
}

export type Nivel = 'nada' | 'hoy' | 'pedir' | 'bien' | 'sin';
export interface Pronostico {
  nivel: Nivel;
  hay: number | null;
  /** cuándo se acaba, en ms */ fin?: number;
  dias?: number;
  /** cuánto pedir, en la unidad del insumo */ pide?: number;
  paquetes?: number;
  aprende?: number;
  contado?: number;
  dudoso?: boolean;
  hoyUsa?: number;
  diario?: number;
}
const Z = 1.04; // 85 de cada 100 veces alcanza
export function pronosticar(
  i: Insumo,
  e: Existencia | null,
  hist: { dia: string; n: number }[],
  x: { hoy: string; ahora: number; usadoHoy: number; curva: (h: number) => number; sede: string },
): Pronostico {
  if (!e) return { nivel: 'sin', hay: null };
  const hay = Math.max(0, e.hay),
    base = { hay, contado: e.contado, dudoso: e.dudoso },
    d0 = new Date(x.ahora),
    h0 = d0.getHours() + d0.getMinutes() / 60,
    h = h0 < 4 ? h0 + 24 : h0;
  const min = i.minimo?.[x.sede],
    entrega = i.entrega ?? 1,
    q = semana(x.hoy),
    de = modelo(hist, x.hoy),
    dem = de(q);
  const faltan = Math.max(0, 5 - hist.length);
  if (hay <= 0) return { ...base, nivel: 'nada', aprende: faltan || undefined, ...pedido(i, 0, de, x.hoy, entrega) };
  if (faltan || dem.media <= 0)
    return {
      ...base,
      nivel: min && hay <= min ? 'pedir' : 'bien',
      aprende: faltan || undefined,
      pide: min && hay <= min ? empacar(i, min * 2 - hay).pide : undefined,
      paquetes: min && hay <= min ? empacar(i, min * 2 - hay).paquetes : undefined,
    };
  // hoy se corrige con lo que de verdad va vendido: si el viernes viene flojo, no alarma
  const va = x.curva(h),
    k = dem.media * 0.2,
    ritmo = Math.min(1.8, Math.max(0.6, (x.usadoHoy + k) / (dem.media * va + k))),
    resto = dem.media * (1 - va) * ritmo;
  if (hay < resto) {
    let g = h;
    while (g < 28 && dem.media * (x.curva(g) - va) * ritmo < hay) g += 0.25;
    return {
      ...base,
      nivel: 'hoy',
      fin: x.ahora + (g - h) * 3600_000,
      dias: 0,
      hoyUsa: Math.round(resto),
      diario: dem.media,
      ...pedido(i, hay, de, x.hoy, entrega),
    };
  }
  let s = hay - resto,
    n = 0;
  while (n < 30) {
    const d = de((q + n + 1) % 7);
    if (s - d.media < 0) break;
    s -= d.media;
    n++;
  }
  // para pedir se cuenta con un día malo, no con el promedio
  let s2 = hay - resto,
    m = 0,
    v2 = 0;
  while (m < 30) {
    const d = de((q + m + 1) % 7);
    v2 += d.desv ** 2;
    if (s2 - d.media - Z * Math.sqrt(v2) < 0) break;
    s2 -= d.media;
    m++;
  }
  const pedir = m < entrega + 1 || (!!min && hay <= min);
  return {
    ...base,
    nivel: pedir ? 'pedir' : 'bien',
    dias: n + 1,
    fin: x.ahora + (n + 1) * DIA,
    diario: dem.media,
    hoyUsa: Math.round(resto),
    ...(pedir ? pedido(i, hay, de, x.hoy, entrega) : {}),
  };
}
/** Nadie pide 982 gramos: se redondea hacia arriba a algo que se pueda decir. */
const redondo = (n: number) => {
  const s = Math.max(1, 5 * 10 ** (Math.floor(Math.log10(n)) - 1));
  return Math.ceil(n / s) * s;
};
const empacar = (i: Insumo, n: number) => {
  const t = i.paquete?.trae;
  const p = t ? Math.max(1, Math.ceil(n / t - 0.05)) : undefined;
  return n > 0 ? { pide: p ? p * t! : redondo(n), paquetes: p } : {};
};
/** Lo que hay que traer para cubrir lo que tarda en llegar más unos días, sin pasarse de lo que dura fresco. */
function pedido(i: Insumo, hay: number, de: (q: number) => Demanda, hoy: string, entrega: number) {
  const cubre = Math.min(i.dura ?? 7, i.cubre ?? 3) + entrega;
  let s = 0,
    v = 0;
  const q = semana(hoy);
  for (let k = 1; k <= cubre; k++) {
    const d = de((q + k) % 7);
    s += d.media;
    v += d.desv ** 2;
  }
  return empacar(i, s + Z * Math.sqrt(v) - hay);
}

/** Entre dos conteos se ve la verdad: si falta más de lo que dicen las recetas, algo se bota, se sirve de más o no se anota. */
export function realidad(
  i: Insumo,
  sede: string,
  movs: MovInv[],
  gs: { at: number; sede: string; u: Uso }[],
): { factor: number; veces: number } | null {
  const c = movs
    .filter((x) => x.insumo === i.id && x.sede === sede && x.tipo === 'conteo' && !x.deleted)
    .sort((a, b) => a.at - b.at)
    .slice(-5);
  let f = 1,
    n = 0;
  for (let k = 1; k < c.length; k++) {
    const a = c[k - 1],
      b = c[k],
      en = (t: number) => t > a.at && t <= b.at;
    const uso = gs.reduce((s, g) => s + (g.sede === sede && en(g.at) ? (g.u.get(i.id) ?? 0) : 0), 0);
    if (uso < (i.unidad === 'und' ? 8 : 400)) continue; // con tan poco, el error de pesar manda
    const entro = movs.reduce(
      (s, x) =>
        s +
        (x.insumo === i.id && !x.deleted && en(x.at)
          ? x.tipo === 'compra' && x.sede === sede
            ? x.n
            : x.tipo === 'traslado'
              ? x.a === sede
                ? x.n
                : x.sede === sede
                  ? -x.n
                  : 0
              : x.tipo === 'merma' && x.sede === sede
                ? -x.n
                : 0
          : 0),
      0,
    );
    const r = Math.min(1.6, Math.max(0.6, (a.n + entro - b.n) / uso));
    f = n ? f * 0.5 + r * 0.5 : r;
    n++;
  }
  return n ? { factor: f, veces: n } : null;
}

// ------------------------------------------------------------------ lo que se deduce de la carta
export const cantidad = (n: number, u: Insumo['unidad']) => {
  const f = (x: number, d = 1) => x.toLocaleString('es-CO', { maximumFractionDigits: d });
  return u === 'und' ? f(n, 0) : Math.abs(n) >= 1000 ? `${f(n / 1000)} ${u === 'g' ? 'kg' : 'L'}` : `${f(n, 0)} ${u}`;
};
/** Para cuántos platos alcanza lo que hay. */
export function alcanza(p: Producto, hay: (i: string) => number | null): number | null {
  let m = Infinity;
  for (const x of p.gasta ?? []) {
    const h = hay(x.i);
    if (h != null && x.n > 0) m = Math.min(m, Math.floor(Math.max(0, h) / x.n));
  }
  return Number.isFinite(m) ? m : null;
}
/** Cuánto cuesta hacerlo. Solo si TODOS sus insumos tienen precio: un costo a medias engaña. */
export function costo(p: Producto, ins: Map<string, Insumo>): number | null {
  if (!p.gasta?.length) return null;
  let s = 0;
  for (const x of p.gasta) {
    const q = ins.get(x.i)?.paquete;
    if (!q?.precio || !q.trae) return null;
    s += (x.n * q.precio) / q.trae;
  }
  return Math.round(s);
}
const UND = /^(pan|salchicha|huevo|carne (de hamburguesa|artesanal)|gaseosa|patac[oó]n|bolsa|vaso|caja|jam[oó]n)/i,
  ML = /salsa|bbq|teriyaki|hogao|guacamole/i;
export const unidadDe = (n: string): Insumo['unidad'] => (UND.test(n) ? 'und' : ML.test(n) ? 'ml' : 'g');
const PAN: Record<string, string> = { prenzados: 'Pan de prenzao', hamburguesas: 'Pan de hamburguesa', hotdogs: 'Pan de hot dog' };
/** Los insumos que ya están escritos en la carta, y en qué platos van. El pan y la bolsa se agregan porque la carta no los nombra. */
export function propuestos(carta: Producto[]): { nombre: string; unidad: Insumo['unidad']; platos: string[]; porPedido?: Canal[] }[] {
  const m = new Map<string, { nombre: string; platos: Set<string> }>(),
    pon = (n: string, p: string) => {
      const k = llano(n),
        y = m.get(k);
      y ? y.platos.add(p) : m.set(k, { nombre: n, platos: new Set([p]) });
    };
  for (const p of carta) {
    if (!p.active || p.deleted) continue;
    if (PAN[p.category]) pon(PAN[p.category], p.id);
    if (!['prenzados', 'hamburguesas', 'hotdogs', 'salchipapas', 'patacones', 'mazorcada'].includes(p.category)) continue;
    for (const x of ingredientesDe(p)) {
      const c = corto(x);
      if (!/^(pan\b|salsas$|vegetales)/i.test(c)) pon(c, p.id);
    }
  }
  return [
    ...[...m.values()]
      .map((x) => ({ nombre: x.nombre, unidad: unidadDe(x.nombre), platos: [...x.platos] }))
      .sort((a, b) => b.platos.length - a.platos.length),
    { nombre: 'Bolsa kraft', unidad: 'und' as const, platos: [], porPedido: ['llevar', 'domicilio'] as Canal[] },
  ];
}
/** «150 g de carne artesanal» ya dice cuánto lleva: eso no se vuelve a preguntar. */
export function gramosEscritos(p: Producto, nombre: string): number | undefined {
  for (const x of ingredientesDe(p))
    if (llano(corto(x)) === llano(nombre)) {
      const g = x.match(/(\d+) ?g\b/);
      if (g) return Number(g[1]);
    }
  return undefined;
}
export const decir = (i: Insumo, p: Pronostico, ahora = Date.now()): string => {
  const n = bajar(i.nombre);
  if (p.nivel === 'sin') return 'Falta el primer conteo';
  if (p.nivel === 'nada') return `Ya no hay ${n}`;
  if (p.nivel === 'hoy') {
    const d = new Date(p.fin!),
      m = Math.round(d.getMinutes() / 30) * 30,
      x = new Date(d.setMinutes(m));
    return `Se acaba hoy, como a las ${x.getHours() % 12 || 12}${x.getMinutes() ? ':30' : ''} ${x.getHours() < 12 ? 'am' : 'pm'}`;
  }
  if (p.aprende) return p.nivel === 'pedir' ? 'Queda poco' : `Todavía aprende: faltan ${p.aprende} días de ventas`;
  if (p.dias! >= 30) return 'Alcanza para más de un mes';
  const f = new Date(ahora + p.dias! * DIA).toLocaleDateString('es-CO', {
    weekday: 'long',
    ...(p.dias! > 6 ? { day: 'numeric', month: 'long' } : {}),
  });
  return p.dias === 1 ? 'Alcanza hasta mañana' : `Alcanza hasta el ${f}`;
};

/** «Bloques» → «bloque», «Cartones» → «cartón», «Costales» → «costal». */
export const uno = (varios: string) => {
  const x = varios.trim().toLowerCase();
  if (/ones$/.test(x)) return x.replace(/ones$/, 'ón');
  return /[aeiou][lnrd]es$/.test(x) ? x.slice(0, -2) : x.replace(/s$/, '');
};
export const enPaquetes = (i: Insumo, n: number) => `${n} ${n === 1 ? uno(i.paquete!.nombre) : i.paquete!.nombre.toLowerCase()}`;
