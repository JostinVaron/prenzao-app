import { useSyncExternalStore } from 'react';
import { db, PRACTICA, sinDisco } from '../datos';

/** enVivo: conexión directa. respaldo: consulta cada pocos segundos. sin: no hay internet. */
export type Conexion = 'enVivo' | 'respaldo' | 'sin';
export interface EstadoSincro { vinculado: boolean; conexion: Conexion; desde?: number; pendientes: number; ultimo?: number; listo: boolean; recibidos: number; demora?: number; relojMalo?: boolean }
let e: EstadoSincro = { vinculado: false, conexion: 'sin', pendientes: 0, listo: false, recibidos: 0 };
const oy = new Set<() => void>();
export const verSincro = () => e;
export function publicar(c: Partial<EstadoSincro>) {
  if (Object.entries(c).every(([k, v]) => e[k as keyof EstadoSincro] === v)) return;
  if (c.conexion && c.conexion !== e.conexion) c.desde = Date.now();
  e = { ...e, ...c };
  oy.forEach((o) => o());
}
export const useSincro = () => useSyncExternalStore((o) => (oy.add(o), () => void oy.delete(o)), () => e);

export const motor = async () => (await import('./motor')).motor;
export async function arrancarSincro() {
  if (PRACTICA || sinDisco) return;
  const cfg = (await db.table('kv').get('sync'))?.value as { secret?: string } | undefined;
  if (cfg?.secret) await (await motor()).iniciar();
}
