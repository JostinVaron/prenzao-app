import { useEffect, useMemo, useState } from 'react';
import { deFabrica } from '../nucleo/carta';
import { mem, useCarta, useSede } from '../nucleo/datos';
import { subtotalDe } from '../nucleo/cuentas';
import { dinero, limpiar } from '../nucleo/formato';
import { leerWhatsApp, type PedidoLeido, type RenglonLeido } from '../nucleo/lector';
import { crearPedido, mensajeCliente } from '../nucleo/pedidos';
import { abrirWhatsApp } from '../nucleo/plataforma';
import type { Metodo } from '../nucleo/tipos';
import { ponerComanda } from './comanda';
import { Foto } from './foto';
import { Boton, Campo, Contador, Grupo, Hoja, Seg } from './kit';
import { prensar } from './prensa';

/** Lee el mensaje del cliente y arma el pedido; la persona solo confirma. */
export function PedidoWhatsApp({ texto, cerrar, alaCarta }: { texto: string | null; cerrar: () => void; alaCarta: () => void }) {
  const carta = useCarta();
  const sede = useSede();
  const [crudo, setCrudo] = useState('');
  const [p, setP] = useState<PedidoLeido | null>(null);
  const [items, setItems] = useState<RenglonLeido[]>([]);
  const [d, setD] = useState({ name: '', phone: '', address: '' });
  const [met, setMet] = useState<Metodo>('efectivo');
  const leer = (t: string) => {
    const r = leerWhatsApp(t, carta, sede.id);
    const c = mem.customers.m.get(r.customer.phone ?? '');
    setP(r);
    setItems(r.items);
    setD({ name: limpiar(r.customer.name ?? c?.name ?? ''), phone: r.customer.phone ?? '', address: limpiar(r.customer.address ?? c?.address ?? '') });
    setMet(r.payMethod ?? 'efectivo');
  };
  useEffect(() => { if (texto === null) return; setCrudo(texto); setP(null); if (texto) leer(texto); }, [texto]);
  const dom = d.address.trim().length >= 5;
  const fee = dom ? sede.domicilio : 0;
  const total = useMemo(() => subtotalDe(items) + fee, [items, fee]);
  const limpios = () => items.map(({ sure, ...r }) => (void sure, r));
  const pagaCon = { metodo: met, cuenta: met === 'transferencia' ? p?.payAccount : undefined, billete: met === 'efectivo' ? p?.cashReceived : undefined };
  const mandar = async () => {
    const o = await crearPedido({ channel: dom ? 'domicilio' : 'llevar', items: limpios(), deliveryFee: fee, customer: { ...d, urgent: p?.customer.urgent }, pagaCon, source: p?.structured ? 'link' : 'whatsapp' });
    if (!o) return;
    cerrar();
    prensar({ numero: String(o.number), titulo: 'A la plancha', extra: <Boton tono="verde" tam="g" icono="chat" onClick={() => abrirWhatsApp(o.customer?.phone, mensajeCliente(o, String(o.number)))}>Avisarle al cliente</Boton> });
  };
  if (!p) return (
    <Hoja abierta={texto !== null} cerrar={cerrar} titulo="Pedido de WhatsApp" pie={<Boton tam="g" ancho tono="naranja" disabled={!crudo.trim()} onClick={() => leer(crudo)}>Leer el pedido</Boton>}>
      <Campo t="Pega aquí el mensaje del cliente" ayuda="Mantén el dedo en el cuadro y toca Pegar."><textarea className="entrada" rows={6} autoFocus value={crudo} onChange={(e) => setCrudo(e.target.value)} /></Campo>
    </Hoja>
  );
  return (
    <Hoja abierta={texto !== null} cerrar={cerrar} titulo="Esto entendí" sub={items.some((i) => !i.sure) ? 'Revisa lo que está en dorado' : undefined} pie={<><Boton tam="g" ancho tono="naranja" disabled={!items.length} onClick={() => void mandar()}>A cocina {dinero(total)}</Boton><Boton ancho tono="suave" onClick={() => {
      ponerComanda({ editando: undefined, channel: dom ? 'domicilio' : 'llevar', items: limpios(), ...d, urgent: !!p.customer.urgent, fee: null, descuento: 0, note: '', pagaCon, source: p.structured ? 'link' : 'whatsapp' });
      cerrar(); alaCarta();
    }}>Cambiar en la carta</Boton></>}>
      {items.length === 0 && <div className="nota-ojo">No reconocí ningún plato. Tócalos tú en la carta; los datos del cliente ya quedan puestos.</div>}
      <div className="listado">{items.map((r, k) => (
        <div className="li" key={r.id + k} style={r.sure ? undefined : { background: 'var(--dorado)' }}><Foto id={deFabrica(r.productId)?.foto} /><span className="t"><b>{r.name}{r.sure ? '' : ' ¿sí?'}</b><small style={r.sure ? undefined : { color: 'inherit' }}>{dinero(r.price)}{r.note ? `. ${r.note}` : ''}</small></span>
          <Contador valor={r.qty} poner={(q) => setItems(q ? items.map((x, j) => (j === k ? { ...x, qty: q, sure: true } : x)) : items.filter((_, j) => j !== k))} nombre={r.name} /></div>
      ))}</div>
      <Campo t="Dirección" ayuda="Si viene a recogerlo, déjala vacía."><textarea className="entrada" rows={2} value={d.address} onChange={(e) => setD({ ...d, address: e.target.value })} /></Campo>
      <Campo t="Nombre"><input className="entrada" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Campo>
      <Campo t="Celular"><input className="entrada" inputMode="tel" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} /></Campo>
      <Grupo t="¿Cómo paga?" ayuda={met === 'efectivo' && p.cashReceived ? `Dijo que paga con ${dinero(p.cashReceived)}. Lleva ${dinero(Math.max(0, p.cashReceived - total))} de cambio.` : undefined}><Seg<Metodo> valor={met} poner={setMet} opciones={[{ v: 'efectivo', t: 'Efectivo', i: 'efectivo' }, { v: 'transferencia', t: p.payAccount ?? 'Transferencia', i: 'transferencia' }]} /></Grupo>
      {!p.structured && <Grupo t="El mensaje"><div className="nota-info" style={{ whiteSpace: 'pre-wrap', userSelect: 'text' }}>{limpiar(crudo)}</div></Grupo>}
    </Hoja>
  );
}
