// Hoy, ayer, este viernes, la semana pasada: la app sabe qué días son.
import { moverDia } from '../nucleo/formato';
import { llano } from '../nucleo/texto';
import { calcular } from './calculo';

export type Args = Record<string, unknown>;
export const txt = (x: unknown) => (typeof x === 'string' || typeof x === 'number' ? String(x).trim() : ''),
  num = (x: unknown) => (typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? calcular(x) : undefined);
export const SEM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const semana = (d: string) => {
  const [y, m, x] = d.split('-').map(Number);
  return SEM[new Date(Date.UTC(y, m - 1, x)).getUTCDay()];
};
/** El último día ya cerrado que cayó en ese día de la semana. */
export const ultimo = (q: string, hoy: string) => {
  let d = moverDia(hoy, -1);
  while (semana(d) !== q) d = moverDia(d, -1);
  return d;
};
export function dia(x: unknown, hoy: string, si = hoy): string {
  const t = llano(txt(x));
  if (!t) return si;
  if (t === 'hoy') return hoy;
  if (t === 'ayer') return moverDia(hoy, -1);
  if (t === 'manana') return moverDia(hoy, 1);
  const q = SEM.findIndex((s) => llano(s) === t);
  if (q >= 0) for (let i = 0; i < 7; i++) if (semana(moverDia(hoy, i)) === SEM[q]) return moverDia(hoy, i);
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  throw new Error('Esa fecha no se entiende. Usa hoy, ayer o AAAA-MM-DD');
}
/** Los periodos los resuelve la app: a la IA se le enredan los calendarios. */
export function periodo(a: Args, s: { dia: string }): [string, string] {
  const h = s.dia,
    p = llano(txt(a.periodo)).replace(/\s/g, '_'),
    q = SEM.indexOf(semana(h)),
    lunes = moverDia(h, -((q + 6) % 7));
  switch (p) {
    case 'hoy':
      return [h, h];
    case 'ayer':
      return [moverDia(h, -1), moverDia(h, -1)];
    case 'esta_semana':
      return [lunes, h];
    case 'semana_pasada':
      return [moverDia(lunes, -7), moverDia(lunes, -1)];
    case 'este_mes':
      return [`${h.slice(0, 8)}01`, h];
    case 'mes_pasado': {
      const f = moverDia(`${h.slice(0, 8)}01`, -1);
      return [`${f.slice(0, 8)}01`, f];
    }
    case 'ultimos_7':
    case 'ultimos_30':
    case 'ultimos_56':
      return [moverDia(h, 1 - Number(p.slice(8))), h];
  }
  const d = SEM.find((x) => llano(x) === p);
  if (d) {
    const u = d === semana(h) ? h : ultimo(d, h);
    return [u, u];
  }
  let x = dia(a.desde, h),
    y = dia(a.hasta, h, a.desde ? dia(a.desde, h) : h);
  if (x > y) [x, y] = [y, x];
  if (moverDia(x, 400) < y) x = moverDia(y, -400);
  return [x, y];
}

const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** «2026-12-18» se lee «18 de diciembre». */
export const fechasHumanas = (t: string) =>
  t.replace(/\b20\d{2}-(\d{2})-(\d{2})\b/g, (x, m, d) => (MES[Number(m) - 1] ? `${Number(d)} de ${MES[Number(m) - 1]}` : x));
