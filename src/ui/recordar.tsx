import { useEffect, useRef, useState } from 'react';
import { CANAL, avanzar, posponer } from '../nucleo/pedidos';
import { resumenItems, saldo } from '../nucleo/cuentas';
import { useAjustes, useNegocio, verAjustes } from '../nucleo/datos';
import { dinero, minutos } from '../nucleo/formato';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { avisarYa, hablar, toque } from '../nucleo/plataforma';
import { sfx } from '../nucleo/sonido';
import type { Pedido, Vista } from '../nucleo/tipos';
import { avisar, Boton } from './kit';
import { avanzarConDeshacer, CobroPedido } from './pedido';

/** Una sola cosa pendiente a la vez, en una franja que no tapa el trabajo. */
export function Recordar() {
  const n = useNegocio();
  const ahora = useAhora();
  const { activos, porCobrar } = usePedidos();
  const et = useEtiquetas();
  const [cobro, setCobro] = useState<Pedido | null>(null);
  const paso = (o: Pedido, desde: number, min: number) => ahora - Math.max(desde, o.lastNudgeAt ?? 0) >= min * 60000;
  const debe = porCobrar.find((o) => (o.channel !== 'domicilio' || o.status === 'entregado') && paso(o, o.createdAt, n.reminderMinutes));
  const quieto = activos.find((o) => (o.status === 'listo' && o.channel !== 'domicilio' && paso(o, o.statusAt, n.readyMinutes)) || (o.status === 'enviado' && paso(o, o.statusAt, n.deliveryMinutes)));
  const o = debe ?? quieto;
  const clave = o ? `${o.id}${debe ? 'c' : 'e'}` : '';
  useEffect(() => { if (clave) { toque.warn(); sfx.warn(); } }, [clave]);
  return (
    <>
      {o && <div className="recordar" role="status"><p>{debe ? `¿Ya pagaron el ${et(o)}? ${dinero(saldo(o))}` : `¿Ya se entregó el ${et(o)}? Lleva ${minutos(o.statusAt, ahora)} min`}</p>
        <div><Boton tam="s" tono="crema" onClick={() => void posponer(o.id)}>No</Boton><Boton tam="s" tono="espresso" onClick={() => (debe || saldo(o) > 0 ? setCobro(o) : void avanzarConDeshacer(o, et(o), 'entregado'))}>{debe || saldo(o) > 0 ? 'Cobrar' : 'Ya'}</Boton></div></div>}
      <CobroPedido o={cobro} cerrar={() => setCobro(null)} luego={(x) => { if (x.status === 'enviado') void avanzar(x.id, 'entregado'); }} />
    </>
  );
}

/** Campana y voz cuando algo cambia en otro equipo. */
export function Anunciador({ vista }: { vista: Vista }) {
  const { activos } = usePedidos();
  const a = useAjustes();
  const et = useEtiquetas();
  const antes = useRef<{ sede?: string; m: Map<string, Pedido> } | null>(null);
  useEffect(() => {
    const prev = antes.current;
    antes.current = { sede: a.sede, m: new Map(activos.map((o) => [o.id, o])) };
    if (!prev || prev.sede !== a.sede) return;
    const mio = verAjustes().deviceId;
    for (const o of activos) {
      const p = prev.m.get(o.id);
      const n = et(o);
      const nuevo = !p && o.status === 'preparando' && Date.now() - o.createdAt < 10 * 60000;
      const cambio = p && (o.cambios ?? 0) > (p.cambios ?? 0) && o.status === 'preparando';
      if (nuevo || cambio) {
        const ajeno = o.device !== mio;
        if (vista === 'cocina' || (ajeno && nuevo)) sfx.bell();
        if (ajeno) { toque.warn(); if (nuevo) void avisarYa(`Pedido ${n}`, resumenItems(o.items), o.id); }
        if (a.voiceOn && vista === 'cocina') void hablar(cambio ? `Cambió el pedido ${n}: ${resumenItems(o.items)}` : `Pedido ${n}, ${CANAL[o.channel]}: ${o.items.map((r) => `${r.qty} ${r.name}${r.note ? `, ${r.note}` : ''}`).join('. ')}`);
      } else if (p?.status === 'preparando' && o.status === 'listo' && vista !== 'cocina') {
        sfx.done();
        toque.success();
        avisar(`${n} está listo`);
        void avisarYa(`${n} está listo`, o.channel === 'domicilio' ? 'Para salir a domicilio' : 'Para entregar', o.id + 'l');
      }
    }
  }, [activos]);
  return null;
}
