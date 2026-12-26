// Sesión de ESTE equipo: se abre con PIN y se cierra sola si nadie lo toca.
import { useSyncExternalStore } from 'react';
import { ajustar, anotar, PRACTICA, verAjustes } from '../nucleo/datos';

let abierta = PRACTICA;
let ultimo = Date.now();
let vencida = false; // pasó el tiempo en un puesto que no se bloquea (cocina): pide PIN al salir de ahí
let exento = false;
const oy = new Set<() => void>();
const avisar = () => oy.forEach((o) => o());
export const useSesion = () =>
  useSyncExternalStore(
    (o) => (oy.add(o), () => void oy.delete(o)),
    () => abierta,
  );

export async function abrirSesion(personId: string) {
  abierta = true;
  vencida = false;
  ultimo = Date.now();
  await ajustar({ personId });
  if (!PRACTICA) void anotar('entrada', 'Entró');
  avisar();
}
export function cerrarSesion() {
  if (PRACTICA || !abierta) return;
  abierta = false;
  avisar();
}
/** La cocina no se bloquea: manos ocupadas y pantalla siempre a la vista. */
export const noBloquear = (v: boolean) => {
  exento = v;
  if (!v && vencida) cerrarSesion();
};
const limite = () => verAjustes().bloqueoMin * 60000;
const pasado = () => limite() > 0 && Date.now() - ultimo > limite();
if (typeof addEventListener !== 'undefined') {
  addEventListener(
    'pointerdown',
    () => {
      if (abierta && pasado() && exento) vencida = true;
      ultimo = Date.now();
    },
    true,
  );
  setInterval(() => {
    if (abierta && !exento && verAjustes()?.personId && pasado()) cerrarSesion();
  }, 10000);
}
