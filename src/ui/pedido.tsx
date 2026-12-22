import { useEffect, useMemo, useState } from 'react';
import { Icono } from '../marca/Iconos';
import { pagado, pagosVivos, saldo, textoPago, valorRenglon } from '../nucleo/cuentas';
import { useNegocio, usePersonas, useTabla, useSede } from '../nucleo/datos';
import { celular, dinero, hace, hora, limpiar, soloDigitos } from '../nucleo/formato';
import { useAhora, useEtiquetas } from '../nucleo/hooks';
import { anularPago, avanzar, cancelar, CANAL, devolver, ESTADO, mensajeCliente, pagar, siguiente } from '../nucleo/pedidos';
import { abrirMapa, abrirWhatsApp, llamar, toque } from '../nucleo/plataforma';
import { sfx } from '../nucleo/sonido';
import type { Estado, Metodo, Pedido } from '../nucleo/tipos';
import { Cobro } from './cobro';
import { domicilioDe, editarEnComanda, ponerComanda, useComanda, verComanda } from './comanda';
import { avisar, Boton, Campo, CampoPlata, Fichas, Fila, Grupo, Hoja, Interruptor, Motivo, nombreCorto, Precio } from './kit';
import { prensar } from './prensa';

const HACE: Record<string, string> = { listo: 'Listo', enviado: 'Salió', entregado: 'Entregado' };
const DICHO: Record<string, string> = { listo: 'listo', enviado: 'va en camino', entregado: 'entregado' };

/** Avanza y siempre deja deshacer: un toque por error no se vuelve problema. */
export async function avanzarConDeshacer(o: Pedido, numero: string, a?: Estado) {
  const s = a ?? siguiente(o);
  if (!s) return;
  const antes = o.status;
  toque.success();
  sfx.done();
  await avanzar(o.id, s);
  avisar(`${numero} ${DICHO[s]}`, 'ok', { t: 'Deshacer', fn: () => void devolver(o.id, antes) });
}

export const iconoCanal = { aqui: 'aqui', llevar: 'llevar', domicilio: 'domicilio' } as const;
export const Items = ({ o }: { o: Pedido }) => (
  <ul>{o.items.map((r) => <li key={r.id}><b>{r.qty}</b><span>{r.name}{r.extras?.length ? ` + ${r.extras.map((e) => e.name).join(' + ')}` : ''}{r.note && <small>{limpiar(r.note)}</small>}</span></li>)}</ul>
);
export const SelloPago = ({ o }: { o: Pedido }) => {
  if (o.status === 'cancelado') return <span className="sello">Cancelado</span>;
  const s = saldo(o);
  return s > 0 ? <span className="sello debe">{pagado(o) ? `Faltan ${dinero(s)}` : 'Por cobrar'}</span> : s < 0 ? <span className="sello debe">Cobrado de más</span> : <span className="sello pago"><Icono n="check" t={16} />{textoPago(o) || 'Pagado'}</span>;
};

/** Cobro de un pedido que ya existe. */
export function CobroPedido({ o, cerrar, luego }: { o: Pedido | null; cerrar: () => void; luego?: (o: Pedido) => void }) {
  const et = useEtiquetas();
  const [fijo, setFijo] = useState(o);
  useEffect(() => { if (o) setFijo(o); }, [o]);
  return (
    <Cobro abierta={!!o} total={fijo ? saldo(fijo) : 0} titulo={fijo ? `Cobrar ${et(fijo)}` : ''} sugerido={fijo?.pagaCon} cerrar={cerrar} cobrar={async (p, cambio) => {
      if (!o) return;
      cerrar();
      await pagar(o.id, p);
      prensar({ numero: et(o), titulo: 'Cobrado', tono: 'verde', cambio });
      luego?.(o);
    }} />
  );
}

