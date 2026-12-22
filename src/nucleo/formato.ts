export function dinero(n: number): string {
  const v = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+$)/g, '.');
  return `${n < 0 ? '−' : ''}$${v}`;
}

/** Día de trabajo: antes de la hora de corte cuenta como el día anterior. */
export function diaDe(ts: number, corte = 4): string {
  const d = new Date(ts);
  if (d.getHours() < corte) d.setDate(d.getDate() - 1);
  return clave(d);
}
const clave = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function inicioDelDia(dia: string, corte = 4): number {
  const [y, m, d] = dia.split('-').map(Number);
  return new Date(y, m - 1, d, corte).getTime();
}
export function moverDia(dia: string, n: number): string {
  const [y, m, d] = dia.split('-').map(Number);
  return clave(new Date(y, m - 1, d + n, 12));
}

export function hora(ts: number): string {
  const d = new Date(ts);
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
export const horaCorta = (h: number) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function nombreDia(dia: string, hoy: string): string {
  if (dia === hoy) return 'Hoy';
  if (dia === moverDia(hoy, -1)) return 'Ayer';
  const [y, m, d] = dia.split('-').map(Number);
  return `${DIAS[new Date(y, m - 1, d).getDay()]} ${d} ${MESES[m - 1]}`;
}
export const diaCorto = (dia: string) => {
  const [y, m, d] = dia.split('-').map(Number);
  return `${DIAS[new Date(y, m - 1, d).getDay()].slice(0, 3)} ${d}`;
};

export const minutos = (desde: number, ahora = Date.now()) => Math.max(0, Math.floor((ahora - desde) / 60000));
export function hace(ts: number, ahora = Date.now()): string {
  const m = minutos(ts, ahora);
  if (m < 1) return 'ahora';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h ${m % 60} min` : `${Math.floor(h / 24)} d`;
}
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
export const soloDigitos = (s: string) => s.replace(/\D/g, '');
export const celular = (s = '') => {
  const d = soloDigitos(s);
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : s;
};
/** Quita emojis y signos que nuestra letra no tiene (textos que escriben los clientes). */
export const limpiar = (s: string) => s.replace(/[^\u0020-\u024F\u2013-\u2026\n]/g, '').replace(/[ \t]{2,}/g, ' ');
export const primerNombre = (s = '') => s.trim().split(/\s+/)[0] ?? '';
