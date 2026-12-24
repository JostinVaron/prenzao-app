// Solo existe en la compilación de pruebas (VITE_PRUEBA=1). Deja que la prueba de estrés mueva la app por dentro.
import { ajustar, db, guardar, guardarNegocio, guardarSede, mem, olvidar, uid } from './nucleo/datos';
import {
  aceptar,
  avanzar,
  cambiarMinutos,
  cancelar,
  crearPedido,
  devolverPlata,
  editarPedido,
  marcarVisto,
  pagar,
  nuevoPago,
} from './nucleo/pedidos';
import { flujo } from './nucleo/cuentas';
import { canon } from './nucleo/fusion';
import { motor } from './nucleo/sync/motor';
import { irA } from './ui/nav';
import { verEsperan, verSincro } from './nucleo/sync/estado';
(window as unknown as Record<string, unknown>).pz = {
  ajustar,
  db,
  guardar,
  guardarNegocio,
  guardarSede,
  mem,
  olvidar,
  uid,
  aceptar,
  avanzar,
  cambiarMinutos,
  cancelar,
  devolverPlata,
  marcarVisto,
  flujo,
  esperan: verEsperan,
  crearPedido,
  editarPedido,
  pagar,
  nuevoPago,
  canon,
  motor,
  estado: verSincro,
  ir: irA,
  respaldo: async () => (await import('./nucleo/respaldo')).textoRespaldo(),
  restaurar: async (t: string) => (await import('./nucleo/respaldo')).importarRespaldo(new File([t], 'r.json')),
  modelo: async (m: string) => (await import('./ia/pedir')).conModelo(m),
  copia: async () => {
    const m = await import('./nucleo/copias');
    await m.hacerCopia(true);
    return m.copias();
  },
};
