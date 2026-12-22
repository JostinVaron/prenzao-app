import { useEffect, useMemo, useState } from 'react';
import { Icono } from '../marca/Iconos';
import { agotadoEn, CATEGORIAS, nombreCompleto, precioEn } from '../nucleo/carta';
import { cuentaCaja, masVendidos } from '../nucleo/cuentas';
import { ajustar, guardar, guardarNegocio, guardarSede, hashPin, historia, mem, PRACTICA, uid, useAjustes, useCarta, useNegocio, usePersonas, useTabla, mutar } from '../nucleo/datos';
import { crearEnlace, WEB } from '../nucleo/enlace';
import { diaCorto, dinero, hace, horaCorta, inicioDelDia, moverDia, primerNombre } from '../nucleo/formato';
import { hlcNow } from '../nucleo/hlc';
import { useAhora, useHoy } from '../nucleo/hooks';
import { compartir, toque } from '../nucleo/plataforma';
import { exportarGastos, exportarRespaldo, exportarVentas, importarRespaldo } from '../nucleo/respaldo';
import { motor, useSincro } from '../nucleo/sync/estado';
import type { Gasto, Pedido, Persona, Producto, Sede, Vista } from '../nucleo/tipos';
import { Letra, PagarPersona } from '../ui/dinero';
import { Foto } from '../ui/foto';
import { avisar, Boton, Campo, CampoPlata, Cara, Fichas, Fila, Grupo, Hoja, Interruptor, Pin, Precio, Seg, Vacio } from '../ui/kit';

type Tab = 'resumen' | 'carta' | 'equipo' | 'ajustes';
export function Negocio() {
  const [tab, setTab] = useState<Tab>('resumen');
  return (
    <div className="pantalla">
      <div className="titulo tit-neg"><h1>Negocio</h1><Seg<Tab> valor={tab} poner={setTab} opciones={[{ v: 'resumen', t: 'Resumen' }, { v: 'carta', t: 'Carta' }, { v: 'equipo', t: 'Equipo' }, { v: 'ajustes', t: 'Ajustes' }]} /></div>
      {tab === 'resumen' ? <Resumen /> : tab === 'carta' ? <Carta /> : tab === 'equipo' ? <Equipo /> : <AjustesNegocio />}
    </div>
  );
}

