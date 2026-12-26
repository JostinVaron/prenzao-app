// Lo que comparten todas las partes del servidor.
import type { Puerta } from './puerta';
import type { Sala } from './sala';

export interface Env {
  SALA: DurableObjectNamespace<Sala>;
  PUERTA: DurableObjectNamespace<Puerta>;
  ASSETS: Fetcher;
  WOMPI_PUB?: string;
  WOMPI_INT?: string;
  WOMPI_EVT?: string;
  ACTIVACION: string;
  AI?: Ai;
  IA_PRUEBA?: string;
  AMBIENTE?: string;
  /** sedes que todavía no abren, separadas por comas; el día que abra una, se quita de wrangler.jsonc */
  POR_ABRIR?: string;
  SIN_LIMITE?: string;
}
const enc = new TextEncoder();
export const sha = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const json = (v: unknown, status = 200) =>
  Response.json(v, { status, headers: { 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' } });
export const mal = (m: string, status = 400) => json({ error: m }, status);

/** Un cuerpo roto es culpa de quien lo manda: se contesta 400, no 500. */
export class Roto extends Error {}
export async function cuerpo<T = Record<string, unknown>>(req: Request, max = 20_000): Promise<T> {
  if (Number(req.headers.get('content-length') ?? 0) > max) throw new Roto('Demasiado grande');
  // se lee por partes: quien miente sobre el tamaño no alcanza a llenar la memoria
  let t = '';
  if (req.body) {
    const l = req.body.pipeThrough(new TextDecoderStream()).getReader();
    for (;;) {
      const { done, value } = await l.read();
      if (done) break;
      t += value;
      if (t.length > max) {
        await l.cancel();
        throw new Roto('Demasiado grande');
      }
    }
  }
  let v: unknown;
  try {
    v = JSON.parse(t || '{}');
  } catch {
    throw new Roto('No se entiende lo que llegó');
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Roto('No se entiende lo que llegó');
  return v as T;
}
/** Solo la página y la app de Prenzao pueden leer las respuestas desde un navegador. */
const DE_CASA = /^(https:\/\/((www|pruebas)\.)?prenzao\.com|https:\/\/localhost|capacitor:\/\/localhost)$/,
  DE_PRUEBA = /^http:\/\/localhost(:\d+)?$/;
export function origen(req: Request, env: Env): Record<string, string> {
  const o = req.headers.get('origin') ?? '',
    va = DE_CASA.test(o) || (env.AMBIENTE !== 'oficial' && DE_PRUEBA.test(o));
  return {
    vary: 'origin',
    ...(va
      ? {
          'access-control-allow-origin': o,
          'access-control-allow-headers': 'authorization,content-type,x-pase',
          'access-control-allow-methods': 'GET,POST,OPTIONS',
          'access-control-max-age': '86400',
        }
      : {}),
  };
}
/** Cuenta golpes en disco: apagar y prender el servidor no le da otra oportunidad a nadie. */
export function frenar(sql: SqlStorage, env: Env, k: string, n: number, ms: number) {
  if (env.SIN_LIMITE === '1') return false;
  const ya = Date.now();
  sql.exec('CREATE TABLE IF NOT EXISTS freno(k TEXT NOT NULL, at INTEGER NOT NULL)');
  sql.exec('DELETE FROM freno WHERE at<?', ya - 86400_000);
  const c = sql.exec('SELECT COUNT(*) c FROM freno WHERE k=? AND at>?', k, ya - ms).one().c as number;
  if (c < n * 3) sql.exec('INSERT INTO freno(k,at) VALUES(?,?)', k, ya); // quien insiste no llena el disco
  return c >= n;
}
