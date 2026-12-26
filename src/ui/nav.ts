// Llevar a alguien directo a donde se resuelve algo, desde cualquier pantalla.
import type { Puesto } from '../nucleo/tipos';
export interface Destino {
  p: Puesto;
  v?: string;
  id?: string;
}
let fn: (d: Destino) => void = () => {},
  pedido: Destino | null = null;
export const alIr = (f: (d: Destino) => void) => {
  fn = f;
};
export function irA(d: Destino) {
  pedido = d;
  fn(d);
}
/** La pantalla que se abre pregunta si la mandaron a un sitio en especial. Se contesta una sola vez. */
export const destino = (p: Puesto) => {
  if (pedido?.p !== p) return null;
  const d = pedido;
  pedido = null;
  return d;
};