// ------------------------------------------------------------------ Resumen
type Rango = 'hoy' | 'ayer' | '7' | '30';
function Resumen() {
  const n = useNegocio();
  const a = useAjustes();
  const dia = useHoy();
  const vivos = useTabla('orders');
  const vivosG = useTabla('expenses');
  const [quien, setQuien] = useState<string>(a.sede ?? n.sedes[0].id);
  const [r, setR] = useState<Rango>('hoy');
  const [viejos, setViejos] = useState<{ k: string; o: Pedido[]; g: Gasto[] }>({ k: '', o: [], g: [] });
  const [desde, hasta] = r === 'hoy' ? [dia, dia] : r === 'ayer' ? [moverDia(dia, -1), moverDia(dia, -1)] : [moverDia(dia, -(Number(r) - 1)), dia];
  useEffect(() => {
    if (r === 'hoy') return;
    let vivo = true;
    void Promise.all([historia('orders', desde, hasta), historia('expenses', desde, hasta)]).then(([o, g]) => vivo && setViejos({ k: r, o, g }));
    return () => { vivo = false; };
  }, [r, dia, vivos]);
  const base = r === 'hoy' ? vivos.filter((o) => o.dayKey === dia) : viejos.k === r ? viejos.o : [];
  const gBase = r === 'hoy' ? vivosG.filter((g) => g.dayKey === dia) : viejos.k === r ? viejos.g : [];
  const de = (s: string) => {
    const ps = base.filter((o) => (s === 'todas' || o.sede === s) && o.status !== 'cancelado' && !o.deleted);
    const gs = gBase.filter((g) => (s === 'todas' || g.sede === s) && !g.deleted);
    const venta = ps.reduce((x, o) => x + o.total, 0);
    const f = ps.flatMap((o) => o.payments.filter((p) => !p.anulado));
    const ef = f.filter((p) => p.metodo === 'efectivo').reduce((x, p) => x + p.monto, 0);
    const tr = f.filter((p) => p.metodo === 'transferencia').reduce((x, p) => x + p.monto, 0);
    const gasto = gs.reduce((x, g) => x + g.amount, 0);
    const mins = ps.map((o) => { const l = o.log.find((e) => e.status === 'listo'); return l ? (l.at - o.createdAt) / 60000 : 0; }).filter((m) => m > 0 && m < 180);
    return { ps, venta, ef, tr, gasto, min: mins.length ? Math.round(mins.reduce((x, y) => x + y, 0) / mins.length) : 0 };
  };
  const d = useMemo(() => de(quien), [base, gBase, quien]);
  const meta = r === 'hoy' || r === 'ayer' ? (quien === 'todas' ? n.sedes.reduce((x, s) => x + s.meta, 0) : n.sedes.find((s) => s.id === quien)?.meta ?? 0) : 0;
  const top = masVendidos(d.ps).slice(0, 7);
  return (
    <>
      <div className="filtros">
        <Seg etiqueta="Sede" valor={quien} poner={setQuien} opciones={[...n.sedes.map((s) => ({ v: s.id, t: s.nombre, i: s.id === 'trailer' ? 'trailer' : 'local' })), { v: 'todas', t: 'Las dos' }]} />
        <Seg<Rango> etiqueta="Días" valor={r} poner={setR} opciones={[{ v: 'hoy', t: 'Hoy' }, { v: 'ayer', t: 'Ayer' }, { v: '7', t: '7 días' }, { v: '30', t: '30 días' }]} />
      </div>
      <div className="dos-col">
        <div>
          <div className="venta-dia"><span>{r === 'hoy' ? 'Vendido hoy' : r === 'ayer' ? 'Vendido ayer' : `Vendido en ${r} días`}</span><Precio llana v={d.venta} />
            {meta > 0 && <div className="meta"><div className="meta-barra"><i style={{ width: `${Math.min(100, (d.venta / meta) * 100)}%` }} /></div><p>{d.venta >= meta ? 'Meta cumplida' : `Faltan ${dinero(meta - d.venta)} para la meta`}</p></div>}
          </div>
          <div className="kpis">
            <div className="kpi"><span>Pedidos</span><b>{d.ps.length}</b></div>
            <div className="kpi"><span>Por pedido</span><b>{dinero(d.ps.length ? d.venta / d.ps.length : 0)}</b></div>
            <div className="kpi"><span>Efectivo</span><b>{dinero(d.ef)}</b></div>
            <div className="kpi"><span>Transferencias</span><b>{dinero(d.tr)}</b></div>
            <div className="kpi"><span>Por cobrar</span><b>{dinero(Math.max(0, d.venta - d.ef - d.tr))}</b></div>
            <div className="kpi"><span>Gastos anotados</span><b>{dinero(d.gasto)}</b></div>
            <div className="kpi"><span>Ventas menos gastos</span><b>{dinero(d.venta - d.gasto)}</b></div>
            <div className="kpi"><span>Tiempo en cocina</span><b>{d.min ? `${d.min} min` : 'Sin datos'}</b></div>
          </div>
          {quien === 'todas' && <div className="listado">{n.sedes.map((s) => { const x = de(s.id); return <div className="li" key={s.id}><Icono n={s.id === 'trailer' ? 'trailer' : 'local'} t={30} /><span className="t"><b>{s.nombre}</b><small>{x.ps.length} pedidos, gastos {dinero(x.gasto)}</small></span><span className="v">{dinero(x.venta)}</span></div>; })}</div>}
        </div>
        <div>
          <Grafica ps={d.ps} rango={r} desde={desde} hasta={hasta} />
          <h2 className="sub-t">Lo más vendido</h2>
          <div className="tarjeta">{top.length ? <div className="ranking">{top.map((x) => <div key={x.id}><span>{x.nombre}</span><b>{x.n}</b><i style={{ width: `${(x.n / top[0].n) * 100}%` }} /></div>)}</div> : 'Aún no hay ventas.'}</div>
          {r === 'hoy' && <CierresDe sede={quien} />}
        </div>
      </div>
    </>
  );
}

function CierresDe({ sede }: { sede: string }) {
  const ts = useTabla('turnos');
  const os = useTabla('orders');
  const gs = useTabla('expenses');
  const n = useNegocio();
  const l = ts.filter((t) => sede === 'todas' || t.sede === sede).sort((a, b) => b.openedAt - a.openedAt).slice(0, 5);
  if (!l.length) return null;
  return <><h2 className="sub-t">Caja</h2><div className="tarjeta">{l.map((t) => <Fila key={t.id} a={`${n.sedes.find((s) => s.id === t.sede)?.nombre}, ${t.closedAt ? 'cierre' : 'abierta'} hace ${hace(t.closedAt ?? t.openedAt)}`} b={!t.closedAt ? dinero(cuentaCaja(t, os, gs).esperado) : !t.diff ? 'Cuadró' : t.diff > 0 ? `Sobró ${dinero(t.diff)}` : `Faltó ${dinero(-t.diff)}`} />)}</div></>;
}

