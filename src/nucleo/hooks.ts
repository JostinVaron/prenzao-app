import { useMemo, useSyncExternalStore } from 'react';
import { hoy, useAjustes, useNegocio, useTabla } from './datos';
import { desdeCocina, estadoPago, etiquetas, sinPagar } from './cuentas';
import type { Pedido } from './tipos';

// Un solo reloj para toda la app: menos trabajo y todos los tiempos cambian a la vez.
let ahora = Date.now();
const oy = new Set<() => void>();
let t: ReturnType<typeof setInterval> | null = null;
const latido = () => {
  ahora = Date.now();
  oy.forEach((o) => o());
};
export function useAhora(): number {
  return useSyncExternalStore(
    (o) => {
      oy.add(o);
      t ??= setInterval(latido, 10000);
      return () => {
        oy.delete(o);
        if (!oy.size && t) (clearInterval(t), (t = null));
      };
    },
    () => ahora,
  );
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => !document.hidden && latido());

export function useHoy(): string {
  useNegocio();
  useAhora();
  return hoy();
}

export const ACTIVOS = ['preparando', 'listo', 'enviado'];

/** Pedidos de la sede de este equipo, ya clasificados. */
export function usePedidos(sede?: string) {
  const todos = useTabla('orders');
  const mia = useAjustes().sede;
  const s = sede ?? mia;
  const dia = useHoy();
  return useMemo(() => {
    const propios = todos.filter((o) => o.sede === s && !o.deleted);
    const porHora = (a: Pedido, b: Pedido) => a.createdAt - b.createdAt;
    const activos = propios.filter((o) => ACTIVOS.includes(o.status)).sort(porHora);
    return {
      activos: activos.filter((o) => !sinPagar(o)),
      porAceptar: propios.filter((o) => o.status === 'nuevo').sort(porHora),
      cocina: activos
        .filter((o) => o.status === 'preparando' && !sinPagar(o))
        .sort((a, b) => Number(!!b.customer?.urgent) - Number(!!a.customer?.urgent) || desdeCocina(a) - desdeCocina(b)),
      listos: activos.filter((o) => o.status === 'listo').sort((a, b) => a.statusAt - b.statusAt),
      camino: activos.filter((o) => o.status === 'enviado').sort((a, b) => a.statusAt - b.statusAt),
      porCobrar: propios.filter((o) => o.status !== 'cancelado' && o.status !== 'nuevo' && estadoPago(o) === 'pendiente').sort(porHora),
      hoy: propios.filter((o) => o.dayKey === dia).sort((a, b) => b.createdAt - a.createdAt),
      propios,
    };
  }, [todos, s, dia]);
}

export function useEtiquetas(): (o: Pick<Pedido, 'id' | 'number'>) => string {
  const todos = useTabla('orders');
  const m = useMemo(() => etiquetas(todos), [todos]);
  return (o) => m.get(o.id) ?? String(o.number);
}

/** ¿Cabe la cuenta al lado de la carta? (tablet acostada o computador) */
const mq = typeof matchMedia === 'undefined' ? null : matchMedia('(min-width: 860px)');
export const useAncho = () =>
  useSyncExternalStore(
    (o) => {
      mq?.addEventListener('change', o);
      return () => mq?.removeEventListener('change', o);
    },
    () => mq?.matches ?? false,
  );