export function Tarjeta({ o, ver, cobrar }: { o: Pedido; ver: () => void; cobrar: () => void }) {
  const et = useEtiquetas();
  const ahora = useAhora();
  const sig = siguiente(o);
  const debe = saldo(o) > 0;
  const dom = o.channel === 'domicilio';
  const quien = limpiar(o.customer?.name ?? '');
  const wa = () => abrirWhatsApp(o.customer?.phone, mensajeCliente(o, et(o)));
  return (
    <article className="tarj tocable" onClick={(e) => !(e.target as HTMLElement).closest('button') && ver()}>
      <div className="tarj-cab">
        <button type="button" className="num" onClick={ver} aria-label={`Ver pedido ${et(o)}`}>{et(o)}</button>
        <div className="quien"><b>{quien || CANAL[o.channel]}</b><small>{quien ? `${CANAL[o.channel]}, ` : ''}{ESTADO[o.status].toLowerCase()} hace {hace(o.statusAt, ahora).replace('ahora', 'un momento')}</small></div>
        <Icono n={iconoCanal[o.channel]} t={30} />
      </div>
      <Items o={o} />
      {dom && o.customer?.address && <div className="direccion"><Icono n="lugar" t={24} />{limpiar(o.customer.address)}</div>}
      <div className="tarj-cab"><SelloPago o={o} />{o.pagaCon?.billete && debe ? <small className="crece">Paga con {dinero(o.pagaCon.billete)}, lleva {dinero(Math.max(0, o.pagaCon.billete - saldo(o)))}</small> : <span className="crece" />}<Precio v={debe ? saldo(o) : o.total} style={{ fontSize: '1.625rem' }} /></div>
      {dom && <div className="redondos">
        {o.customer?.address && <button type="button" className="redondo" onClick={() => abrirMapa(o.customer!.address!)}><Icono n="lugar" t={20} />Mapa</button>}
        {o.customer?.phone && <button type="button" className="redondo" onClick={() => llamar(o.customer!.phone!)}><Icono n="llamar" t={20} />Llamar</button>}
        <button type="button" className="redondo wa" onClick={wa}><Icono n="chat" t={20} />Avisar</button>
      </div>}
      {(sig || debe) && <div className="tarj-acc">
        {debe && <Boton tono={o.status === 'enviado' || o.status === 'entregado' ? 'naranja' : 'dorado'} icono="caja" onClick={cobrar}>{o.status === 'enviado' ? 'Cobrar y entregar' : 'Cobrar'}</Boton>}
        {sig && !(o.status === 'enviado' && debe) && <Boton tono={debe ? 'espresso' : 'naranja'} icono={sig === 'enviado' ? 'domicilio' : 'check'} onClick={() => { void avanzarConDeshacer(o, et(o)); }}>{HACE[sig]}</Boton>}
      </div>}
    </article>
  );
}

const MOTIVOS = ['El cliente desistió', 'Quedó mal tomado', 'Se agotó', 'No contestó', 'Muy lejos'];