/** Una sola serie: barras delgadas, un solo color, se toca la barra para leer su valor. */
function Grafica({ ps, rango, desde, hasta }: { ps: Pedido[]; rango: Rango; desde: string; hasta: string }) {
  const porHora = rango === 'hoy' || rango === 'ayer';
  const n = useNegocio();
  const datos = useMemo(() => {
    if (porHora) {
      const ini = inicioDelDia(desde, n.dayCutoffHour);
      const v = Array.from({ length: 24 }, (_, i) => ({ k: String(i), eje: String((n.dayCutoffHour + i) % 24 % 12 || 12), largo: horaCorta((n.dayCutoffHour + i) % 24), v: 0, c: 0 }));
      ps.forEach((o) => { const i = Math.min(23, Math.max(0, Math.floor((o.createdAt - ini) / 3600000))); v[i].v += o.total; v[i].c++; });
      const con = v.map((x, i) => (x.c ? i : -1)).filter((i) => i >= 0);
      if (!con.length) return [];
      const a = Math.max(0, Math.min(con[0], 23 - 6)), b = Math.min(23, Math.max(con[con.length - 1], a + 6));
      return v.slice(a, b + 1);
    }
    const m = new Map<string, { v: number; c: number }>();
    ps.forEach((o) => { const x = m.get(o.dayKey) ?? { v: 0, c: 0 }; x.v += o.total; x.c++; m.set(o.dayKey, x); });
    const out: { k: string; eje: string; largo: string; v: number; c: number }[] = [];
    for (let d = desde; d <= hasta; d = moverDia(d, 1)) out.push({ k: d, eje: rango === '7' ? diaCorto(d).split(' ')[0] : d.slice(8), largo: diaCorto(d), v: 0, c: 0, ...m.get(d) });
    return out;
  }, [ps, rango, desde, n.dayCutoffHour]);
  const max = Math.max(1, ...datos.map((x) => x.v));
  const pico = datos.reduce((a, x, i) => (x.v > (datos[a]?.v ?? 0) ? i : a), 0);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [rango, ps.length]);
  if (!ps.length) return null;
  const i = sel ?? pico;
  const x = datos[i];
  return (
    <>
      <h2 className="sub-t" style={{ marginTop: '.25rem' }}>{porHora ? 'Ventas por hora' : 'Ventas por día'}</h2>
      <div className="tarjeta">
        {x && <div className="lectura" aria-live="polite"><span>{x.largo}{sel === null ? ', lo más alto' : ''}</span><span>{dinero(x.v)} en {x.c} {x.c === 1 ? 'pedido' : 'pedidos'}</span></div>}
        <div className="grafica">{datos.map((y, k) => <button type="button" key={y.k} aria-pressed={k === i} aria-label={`${y.largo}: ${dinero(y.v)}`} onClick={() => setSel(k)} onPointerEnter={(e) => e.pointerType === 'mouse' && setSel(k)}><span style={{ display: 'grid', height: '100%' }}><span className="barra" style={{ height: `${(y.v / max) * 100}%` }} /></span><span className="lee">{rango === '30' && k % 5 ? '\u00a0' : y.eje}</span></button>)}</div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Carta
function Carta() {
  const n = useNegocio();
  const a = useAjustes();
  const carta = useCarta();
  const dia = useHoy();
  const [s, setS] = useState(a.sede ?? n.sedes[0].id);
  const [ed, setEd] = useState<Producto | null>(null);
  const sinPrecio = carta.filter((p) => p.active && !precioEn(p, s));
  const alternar = (p: Producto) => {
    toque.tap();
    const ya = agotadoEn(p, s, dia);
    void mutar('products', p.id, (c) => c && { ...c, porSede: { ...c.porSede, [s]: { ...c.porSede?.[s], agotado: ya ? undefined : dia, _h: hlcNow() } } });
    avisar(ya ? `${p.short} vuelve a la carta` : `${p.short} agotado por hoy. Mañana vuelve solo`);
  };
  return (
    <>
      <Seg etiqueta="Sede" valor={s} poner={setS} opciones={n.sedes.map((x) => ({ v: x.id, t: x.nombre, i: x.id === 'trailer' ? 'trailer' : 'local' }))} />
      {sinPrecio.length > 0 && <div className="nota-ojo"><Icono n="alerta" t={26} />{sinPrecio.length} productos no se venden todavía porque les falta el precio.</div>}
      {CATEGORIAS.map((c) => {
        const l = carta.filter((p) => p.category === c.id);
        return l.length ? <section key={c.id}><h2 className="sub-t">{c.nombre}</h2><div className="listado">{l.map((p) => {
          const ag = agotadoEn(p, s, dia);
          const pr = precioEn(p, s);
          const oculto = !p.active || p.porSede?.[s]?.oculto;
          return <div className="li" key={p.id}><button type="button" className="li-in" onClick={() => setEd(p)}><Foto id={p.foto} t={32} /><span className="t"><b>{p.short}</b><small>{oculto ? 'No se muestra' : pr ? dinero(pr) : 'Falta el precio'}</small></span></button>
            {oculto || !pr ? <Boton tam="s" tono={pr ? 'suave' : 'dorado'} onClick={() => setEd(p)}>{pr ? 'Mostrar' : 'Precio'}</Boton> : <Boton tam="s" tono={ag ? 'dorado' : 'suave'} onClick={() => alternar(p)}>{ag ? 'Agotado' : 'Hay'}</Boton>}</div>;
        })}</div></section> : null;
      })}
      <Boton ancho tono="espresso" icono="mas" onClick={() => setEd({ id: '', name: '', short: '', category: 'bebidas', price: 0, description: '', sort: 100 + carta.length, active: true })}>Producto nuevo</Boton>
      <EditarProducto p={ed} sede={n.sedes.find((x) => x.id === s)!} cerrar={() => setEd(null)} />
    </>
  );
}

function EditarProducto({ p, sede, cerrar }: { p: Producto | null; sede: Sede; cerrar: () => void }) {
  const [d, setD] = useState<Producto | null>(p);
  const [propio, setPropio] = useState(false);
  const [aqui, setAqui] = useState(0);
  useEffect(() => { if (p) { setD(p); const x = p.porSede?.[sede.id]?.price; setPropio(!!x); setAqui(x ?? p.price); } }, [p]);
  if (!d) return null;
  const poner = (c: Partial<Producto>) => setD({ ...d, ...c });
  const oculto = !!d.porSede?.[sede.id]?.oculto;
  return (
    <Hoja abierta={!!p} cerrar={cerrar} titulo={d.id ? d.short : 'Producto nuevo'} pie={<Boton tam="g" ancho tono="naranja" disabled={!d.short.trim()} onClick={async () => {
      const por = { ...d.porSede?.[sede.id], price: propio && aqui ? aqui : undefined, _h: hlcNow() };
      const short = d.short.trim();
      await guardar('products', { ...d, id: d.id || uid(), short, name: d.name.trim() || nombreCompleto(short, d.category), porSede: { ...d.porSede, [sede.id]: por } });
      toque.success(); avisar('Carta actualizada'); cerrar();
    }}>Guardar</Boton>}>
      <Campo t="Nombre en la carta"><input className="entrada" value={d.short} onChange={(e) => poner({ short: e.target.value })} /></Campo>
      <Campo t="Precio"><CampoPlata v={d.price} poner={(price) => poner({ price })} /></Campo>
      <Interruptor on={propio} poner={setPropio} sub={`Si no, vale lo mismo en las dos sedes`}>Otro precio en {sede.nombre}</Interruptor>
      {propio && <CampoPlata v={aqui} poner={setAqui} />}
      <Interruptor on={!oculto} poner={(v) => poner({ porSede: { ...d.porSede, [sede.id]: { ...d.porSede?.[sede.id], oculto: !v, _h: hlcNow() } } })}>Se vende en {sede.nombre}</Interruptor>
      <Grupo t="Categoría"><Fichas valor={d.category} opciones={CATEGORIAS.map((c) => ({ v: c.id, t: c.nombre }))} poner={(category) => poner({ category })} /></Grupo>
      <Campo t="Nombre para la cocina" ayuda="Vacío: se arma solo."><input className="entrada" value={d.name} onChange={(e) => poner({ name: e.target.value })} /></Campo>
      <Campo t="Ingredientes"><textarea className="entrada" rows={3} value={d.description} onChange={(e) => poner({ description: e.target.value, porConfirmar: false })} /></Campo>
      {d.porConfirmar && <><div className="nota-ojo"><Icono n="alerta" t={26} />La carta v4.3 y el menú de noviembre dicen ingredientes distintos. Aquí están los de noviembre.</div><Boton ancho tono="suave" icono="check" onClick={() => poner({ porConfirmar: false })}>Estos son los correctos</Boton></>}
    </Hoja>
  );
}

// ------------------------------------------------------------------ Equipo
function Equipo() {
  const l = usePersonas();
  const [ed, setEd] = useState<Persona | null>(null);
  const [pago, setPago] = useState<{ p?: Persona } | null>(null);
  return (
    <>
      <div className="listado">{l.map((p) => <div className="li" key={p.id}><button type="button" className="li-in" onClick={() => setEd(p)}><Cara p={p} /><span className="t"><b>{p.name}</b><small>{[p.owner ? 'Ve la plata' : '', p.dailyRate ? `${dinero(p.dailyRate)} al día` : ''].filter(Boolean).join('. ') || 'Equipo'}{p.pinHash ? '. Con PIN' : ''}</small></span></button><Boton tam="s" tono="suave" onClick={() => setPago({ p })}>Pagar</Boton></div>)}</div>
      {l.some((p) => p.owner && !p.pinHash) && <div className="nota-ojo"><Icono n="candado" t={26} />Ponle PIN a quien ve la plata. Sin PIN, cualquiera que toque su nombre entra.</div>}
      <Boton ancho icono="mas" onClick={() => setEd(personaNueva(l.length))}>Agregar persona</Boton>
      <EditarPersona p={ed} cerrar={() => setEd(null)} />
      <PagarPersona abierta={!!pago} persona={pago?.p} cerrar={() => setPago(null)} />
    </>
  );
}
export const personaNueva = (i = 0, owner = false): Persona => ({ id: '', name: '', owner, tono: i % 5, active: true, createdAt: Date.now() });

export function EditarPersona({ p, cerrar, listo }: { p: Persona | null; cerrar: () => void; listo?: (p: Persona) => void }) {
  const [d, setD] = useState<Persona | null>(p);
  const [pin, setPin] = useState(false);
  const yo = mem.people.m.get(useAjustes().personId ?? '');
  const unica = usePersonas().filter((x) => x.owner).length === 1 && !!p?.owner;
  useEffect(() => { if (p) { setD(p); setPin(false); } }, [p]);
  if (!d) return null;
  const poner = (c: Partial<Persona>) => setD({ ...d, ...c });
  return (
    <Hoja abierta={!!p} cerrar={cerrar} titulo={d.id ? d.name : 'Persona nueva'} pie={pin ? undefined : <Boton tam="g" ancho tono="naranja" disabled={!d.name.trim()} onClick={async () => { const x = await guardar('people', { ...d, id: d.id || uid(), name: d.name.trim() }); toque.success(); cerrar(); listo?.(x); }}>Guardar</Boton>}>
      {pin ? <Pin titulo="PIN nuevo" sub="Cuatro números" cancelar={() => setPin(false)} listo={async (x) => { poner({ pinHash: await hashPin(x) }); setPin(false); avisar('PIN listo. Falta guardar'); }} /> : <>
        <Campo t="Nombre"><input className="entrada" autoFocus={!d.id} autoComplete="off" value={d.name} onChange={(e) => poner({ name: e.target.value })} /></Campo>
        <Grupo t="Su color"><div style={{ display: 'flex', gap: '.625rem' }}>{[0, 1, 2, 3, 4].map((t) => <button type="button" key={t} aria-label={`Color ${t + 1}`} aria-pressed={d.tono === t} onClick={() => poner({ tono: t })} style={{ padding: '.25rem', borderRadius: '50%', boxShadow: d.tono === t ? 'inset 0 0 0 3px var(--espresso)' : 'none' }}><Cara p={{ name: d.name || 'P', tono: t }} t={48} /></button>)}</div></Grupo>
        {yo?.owner && <Interruptor on={d.owner} poner={(owner) => !(unica && !owner) ? poner({ owner }) : avisar('Alguien tiene que ver la plata del negocio', 'ojo')} sub="Resumen, carta, equipo y ajustes">Ve la plata del negocio</Interruptor>}
        {yo?.owner && <Campo t="Pago por día"><CampoPlata v={d.dailyRate ?? 0} poner={(x) => poner({ dailyRate: x || undefined })} /></Campo>}
        <div style={{ display: 'grid', gap: '.5rem', marginTop: '1rem' }}><Boton ancho tono="suave" icono="candado" onClick={() => setPin(true)}>{d.pinHash ? 'Cambiar PIN' : 'Poner PIN'}</Boton>{d.pinHash && <Boton ancho tono="suave" onClick={() => poner({ pinHash: undefined })}>Quitar PIN</Boton>}
          {d.id && yo?.owner && !unica && <Boton ancho tono="suave" icono="basura" onClick={async () => { await guardar('people', { ...d, active: false }); avisar(`${primerNombre(d.name)} ya no aparece`); cerrar(); }}>Ya no trabaja aquí</Boton>}</div></>}
    </Hoja>
  );
}

// ------------------------------------------------------------------ Ajustes
const VISTAS: { v: Vista; t: string }[] = [{ v: 'vender', t: 'Vender' }, { v: 'cocina', t: 'Cocina' }, { v: 'entregar', t: 'Entregar' }, { v: 'caja', t: 'Caja' }, { v: 'turnos', t: 'Turnos' }];
export { VISTAS };

function AjustesNegocio() {
  const n = useNegocio();
  const a = useAjustes();
  const st = useSincro();
  const ahora = useAhora();
  const dia = useHoy();
  const carta = useCarta();
  const equipos = useTabla('devices');
  const [qr, setQr] = useState(false);
  const [sede, setSede] = useState<Sede | null>(null);
  const [cuenta, setCuenta] = useState('');
  const [rutas, setRutas] = useState(false);
  const enlace = async (s: Sede) => {
    if (!s.whatsapp) { setSede(s); return avisar('Primero pon el WhatsApp de esa sede', 'ojo'); }
    await compartir(`Pide en Prenzao ${s.nombre}:\n${await crearEnlace(WEB, s, carta, (p) => agotadoEn(p, s.id, dia))}`);
  };
  return (
    <div className="dos-col">
      <div>
        <h2 className="sub-t" style={{ marginTop: 0 }}>Este equipo</h2>
        <div className="tarjeta">
          <Campo t="Nombre"><input className="entrada" defaultValue={a.deviceName} onBlur={(e) => e.target.value.trim() && void ajustar({ deviceName: e.target.value.trim() })} /></Campo>
          <Grupo t="Está en"><Seg etiqueta="Sede" valor={a.sede ?? ''} poner={(v) => void ajustar({ sede: v })} opciones={n.sedes.map((s) => ({ v: s.id, t: s.nombre, i: s.id === 'trailer' ? 'trailer' : 'local' }))} /></Grupo>
          <Grupo t="Abre siempre en"><Fichas<Vista> valor={a.vista} opciones={VISTAS} poner={(vista) => void ajustar({ vista })} /></Grupo>
          <Grupo t="Tamaño de la letra"><Letra /></Grupo>
          <Interruptor on={a.soundOn} poner={(soundOn) => void ajustar({ soundOn })}>Sonidos</Interruptor>
          <Interruptor on={a.voiceOn} poner={(voiceOn) => void ajustar({ voiceOn })} sub="La cocina oye cada pedido">Voz en la cocina</Interruptor>
        </div>
        <h2 className="sub-t">Equipos conectados</h2>
        {PRACTICA ? <div className="nota-info">En modo práctica los equipos no se conectan.</div> : <div className="listado">
          {equipos.filter((d) => !d.deleted && ahora - d.lastSeen < 30 * 86400000).sort((x, y) => y.lastSeen - x.lastSeen).map((d) => <div className="li" key={d.id}><Icono n="transferencia" t={28} /><span className="t"><b>{d.name}{d.id === a.deviceId ? ' (este)' : ''}</b><small>{n.sedes.find((s) => s.id === d.sede)?.nombre ?? 'Sin sede'}, visto hace {hace(d.lastSeen, ahora).replace('ahora', 'un momento')}</small></span></div>)}
          <button type="button" className="li" onClick={() => setQr(true)}><Icono n="qr" t={28} /><span className="t"><b>Conectar otro equipo</b><small>Muestra un código para escanear</small></span><Icono n="ver" t={18} className="ico sig" /></button>
          <button type="button" className="li" onClick={() => setRutas(true)}><Icono n="senal" t={28} /><span className="t"><b>Conexión</b><small>{st.rutas.filter((x) => x.ok).length} de {st.rutas.length} rutas activas{st.pendientes ? `, ${st.pendientes} cambios por enviar` : ''}</small></span><Icono n="ver" t={18} className="ico sig" /></button></div>}
      </div>
      <div>
        <h2 className="sub-t" style={{ marginTop: 0 }}>Sedes</h2>
        <div className="listado">{n.sedes.map((s) => <button type="button" className="li" key={s.id} onClick={() => setSede(s)}><Icono n={s.id === 'trailer' ? 'trailer' : 'local'} t={30} /><span className="t"><b>{s.nombre}</b><small>{s.meta ? `Meta ${dinero(s.meta)}` : 'Sin meta'}, base {dinero(s.base)}, domicilio {dinero(s.domicilio)}</small></span><Icono n="ver" t={18} className="ico sig" /></button>)}</div>
        <h2 className="sub-t">Enlace para que pidan solos</h2>
        <div className="nota-info">El cliente arma su pedido y te llega por WhatsApp listo para cocinar.</div>
        <div className="acciones">{n.sedes.map((s) => <button type="button" className="accion" key={s.id} onClick={() => void enlace(s)}><Icono n="compartir" t={28} />{s.nombre}</button>)}</div>
        <h2 className="sub-t">Tiempos</h2>
        <div className="tarjeta">
          <Grupo t="Un pedido debe salir en"><Fichas valor={String(n.prepTargetMin)} opciones={['6', '8', '10', '12', '15'].map((v) => ({ v, t: `${v} min` }))} poner={(v) => void guardarNegocio({ prepTargetMin: Number(v) })} /></Grupo>
          <Grupo t="Recordar un cobro a los"><Fichas valor={String(n.reminderMinutes)} opciones={['3', '5', '10', '15'].map((v) => ({ v, t: `${v} min` }))} poner={(v) => void guardarNegocio({ reminderMinutes: Number(v) })} /></Grupo>
          <Grupo t="El día se cierra a las" ayuda="Lo que vendan pasada la medianoche cuenta para el día anterior."><Fichas valor={String(n.dayCutoffHour)} opciones={['0', '2', '4', '6'].map((v) => ({ v, t: horaCorta(Number(v)) }))} poner={(v) => void guardarNegocio({ dayCutoffHour: Number(v) })} /></Grupo>
        </div>
        <h2 className="sub-t">Cuentas para transferencias</h2>
        <div className="tarjeta"><div className="listado" style={{ margin: 0 }}>{n.transferAccounts.map((x) => <div className="li" key={x}><span className="t"><b>{x}</b></span><Boton tam="s" tono="suave" onClick={() => void guardarNegocio({ transferAccounts: n.transferAccounts.filter((y) => y !== x) })}>Quitar</Boton></div>)}</div>
          <div style={{ display: 'flex', gap: '.5rem', marginTop: '.75rem' }}><input className="entrada" aria-label="Cuenta nueva" placeholder="Otra cuenta" value={cuenta} onChange={(e) => setCuenta(e.target.value)} /><Boton disabled={!cuenta.trim() || n.transferAccounts.includes(cuenta.trim())} onClick={() => { void guardarNegocio({ transferAccounts: [...n.transferAccounts, cuenta.trim()] }); setCuenta(''); }}>Agregar</Boton></div></div>
        <h2 className="sub-t">Datos</h2>
        <div className="listado">
          <button type="button" className="li" onClick={() => void exportarVentas()}><Icono n="descargar" t={28} /><span className="t"><b>Ventas para Excel</b></span></button>
          <button type="button" className="li" onClick={() => void exportarGastos()}><Icono n="descargar" t={28} /><span className="t"><b>Gastos para Excel</b></span></button>
          <button type="button" className="li" onClick={() => void exportarRespaldo()}><Icono n="candado" t={28} /><span className="t"><b>Guardar un respaldo</b><small>Una copia de todo, por si se pierden los equipos</small></span></button>
          {!PRACTICA && <label className="li" style={{ cursor: 'pointer' }}><Icono n="volver" t={28} /><span className="t"><b>Recuperar un respaldo</b><small>Suma lo que falte, sin borrar lo nuevo</small></span><input type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { await importarRespaldo(f); } catch (x) { avisar((x as Error).message, 'ojo'); } }} /></label>}
          {import.meta.env.VITE_DEMO !== '1' && <button type="button" className="li" onClick={() => { localStorage.setItem('pz.practica', PRACTICA ? '0' : '1'); location.replace(location.pathname); }}><Icono n="vender" t={28} /><span className="t"><b>{PRACTICA ? 'Salir de la práctica' : 'Modo práctica'}</b><small>{PRACTICA ? 'Vuelve a los datos de verdad' : 'Para aprender sin tocar la plata de verdad'}</small></span></button>}
        </div>
        <p style={{ color: 'var(--tenue)', padding: '0 .5rem' }}>Versión {__VERSION__}</p>
      </div>
      <EditarSede s={sede} cerrar={() => setSede(null)} />
      <Conectar abierta={qr} cerrar={() => setQr(false)} />
      <Rutas abierta={rutas} cerrar={() => setRutas(false)} />
    </div>
  );
}

