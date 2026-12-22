import { useState } from 'react';
import { Icono } from '../marca/Iconos';
import { saldo } from '../nucleo/cuentas';
import { dinero, hace } from '../nucleo/formato';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { avanzar, CANAL } from '../nucleo/pedidos';
import { resumenItems } from '../nucleo/cuentas';
import type { Pedido } from '../nucleo/tipos';
import { Boton, Seg, Vacio } from '../ui/kit';
import { CobroPedido, Tarjeta, VerPedido } from '../ui/pedido';

export function Entregar({ irA }: { irA: (v: 'vender' | 'turnos') => void }) {
  const { listos, camino, cocina } = usePedidos();
  const ahora = useAhora();
  const et = useEtiquetas();
  const [ver, setVer] = useState<string | null>(null);
  const [cobro, setCobro] = useState<Pedido | null>(null);
  const [tab, setTab] = useState<'listos' | 'camino'>('listos');
  const traer = camino.reduce((a, o) => a + (o.pagaCon?.metodo === 'transferencia' ? 0 : Math.max(0, saldo(o))), 0);
  const chica = innerWidth < 600;
  const t = (o: Pedido) => <Tarjeta key={o.id} o={o} ver={() => setVer(o.id)} cobrar={() => setCobro(o)} />;
  return (
    <div className="pantalla">
      <div className="titulo"><h1 className="crece">Entregar</h1><Boton tam="s" tono="suave" icono="turnos" onClick={() => irA('turnos')}>Turnos</Boton></div>
      {chica && <Seg valor={tab} poner={setTab} etiqueta="Qué ver" opciones={[{ v: 'listos', t: 'Listos', n: listos.length }, { v: 'camino', t: 'En camino', n: camino.length }]} />}
      {chica && <div style={{ height: '.875rem' }} />}
      <div className="columnas tres">
        {(!chica || tab === 'listos') && <section className="columna">{!chica && <h2><Icono n="entregar" t={28} />Listos</h2>}<div className="lista">{listos.map(t)}</div>{!listos.length && <Vacio i="entregar" t="Nada listo todavía">Cuando la cocina termine un pedido, aparece aquí y suena.</Vacio>}</section>}
        {(!chica || tab === 'camino') && <section className="columna">{!chica && <h2><Icono n="domicilio" t={28} />En camino</h2>}
          {traer > 0 && <div className="nota-ojo" style={{ marginTop: 0 }}><Icono n="efectivo" t={26} />Los domicilios traen {dinero(traer)}</div>}
          <div className="lista">{camino.map(t)}</div>{!camino.length && <Vacio i="domicilio" t="Ningún domicilio en la calle" />}</section>}
        <section className="columna"><h2><Icono n="cocina" t={28} />En la plancha</h2>
          {cocina.length ? <div className="listado">{cocina.map((o) => <button type="button" className="li" key={o.id} onClick={() => setVer(o.id)}><span className="num">{et(o)}</span><span className="t"><b>{resumenItems(o.items)}</b><small>{CANAL[o.channel]}, hace {hace(o.createdAt, ahora).replace('ahora', 'un momento')}</small></span></button>)}</div> : <div className="nota-info">La plancha está libre.</div>}</section>
      </div>
      <VerPedido id={ver} cerrar={() => setVer(null)} irAVender={() => irA('vender')} />
      <CobroPedido o={cobro} cerrar={() => setCobro(null)} luego={(o) => { if (o.status === 'enviado') void avanzar(o.id, 'entregado'); }} />
    </div>
  );
}