export function VerPedido({ id, cerrar, irAVender }: { id: string | null; cerrar: () => void; irAVender: () => void }) {
  const todos = useTabla('orders');
  const personas = usePersonas();
  const et = useEtiquetas();
  const ultimo = useMemo(() => ({ o: undefined as Pedido | undefined }), []);
  const vivo = id ? todos.find((x) => x.id === id) : undefined;
  if (vivo) ultimo.o = vivo;
  const o = ultimo.o;
  const [cobro, setCobro] = useState(false);
  const [baja, setBaja] = useState(false);
  const [dev, setDev] = useState<string | null>(null);
  if (!o) return null;
  const sig = siguiente(o);
  const vivos = pagosVivos(o);
  const abierto = o.status !== 'cancelado';
  return (
    <>
      <Hoja abierta={!!id && !!vivo} cerrar={cerrar} titulo={`Pedido ${et(o)}`} sub={`${CANAL[o.channel]}, ${ESTADO[o.status].toLowerCase()}. Entró a las ${hora(o.createdAt)}`}
        pie={abierto && (saldo(o) > 0 || sig) ? <>{saldo(o) > 0 && <Boton tam="g" ancho tono="naranja" icono="caja" onClick={() => setCobro(true)}>Cobrar {dinero(saldo(o))}</Boton>}{sig && <Boton ancho tono={saldo(o) > 0 ? 'espresso' : 'naranja'} icono="check" onClick={() => void avanzarConDeshacer(o, et(o))}>{HACE[sig]}</Boton>}</> : undefined}>
        <div className="tarjeta">
          {o.items.map((r) => <Fila key={r.id} a={<><b>{r.qty}</b> {r.name}{r.extras?.map((e) => ` + ${e.name}`)}{r.note && <><br /><b>{limpiar(r.note)}</b></>}</>} b={dinero(valorRenglon(r))} />)}
          {o.deliveryFee > 0 && <Fila a="Domicilio" b={dinero(o.deliveryFee)} />}
          {!!o.descuento && <Fila a="Descuento" b={dinero(-o.descuento)} />}
          <Fila className="total" a="Total" b={dinero(o.total)} />
          {o.note && <div className="nota-ojo">{limpiar(o.note)}</div>}
        </div>
        {o.customer && <div className="tarjeta">
          {o.customer.name && <Fila a="Cliente" b={limpiar(o.customer.name)} />}
          {o.customer.phone && <Fila a="Celular" b={celular(o.customer.phone)} />}
          {o.customer.address && <div className="direccion"><Icono n="lugar" />{limpiar(o.customer.address)}</div>}
        </div>}
        {o.payments.length > 0 && <div className="listado">{o.payments.map((p) => (
          <div className="li" key={p.id} style={p.anulado ? { opacity: .6 } : undefined}><Icono n={p.metodo === 'efectivo' ? 'efectivo' : 'transferencia'} t={28} />
            <span className="t"><b>{p.metodo === 'efectivo' ? 'Efectivo' : p.cuenta ?? 'Transferencia'}</b><small>{p.anulado ? `Devuelto: ${p.anulado.motivo ?? ''}` : `${hora(p.at)}${p.recibido && p.recibido > p.monto ? `, dio ${dinero(p.recibido)} y se devolvió ${dinero(p.recibido - p.monto)}` : ''}`}</small></span>
            <span className="v">{dinero(p.monto)}</span>{!p.anulado && abierto && <Boton tam="s" tono="suave" onClick={() => setDev(p.id)}>Devolver</Boton>}</div>
        ))}</div>}
        {saldo(o) < 0 && <div className="nota-ojo"><Icono n="alerta" />Está cobrado de más por {dinero(-saldo(o))}. Devuelve el pago que sobra.</div>}
        <div className="acciones">
          {abierto && <button type="button" className="accion" onClick={() => { if (verComanda().items.length && !verComanda().editando) return avisar('Primero termina el pedido que tienes abierto en Vender', 'ojo'); editarEnComanda(o); cerrar(); irAVender(); }}><Icono n="editar" t={28} />Cambiar pedido</button>}
          <button type="button" className="accion" onClick={() => abrirWhatsApp(o.customer?.phone, mensajeCliente(o, et(o)))}><Icono n="chat" t={28} />Enviar por WhatsApp</button>
          {(o.status === 'listo' || o.status === 'enviado' || o.status === 'entregado') && <button type="button" className="accion" onClick={() => { void devolver(o.id, 'preparando'); avisar(`${et(o)} volvió a la plancha`); }}><Icono n="deshacer" t={28} />Volver a la plancha</button>}
          {abierto && <button type="button" className="accion" onClick={() => setBaja(true)}><Icono n="basura" t={28} />Cancelar pedido</button>}
        </div>
        <h3 className="sub-t">Lo que ha pasado</h3>
        <div className="tarjeta">{[...o.log].reverse().map((e, k) => <Fila key={k} a={<>{e.status === 'pago' ? 'Cobrado' : e.status === 'devolucion' ? 'Devolución' : e.status === 'cambio' ? 'Cambio' : ESTADO[e.status as Estado] ?? 'Nota'}{e.detail ? `: ${limpiar(e.detail)}` : ''}{e.by ? `, por ${nombreCorto(personas, e.by)}` : ''}</>} b={hora(e.at)} />)}</div>
      </Hoja>
      <CobroPedido o={cobro ? o : null} cerrar={() => setCobro(false)} />
      <Motivo abierta={baja} titulo={`¿Por qué se cancela el ${et(o)}?`} sub={vivos.length ? `Hay que devolverle ${dinero(pagado(o))} al cliente. Queda descontado de la caja.` : 'Queda registrado. Ningún pedido se borra.'} opciones={MOTIVOS} boton={vivos.length ? 'Devolver y cancelar' : 'Cancelar pedido'} cerrar={() => setBaja(false)}
        listo={async (m) => { setBaja(false); await cancelar(o.id, m); toque.warn(); avisar(`${et(o)} cancelado`, 'ojo'); cerrar(); }} />
      <Motivo abierta={!!dev} titulo="¿Por qué se devuelve?" sub="La plata sale de la caja y el pedido queda por cobrar." opciones={['Se cobró dos veces', 'Era otra forma de pago', 'Reclamo del cliente']} boton="Devolver el pago" cerrar={() => setDev(null)} listo={async (m) => { await anularPago(o.id, dev!, m); setDev(null); avisar('Pago devuelto'); }} />
    </>
  );
}

