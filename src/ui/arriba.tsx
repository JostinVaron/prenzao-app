// Franja de arriba: solo aparece cuando hay algo que atender ya. Empuja la pantalla, no la tapa.
import { useEffect, useState } from 'react';
import { valorRenglon } from '../nucleo/cuentas';
import { anotar, PRACTICA, useNegocio } from '../nucleo/datos';
import { celular, dinero, hace, limpiar, plural } from '../nucleo/formato';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { aceptar, cancelar, CANAL } from '../nucleo/pedidos';
import { abrirWhatsApp, avisarYa, toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import { useSincro } from '../nucleo/sync/estado';
import type { Pedido } from '../nucleo/tipos';
import { PUNTO } from '../nucleo/web';
import { avisar, Boton, Campo, CampoPlata, Fichas, Fila, Grupo, Hoja, Motivo, Precio, Renglon } from './kit';

export const donde = (o: Pedido) => (o.punto ? PUNTO[o.punto] : CANAL[o.channel]);

export function Arriba() {
  const st = useSincro();
  const ahora = useAhora();
  const { porAceptar } = usePedidos();
  const et = useEtiquetas();
  const [ver, setVer] = useState<string | null>(null);
  const [lista, setLista] = useState(false);
  const ids = porAceptar.map((o) => o.id).join();
  // insiste hasta que alguien lo acepte: el cliente está esperando
  useEffect(() => {
    if (!ids) return;
    const o = porAceptar[0];
    sonar('nuevo'); toque.warn();
    void avisarYa('Pedido de la página', `${donde(o)}, ${dinero(o.total)}`, o.id);
    const t = setInterval(() => { sonar('nuevo'); toque.warn(); }, 12000);
    return () => clearInterval(t);
  }, [ids]);
  const sin = !PRACTICA && st.vinculado && st.conexion === 'sin' && ahora - (st.desde ?? ahora) > 8000;
  const o = porAceptar.find((x) => x.id === ver) ?? null;
  const p = porAceptar[0];
  return (
    <>
      {p ? <button type="button" className="arriba" data-g="web" onClick={() => { toque.tap(); porAceptar.length > 1 ? setLista(true) : setVer(p.id); }}><b className="pr">{porAceptar.length > 1 ? porAceptar.length : et(p)}</b><span>{porAceptar.length > 1 ? 'pedidos de la página' : `${donde(p)}, ${dinero(p.total)}`}<small>{hace(p.createdAt, ahora) === 'ahora' ? 'Acaba de llegar' : `Espera desde hace ${hace(p.createdAt, ahora)}`}</small></span><em>Ver</em></button>
        : sin ? <div className="arriba sin" role="status"><span>Sin internet. Sigue trabajando{st.pendientes > 1 ? `: ${st.pendientes} cambios salen al volver` : ''}.</span></div> : null}
      <Hoja abierta={lista && porAceptar.length > 0} cerrar={() => setLista(false)} tono="naranja" titulo="Pedidos de la página">{porAceptar.map((x) => <Renglon key={x.id} num={et(x)} t={donde(x)} sub={x.items.map((i) => `${i.qty} ${i.name}`).join(', ')} v={dinero(x.total)} onClick={() => setVer(x.id)} />)}</Hoja>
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
      <p className="grande"><b>{donde(o)}</b>{o.customer?.name ? `, ${limpiar(o.customer.name)}` : ''}{tel ? `, ${celular(tel)}` : ''}</p>
      {dom && <p className="dir">{limpiar(o.customer?.address ?? '')}</p>}
      {o.items.map((r) => <Fila key={r.id} a={<><b>{r.qty}</b> {r.name}{r.extras?.map((e) => ` + ${e.name}`)}{r.note && <><br /><b>{limpiar(r.note)}</b></>}</>} b={dinero(valorRenglon(r))} />)}
      {o.note && <div className="ojo">{limpiar(o.note)}</div>}
      <p className="apunte">{o.pagaCon?.metodo === 'efectivo' ? `Paga en efectivo${o.pagaCon.billete ? ` con ${dinero(o.pagaCon.billete)}` : ''}.` : o.pagaCon?.cuenta ? `Paga a la ${o.pagaCon.cuenta}. Mira en el banco que haya llegado antes de entregar.` : 'Paga por transferencia al recibir.'}</p>
      {dom && <Campo t="Valor del domicilio" ayuda={o.domPend ? 'El cliente está esperando este valor.' : undefined}><CampoPlata v={fee} poner={setFee} /></Campo>}
      <Grupo t={dom ? '¿En cuánto le llega?' : '¿En cuánto está?'}><Fichas valor={String(min)} opciones={op.map((x) => ({ v: String(x), t: `${x} min` }))} poner={(v) => setMin(Number(v))} /></Grupo>
      <div className="acc3">{tel && <Boton tono="verde" onClick={() => abrirWhatsApp(tel, `Hola ${limpiar(o.customer?.name ?? '')}, te escribimos de Prenzao por tu pedido ${n}.`)}>Escribirle</Boton>}<Boton tono="suave" onClick={() => setNo(true)}>No podemos</Boton></div>
      <Motivo abierta={no} titulo="¿Por qué no?" sub="El cliente lo ve en su celular." opciones={['Se acabó un ingrediente', 'Está fuera de nuestra zona', 'Ya vamos a cerrar', 'Hay demasiados pedidos']} boton="Rechazar el pedido" cerrar={() => setNo(false)} listo={async (m) => { void anotar('cancelacion', `Rechazó el ${n} de la página. ${m}`); cerrar(); await cancelar(o.id, m); avisar(`${plural(1, 'Pedido', '')} ${n} rechazado`, 'ojo'); }} />
    </Hoja>
  );
}
