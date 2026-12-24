// Las lecciones corren sobre la base de práctica, recién hecha: se toca todo de verdad y nada se daña.
import { useSyncExternalStore } from 'react';
import { PRACTICA } from '../nucleo/datos';
import type { Leccion } from './textos';

const DEMO = import.meta.env.VITE_DEMO === '1';
const g = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const p = (k: string, v: string | null) => {
  try {
    v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch {
    /* sin almacenamiento */
  }
};
let activa: { l: Leccion; n: number } | null = null; // n cambia al repetir
const oy = new Set<() => void>();
const poner = (l: Leccion | null) => {
  activa = l ? { l, n: Date.now() } : null;
  oy.forEach((o) => o());
};
export const useLeccion = () =>
  useSyncExternalStore(
    (o) => (oy.add(o), () => void oy.delete(o)),
    () => activa,
  );

export function empezar(l: Leccion) {
  p('pz.guia', l);
  if (g('pz.practica') !== '1' && !PRACTICA) p('pz.guia-vuelve', '1'); // al terminar, regresa a los datos de verdad
  if (!DEMO) p('pz.practica', '1');
  DEMO ? location.reload() : location.replace(location.pathname);
}
export const pendiente = () => g('pz.guia') as Leccion | null;
export function arrancar() {
  const l = pendiente();
  p('pz.guia', null);
  if (l) poner(l);
}
export const hechas = (): string[] => JSON.parse(g('pz.lecciones') ?? '[]');
export function terminar(l: Leccion, completa: boolean) {
  if (completa) p('pz.lecciones', JSON.stringify([...new Set([...hechas(), l])]));
  poner(null);
}
export function salir() {
  if (g('pz.guia-vuelve') !== '1') return;
  p('pz.guia-vuelve', null);
  p('pz.practica', '0');
  location.replace(location.pathname);
}
