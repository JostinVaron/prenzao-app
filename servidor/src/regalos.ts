// Cupones de regalo impresos. Aquí solo van las huellas: con este archivo no se puede armar un cupón.
// El QR abre prenzao.com/?regalo=CÓDIGO. Ya están en papel: ni la dirección ni la forma de calcular la huella se cambian.
import type { Env } from './base';
import { huellaDe } from './tarjeta';

const NAVIDAD_2026 = [
  '16feb7c97e84033f5a505f1cf6c2886e2874222ef6f8282551a90cce7a85d739',
  '5fc7e5c5a6278a33a34f5f74141a6ca652325975cc5d52d29161d551f82726bc',
  '7b479614916e17bf199b30fa0d2df0a48a3d879607bf9f3161d1f6f33bc6015a',
  'f39700f856a7dcda090d06af155723971477f9c4cacbb54a8ab15ca5dc8b47dd',
  'e871fa2db396b0948faf6de070952328540f042b619ac5bcf178a505b81e8b6d',
];
const DE_PRUEBA = 'c582c5ac49618b5dae28b8d1b658d83bb0eb8d0cadcc3f2a3f6c3da942422149'; // solo sirve en pruebas.prenzao.com
const SEDE = 'tunal';

export type Regalo = { estado: 'sirve' | 'usado' | 'no' | 'otra'; at?: number };
/** Con «para» queda gastado. Se puede repetir con el mismo «para»: si se cae la señal a la mitad, no se pierde el regalo. */
export async function regalo(sql: SqlStorage, env: Env, x: { codigo?: string; sede?: string; para?: string }, eq: string): Promise<Regalo> {
  const c = String(x.codigo ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
  const h = await huellaDe(c);
  if (!NAVIDAD_2026.includes(h) && !(env.AMBIENTE === 'pruebas' && h === DE_PRUEBA)) return { estado: 'no' };
  if (x.sede !== SEDE) return { estado: 'otra' };
  sql.exec('CREATE TABLE IF NOT EXISTS regalos(h TEXT PRIMARY KEY, para TEXT NOT NULL, at INTEGER NOT NULL, eq TEXT NOT NULL) WITHOUT ROWID');
  const para = String(x.para ?? '').slice(0, 64);
  if (para) sql.exec('INSERT OR IGNORE INTO regalos(h,para,at,eq) VALUES(?,?,?,?)', h, para, Date.now(), eq); // el primero que llega se lo queda
  const y = sql.exec('SELECT para,at FROM regalos WHERE h=?', h).toArray()[0];
  return !y || (para && y.para === para) ? { estado: 'sirve' } : { estado: 'usado', at: Number(y.at) };
}
/** Para la tarjeta de la página: cuándo se usó, o null. */
export function verRegalo(sql: SqlStorage, h: string): number | null {
  sql.exec('CREATE TABLE IF NOT EXISTS regalos(h TEXT PRIMARY KEY, para TEXT NOT NULL, at INTEGER NOT NULL, eq TEXT NOT NULL) WITHOUT ROWID');
  return (sql.exec('SELECT at FROM regalos WHERE h=?', h).toArray()[0]?.at as number) ?? null;
}
export type Usado = { h: string; para: string; at: number; eq: string };
const TABLA = 'CREATE TABLE IF NOT EXISTS regalos(h TEXT PRIMARY KEY, para TEXT NOT NULL, at INTEGER NOT NULL, eq TEXT NOT NULL) WITHOUT ROWID';
export function usadosDe(sql: SqlStorage): Usado[] {
  sql.exec(TABLA);
  return sql.exec('SELECT h,para,at,eq FROM regalos').toArray() as unknown as Usado[];
}
export function ponerUsados(sql: SqlStorage, l: Usado[]) {
  sql.exec(TABLA);
  for (const x of l) sql.exec('INSERT OR IGNORE INTO regalos(h,para,at,eq) VALUES(?,?,?,?)', x.h, x.para, x.at, x.eq);
}
