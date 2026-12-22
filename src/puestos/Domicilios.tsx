import { useState } from 'react';
import { pagosVivos, saldo } from '../nucleo/cuentas';
import { useAjustes } from '../nucleo/datos';
import { celular, dinero, hace, limpiar } from '../nucleo/formato';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { avanzar, mensajeCliente, pagar } from '../nucleo/pedidos';
import { abrirMapa, abrirWhatsApp, llamar, toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import type { Pedido } from '../nucleo/tipos';
import { Cobrar } from '../ui/cobrar';
import { avisar, Boton, Enlace, Pantalla, Renglon, useRuta, Vacio } from '../ui/kit';
import { avanzarConDeshacer, deQuien, queLleva } from '../ui/pedido';

/** La persona en la calle ve solo la siguiente parada. */
export function Domicilios({ puestos }: { puestos: () => void }) {
  const { r, dir, ir, volver, inicio } = useRuta<{ v: 'ruta' | 'cargar' | 'cobrar'; id?: string }>({ v: 'ruta' });
  const { listos, camino, cocina, hoy } = usePedidos();
  const et = useEtiquetas();
  const ahora = useAhora();
  const yo = useAjustes().personId;
  const [lleva, setLleva] = useState<string[]>([]);
  const [primero, setPrimero] = useState<string | null>(null);
  const salen = listos.filter((o) => o.channel === 'domicilio');
  const faltan = cocina.filter((o) => o.channel === 'domicilio');
  const o = camino.find((x) => x.id === primero) ?? camino[0];
  const recogido = hoy.filter((x) => x.channel === 'domicilio').flatMap(pagosVivos).filter((p) => p.metodo === 'efectivo' && p.by === yo).reduce((a, p) => a + p.monto, 0);
  const p = { tono: 'dorado' as const, dir, nombre: r.v + (r.id ?? '') };
  const elegidos = salen.filter((x) => lleva.includes(x.id));

  if (r.v === 'cobrar') {
    const x = camino.find((y) => y.id === r.id);
    if (!x) return <Vacio t="Ese ya se entregó"><Boton g onClick={inicio}>Seguir</Boton></Vacio>;
    return <Cobrar tono="dorado" total={saldo(x)} sugerido={x.pagaCon} volver={volver} listo={async ({ pagos, cambio }) => {
      if (!pagos.length) return volver();
      await pagar(x.id, pagos);
      await avanzar(x.id, 'entregado');
      sonar('cobrado'); toque.success();
      avisar(cambio ? `Devuelve ${dinero(cambio)}` : `${et(x)} entregado y cobrado`);
      inicio();
    }} />;
  }
  if (r.v === 'cargar' || !o) return (
    <Pantalla {...p} titulo={salen.length ? '¿Cuáles llevas?' : 'Domicilios'} volver={o ? volver : puestos} volverT={o ? 'Ruta' : 'Puestos'}
      pie={elegidos.length ? <><div className="cuenta-pie"><span>Vas a cobrar</span><span className="precio">{dinero(elegidos.reduce((a, x) => a + Math.max(0, saldo(x)), 0))}</span></div><Boton g onClick={async () => { toque.success(); for (const x of elegidos) await avanzar(x.id, 'enviado'); setLleva([]); inicio(); }}>Salir con {elegidos.length}</Boton></> : undefined}>
      {salen.map((x) => <Renglon key={x.id} num={et(x)} t={limpiar(x.customer?.address ?? deQuien(x))} sub={`${queLleva(x)}. ${saldo(x) > 0 ? `Cobras ${dinero(saldo(x))}` : 'Ya está pago'}`} marcado={lleva.includes(x.id)} onClick={() => setLleva(lleva.includes(x.id) ? lleva.filter((i) => i !== x.id) : [...lleva, x.id])} />)}
      {!salen.length && !faltan.length && <Vacio t="Nada por llevar">Cuando un domicilio esté listo suena y aparece aquí.</Vacio>}
      {faltan.length > 0 && <><h2 className="sub">Ya casi salen</h2>{faltan.map((x) => <Renglon key={x.id} num={et(x)} t={limpiar(x.customer?.address ?? deQuien(x))} sub={`En cocina, entró hace ${hace(x.createdAt, ahora).replace('ahora', 'un momento')}`} />)}</>}
      {recogido > 0 && <p className="ojo">Hoy recibiste {dinero(recogido)} en efectivo. Entrégalos en la caja.</p>}
    </Pantalla>
  );
  const debe = saldo(o);
  const billete = o.pagaCon?.billete;
  const otros = camino.filter((x) => x.id !== o.id);
  const entregar = (x: Pedido) => (saldo(x) > 0 ? ir({ v: 'cobrar', id: x.id }) : void avanzarConDeshacer(x, et(x), 'entregado'));
  return (
    <Pantalla {...p} titulo={`Lleva el ${et(o)}`} nombre={`ruta${o.id}`} volver={puestos} volverT="Puestos"
      pie={<><div className="cuenta-pie"><span>{debe > 0 ? 'Cobra' : 'Ya está pago'}</span>{debe > 0 && <span className="precio">{dinero(debe)}</span>}</div><Boton g onClick={() => entregar(o)}>{debe > 0 ? 'Ya llegué' : 'Entregado'}</Boton></>}>
      <p className="dir">{limpiar(o.customer?.address ?? 'Sin dirección')}</p>
      <p style={{ fontSize: '1.5rem' }}>{deQuien(o)}{o.customer?.phone ? `, ${celular(o.customer.phone)}` : ''}</p>
      <div className="acc3">
        {o.customer?.address && <Boton tono="espresso" onClick={() => abrirMapa(o.customer!.address!)}>Ver mapa</Boton>}
        {o.customer?.phone && <Boton tono="espresso" onClick={() => llamar(o.customer!.phone!)}>Llamar</Boton>}
        <Boton tono="verde" onClick={() => abrirWhatsApp(o.customer?.phone, mensajeCliente(o, et(o)))}>WhatsApp</Boton>
      </div>
      {debe > 0 && billete && billete > debe && <div className="ojo">Paga con {dinero(billete)}. Lleva {dinero(billete - debe)} de vueltas.</div>}
      {debe > 0 && o.pagaCon?.metodo === 'transferencia' && <div className="ojo">Dijo que paga por transferencia{o.pagaCon.cuenta ? ` a ${o.pagaCon.cuenta}` : ''}.</div>}
      <p style={{ fontSize: '1.5rem', margin: '1rem 0' }}>{queLleva(o)}</p>
      {o.note && <div className="ojo">{limpiar(o.note)}</div>}
      {otros.length > 0 && <><h2 className="sub">Después siguen</h2>{otros.map((x) => <Renglon key={x.id} num={et(x)} t={limpiar(x.customer?.address ?? '')} sub="Toca para llevar este primero" onClick={() => setPrimero(x.id)} />)}</>}
      {salen.length > 0 && <p style={{ marginTop: '1rem' }}><Enlace onClick={() => ir({ v: 'cargar' })}>{salen.length === 1 ? 'Hay otro listo para llevar' : `Hay ${salen.length} más listos para llevar`}</Enlace></p>}
    </Pantalla>
  );
}
