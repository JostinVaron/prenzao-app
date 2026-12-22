import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icono } from '../marca/Iconos';
import { agotadoEn, CATEGORIAS, COMBO, EXTRAS, precioEn, visibleEn } from '../nucleo/carta';
import { masVendidos, pagado, unidades, valorRenglon, valorUnidad } from '../nucleo/cuentas';
import { mem, useCarta, useSede, useTabla } from '../nucleo/datos';
import { dinero, limpiar } from '../nucleo/formato';
import { useEtiquetas, useHoy, usePedidos } from '../nucleo/hooks';
import { crearPedido, editarPedido, mensajeCliente } from '../nucleo/pedidos';
import { abrirWhatsApp, toque } from '../nucleo/plataforma';
import { sfx } from '../nucleo/sonido';
import type { Canal, Pago, Producto, Renglon } from '../nucleo/tipos';
import { Cobro } from '../ui/cobro';
import { aBorrador, agregar, limpiarComanda, notasDe, ponerComanda, ponerRenglon, totalComanda, useComanda, verComanda } from '../ui/comanda';
import { Foto } from '../ui/foto';
import { avisar, Boton, Campo, CampoPlata, Contador, Fichas, Grupo, Hoja, Precio, Seg } from '../ui/kit';
import { DatosCliente, iconoCanal } from '../ui/pedido';
import { prensar } from '../ui/prensa';
import { Recordar } from '../ui/recordar';

const Plato = memo(function Plato({ p, precio, agotado, n, tocar, detalle }: { p: Producto; precio: number; agotado: boolean; n: number; tocar: (p: Producto) => void; detalle: (p: Producto) => void }) {
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const largo = useRef(false);
  const soltar = () => { if (t.current) clearTimeout(t.current); };
  return (
    <button type="button" className={`plato ${n ? 'lleva' : ''} ${agotado ? 'agotado' : ''}`} aria-label={`${p.name}, ${agotado ? 'agotado' : dinero(precio)}${n ? `, llevas ${n}` : ''}`}
      onPointerDown={() => { largo.current = false; t.current = setTimeout(() => { largo.current = true; toque.medium(); detalle(p); }, 480); }}
      onPointerUp={soltar} onPointerLeave={soltar} onPointerCancel={soltar} onContextMenu={(e) => e.preventDefault()} onClick={() => !largo.current && tocar(p)}>
      <span className="foto"><Foto id={p.foto} /></span>
      <b>{p.short}</b>
      <span className="val">{agotado ? 'Agotado' : dinero(precio)}</span>
      {n > 0 && <span className="n" key={n}>{n}</span>}
    </button>
  );
});

