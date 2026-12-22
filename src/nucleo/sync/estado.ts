import { useSyncExternalStore } from 'react';
import { db, PRACTICA, sinDisco } from '../datos';

export interface EstadoSincro { vinculado: boolean; rutas: { url: string; ok: boolean }[]; pendientes: number; ultimo?: number; listo: boolean; recibidos: number; relojMalo?: boolean }
let e: EstadoSincro = { vinculado: false, rutas: [], pendientes: 0, listo: false, recibidos: 0 };
const oy = new Set<() => void>();
export function publicar(c: Partial<EstadoSincro>) {
  if (Object.entries(c).every(([k, v]) => JSON.stringify(e[k as keyof EstadoSincro]) === JSON.stringify(v))) return;
  e = { ...e, ...c };
  oy.forEach((o) => o());
}
export const useSincro = () => useSyncExternalStore((o) => (oy.add(o), () => void oy.delete(o)), () => e);

/** El motor pesa más que toda la pantalla de venta: se carga después de pintar. */
export const motor = async () => (await import('./motor')).motor;
export async function arrancarSincro() {
  if (PRACTICA || sinDisco) return;
  const cfg = (await db.table('kv').get('sync'))?.value as { secret?: string } | undefined;
  if (cfg?.secret) await (await motor()).iniciar();
}
