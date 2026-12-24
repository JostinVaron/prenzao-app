// Lo que solo existe en el teléfono: timbrar con la app cerrada y leer el aviso del banco para dar por pago un pedido.
import { reportar } from './fallas';
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { useSyncExternalStore } from 'react';
import { anotar, mem, PRACTICA, verNegocio } from './datos';
import { dinero } from './formato';
import { pagar } from './pedidos';
import { cruzar, entro, type AvisoBanco } from './plata';
import { platform, toque } from './plataforma';
import { sonar } from './sonido';
import { verSincro } from './sync/estado';

interface GuardiaP {
  poner(o: { on: boolean; url: string; clave: string; horas: number[][] }): Promise<void>;
  estado(): Promise<EstadoGuardia>;
  bateria(): Promise<void>;
  ajustesAvisos(): Promise<void>;
  probar(): Promise<void>;
}
export interface EstadoGuardia {
  on: boolean;
  corriendo: boolean;
  ultima: number;
  avisos: boolean;
  bateria: boolean;
}
interface AvisosP {
  estado(): Promise<EstadoAvisos>;
  permiso(): Promise<void>;
  datosApp(): Promise<void>;
  aprender(o: { min: number }): Promise<void>;
  fijar(o: { pkg: string; on: boolean }): Promise<void>;
  tomar(): Promise<{ l: AvisoBanco[] }>;
  soltar(o: { ids: string[] }): Promise<void>;
  addListener(e: 'llego', f: () => void): Promise<PluginListenerHandle>;
}
export interface EstadoAvisos {
  permiso: boolean;
  bancos: { pkg: string; app: string }[];
  aprende: boolean;
  vistos: AvisoBanco[];
}
export const enAndroid = platform === 'android';
export const Guardia = registerPlugin<GuardiaP>('Guardia');
export const Avisos = registerPlugin<AvisosP>('Avisos');

const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
/** Deja el equipo pendiente de los pedidos con la app cerrada. Se llama al conectar y cuando cambia el horario. */
export async function montarGuardia(on: boolean, url = '', clave = '') {
  if (!enAndroid || PRACTICA) return;
  const horas = verNegocio()
    .sedes.filter((s) => s.web !== false && s.abre && s.cierra)
    .map((s) => [min(s.abre!), min(s.cierra!)]);
  await Guardia.poner({ on: on && !!url, url, clave, horas }).catch((e) => reportar(e, 'guardia'));
}

/** Pagos que llegaron y nadie sabe de quién son: los asigna una persona. */
export interface Suelto extends AvisoBanco {
  valor: number;
  dudas: string[];
}
let sueltos: Suelto[] = [];
const oyen = new Set<() => void>();
const poner = (l: Suelto[]) => {
  if (JSON.stringify(l) === JSON.stringify(sueltos)) return;
  sueltos = l;
  oyen.forEach((f) => f());
};
export const useSueltos = () =>
  useSyncExternalStore(
    (f) => {
      oyen.add(f);
      return () => oyen.delete(f);
    },
    () => sueltos,
  );
let alPagar: (t: string) => void = () => {};
export const alConfirmar = (f: typeof alPagar) => {
  alPagar = f;
};

const pagoDe = (a: AvisoBanco, valor: number) => ({
  id: `av-${a.id}`,
  metodo: 'transferencia' as const,
  cuenta: 'Llave Bre-B',
  monto: valor,
  at: a.at,
});
let andando = false;
export async function revisarPagos() {
  if (andando || PRACTICA) return;
  andando = true;
  let espera = false;
  try {
    const { l } = await Avisos.tomar(),
      fuera: string[] = [],
      quedan: Suelto[] = [];
    for (const a of l) {
      const v = entro(a.texto);
      if (!v || Date.now() - a.at > 20 * 3600_000) {
        fuera.push(a.id);
        continue;
      }
      if (!a.srv && verSincro().vinculado && Date.now() - a.at < 25_000) {
        espera = true;
        continue;
      } // primero le preguntamos a la página si es de un pedido en línea
      const c = cruzar(a, v, mem.orders.todos());
      if ('id' in c) {
        const o = await pagar(c.id, [pagoDe(a, v)]);
        fuera.push(a.id);
        if (o) {
          sonar('cobrado');
          toque.success();
          alPagar(`Pagó ${o.customer?.name || `el ${o.number}`}: ${dinero(v)}`);
          void anotar('caja', `${a.app} confirmó ${dinero(v)} del ${o.number}`);
        }
      } else quedan.push({ ...a, valor: v, dudas: c.dudas });
    }
    if (fuera.length) await Avisos.soltar({ ids: fuera });
    if (quedan.length > sueltos.length) {
      sonar('pendiente');
      toque.warn();
    }
    poner(quedan);
  } catch {
    /* no hay lector en este equipo */
  } finally {
    andando = false;
    if (espera) setTimeout(() => void revisarPagos(), 4000);
  }
}
export async function asignar(s: Suelto, pedido?: string) {
  if (pedido) await pagar(pedido, [pagoDe(s, s.valor)]);
  await Avisos.soltar({ ids: [s.id] });
  poner(sueltos.filter((x) => x.id !== s.id));
}
export function vigilarPagos() {
  if (!enAndroid || PRACTICA) return () => {};
  const h = Avisos.addListener('llego', () => void revisarPagos()).catch((e) => reportar(e, 'avisos del banco')),
    t = setInterval(() => void revisarPagos(), 20000);
  void revisarPagos();
  return () => {
    clearInterval(t);
    void h.then((x) => x?.remove());
  };
}