function EditarSede({ s, cerrar }: { s: Sede | null; cerrar: () => void }) {
  const [d, setD] = useState<Sede | null>(s);
  useEffect(() => { if (s) setD(s); }, [s]);
  if (!d) return null;
  const poner = (c: Partial<Sede>) => setD({ ...d, ...c });
  return (
    <Hoja abierta={!!s} cerrar={cerrar} titulo={d.nombre} pie={<Boton tam="g" ancho tono="naranja" onClick={async () => { await guardarSede(d.id, { ...d, whatsapp: d.whatsapp?.replace(/\D/g, '') }); avisar('Sede guardada'); cerrar(); }}>Guardar</Boton>}>
      <Campo t="WhatsApp de esta sede" ayuda="Aquí llegan los pedidos del enlace."><input className="entrada" inputMode="tel" value={d.whatsapp ?? ''} onChange={(e) => poner({ whatsapp: e.target.value })} /></Campo>
      <Campo t="Dirección" ayuda="Sale en el mensaje al cliente que recoge."><input className="entrada" value={d.direccion ?? ''} onChange={(e) => poner({ direccion: e.target.value })} /></Campo>
      <Campo t="Meta de venta al día" ayuda="En cero no se muestra."><CampoPlata v={d.meta} poner={(meta) => poner({ meta })} /></Campo>
      <Campo t="Base de la caja"><CampoPlata v={d.base} poner={(base) => poner({ base })} /></Campo>
      <Campo t="Valor del domicilio"><CampoPlata v={d.domicilio} poner={(domicilio) => poner({ domicilio })} /></Campo>
    </Hoja>
  );
}

