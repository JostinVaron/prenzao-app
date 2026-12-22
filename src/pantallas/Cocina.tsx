import { memo, useEffect, useMemo, useState } from 'react';
import { Icono } from '../marca/Iconos';
import { ajustar, useAjustes, useNegocio } from '../nucleo/datos';
import { limpiar, minutos } from '../nucleo/formato';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { avanzar, CANAL, devolver, siguiente } from '../nucleo/pedidos';
import { hablar, pantallaEncendida, toque } from '../nucleo/plataforma';
import { sfx } from '../nucleo/sonido';
import type { Pedido } from '../nucleo/tipos';
import { avisar, BotonIcono, Vacio } from '../ui/kit';
import { iconoCanal } from '../ui/pedido';

const hechos = new Set<string>(); // qué ya salió de cada pedido (solo en esta pantalla)

const Tiquete = memo(function Tiquete({ o, numero, min, meta, listo }: { o: Pedido; numero: string; min: number; meta: number; listo: (o: Pedido, n: string) => void }) {
  const [, re] = useState(0);
  const [sale, setSale] = useState(false);
  const estado = min >= meta * 1.5 ? 'tarde' : min >= meta ? 'casi' : '';
  // el número se va prensando a medida que el pedido se demora
  const prensa = Math.min(100, Math.round((min / (meta * 1.5)) * 100));
  const cambio = o.cambios && o.log.some((e) => e.status === 'cambio' && Date.now() - e.at < 4 * 60000);
  return (
    <article className={`tiquete ${estado} ${sale ? 'sale' : ''}`} aria-label={`Pedido ${numero}, ${min} minutos`}>
      <div className="tq-pan">
        <div className="tq-num" style={{ fontVariationSettings: `'PRNS' ${prensa}` }}>{numero}</div>
        <div className="tq-canal"><span className="fila-i"><Icono n={iconoCanal[o.channel]} t={22} />{CANAL[o.channel]}</span>{o.customer?.name && <span>{limpiar(o.customer.name)}</span>}{o.customer?.urgent && <span className="fila-i"><Icono n="rayo" t={18} />Con afán</span>}</div>
        <div className="tq-min">{min}<small>{estado === 'tarde' ? 'min, tarde' : 'min'}</small></div>
      </div>
      {!!cambio && <div className="tq-cambio"><Icono n="alerta" t={22} />Cambió. Revísalo de nuevo</div>}
      <div className="tq-items">
        {o.items.map((r) => {
          const k = `${o.id}/${r.id}/${o.cambios ?? 0}`;
          const h = hechos.has(k);
          return (
            <button type="button" key={r.id} className={`tq-item ${h ? 'hecho' : ''}`} aria-pressed={h} onClick={() => { toque.tap(); h ? hechos.delete(k) : hechos.add(k); re((x) => x + 1); }}>
              <b>{h ? <Icono n="check" t={24} /> : r.qty}</b>
              <span className="que">{r.name}{r.extras?.map((e) => <span className="ext" key={e.productId}>+ {e.name}</span>)}{r.note && <span className="nt">{limpiar(r.note)}</span>}</span>
            </button>
          );
        })}
      </div>
      {o.note && <div className="tq-nota">{limpiar(o.note)}</div>}
      <button type="button" className="tq-listo" onClick={() => { if (sale) return; setSale(true); setTimeout(() => listo(o, numero), 210); }}><Icono n="check" t={28} />Listo</button>
    </article>
  );
});

export function Cocina() {
  const n = useNegocio();
  const a = useAjustes();
  const ahora = useAhora();
  const { cocina } = usePedidos();
  const et = useEtiquetas();
  useEffect(() => { void pantallaEncendida(true); return () => void pantallaEncendida(false); }, []);
  const porHacer = useMemo(() => {
    const m = new Map<string, number>();
    cocina.forEach((o) => o.items.forEach((r) => { m.set(r.name, (m.get(r.name) ?? 0) + r.qty); r.extras?.forEach((e) => m.set(e.name, (m.get(e.name) ?? 0) + r.qty)); }));
    return [...m].sort((x, y) => y[1] - x[1]);
  }, [cocina]);
  const listo = async (o: Pedido, numero: string) => {
    toque.success();
    sfx.done();
    await avanzar(o.id, siguiente(o) ?? 'listo');
    avisar(`${numero} listo`, 'ok', { t: 'Deshacer', fn: () => void devolver(o.id, 'preparando') });
    if (a.voiceOn) void hablar(`Pedido ${numero} listo${o.customer?.name ? `, para ${limpiar(o.customer.name)}` : ''}`);
  };
  return (
    <div className="cuerpo cocina">
      <div className="coc-cab"><div className="crece"><h1>{cocina.length ? `${cocina.length} en la plancha` : 'Plancha libre'}</h1></div>
        <BotonIcono n={a.voiceOn ? 'sonido' : 'mudo'} t={28} etiqueta={a.voiceOn ? 'Apagar la voz' : 'Prender la voz'} onClick={() => { void ajustar({ voiceOn: !a.voiceOn }); avisar(a.voiceOn ? 'Voz apagada' : 'Voz prendida'); }} /></div>
      {porHacer.length > 1 && <div className="porhacer" aria-label="Por hacer en total">{porHacer.map(([k, v]) => <span key={k}><b>{v}</b>{k}</span>)}</div>}
      {cocina.length === 0 ? <Vacio i="cocina" t="No hay pedidos esperando">Cuando entre uno suena la campana{a.voiceOn ? ' y se dice en voz alta' : ''}.</Vacio>
        : <div className="tiquetes">{cocina.map((o) => <Tiquete key={o.id} o={o} numero={et(o)} min={minutos(o.createdAt, ahora)} meta={n.prepTargetMin} listo={listo} />)}</div>}
    </div>
  );
}
