import { useEffect, useRef } from 'react';
import { resumenItems, sinPagar } from '../nucleo/cuentas';
import { useAjustes, useNegocio } from '../nucleo/datos';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { posponer } from '../nucleo/pedidos';
import { avisarYa, toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import type { Pedido, Puesto } from '../nucleo/tipos';
import { avisar } from './kit';

/** Cada puesto oye solo lo que le toca hacer: la cocina, pedidos nuevos; la caja, lo listo y lo sin cobrar; domicilios, lo que ya puede llevar. */
export function Vigia({ puesto }: { puesto?: Puesto }) {
  const { activos, porCobrar } = usePedidos();
  const { sede } = useAjustes();
  const n = useNegocio();
  const ahora = useAhora();
  const et = useEtiquetas();
  const antes = useRef<{ sede?: string; m: Map<string, Pedido> } | null>(null);
  useEffect(() => {
    const prev = antes.current;
    antes.current = { sede, m: new Map(activos.map((o) => [o.id, o])) };
    if (!prev || prev.sede !== sede) return;
    for (const o of activos) {
      const p = prev.m.get(o.id);
      if (puesto === 'cocina' && !p && o.status === 'preparando') void avisarYa(`Pedido ${et(o)}`, resumenItems(o.items), o.id);
      if (puesto === 'caja' && p) {
        const nuevo = o.log.filter((e) => e.status === 'aviso' && !p.log.some((x) => x.status === 'aviso' && x.at === e.at)).pop();
        if (nuevo) {
          sonar('pendiente');
          toque.warn();
          avisar(`${et(o)}: ${nuevo.detail}`, 'ojo', { t: 'Visto', fn: () => {} });
        }
      }
      if (p?.status !== 'preparando' || o.status !== 'listo') continue;
      const dom = o.channel === 'domicilio';
      if (puesto !== (dom ? 'domicilios' : 'caja')) continue;
      sonar(dom ? 'domicilio' : 'listo');
      toque.success();
      avisar(dom ? `Ya puedes llevar el ${et(o)}` : `El ${et(o)} está listo`);
      void avisarYa(`El ${et(o)} está listo`, dom ? 'Para salir a domicilio' : 'Para entregar', o.id + 'l');
    }
  }, [activos, puesto]);
  const debe =
    puesto === 'caja'
      ? porCobrar.find(
          (o) =>
            (o.channel !== 'domicilio' || o.status === 'entregado' || sinPagar(o)) &&
            ahora - Math.max(o.createdAt, o.lastNudgeAt ?? 0) >= n.reminderMinutes * 60000,
        )
      : undefined;
  useEffect(() => {
    if (!debe) return;
    sonar('pendiente');
    void posponer(debe.id);
  }, [debe?.id]);
  return null;
}