export function Vender({ pegar }: { pegar: () => void }) {
  const sede = useSede();
  const carta = useCarta();
  const dia = useHoy();
  const c = useComanda();
  const pedidos = useTabla('orders');
  const et = useEtiquetas();
  const [ancha, setAncha] = useState(() => innerWidth >= 840);
  const [verPedido, setVerPedido] = useState(false);
  const [detalle, setDetalle] = useState<{ p: Producto; r?: Renglon } | null>(null);
  const [cobro, setCobro] = useState(false);
  const [datos, setDatos] = useState<false | 'ver' | 'seguir'>(false);
  const [desc, setDesc] = useState(false);
  const [cat, setCat] = useState('');
  const lista = useRef<HTMLDivElement>(null);
  const saltando = useRef(0);
  useEffect(() => {
    const m = matchMedia('(min-width: 840px)');
    const f = () => setAncha(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);

  const visibles = useMemo(() => carta.filter((p) => visibleEn(p, sede.id)), [carta, sede.id]);
  const top = useMemo(() => {
    const m = masVendidos(pedidos.filter((o) => o.sede === sede.id)).map((x) => visibles.find((p) => p.id === x.id)).filter((p): p is Producto => !!p && p.category !== EXTRAS);
    return m.length >= 6 ? m.slice(0, innerWidth >= 600 && innerWidth < 840 ? 3 : 4) : [];
  }, [pedidos.length, visibles, sede.id, ancha]);
  const secciones = useMemo(() => [...(top.length ? [{ id: 'top', nombre: 'Lo que más sale', ps: top }] : []), ...CATEGORIAS.map((k) => ({ id: k.id, nombre: k.nombre, ps: visibles.filter((p) => p.category === k.id) })).filter((s) => s.ps.length)], [top, visibles]);
  const n = useMemo(() => { const m = new Map<string, number>(); c.items.forEach((r) => { m.set(r.productId, (m.get(r.productId) ?? 0) + r.qty); }); return m; }, [c.items]);

  const tocar = useCallback((p: Producto) => {
    if (agotadoEn(p, sede.id, dia)) return avisar(`${p.name} está agotado hoy`, 'ojo');
    toque.tap();
    sfx.pop((verComanda().items.find((r) => r.productId === p.id)?.qty ?? 0) + 1);
    agregar(p);
  }, [sede.id, dia]);
  const abrir = useCallback((p: Producto) => { if (!agotadoEn(p, sede.id, dia)) setDetalle({ p }); }, [sede.id, dia]);

  // la pestaña sigue a lo que se está viendo
  const alMover = () => {
    if (Date.now() < saltando.current) return;
    const l = lista.current;
    if (!l) return;
    const y = l.getBoundingClientRect().top + 60;
    let act = '';
    for (const s of l.querySelectorAll<HTMLElement>('section')) if (s.getBoundingClientRect().top <= y) act = s.dataset.id!;
    if (l.scrollTop + l.clientHeight >= l.scrollHeight - 4) act = secciones[secciones.length - 1]?.id;
    if (act && act !== cat) setCat(act);
  };
  const saltar = (id: string) => {
    toque.tap();
    setCat(id);
    saltando.current = Date.now() + 500;
    const s = lista.current?.querySelector<HTMLElement>(`[data-id="${id}"]`);
    if (s && lista.current) lista.current.scrollTo({ top: s.offsetTop - lista.current.offsetTop, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const actual = cat || secciones[0]?.id;
  const cats = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = cats.current?.querySelector<HTMLElement>('[aria-current]');
    if (b && cats.current) cats.current.scrollTo({ left: b.offsetLeft - cats.current.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' });
  }, [actual]);

  const total = totalComanda(c);
  const dom = c.channel === 'domicilio';
  const faltaDir = dom && c.address.trim().length < 5;

  const mandar = async (pagos: Pago[], cambio = 0, pagaCon = c.pagaCon) => {
    const o = await crearPedido({ ...aBorrador(c), pagaCon }, pagos);
    if (!o) return;
    setCobro(false);
    setVerPedido(false);
    setDatos(false);
    limpiarComanda();
    prensar({
      numero: String(o.number), cambio, titulo: o.status === 'listo' ? 'Para entregar' : 'A la plancha',
      extra: o.channel === 'domicilio' ? <Boton tono="verde" tam="g" icono="chat" onClick={() => abrirWhatsApp(o.customer?.phone, mensajeCliente(o, String(o.number)))}>Avisarle al cliente</Boton> : undefined,
    });
  };
  const guardarCambios = async () => {
    const id = c.editando!;
    const antes = mem.orders.m.get(id);
    const o = await editarPedido(id, aBorrador(c));
    limpiarComanda();
    setVerPedido(false);
    if (!o) return avisar('Ese pedido ya no se puede cambiar', 'ojo');
    toque.success();
    const dif = o.total - (antes?.total ?? o.total);
    avisar(`${et(o)} cambiado${dif > 0 && pagado(o) ? `. Faltan ${dinero(o.total - pagado(o))}` : dif < 0 && pagado(o) > o.total ? `. Devuelve ${dinero(pagado(o) - o.total)}` : ''}`);
  };

  const comanda = (
    <Comanda total={total} editar={(r) => { const p = mem.products.m.get(r.productId); if (p) setDetalle({ p, r }); }} datos={() => setDatos('ver')} descuento={() => setDesc(true)} pegar={ancha ? pegar : undefined}
      acciones={c.editando
        ? <><Boton tam="g" className="b-luego" onClick={() => { limpiarComanda(); setVerPedido(false); }}>Dejar igual</Boton><Boton tam="g" tono="crema" disabled={!c.items.length || faltaDir} onClick={() => void guardarCambios()}>Guardar</Boton></>
        : dom
          ? <><Boton tam="g" className="b-luego" onClick={() => (faltaDir ? setDatos('ver') : setCobro(true))}>Ya pagó</Boton><Boton tam="g" tono="crema" onClick={() => { if (faltaDir) return setDatos('ver'); void mandar([]); }}>{faltaDir ? 'Dirección' : 'A cocina'}</Boton></>
          : <><Boton tam="g" className="b-luego" onClick={() => void mandar([])}>Después</Boton><Boton tam="g" tono="crema" onClick={() => setCobro(true)}>Cobrar</Boton></>} />
  );

  return (
    <div className="vender">
      <div className="catalogo">
        <Recordar />
        <div className="cats" ref={cats}>{secciones.map((s) => <button type="button" key={s.id} aria-current={s.id === actual || undefined} onClick={() => saltar(s.id)}>{s.nombre}</button>)}</div>
        <div className="platos" ref={lista} onScroll={alMover}>
          {secciones.map((s) => (
            <section key={s.id} data-id={s.id} aria-label={s.nombre}>
              <h2>{s.nombre}</h2>
              <div className="rejilla">{s.ps.map((p) => <Plato key={p.id} p={p} precio={precioEn(p, sede.id)} agotado={agotadoEn(p, sede.id, dia)} n={n.get(p.id) ?? 0} tocar={tocar} detalle={abrir} />)}</div>
            </section>
          ))}
        </div>
        {!ancha && c.items.length > 0 && (
          <div className="barra-pedido"><div className="crece"><small>{c.editando ? 'Cambiando' : ''} {unidades(c.items)} {unidades(c.items) === 1 ? 'producto' : 'productos'}</small><Precio v={total} /></div><Boton tam="g" tono="crema" onClick={() => setVerPedido(true)}>Ver pedido</Boton></div>
        )}
      </div>
      {ancha && <aside className="comanda-lado comanda fija" aria-label="Pedido">{comanda}</aside>}
      {!ancha && <Hoja abierta={verPedido && c.items.length > 0} cerrar={() => setVerPedido(false)} sinX titulo={<button type="button" className="volver-a" onClick={() => setVerPedido(false)}><Icono n="atras" t={24} />Agregar más</button>} className="pedido"><div className="comanda">{comanda}</div></Hoja>}
      <Detalle d={detalle} cerrar={() => setDetalle(null)} />
      <DatosCliente abierta={!!datos} cerrar={() => setDatos(false)} pegar={() => { setDatos(false); pegar(); }} />
      <Cobro abierta={cobro} total={total} titulo="Cobrar" sugerido={c.pagaCon} cerrar={() => setCobro(false)} cobrar={(p, cambio) => void mandar(p, cambio)} despues={(pc) => void mandar([], 0, pc)} />
      <Descuento abierta={desc} cerrar={() => setDesc(false)} />
    </div>
  );
}

function Comanda({ total, acciones, editar, datos, descuento, pegar }: { total: number; acciones: React.ReactNode; editar: (r: Renglon) => void; datos: () => void; descuento: () => void; pegar?: () => void }) {
  const c = useComanda();
  const sede = useSede();
  const { hoy } = usePedidos();
  const et = useEtiquetas();
  const combo = useCarta().find((p) => p.id === COMBO);
  const dia = useHoy();
  const rel = useRef<HTMLDivElement>(null);
  const antes = useRef(c.items.length);
  useEffect(() => { if (c.items.length > antes.current) rel.current?.scrollTo({ top: 1e6, behavior: 'smooth' }); antes.current = c.items.length; }, [c.items.length]);
  const sig = hoy.reduce((m, o) => Math.max(m, o.number), 0) + 1;
  const ed = c.editando && mem.orders.m.get(c.editando);
  const dom = c.channel === 'domicilio';
  const falta = dom && c.address.trim().length < 5;
  const puedeCombo = combo && visibleEn(combo, sede.id) && !agotadoEn(combo, sede.id, dia);
  return (
    <>
      <div className="aire">
        {pegar && !c.items.length && <button type="button" className="pegar" onClick={pegar}><Icono n="chat" t={30} /><span><b>Pedido de WhatsApp</b>Copia el mensaje y toca aquí</span></button>}
      </div>
      <Seg<Canal> etiqueta="Tipo de pedido" valor={c.channel} opciones={sede.canales.map((x) => ({ v: x, t: x === 'aqui' ? 'Aquí' : x === 'llevar' ? 'Llevar' : 'Domicilio', i: iconoCanal[x] }))} poner={(channel) => ponerComanda({ channel })} />
      <div style={{ height: '.375rem', flex: 'none' }} />
      <div className="pan-arr"><h2>{ed ? `Cambiar ${et(ed)}` : `Pedido ${sig}`}</h2></div>
      <div className="relleno" ref={rel}>
        {!c.items.length && <p style={{ textAlign: 'center', padding: '.75rem 0', fontWeight: 700 }}>Toca un plato para empezar</p>}
        {c.items.map((r) => {
          const p = mem.products.m.get(r.productId);
          const conCombo = r.extras?.some((e) => e.productId === COMBO);
          return (
            <div className="renglon" key={r.id}>
              <button type="button" className="que" onClick={() => editar(r)} aria-label={`Cambiar ${r.name}`}>
                <b><Icono n="editar" t={15} />{p?.short && p.category !== 'prenzados' && !r.name.toLowerCase().includes(p.short.toLowerCase()) ? r.name : p?.category === 'prenzados' ? p.short : r.name}</b>
                {r.extras?.map((e) => <small key={e.productId}>+ {e.name}</small>)}
                {r.note && <small className="nt">{limpiar(r.note)}</small>}
              </button>
              <span className="val">{dinero(valorRenglon(r))}</span>
              {puedeCombo && !conCombo && p && p.category !== EXTRAS && p.category !== 'bebidas' && <button type="button" className="combo prensable" aria-label={`Hacer combo ${r.name}`} onClick={() => { toque.tap(); sfx.pop(4); ponerRenglon(r.id, { extras: [...(r.extras ?? []), { productId: combo.id, name: combo.name, price: precioEn(combo, sede.id) }] }); }}>+ Combo</button>}
              <Contador valor={r.qty} poner={(qty) => ponerRenglon(r.id, { qty })} nombre={r.name} />
            </div>
          );
        })}
        {c.items.length > 0 && (dom
          ? <button type="button" className={`datos-cliente ${falta ? 'falta' : ''}`} onClick={datos}><Icono n="lugar" t={24} /><span className="crece">{falta ? 'Falta la dirección' : `${c.name ? c.name + ', ' : ''}${c.address}`}</span><Icono n="editar" t={18} /></button>
          : <div className="mini-datos"><button type="button" className="datos-cliente" onClick={datos}><Icono n="persona" t={22} /><span>{c.name || 'Nombre'}</span></button><button type="button" className="datos-cliente" onClick={descuento}><Icono n="descuento" t={20} /><span>{c.descuento ? dinero(-c.descuento) : 'Descuento'}</span></button></div>)}
      </div>
      <div className="pan-aba" aria-live="polite">
        <div className="tot"><span>Total</span><Precio v={total} /></div>
        {c.items.length > 0 && <div className="acc">{acciones}</div>}
      </div>
    </>
  );
}

function Detalle({ d, cerrar }: { d: { p: Producto; r?: Renglon } | null; cerrar: () => void }) {
  const sede = useSede();
  const carta = useCarta();
  const dia = useHoy();
  const [fijo, setFijo] = useState(d);
  const [notas, setNotas] = useState<string[]>([]);
  const [libre, setLibre] = useState('');
  const [qty, setQty] = useState(1);
  const [ex, setEx] = useState<string[]>([]);
  const extras = carta.filter((x) => (x.category === EXTRAS || x.category === 'bebidas') && visibleEn(x, sede.id) && !agotadoEn(x, sede.id, dia));
  useEffect(() => {
    if (!d) return;
    setFijo(d);
    const op = notasDe(d.p.id);
    const ps = (d.r?.note ?? '').split(', ').filter(Boolean);
    setNotas(ps.filter((x) => op.includes(x)));
    setLibre(ps.filter((x) => !op.includes(x)).join(', '));
    setQty(d.r?.qty ?? 1);
    setEx(d.r?.extras?.map((e) => e.productId) ?? []);
  }, [d]);
  if (!fijo) return null;
  const { p, r } = fijo;
  const alterna = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  const elegidos = ex.map((id) => extras.find((x) => x.id === id) ?? null).filter((x): x is Producto => !!x).map((x) => ({ productId: x.id, name: x.name, price: precioEn(x, sede.id) }));
  const price = r?.price ?? precioEn(p, sede.id);
  const guardar = () => {
    const nuevo = { qty, note: [...notas, limpiar(libre).trim()].filter(Boolean).join(', ') || undefined, extras: elegidos.length ? elegidos : undefined };
    if (r) ponerRenglon(r.id, nuevo);
    else ponerComanda({ items: [...verComanda().items, { id: Math.random().toString(36).slice(2, 10), productId: p.id, name: p.name, price, ...nuevo }] });
    toque.success();
    sfx.pop(3);
    cerrar();
  };
  return (
    <Hoja abierta={!!d} cerrar={cerrar} titulo={p.name} sub={p.description} pie={<Boton tam="g" ancho tono="naranja" onClick={guardar}>{r ? 'Guardar' : 'Agregar'} {dinero(valorUnidad({ price, extras: elegidos }) * qty)}</Boton>}>
      {p.porConfirmar && <div className="nota-info">Ingredientes por confirmar: la carta y el menú de noviembre no coinciden.</div>}
      <div className="fila-kv" style={{ alignItems: 'center' }}><b>¿Cuántos?</b><Contador valor={qty} min={1} poner={setQty} /></div>
      {p.category !== EXTRAS && p.category !== 'bebidas' && <>
        <Grupo t="Para la cocina"><Fichas valor={notas} opciones={notasDe(p.id)} poner={(v) => setNotas(alterna(notas, v))} /></Grupo>
        {extras.length > 0 && <Grupo t="Agregarle"><Fichas valor={ex} opciones={extras.map((x) => ({ v: x.id, t: `${x.short} ${dinero(precioEn(x, sede.id))}` }))} poner={(v) => setEx(alterna(ex, v))} /></Grupo>}
      </>}
      <Campo t="Otra indicación"><input className="entrada" autoComplete="off" value={libre} onChange={(e) => setLibre(e.target.value)} /></Campo>
    </Hoja>
  );
}

function Descuento({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const c = useComanda();
  const [v, setV] = useState(0);
  const sub = totalComanda({ ...c, descuento: 0 });
  useEffect(() => { if (abierta) setV(c.descuento); }, [abierta]);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Descuento" sub={`El pedido vale ${dinero(sub)}`} pie={<Boton tam="g" ancho tono="naranja" onClick={() => { ponerComanda({ descuento: Math.min(v, sub) }); cerrar(); }}>{v ? `Dejarlo en ${dinero(Math.max(0, sub - v))}` : 'Sin descuento'}</Boton>}>
      <Grupo t="Rápidos"><Fichas opciones={[{ v: '10', t: '10 %' }, { v: '20', t: '20 %' }, { v: '100', t: 'Cortesía' }]} poner={(x) => setV(Math.round((sub * Number(x)) / 100 / 100) * 100)} /></Grupo>
      <Campo t="Valor"><CampoPlata v={v} poner={setV} /></Campo>
    </Hoja>
  );
}