function Conectar({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const [codigo, setCodigo] = useState('');
  const [img, setImg] = useState('');
  useEffect(() => {
    if (!abierta) return;
    void (async () => {
      const c = await (await motor()).codigo();
      if (!c) return;
      setCodigo(c);
      const QR = (await import('qrcode')).default;
      setImg(await QR.toDataURL(c, { margin: 2, width: 560, color: { dark: '#30261D', light: '#F7F0E2' } }));
    })();
  }, [abierta]);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Conectar otro equipo" sub="En el otro equipo abre Prenzao, toca “Conectar con otro equipo” y escanea.">
      <div className="qr">{img ? <img src={img} alt="Código para conectar" /> : 'Preparando el código'}</div>
      <div className="nota-ojo"><Icono n="candado" t={26} />Este código abre todo el negocio. Muéstralo solo a los equipos de ustedes.</div>
      <Boton ancho tono="suave" icono="compartir" onClick={() => void compartir(codigo)}>Enviar el código escrito</Boton>
    </Hoja>
  );
}

function Rutas({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const st = useSincro();
  const [t, setT] = useState('');
  useEffect(() => { if (abierta) void motor().then((m) => setT(m.rutas().join('\n'))); }, [abierta]);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Conexión" sub="Los cambios viajan cifrados por varias rutas a la vez. Con una que funcione basta." pie={<Boton ancho tono="naranja" tam="g" onClick={async () => { await (await motor()).cambiarRutas(t.split(/\s+/).filter((u) => /^wss?:\/\//.test(u))); avisar('Rutas guardadas'); cerrar(); }}>Guardar</Boton>}>
      <div className="listado">{st.rutas.map((x) => <div className="li" key={x.url}><Icono n={x.ok ? 'senal' : 'sinsenal'} t={26} /><span className="t"><b>{x.url.replace(/^wss?:\/\//, '')}</b><small>{x.ok ? 'Conectada' : 'Sin respuesta'}</small></span></div>)}</div>
      {!st.rutas.length && <Vacio i="senal" t="Este equipo aún no está conectado" />}
      <Campo t="Rutas, una por línea" ayuda="Cámbialas solo si montas un servidor propio (carpeta relay del repositorio)."><textarea className="entrada" rows={6} value={t} onChange={(e) => setT(e.target.value)} /></Campo>
      <Boton ancho tono="suave" icono="volver" onClick={async () => { await (await motor()).republicar(); avisar('Enviando todo otra vez'); }}>Volver a enviar todo</Boton>
    </Hoja>
  );
}