/** Datos del cliente: con el celular se llena solo si ya ha pedido antes. */
export function DatosCliente({ abierta, cerrar, pegar }: { abierta: boolean; cerrar: () => void; pegar?: () => void }) {
  const c = useComanda();
  const n = useNegocio();
  const sede = useSede();
  const clientes = useTabla('customers');
  const dom = c.channel === 'domicilio';
  const tel = soloDigitos(c.phone);
  const lista = useMemo(() => {
    const q = c.name.trim().toLowerCase();
    return [...clientes].filter((x) => !x.deleted && x.address && (tel.length >= 3 ? x.id.includes(tel) : !q || (x.name ?? '').toLowerCase().includes(q))).sort((a, b) => b.lastAt - a.lastAt).slice(0, 4);
  }, [clientes, tel, c.name]);
  const ok = !dom || c.address.trim().length >= 5;
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={dom ? '¿Para dónde va?' : '¿A nombre de quién?'} pie={<Boton tam="g" ancho tono="naranja" disabled={!ok} onClick={cerrar}>{ok ? 'Listo' : 'Falta la dirección'}</Boton>}>
      {dom && pegar && <button type="button" className="pegar" style={{ width: '100%' }} onClick={pegar}><Icono n="chat" t={30} /><span><b>Pegar mensaje de WhatsApp</b>Copia el mensaje y se llena solo</span></button>}
      {dom && <Campo t="Celular"><input className="entrada" inputMode="tel" autoComplete="off" value={c.phone} onChange={(e) => ponerComanda({ phone: e.target.value })} /></Campo>}
      <Campo t={dom ? 'Nombre' : 'Nombre para llamarlo'}><input className="entrada" autoComplete="off" autoFocus={!dom} value={c.name} onChange={(e) => ponerComanda({ name: limpiar(e.target.value) })} onKeyDown={(e) => e.key === 'Enter' && ok && cerrar()} /></Campo>
      {dom && !c.address && lista.length > 0 && <div className="listado">{lista.map((x) => (
        <button type="button" className="li" key={x.id} onClick={() => { toque.tap(); ponerComanda({ phone: x.phone ?? x.id, name: x.name ?? '', address: x.address ?? '' }); }}><Icono n="persona" t={28} /><span className="t"><b>{x.name ?? celular(x.id)}</b><small>{x.address}</small></span></button>
      ))}</div>}
      {dom && <>
        <Campo t="Dirección y barrio"><textarea className="entrada" rows={2} value={c.address} onChange={(e) => ponerComanda({ address: limpiar(e.target.value) })} /></Campo>
        <Grupo t="¿Cómo va a pagar?"><Fichas<Metodo> valor={c.pagaCon?.metodo} opciones={[{ v: 'efectivo', t: 'Efectivo', i: 'efectivo' }, { v: 'transferencia', t: 'Transferencia', i: 'transferencia' }]} poner={(m) => ponerComanda({ pagaCon: { metodo: m } })} /></Grupo>
        {c.pagaCon?.metodo === 'efectivo' && <Campo t="¿Con qué billete paga?" ayuda="Para que el domicilio salga con el cambio."><CampoPlata v={c.pagaCon.billete ?? 0} poner={(b) => ponerComanda({ pagaCon: { metodo: 'efectivo', billete: b || undefined } })} /></Campo>}
        {c.pagaCon?.metodo === 'transferencia' && <Fichas valor={c.pagaCon.cuenta} opciones={n.transferAccounts} poner={(a) => ponerComanda({ pagaCon: { metodo: 'transferencia', cuenta: a } })} />}
        <Campo t="Valor del domicilio" ayuda={sede.domicilio ? undefined : 'Puedes dejar uno fijo en Negocio, Ajustes.'}><CampoPlata v={domicilioDe(c)} poner={(fee) => ponerComanda({ fee })} /></Campo>
        <Interruptor on={c.urgent} poner={(urgent) => ponerComanda({ urgent })} sub="Sale de primero en la cocina">Tiene afán</Interruptor>
      </>}
    </Hoja>
  );
}
