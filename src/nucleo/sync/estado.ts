import { useSyncExternalStore } from 'react';
import { db, PRACTICA, sinDisco } from '../datos';

/** enVivo: conexión directa. respaldo: consulta cada pocos segundos. sin: no hay internet. */
export type Conexion = 'enVivo' | 'respaldo' | 'sin';
export interface EstadoSincro {
  vinculado: boolean;
  conexion: Conexion;
  desde?: number;
  pendientes: number;
  ultimo?: number;
  listo: boolean;
  recibidos: number;
  demora?: number;
  relojMalo?: boolean;
  nivel?: number;
  /** la clave ya no basta: hay que escanear un código nuevo */ sinPase?: boolean;
  menuV?: string;
}
let e: EstadoSincro = { vinculado: false, conexion: 'sin', pendientes: 0, listo: false, recibidos: 0 };
const oy = new Set<() => void>();
export const verSincro = () => e;
export function publicar(c: Partial<EstadoSincro>) {
  if (Object.entries(c).every(([k, v]) => e[k as keyof EstadoSincro] === v)) return;
  if (c.conexion && c.conexion !== e.conexion) c.desde = Date.now();
  e = { ...e, ...c };
  oy.forEach((o) => o());
}
export const useSincro = () =>
  useSyncExternalStore(
    (o) => (oy.add(o), () => void oy.delete(o)),
    () => e,
  );

/** Clientes que están pagando en la página: todavía no son pedidos. */
export interface Esperando {
  id: string;
  sede: string;
  numero: number;
  nombre: string;
  celular?: string;
  valor: number;
  at: number;
  estado: string;
  aviso?: number;
  quien?: string;
  lector: boolean;
}
let esperan: Esperando[] = [];
export function ponerEsperan(l: Esperando[]) {
  if (JSON.stringify(l) === JSON.stringify(esperan)) return;
  esperan = l;
  oy.forEach((o) => o());
}
export const verEsperan = () => esperan;
export const useEsperan = () =>
  useSyncExternalStore(
    (o) => (oy.add(o), () => void oy.delete(o)),
    () => esperan,
  );

export const motor = async () => (await import('./motor')).motor;
export async function arrancarSincro() {
  if (PRACTICA || sinDisco) return;
  const cfg = (await db.table('kv').get('sync'))?.value as { secret?: string } | undefined;
  if (cfg?.secret) await (await motor()).iniciar();
}
