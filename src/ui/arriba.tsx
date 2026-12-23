// Franja de arriba: solo aparece cuando hay algo que atender ya. Empuja la pantalla, no la tapa.
import { useEffect, useState } from 'react';
import { saldo, valorRenglon } from '../nucleo/cuentas';
import { anotar, PRACTICA, rolDe, useNegocio, useSede, useTabla, useYo } from '../nucleo/datos';
import { celular, dinero, hace, hora, limpiar, plural } from '../nucleo/formato';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { aceptar, cancelar, CANAL } from '../nucleo/pedidos';
import { abrirWhatsApp, avisarYa, toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import { useSincro } from '../nucleo/sync/estado';
import type { Pedido } from '../nucleo/tipos';
import { asignar, useSueltos } from '../nucleo/cobros';
import { deQuien } from './pedido';
import { PUNTO } from '../nucleo/web';
import { avisar, Boton, Campo, CampoPlata, Fichas, Fila, Grupo, Hoja, Motivo, Precio, Renglon } from './kit';

export const donde = (o: Pedido) => (o.punto ? PUNTO[o.punto] : CANAL[o.channel]);

const AJENO = 3 * 60000; // un pedido de la otra sede que nadie atiende en 3 minutos también suena aquí; verse, se ve siempre
/** Lo que llegó por la página y nadie ha aceptado. No depende de que la caja esté abierta. */
function usePorAceptar() {
  const { porAceptar } = usePedidos();
  const todos = useTabla('orders');
  const sede = useSede();
  const yo = useYo();
  const ahora = useAhora();
  const otros = yo && rolDe(yo) !== 'equipo' ? todos.filter((o) => o.sede !== sede.id && !o.deleted && o.status === 'nuevo') : [];
  const l = [...porAceptar, ...otros];
  return { l, suenan: l.filter((o) => (!o.para || o.para - ahora < 10 * 60000) && (o.sede === sede.id || ahora - Math.max(o.createdAt, o.para ?? 0) > AJENO)), ahora };
}
function useTimbre(l: Pedido[]) {
  const n = useNegocio();
  const ids = l.map((o) => o.id).join();
  // insiste hasta que alguien lo acepte: el cliente está esperando
  useEffect(() => {
    if (!ids) return;
    const o = l[0];
    sonar('nuevo'); toque.warn();
    void avisarYa('Pedido de la página', `${n.sedes.find((s) => s.id === o.sede)?.nombre ?? ''}. ${donde(o)}, ${dinero(o.total)}`, o.id);
    const t = setInterval(() => { sonar('nuevo'); toque.warn(); }, 12000);
    return () => clearInterval(t);
  }, [ids]);
}
/** Con la app bloqueada también se sabe que hay alguien esperando. */
export function Esperan() {
  const { l, suenan } = usePorAceptar();
  useTimbre(suenan);
  if (PRACTICA || !l.length) return null;
  return <div className="arriba" role="status"><b>{l.length}</b><span>{l.length === 1 ? 'Pedido de la página' : 'Pedidos de la página'}<small>Entra con tu PIN para atenderlo</small></span></div>;
}

export function Arriba() {
  const st = useSincro();
  const { l: porAceptar, suenan, ahora } = usePorAceptar();
  const sede = useSede();
  const neg = useNegocio();
  const et = useEtiquetas();
  const [ver, setVer] = useState<string | null>(null);
  const [lista, setLista] = useState(false);
  useTimbre(suenan);
  const de = (x: Pedido) => (x.sede !== sede.id ? `${neg.sedes.find((y) => y.id === x.sede)?.nombre}, ` : '') + donde(x);
  const sin = !PRACTICA && st.vinculado && st.conexion === 'sin' && ahora - (st.desde ?? ahora) > 8000;
  const o = porAceptar.find((x) => x.id === ver) ?? null;
  const p = porAceptar[0];
  const pagos = useSueltos(), pg = pagos[0];
  const [cual, setCual] = useState(false);
  const todos = useTabla('orders').filter((x) => !x.deleted && x.status !== 'cancelado' && saldo(x) > 0 && ahora - x.createdAt < 12 * 3600_000).sort((a, b) => Number(pg?.dudas.includes(b.id)) - Number(pg?.dudas.includes(a.id)) || Number(saldo(b) === pg?.valor) - Number(saldo(a) === pg?.valor) || b.createdAt - a.createdAt);
  return (
    <>
      {p ? <button type="button" className="arriba" data-g="web" onClick={() => { toque.tap(); porAceptar.length > 1 ? setLista(true) : setVer(p.id); }}><b className="pr">{porAceptar.length > 1 ? porAceptar.length : et(p)}</b><span>{porAceptar.length > 1 ? 'pedidos de la página' : `${de(p)}, ${dinero(p.total)}`}<small>{p.para && p.para > ahora ? `Para cuando abran, a las ${hora(p.para)}` : hace(p.createdAt, ahora) === 'ahora' ? 'Acaba de llegar' : `Espera desde hace ${hace(p.createdAt, ahora)}`}</small></span><em>Ver</em></button>
        : sin ? <div className="arriba sin" role="status"><span>Sin internet. Sigue trabajando{st.pendientes > 1 ? `: ${st.pendientes} cambios salen al volver` : ''}.</span></div> : null}
      {pg && <button type="button" className="arriba pago" onClick={() => { toque.tap(); setCual(true); }}><b className="pr">{dinero(pg.valor)}</b><span>Entró un pago<small>{pg.dudas.length > 1 ? 'Hay varios pedidos de ese valor' : 'Ningún pedido espera ese valor'}</small></span><i>¿De quién es?</i></button>}
      <Hoja abierta={cual && !!pg} cerrar={() => setCual(false)} tono="naranja" titulo={pg ? `¿De quién son los ${dinero(pg.valor)}?` : ''} sub={pg ? `${pg.app}, ${hora(pg.at)}. ${pg.texto}` : ''}>{todos.slice(0, 30).map((x) => <Renglon key={x.id} num={et(x)} t={deQuien(x)} sub={x.items.map((i) => `${i.qty} ${i.name}`).join(', ')} v={dinero(saldo(x))} onClick={() => { setCual(false); void asignar(pg!, x.id); toque.success(); }} />)}<Renglon t="No es de un pedido" sub="Se quita este aviso" onClick={() => { setCual(false); void asignar(pg!); }} /></Hoja>
      <Hoja abierta={lista && porAceptar.length > 0} cerrar={() => setLista(false)} tono="naranja" titulo="Pedidos de la página">{porAceptar.map((x) => <Renglon key={x.id} num={et(x)} t={de(x)} sub={x.items.map((i) => `${i.qty} ${i.name}`).join(', ')} v={dinero(x.total)} onClick={() => setVer(x.id)} />)}</Hoja>
      {o && <Aceptar key={o.id} o={o} n={et(o)} cerrar={() => { setVer(null); if (porAceptar.length < 2) setLista(false); }} />}
    </>
  );
}

function Aceptar({ o, n, cerrar }: { o: Pedido; n: string; cerrar: () => void }) {
  const neg = useNegocio();
  const [fee, setFee] = useState(o.deliveryFee);
  const [no, setNo] = useState(false);
  const dom = o.channel === 'domicilio';
  const op = dom ? [25, 35, 45, 60] : [10, 15, 20, 30];
  const [min, setMin] = useState(dom ? 35 : Math.max(10, neg.prepTargetMin <= 10 ? 10 : 15));
  const tel = o.customer?.phone;
  return (
    <Hoja abierta tono="naranja" cerrar={cerrar} titulo={`Pedido ${n}`} volverT="Después" pie={<><div className="cuenta-pie"><span>Total</span><Precio v={o.subtotal + (dom ? fee : 0)} /></div><Boton g data-g="aceptar" onClick={async () => { cerrar(); const x = await aceptar(o.id, { domicilio: fee, minutos: min }); toque.success(); avisar(x ? `${n} ya está en cocina` : 'Otra persona ya lo atendió', x ? 'ok' : 'ojo'); }}>Aceptar</Boton></>}>
      {o.para && o.para > Date.now() && <div className="ojo">Lo pidieron con el local cerrado. Es para las {hora(o.para)}.</div>}
      <p className="grande"><b>{donde(o)}</b>{o.customer?.name ? `, ${limpiar(o.customer.name)}` : ''}{tel ? `, ${celular(tel)}` : ''}</p>
      {dom && <p className="dir">{limpiar(o.customer?.address ?? '')}</p>}
      {o.items.map((r) => <Fila key={r.id} a={<><b>{r.qty}</b> {r.name}{r.extras?.map((e) => ` + ${e.name}`)}{r.note && <><br /><b>{limpiar(r.note)}</b></>}</>} b={dinero(valorRenglon(r))} />)}
      {o.note && <div className="ojo">{limpiar(o.note)}</div>}
      <p className="apunte">{o.pagaCon?.metodo === 'efectivo' ? `Paga en efectivo${o.pagaCon.billete ? ` con ${dinero(o.pagaCon.billete)}` : ''}.` : o.pagaCon?.cuenta ? `Paga a la ${o.pagaCon.cuenta}. Queda pagado solo cuando llega el aviso del banco; si no lo tienes activado, míralo antes de entregar.` : 'Paga por transferencia al recibir.'}</p>
      {dom && <Campo t="Valor del domicilio" ayuda={o.domPend ? 'El cliente está esperando este valor.' : undefined}><CampoPlata v={fee} poner={setFee} /></Campo>}
      <Grupo t={dom ? '¿En cuánto le llega?' : '¿En cuánto está?'}><Fichas valor={String(min)} opciones={op.map((x) => ({ v: String(x), t: `${x} min` }))} poner={(v) => setMin(Number(v))} /></Grupo>
      <div className="acc3">{tel && <Boton tono="verde" onClick={() => abrirWhatsApp(tel, `Hola ${limpiar(o.customer?.name ?? '')}, te escribimos de Prenzao por tu pedido ${n}.`)}>Escribirle</Boton>}<Boton tono="suave" onClick={() => setNo(true)}>No podemos</Boton></div>
      <Motivo abierta={no} titulo="¿Por qué no?" sub="El cliente lo ve en su celular." opciones={['Se acabó un ingrediente', 'Está fuera de nuestra zona', 'Ya vamos a cerrar', 'Hay demasiados pedidos']} boton="Rechazar el pedido" cerrar={() => setNo(false)} listo={async (m) => { void anotar('cancelacion', `Rechazó el ${n} de la página. ${m}`); cerrar(); await cancelar(o.id, m); avisar(`${plural(1, 'Pedido', '')} ${n} rechazado`, 'ojo'); }} />
    </Hoja>
  );
}
