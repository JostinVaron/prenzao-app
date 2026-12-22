import { useEffect, useMemo, useState } from 'react';
import { agotadoEn, CATEGORIAS, COMBO, EXTRAS, precioEn, visibleEn } from '../nucleo/carta';
import { resumenItems, saldo, unidades, valorRenglon } from '../nucleo/cuentas';
import { mem, useCarta, useSede, useTabla } from '../nucleo/datos';
import { celular, dinero, hora, limpiar, plural, soloDigitos } from '../nucleo/formato';
import { useEtiquetas, useHoy, usePedidos } from '../nucleo/hooks';
import { leerWhatsApp } from '../nucleo/lector';
import { avanzar, crearPedido, editarPedido, pagar } from '../nucleo/pedidos';
import { alCompartir, leerPortapapeles, toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import type { Canal, Pedido, Producto, Renglon as R } from '../nucleo/tipos';
import { Cobrar, type Cobrado } from '../ui/cobrar';
import { aBorrador, agregar, cuantos, domicilioDe, editarEnComanda, limpiarComanda, notasDe, ponerComanda, ponerRenglon, totalComanda, useComanda, verComanda } from '../ui/comanda';
import { Foto } from '../ui/foto';
import { Hecho } from '../ui/hecho';
import { avisar, Boton, Campo, CampoPlata, Capa, Capas, Contador, Enlace, Fichas, Grupo, Hoja, Interruptor, Pantalla, Precio, Renglon, useRuta, Vacio, type Tono } from '../ui/kit';
import { avanzarConDeshacer, deQuien, estadoCorto, queLleva, VerPedido } from '../ui/pedido';
import { CajaDelDia } from './CajaDelDia';

type Ruta = { v: 'inicio' | 'carta' | 'cat' | 'revisar' | 'donde' | 'datos' | 'cobrar' | 'hecho' | 'whatsapp' | 'entregar' | 'porcobrar' | 'pedidos' | 'pedido' | 'dia'; id?: string; hecho?: { numero: string; titulo: string; cambio: number; tono: 'naranja' | 'verde' } };
const FOTO_CAT: Record<string, string> = { prenzados: 'prenzado-de-la-casa', hamburguesas: 'hamburguesa-especial', hotdogs: 'hotdog-especial', salchipapas: 'salchipapa-de-la-casa', patacones: 'patacon-mixto', bebidas: 'limonada-natural', [EXTRAS]: COMBO };
let compartido: string | null = null;
alCompartir((t) => { compartido = t; dispatchEvent(new Event('pz:compartido')); });

export function Caja({ puestos, aDomicilios }: { puestos: () => void; aDomicilios: () => void }) {
  const { r, dir, ir, volver, irA, inicio } = useRuta<Ruta>({ v: 'inicio' });
  const c = useComanda();
  const sede = useSede();
  const et = useEtiquetas();
  const pedidos = useTabla('orders');
  const { listos, porCobrar, hoy } = usePedidos();
  const mano = listos.filter((o) => o.channel !== 'domicilio');
  const sueltos = porCobrar.filter((o) => o.channel !== 'domicilio' || o.status === 'entregado');
  const base = { tono: 'naranja' as Tono, dir, nombre: `${r.v}${r.id ?? ''}` };
  const n = unidades(c.items);
  const total = totalComanda(c);

  const leer = (t: string) => {
    const l = leerWhatsApp(t, mem.products.todos(), sede.id);
    if (!l.items.length && !l.faltan?.length) { sonar('no'); avisar('No encontré ningún plato en ese mensaje', 'ojo'); return; }
    const antes = verComanda();
    const cl = mem.customers.m.get(l.customer.phone ?? '');
    const dir = limpiar(l.customer.address ?? '');
    ponerComanda({
      items: l.items.map(({ sure, ...x }) => (void sure, x)), dudas: l.items.filter((x) => !x.sure).map((x) => x.id), faltan: l.faltan, channel: l.isDelivery || dir ? 'domicilio' : 'llevar',
      name: limpiar(l.customer.name ?? cl?.name ?? ''), phone: l.customer.phone ?? '', address: dir || (l.isDelivery ? limpiar(cl?.address ?? '') : ''), urgent: !!l.customer.urgent, fee: null, descuento: 0,
      note: '', source: l.structured ? 'link' : 'whatsapp', editando: undefined, pagaCon: l.payMethod ? { metodo: l.payMethod, cuenta: l.payAccount, billete: l.cashReceived } : undefined,
    });
    if (antes.items.length) avisar('Se cambió el pedido que tenías abierto', 'ok', { t: 'Deshacer', fn: () => ponerComanda({ dudas: undefined, faltan: undefined, ...antes }) });
    irA({ v: 'carta' }, { v: 'revisar' });
  };
  useEffect(() => {
    const f = () => { if (compartido) { const t = compartido; compartido = null; leer(t); } };
    f();
    addEventListener('pz:compartido', f);
    return () => removeEventListener('pz:compartido', f);
  }, []);

  const terminar = async ({ pagos, cambio, pagaCon }: Cobrado) => {
    if (r.id) {
      const o = await pagar(r.id, pagos);
      if (!o) return volver();
      if (pagos.length) sonar('cobrado');
      if (pagos.length && o.status === 'listo' && o.channel !== 'domicilio') await avanzar(o.id, 'entregado');
      return pagos.length ? irA({ v: 'hecho', hecho: { numero: et(o), titulo: 'Cobrado', cambio, tono: 'verde' } }) : inicio();
    }
    if (pagaCon) ponerComanda({ pagaCon });
    const o = await crearPedido(aBorrador(verComanda()), pagos);
    if (!o) return;
    toque.success();
    if (pagos.length) sonar('cobrado');
    limpiarComanda();
    irA({ v: 'hecho', hecho: { numero: String(o.number), titulo: o.status === 'listo' ? 'Listo para entregar' : 'Ya está en cocina', cambio, tono: 'naranja' } });
  };
  const guardarCambios = async () => {
    const o = await editarPedido(c.editando!, aBorrador(c));
    limpiarComanda();
    toque.success();
    avisar(o ? `Pedido ${et(o)} cambiado` : 'Ese pedido ya no se puede cambiar', o ? 'ok' : 'ojo');
    inicio();
  };
  const elegirCanal = (channel: Canal) => {
    ponerComanda({ channel });
    if (channel === 'domicilio') ir({ v: 'datos' });
    else if (c.editando) void guardarCambios();
    else cobrarONada(channel);
  };
  const cobrarONada = (channel: Canal) => (totalComanda({ ...verComanda(), channel }) > 0 ? ir({ v: 'cobrar' }) : void terminar({ pagos: [], cambio: 0 }));
  const cambiar = (o: Pedido) => {
    if (verComanda().items.length && !verComanda().editando) { avisar('Primero termina el pedido que tienes abierto', 'ojo'); return; }
    editarEnComanda(o);
    irA({ v: 'carta' }, { v: 'revisar' });
  };
  const PieCuenta = n > 0 ? <><div className="cuenta-pie"><span>{plural(n, 'producto', 'productos')}</span><Precio v={total} /></div><Boton g onClick={() => ir({ v: 'revisar' })}>Ver pedido</Boton></> : undefined;

  switch (r.v) {
    case 'inicio': return (
      <Pantalla {...base} titulo="Caja" volver={puestos} volverT="Puestos" sangre>
        <div className="ini">
          <button type="button" className="ini-pedir" onClick={() => { if (!c.items.length) limpiarComanda(); ir({ v: 'carta' }); }}>
            <span className="pr">{n ? <>Seguir<br />pedido</> : <>Tomar<br />pedido</>}</span><Foto id="prenzado-de-la-casa" pronto />
          </button>
          <div className="ini-filas">
            <Renglon t="Por entregar" sub={mano.length ? undefined : 'Nada esperando'} hay={mano.length} onClick={() => ir({ v: 'entregar' })} />
            <Renglon t="Por cobrar" sub={sueltos.length ? undefined : 'Todo está cobrado'} hay={sueltos.length} onClick={() => ir({ v: 'porcobrar' })} />
            <Renglon t="Llegó por WhatsApp" onClick={() => ir({ v: 'whatsapp' })} />
            <Renglon t="Pedidos de hoy" onClick={() => ir({ v: 'pedidos' })} />
            <Renglon t="La plata de hoy" onClick={() => ir({ v: 'dia' })} />
          </div>
        </div>
      </Pantalla>
    );
    case 'carta': return <Pantalla {...base} titulo={c.editando ? '¿Qué le agregamos?' : '¿Qué va a pedir?'} volver={inicio} volverT="Caja" pie={PieCuenta}><Categorias elegir={(id) => ir({ v: 'cat', id })} /></Pantalla>;
    case 'cat': return <Pantalla {...base} titulo={CATEGORIAS.find((k) => k.id === r.id)?.nombre} volver={volver} volverT="Carta" pie={PieCuenta}><Platos cat={r.id!} /></Pantalla>;
    case 'revisar': return <Revisar base={base} volver={() => irA({ v: 'carta' })} seguir={() => (c.editando ? void guardarCambios() : ir({ v: 'donde' }))} cambiarCanal={() => ir({ v: 'donde' })} mas={() => irA({ v: 'carta' })} borrar={() => { const a = verComanda(); limpiarComanda(); inicio(); avisar('Pedido borrado', 'ok', { t: 'Deshacer', fn: () => ponerComanda(a) }); }} />;
    case 'donde': return (
      <Pantalla {...base} titulo="¿Para dónde va?" volver={volver} sangre><Capas>
        {sede.canales.map((k, i) => <Capa key={k} tono={(['ajo', 'dorado', 'espresso'] as Tono[])[i]} x={[46, 34, 58][i]} i={k === 'domicilio' ? 'domicilios' : k} nom={k === 'aqui' ? 'Come aquí' : k === 'llevar' ? 'Para llevar' : 'Domicilio'} que={k === 'domicilio' && sede.domicilio ? `Suma ${dinero(sede.domicilio)}` : undefined} onClick={() => elegirCanal(k)} />)}
      </Capas></Pantalla>
    );
    case 'datos': return <Datos base={base} volver={volver} seguir={() => (c.editando ? void guardarCambios() : cobrarONada('domicilio'))} />;
    case 'cobrar': {
      const o = r.id ? pedidos.find((x) => x.id === r.id) : undefined;
      return <Cobrar key={r.id ?? 'nuevo'} tono="naranja" total={o ? saldo(o) : total} sugerido={o ? o.pagaCon : c.pagaCon} contraentrega={!o && c.channel === 'domicilio'} despues={!o && c.channel !== 'domicilio'} volver={volver} listo={(x) => void terminar(x)} />;
    }
    case 'hecho': return <Hecho {...r.hecho!}><Boton g onClick={() => irA({ v: 'carta' })}>Otro pedido</Boton><Enlace onClick={inicio}>Terminar</Enlace></Hecho>;
    case 'whatsapp': return <PegarWhatsApp base={base} volver={volver} leer={leer} />;
    case 'entregar': return (
      <Pantalla {...base} titulo="¿Cuál entregas?" volver={volver}>
        {mano.map((o) => <Renglon key={o.id} num={et(o)} t={deQuien(o)} sub={queLleva(o)} onClick={() => ir({ v: 'pedido', id: o.id })}>{saldo(o) > 0 ? <Boton tono="naranja" onClick={() => ir({ v: 'cobrar', id: o.id })}>Cobrar {dinero(saldo(o))}</Boton> : <Boton tono="espresso" onClick={() => void avanzarConDeshacer(o, et(o), 'entregado')}>Entregado</Boton>}</Renglon>)}
        {!mano.length && <Vacio t="Nada por entregar">Cuando la cocina termine un pedido, suena y aparece aquí.</Vacio>}
        {listos.length > mano.length && <Renglon t="Domicilios listos" sub="Se entregan en el puesto de Domicilios" hay={listos.length - mano.length} onClick={aDomicilios} />}
      </Pantalla>
    );
    case 'porcobrar': return (
      <Pantalla {...base} titulo="¿Cuál vas a cobrar?" volver={volver}>
        {sueltos.map((o) => <Renglon key={o.id} num={et(o)} t={deQuien(o)} sub={queLleva(o)} v={dinero(saldo(o))} onClick={() => ir({ v: 'cobrar', id: o.id })} />)}
        {!sueltos.length && <Vacio t="Todo cobrado" />}
      </Pantalla>
    );
    case 'pedidos': return <Lista base={base} hoy={hoy} et={et} volver={volver} ver={(id) => ir({ v: 'pedido', id })} />;
    case 'pedido': return <VerPedido id={r.id!} tono="naranja" volver={volver} cambiar={cambiar} cobrar={(o) => ir({ v: 'cobrar', id: o.id })} />;
    case 'dia': return <CajaDelDia volver={volver} />;
  }
}
type Base = { tono: Tono; dir: '' | 'ade' | 'atr'; nombre: string };

function Categorias({ elegir }: { elegir: (id: string) => void }) {
  const sede = useSede();
  const carta = useCarta();
  const c = useComanda();
  return <div className="mesa cats">{CATEGORIAS.map((k) => {
    const l = carta.filter((p) => p.category === k.id && visibleEn(p, sede.id));
    if (!l.length) return null;
    return <div key={k.id} className={`plato ${k.id === 'prenzados' ? 'doble' : ''} ${l.some((p) => cuantos(c, p.id)) ? 'lleva' : ''}`}><button type="button" className="plato-t" onClick={() => elegir(k.id)}><span className="foto"><Foto pronto id={l.some((p) => p.foto === FOTO_CAT[k.id]) ? FOTO_CAT[k.id] : l.find((p) => p.foto)?.foto} /></span><span className="n pr">{k.nombre}</span></button></div>;
  })}</div>;
}

function Platos({ cat }: { cat: string }) {
  const sede = useSede();
  const dia = useHoy();
  const c = useComanda();
  const l = useCarta().filter((p) => p.category === cat && visibleEn(p, sede.id));
  const quitar = (p: Producto) => { const r = [...c.items].reverse().find((x) => x.productId === p.id); if (r) ponerRenglon(r.id, { qty: r.qty - 1 }); };
  return <div className="mesa">{l.map((p) => {
    const ag = agotadoEn(p, sede.id, dia);
    const q = cuantos(c, p.id);
    return (
      <div key={p.id} className={`plato ${q ? 'lleva' : ''} ${ag ? 'agotado' : ''}`}>
        <button type="button" className="plato-t" disabled={ag} aria-label={`Agregar ${p.name}`} onClick={() => { toque.tap(); agregar(p); }}><span className="foto"><Foto id={p.foto} /></span><span className="n">{p.short}</span></button>
        <div className="base">{q ? <Contador valor={q} poner={(x) => (x > q ? agregar(p) : quitar(p))} nombre={p.name} /> : <span className="v">{ag ? 'Se acabó hoy' : dinero(precioEn(p, sede.id))}</span>}</div>
      </div>
    );
  })}</div>;
}

function Revisar({ base, volver, seguir, cambiarCanal, mas, borrar }: { base: Base; volver: () => void; seguir: () => void; cambiarCanal: () => void; mas: () => void; borrar: () => void }) {
  const c = useComanda();
  const sede = useSede();
  const dia = useHoy();
  const [ed, setEd] = useState<R | null>(null);
  const [otros, setOtros] = useState(false);
  const combo = mem.products.m.get(COMBO);
  const hayCombo = combo && visibleEn(combo, sede.id) && !agotadoEn(combo, sede.id, dia);
  const n = unidades(c.items);
  return (
    <Pantalla {...base} titulo={c.editando ? '¿Cómo queda?' : '¿Está bien así?'} volver={volver} volverT="Carta"
      pie={<><div className="cuenta-pie"><span>{plural(n, 'producto', 'productos')}</span><Precio v={totalComanda(c)} /></div><Boton g disabled={!n} onClick={seguir}>{c.editando ? 'Guardar' : 'Sí, seguir'}</Boton></>}>
      <div className="angosto" style={{ maxWidth: '56rem' }}>
        {!!c.faltan?.length && <div className="ojo">También pidió algo que hoy no se vende: {c.faltan.join(', ')}. Avísale.</div>}
        {!!c.dudas?.length && c.items.some((x) => c.dudas!.includes(x.id)) && <div className="ojo">Compara con el mensaje lo que está marcado.</div>}
        {c.items.map((x) => {
          const p = mem.products.m.get(x.productId);
          const cocina = p && p.category !== EXTRAS && p.category !== 'bebidas';
          return (
            <div className="reng rv" key={x.id}>
              <Contador valor={x.qty} poner={(qty) => ponerRenglon(x.id, { qty })} nombre={x.name} />
              <div className="t">
                <b>{x.name}</b>
                {x.extras?.map((e) => <small key={e.productId}>Con {e.name.toLowerCase()}</small>)}
                {x.note && <small><b>{limpiar(x.note)}</b></small>}
                {c.dudas?.includes(x.id) && <small><b>¿Es este?</b></small>}
                {cocina && <span className="rv-acc"><Enlace onClick={() => setEd(x)}>Cambiar</Enlace>{hayCombo && !x.extras?.some((e) => e.productId === COMBO) && <Enlace onClick={() => { toque.tap(); ponerRenglon(x.id, { extras: [...(x.extras ?? []), { productId: combo.id, name: combo.name, price: precioEn(combo, sede.id) }] }); }}>Hacerlo combo +{dinero(precioEn(combo, sede.id))}</Enlace>}</span>}
              </div>
              <span className="v">{dinero(valorRenglon(x))}</span>
            </div>
          );
        })}
        {c.channel === 'domicilio' && domicilioDe(c) > 0 && <Renglon t="Domicilio" sub={limpiar(c.address)} v={dinero(domicilioDe(c))} onClick={cambiarCanal} />}
        {c.descuento > 0 && <Renglon t="Descuento" v={dinero(-c.descuento)} onClick={() => setOtros(true)} />}
        <div className="acc3"><Boton tono="suave" onClick={mas}>Agregar más</Boton><Boton tono="suave" onClick={() => setOtros(true)}>{c.name ? limpiar(c.name) : 'Nombre o nota'}</Boton><Enlace onClick={borrar}>Borrar todo</Enlace></div>
      </div>
      <Cambiar r={ed} cerrar={() => setEd(null)} />
      <Otros abierta={otros} cerrar={() => setOtros(false)} />
    </Pantalla>
  );
}

function Cambiar({ r, cerrar }: { r: R | null; cerrar: () => void }) {
  const sede = useSede();
  const dia = useHoy();
  const extras = useCarta().filter((x) => (x.category === EXTRAS || x.category === 'bebidas') && visibleEn(x, sede.id) && !agotadoEn(x, sede.id, dia));
  const [notas, setNotas] = useState<string[]>([]);
  const [libre, setLibre] = useState('');
  const [ex, setEx] = useState<string[]>([]);
  useEffect(() => {
    if (!r) return;
    const op = notasDe(r.productId), ps = (r.note ?? '').split(', ').filter(Boolean);
    setNotas(ps.filter((x) => op.includes(x)));
    setLibre(ps.filter((x) => !op.includes(x)).join(', '));
    setEx(r.extras?.map((e) => e.productId) ?? []);
  }, [r]);
  if (!r) return null;
  const alterna = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  const guardar = () => {
    const e = ex.map((id) => extras.find((x) => x.id === id)).filter((x): x is Producto => !!x).map((x) => ({ productId: x.id, name: x.name, price: precioEn(x, sede.id) }));
    ponerRenglon(r.id, { note: [...notas, limpiar(libre).trim()].filter(Boolean).join(', ') || undefined, extras: e.length ? e : undefined });
    cerrar();
  };
  return (
    <Hoja abierta tono="naranja" cerrar={cerrar} titulo="¿Qué le cambiamos?" sub={r.name} pie={<Boton g onClick={guardar}>Guardar</Boton>}>
      <Grupo t="Para la cocina"><Fichas valor={notas} opciones={notasDe(r.productId)} poner={(v) => setNotas(alterna(notas, v))} /></Grupo>
      {extras.length > 0 && <Grupo t="Agregarle"><Fichas valor={ex} opciones={extras.map((x) => ({ v: x.id, t: `${x.short} ${dinero(precioEn(x, sede.id))}` }))} poner={(v) => setEx(alterna(ex, v))} /></Grupo>}
      <Campo t="Otra indicación"><input className="entrada" autoComplete="off" value={libre} onChange={(e) => setLibre(e.target.value)} /></Campo>
    </Hoja>
  );
}

function Otros({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const c = useComanda();
  const sub = totalComanda({ ...c, descuento: 0 });
  return (
    <Hoja abierta={abierta} tono="naranja" cerrar={cerrar} titulo="Nombre o nota" pie={<Boton g onClick={cerrar}>Guardar</Boton>}>
      <Campo t="Nombre para llamarlo"><input className="entrada" autoComplete="off" value={c.name} onChange={(e) => ponerComanda({ name: limpiar(e.target.value) })} /></Campo>
      <Campo t="Nota para la cocina"><input className="entrada" autoComplete="off" value={c.note} onChange={(e) => ponerComanda({ note: limpiar(e.target.value) })} /></Campo>
      <Campo t="Descuento" ayuda={`El pedido vale ${dinero(sub)}`}><CampoPlata v={c.descuento} poner={(v) => ponerComanda({ descuento: Math.min(v, sub) })} /></Campo>
    </Hoja>
  );
}

/** Con el celular se llena solo si ya ha pedido antes. */
function Datos({ base, volver, seguir }: { base: Base; volver: () => void; seguir: () => void }) {
  const c = useComanda();
  const clientes = useTabla('customers');
  const tel = soloDigitos(c.phone);
  const lista = useMemo(() => (tel.length < 3 || c.address ? [] : [...clientes].filter((x) => !x.deleted && x.address && x.id.includes(tel)).sort((a, b) => b.lastAt - a.lastAt).slice(0, 3)), [clientes, tel, c.address]);
  const ok = c.address.trim().length >= 5;
  return (
    <Pantalla {...base} titulo="¿A dónde lo llevamos?" volver={volver} pie={<Boton g disabled={!ok} onClick={seguir}>{ok ? (c.editando ? 'Guardar' : 'Seguir') : 'Falta la dirección'}</Boton>}>
      <div className="angosto">
        <Campo t="Celular"><input className="entrada" inputMode="tel" autoComplete="off" value={c.phone} onChange={(e) => ponerComanda({ phone: e.target.value })} /></Campo>
        {lista.map((x) => <Renglon key={x.id} t={x.name ?? celular(x.id)} sub={x.address} onClick={() => ponerComanda({ phone: x.phone ?? x.id, name: x.name ?? '', address: x.address ?? '' })} />)}
        <Campo t="Dirección y barrio"><textarea className="entrada" rows={2} value={c.address} onChange={(e) => ponerComanda({ address: limpiar(e.target.value) })} /></Campo>
        <Campo t="Nombre"><input className="entrada" autoComplete="off" value={c.name} onChange={(e) => ponerComanda({ name: limpiar(e.target.value) })} /></Campo>
        <Campo t="Valor del domicilio"><CampoPlata v={domicilioDe(c)} poner={(fee) => ponerComanda({ fee })} /></Campo>
        <Interruptor on={c.urgent} poner={(urgent) => ponerComanda({ urgent })} sub="Sale de primero en la cocina">¿Tiene afán?</Interruptor>
      </div>
    </Pantalla>
  );
}

function PegarWhatsApp({ base, volver, leer }: { base: Base; volver: () => void; leer: (t: string) => void }) {
  const [t, setT] = useState('');
  const pegar = async () => { const x = await leerPortapapeles(); if (x) setT(x); else avisar('Mantén oprimido el campo y toca Pegar', 'ojo'); };
  return (
    <Pantalla {...base} titulo="Pega el mensaje" volver={volver} volverT="Caja" pie={t.trim() ? <Boton g onClick={() => leer(t)}>Leer pedido</Boton> : <Boton g onClick={() => void pegar()}>Pegar</Boton>}>
      <div className="angosto"><p className="apunte">En WhatsApp mantén oprimido el mensaje, toca Copiar y vuelve aquí.</p>
        <textarea className="entrada" aria-label="Mensaje del cliente" rows={7} value={t} onChange={(e) => setT(e.target.value)} /></div>
    </Pantalla>
  );
}

function Lista({ base, hoy, et, volver, ver }: { base: Base; hoy: Pedido[]; et: (o: Pedido) => string; volver: () => void; ver: (id: string) => void }) {
  const [q, setQ] = useState('');
  const s = q.trim().toLowerCase();
  const l = hoy.filter((o) => !s || `${o.number} ${resumenItems(o.items)} ${o.customer?.name ?? ''}`.toLowerCase().includes(s));
  return (
    <Pantalla {...base} titulo="Pedidos de hoy" volver={volver} volverT="Caja">
      {hoy.length > 6 && <Campo t="Buscar por número, plato o cliente"><input className="entrada" type="search" value={q} onChange={(e) => setQ(e.target.value)} /></Campo>}
      {l.slice(0, 200).map((o) => <Renglon key={o.id} num={et(o)} t={deQuien(o)} sub={<>{queLleva(o)}. {hora(o.createdAt)}, {estadoCorto(o)}</>} v={dinero(o.total)} onClick={() => ver(o.id)} />)}
      {!l.length && <Vacio t={q ? 'Ninguno coincide' : 'Aún no hay pedidos'} />}
    </Pantalla>
  );
}
