import { useEffect, useMemo, useState } from 'react';
import { agotadoEn, CATEGORIAS, nombreCompleto, precioEn } from '../nucleo/carta';
import { cuentaCaja, desdeCocina, masVendidos } from '../nucleo/cuentas';
import { ajustar, anotar, guardar, guardarNegocio, guardarSede, historia, PRACTICA, rolDe, uid, useAjustes, useCarta, useNegocio, usePersonas, useSede, useTabla } from '../nucleo/datos';
import { diaCorto, dinero, hace, horaCorta, inicioDelDia, moverDia, plural } from '../nucleo/formato';
import { hlcNow } from '../nucleo/hlc';
import { useAhora, useHoy } from '../nucleo/hooks';
import { compartir, toque } from '../nucleo/plataforma';
import { exportarGastos, exportarRespaldo, exportarVentas, importarRespaldo } from '../nucleo/respaldo';
import { sonar, type Sonido } from '../nucleo/sonido';
import { motor, useSincro } from '../nucleo/sync/estado';
import type { Gasto, Pedido, Persona, Producto, Sede } from '../nucleo/tipos';
import { Letra, PagarPersona } from '../ui/dinero';
import { Foto } from '../ui/foto';
import { pedirPermiso } from '../acceso/Autorizar';
import { cerrarSesion } from '../acceso/sesion';
import { Efectivo, Reparto } from '../ui/reparto';
import { ROL } from '../acceso/Entrar';
import { EditarPersona, personaNueva } from './Personas';
import { empezar, hechas } from '../ayuda/lecciones';
import { LECCIONES, type Leccion } from '../ayuda/textos';
import { avisar, Boton, Campo, CampoPlata, Enlace, Fichas, Fila, Grupo, Hoja, Interruptor, nombreCorto, Pantalla, Precio, Renglon, useRuta, Vacio } from '../ui/kit';
import { alternarAgotado } from './Cocina';
import { Pagina, Revisar, usePorRevisar } from './Pagina';
import { abiertaDe, enHoras, useJornadas } from '../nucleo/jornada';
import { hayHuella, COMO, ponerHuella, quitarHuella, tieneHuella } from '../acceso/huella';

type V = 'inicio' | 'ventas' | 'carta' | 'cat' | 'equipo' | 'ajustes' | 'este' | 'equipos' | 'sedes' | 'tiempos' | 'cuentas' | 'datos' | 'registro' | 'seguridad' | 'pagina' | 'revisar';
type Rango = 'hoy' | 'ayer' | '7' | '30';

/** Para quien ve la plata. Primero la cifra que importa; lo demás, a un toque. */
export function Negocio({ puestos }: { puestos: () => void }) {
  const { r, dir, ir, volver } = useRuta<{ v: V; id?: string }>({ v: 'inicio' });
  const n = useNegocio();
  const dia = useHoy();
  const os = useTabla('orders');
  const carta = useCarta();
  const st = useSincro();
  const sede = useSede();
  const revisar = usePorRevisar().length;
  const p = { tono: 'ajo' as const, dir, nombre: r.v + (r.id ?? ''), volver };
  switch (r.v) {
    case 'ventas': return <Pantalla {...p} titulo="Ventas"><Ventas /></Pantalla>;
    case 'carta': return <Pantalla {...p} titulo="La carta"><div className="dos">{CATEGORIAS.map((c) => { const l = carta.filter((x) => x.category === c.id); const f = l.filter((x) => x.active && !precioEn(x, sede.id)).length; return <Renglon key={c.id} foto={<span className="foto-m"><Foto mini id={l[0]?.foto} /></span>} t={c.nombre} sub={`${plural(l.length, 'producto', 'productos')}${f ? `, ${f} sin precio` : ''}`} onClick={() => ir({ v: 'cat', id: c.id })} />; })}</div></Pantalla>;
    case 'cat': return <Pantalla {...p} titulo={CATEGORIAS.find((c) => c.id === r.id)?.nombre} volverT="Carta"><Productos cat={r.id!} /></Pantalla>;
    case 'equipo': return <Equipo p={p} />;
    case 'este': return <Pantalla {...p} titulo="Este equipo"><EsteEquipo /></Pantalla>;
    case 'equipos': return <Pantalla {...p} titulo="Equipos conectados"><Equipos /></Pantalla>;
    case 'sedes': return <Pantalla {...p} titulo="Sedes"><Sedes /></Pantalla>;
    case 'tiempos': return <Pantalla {...p} titulo="Tiempos"><Tiempos /></Pantalla>;
    case 'cuentas': return <Pantalla {...p} titulo="Cuentas para recibir"><Cuentas /></Pantalla>;
    case 'pagina': return <Pantalla {...p} titulo="prenzao.com"><PaginaWeb ir={() => ir({ v: 'revisar' })} /></Pantalla>;
    case 'revisar': return <Pantalla {...p} titulo="¿Qué lleva?"><Revisar volver={volver} /></Pantalla>;
    case 'registro': return <Pantalla {...p} titulo="Registro"><Huella /></Pantalla>;
    case 'seguridad': return <Pantalla {...p} titulo="Seguridad"><Seguridad /></Pantalla>;
    case 'datos': return <Pantalla {...p} titulo="Copias y archivos"><Datos /></Pantalla>;
    case 'ajustes': return (
      <Pantalla {...p} titulo="Ajustes"><div className="dos">
        <div><Renglon t="Este equipo" sub="Letra, sonido y dónde está" onClick={() => ir({ v: 'este' })} />
          <Renglon t="Seguridad" sub="Bloqueo y tu PIN" onClick={() => ir({ v: 'seguridad' })} />
          <Renglon t="Equipos conectados" sub={st.pendientes ? `${st.pendientes} cambios por enviar` : 'Agregar otro o sacar uno perdido'} onClick={() => ir({ v: 'equipos' })} />
          <Renglon t="Sedes" sub={n.sedes.map((s) => s.nombre).join(' y ')} onClick={() => ir({ v: 'sedes' })} />
          </div>
        <div><Renglon t="Cuentas para recibir" sub={n.transferAccounts.join(', ')} onClick={() => ir({ v: 'cuentas' })} />
          <Renglon t="Tiempos" sub={`Un pedido debe salir en ${n.prepTargetMin} min`} onClick={() => ir({ v: 'tiempos' })} />
          <Renglon t="Copias y archivos" sub="Respaldo, Excel y práctica" onClick={() => ir({ v: 'datos' })} />
          <Interruptor on={!!n.oficial} poner={async (si) => { if (!(await pedirPermiso(si ? 'Arrancar oficialmente: prenzao.com empieza a recibir pedidos y pagos' : 'Volver a modo ensayo: prenzao.com deja de recibir pedidos'))) return; void guardarNegocio({ oficial: si ? Date.now() : undefined }); void anotar('seguridad', si ? 'Arrancó oficialmente' : 'Volvió a modo ensayo'); }} sub={n.oficial ? `Oficial desde el ${new Date(n.oficial).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}` : 'En ensayo, prenzao.com muestra la carta pero no recibe pedidos'}>Ya vendemos de verdad</Interruptor>
          <p className="apunte" style={{ marginTop: '1.5rem' }}>Versión {__VERSION__}</p></div>
      </div></Pantalla>
    );
    default: {
      const de = (s?: string) => os.filter((o) => o.dayKey === dia && !o.deleted && o.status !== 'cancelado' && (!s || o.sede === s));
      const suma = (l: Pedido[]) => l.reduce((a, o) => a + o.total, 0);
      const faltan = carta.filter((x) => x.active && !precioEn(x, sede.id)).length;
      return (
        <Pantalla {...p} titulo="Negocio" volver={puestos} volverT="Puestos" ayuda="negocio"><div className="dos">
          <div><div className="van">Hoy se ha vendido<Precio v={suma(de())} />en {plural(de().length, 'pedido', 'pedidos')}</div>
            <div style={{ margin: '1rem 0 1.5rem' }}>{n.sedes.map((s) => <Fila key={s.id} a={s.nombre} b={dinero(suma(de(s.id)))} />)}</div></div>
          <div><Renglon t="Ventas" sub="Días, horas y lo más vendido" onClick={() => ir({ v: 'ventas' })} />
            <Renglon t="La carta" sub={faltan ? `${plural(faltan, 'producto', 'productos')} sin precio` : 'Precios y lo que se acabó'} onClick={() => ir({ v: 'carta' })} />
            <Renglon t="prenzao.com" sub={revisar ? `${plural(revisar, 'plato', 'platos')} por revisar` : 'Pedidos por la página'} onClick={() => ir({ v: 'pagina' })} />
            <Renglon t="El equipo" sub="Turnos, horas, permisos y pagos" onClick={() => ir({ v: 'equipo' })} />
            <Renglon t="Registro" sub="Quién hizo qué, y cuándo" onClick={() => ir({ v: 'registro' })} />
            <Renglon t="Ajustes" sub="Equipos, sedes y sonidos" onClick={() => ir({ v: 'ajustes' })} /></div>
        </div></Pantalla>
      );
    }
  }
}

function Ventas() {
  const n = useNegocio();
  const dia = useHoy();
  const vivos = useTabla('orders');
  const vivosG = useTabla('expenses');
  const turnos = useTabla('turnos');
  const [quien, setQuien] = useState<string>('todas');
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
  const mio = (s: string) => quien === 'todas' || s === quien;
  const ps = base.filter((o) => mio(o.sede) && o.status !== 'cancelado' && !o.deleted);
  const f = ps.flatMap((o) => o.payments.filter((p) => !p.anulado));
  const por = (m: string) => f.filter((p) => p.metodo === m).reduce((x, p) => x + p.monto, 0);
  const venta = ps.reduce((x, o) => x + o.total, 0), ef = por('efectivo'), tr = por('transferencia');
  const gasto = gBase.filter((g) => mio(g.sede) && !g.deleted).reduce((x, g) => x + g.amount, 0);
  const mins = ps.map((o) => { const l = o.log.find((e) => e.status === 'listo'); return l ? (l.at - desdeCocina(o)) / 60000 : 0; }).filter((m) => m > 0 && m < 180);
  const toma = ps.map((o) => o.tomo).filter((t): t is NonNullable<typeof t> => !!t && t.s < 600), prom = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  const acep = ps.filter((o) => o.source === 'web').map((o) => (o.log.find((e) => e.status === 'preparando')?.at ?? 0) - o.createdAt).filter((m) => m > 0 && m < 3600_000);
  const meta = r === 'hoy' || r === 'ayer' ? n.sedes.filter((s) => mio(s.id)).reduce((x, s) => x + s.meta, 0) : 0;
  const top = masVendidos(ps).slice(0, 6);
  const cierres = turnos.filter((t) => mio(t.sede)).sort((a, b) => b.openedAt - a.openedAt).slice(0, 5);
  return (
    <>
      <Fichas<Rango> valor={r} poner={setR} opciones={[{ v: 'hoy', t: 'Hoy' }, { v: 'ayer', t: 'Ayer' }, { v: '7', t: '7 días' }, { v: '30', t: '30 días' }]} />
      <div style={{ height: '.75rem' }} />
      <Fichas valor={quien} poner={setQuien} opciones={[{ v: 'todas', t: 'Las dos sedes' }, ...n.sedes.map((s) => ({ v: s.id, t: s.nombre }))]} />
      <div className="dos" style={{ marginTop: '1.75rem' }}>
        <div>
          <div className="van">{r === 'hoy' ? 'Vendido hoy' : r === 'ayer' ? 'Vendido ayer' : `Vendido en ${r} días`}<Precio v={venta} />{meta > 0 && (venta >= meta ? 'Meta cumplida' : `Faltan ${dinero(meta - venta)} para la meta`)}</div>
          <div style={{ marginTop: '1.25rem' }}>
            <Fila a="Pedidos" b={ps.length} /><Fila a="Promedio por pedido" b={dinero(ps.length ? venta / ps.length : 0)} />
            <Fila a="En efectivo" b={dinero(ef)} /><Fila a="Por transferencia" b={dinero(tr)} /><Fila a="Por cobrar" b={dinero(Math.max(0, venta - ef - tr))} />
            <Fila a="Gastos anotados" b={dinero(gasto)} /><Fila a="Ventas menos gastos" b={dinero(venta - gasto)} />
            {toma.length > 0 && <Fila a="Promedio en tomar un pedido" b={`${Math.round(prom(toma.map((t) => t.s)))} s, ${Math.round(prom(toma.map((t) => t.t)))} toques`} />}
            {acep.length > 0 && <Fila a="Promedio en aceptar los de la página" b={`${Math.round(prom(acep) / 1000)} s`} />}
            {mins.length > 0 && <Fila a="Promedio en cocina" b={`${Math.round(mins.reduce((x, y) => x + y, 0) / mins.length)} min`} />}
          </div>
        </div>
        <div>
          <Grafica ps={ps} rango={r} desde={desde} hasta={hasta} />
          {top.length > 0 && <><h2 className="sub">Lo más vendido</h2><div className="mas-v">{top.map((x) => <div key={x.id}><span>{x.nombre}</span><b>{x.n}</b><i style={{ width: `${(x.n / top[0].n) * 100}%` }} /></div>)}</div></>}
          {r === 'hoy' && cierres.length > 0 && <><h2 className="sub">Cajas</h2>{cierres.map((t) => <Fila key={t.id} a={`${n.sedes.find((s) => s.id === t.sede)?.nombre}, ${t.closedAt ? 'cerró' : 'abrió'} hace ${hace(t.closedAt ?? t.openedAt)}`} b={!t.closedAt ? dinero(cuentaCaja(t, vivos, vivosG).esperado) : !t.diff ? 'Cuadró' : t.diff > 0 ? `Sobró ${dinero(t.diff)}` : `Faltó ${dinero(-t.diff)}`} />)}</>}
          {!ps.length && <p className="apunte">No hay ventas en estos días.</p>}
        </div>
      </div>
    </>
  );
}

function PaginaWeb({ ir }: { ir: () => void }) {
  const [s, setS] = useState<Sede | null>(null);
  return <><Pagina revisar={ir} editar={setS} /><EditarSede s={s} cerrar={() => setS(null)} /></>;
}

function Productos({ cat }: { cat: string }) {
  const n = useNegocio();
  const dia = useHoy();
  const carta = useCarta();
  const [s, setS] = useState(useSede().id);
  const [ed, setEd] = useState<Producto | null>(null);
  return (
    <>
      <Fichas valor={s} poner={setS} opciones={n.sedes.map((x) => ({ v: x.id, t: x.nombre }))} />
      <p className="apunte" style={{ marginTop: '1rem' }}>Toca el nombre para cambiar el precio.</p>
      {carta.filter((p) => p.category === cat).map((p) => {
        const ag = agotadoEn(p, s, dia), pr = precioEn(p, s), oculto = !p.active || p.porSede?.[s]?.oculto;
        return <Renglon key={p.id} foto={<span className="foto-m"><Foto mini id={p.foto} /></span>} t={p.short} sub={oculto ? 'No se vende aquí' : pr ? `${dinero(pr)}${ag ? '. Se acabó hoy' : ''}` : 'Falta el precio'} onClick={() => setEd(p)}>{oculto || !pr ? <Boton tono="naranja" onClick={() => setEd(p)}>{pr ? 'Mostrar' : 'Poner precio'}</Boton> : <Boton tono={ag ? 'dorado' : 'suave'} onClick={() => alternarAgotado(p, s, dia)}>{ag ? 'Ya hay' : 'Se acabó'}</Boton>}</Renglon>;
      })}
      <p style={{ marginTop: '1.5rem' }}><Boton tono="espresso" onClick={() => setEd({ id: '', name: '', short: '', category: cat, price: 0, description: '', sort: 100 + carta.length, active: true })}>Agregar producto</Boton></p>
      <EditarProducto p={ed} sede={n.sedes.find((x) => x.id === s)!} cerrar={() => setEd(null)} />
    </>
  );
}

function Equipo({ p }: { p: { tono: 'ajo'; dir: '' | 'ade' | 'atr'; nombre: string; volver: () => void } }) {
  const l = usePersonas();
  const [ed, setEd] = useState<Persona | null>(null);
  const [pago, setPago] = useState<{ p?: Persona } | null>(null);
  const dia = useHoy();
  const js = useTabla('jornadas');
  const hoyH = useJornadas(dia), semana = useJornadas(moverDia(dia, -6));
  const horas = (id: string) => [abiertaDe(js, id) ? 'En turno' : '', hoyH.get(id) ? `hoy ${enHoras(hoyH.get(id)!)}` : '', semana.get(id) ? `7 días ${enHoras(semana.get(id)!)}` : ''].filter(Boolean).join(', ');
  return (
    <Pantalla {...p} titulo="El equipo" pie={<Boton g onClick={() => setEd(personaNueva(l.length))}>Agregar persona</Boton>}>
      {l.map((x) => <Renglon key={x.id} t={x.name} sub={[ROL[rolDe(x)], horas(x.id), x.dailyRate ? `${dinero(x.dailyRate)} al día` : '', x.pinHash || PRACTICA ? '' : 'le falta crear su PIN'].filter(Boolean).join(', ')} onClick={() => setEd(x)}><Boton tono="suave" onClick={() => setPago({ p: x })}>Pagarle</Boton></Renglon>)}
      <EditarPersona p={ed} cerrar={() => setEd(null)} />
      <PagarPersona abierta={!!pago} persona={pago?.p} cerrar={() => setPago(null)} />
    </Pantalla>
  );
}

const AVISOS: { v: Sonido; t: string }[] = [{ v: 'nuevo', t: 'Pedido nuevo' }, { v: 'listo', t: 'Pedido listo' }, { v: 'domicilio', t: 'Domicilio' }, { v: 'cobrado', t: 'Cobrado' }, { v: 'pendiente', t: 'Demorado' }, { v: 'no', t: 'No se puede' }];
function EsteEquipo() {
  const a = useAjustes();
  const n = useNegocio();
  return (
    <div className="angosto">
      <Campo t="Cómo se llama"><input className="entrada" defaultValue={a.deviceName} onBlur={(e) => e.target.value.trim() && void ajustar({ deviceName: e.target.value.trim() })} /></Campo>
      <Grupo t="Dónde está"><Fichas valor={a.sede} opciones={n.sedes.map((s) => ({ v: s.id, t: s.nombre }))} poner={(sede) => void ajustar({ sede })} /></Grupo>
      <Grupo t="Tamaño de la letra"><Letra /></Grupo>
      <Interruptor on={!!a.liviano} poner={(liviano) => void ajustar({ liviano })} sub="Quita las animaciones. Úsalo si el equipo se siente lento">¿Modo liviano?</Interruptor>
      <Interruptor on={a.soundOn} poner={(soundOn) => void ajustar({ soundOn })} sub="Solo suena cuando hay algo que hacer">¿Avisar con sonido?</Interruptor>
      {a.soundOn && <><Interruptor on={a.fuerte} poner={(fuerte) => void ajustar({ fuerte })} sub="Para oírlo con la plancha prendida">¿Timbre fuerte?</Interruptor>
        <Grupo t="Oír cada aviso"><Fichas<Sonido> opciones={AVISOS} poner={sonar} /></Grupo></>}
    </div>
  );
}
function Huellita({ yo }: { yo: Persona }) {
  const [hay, setHay] = useState(false);
  useAjustes();
  useEffect(() => { void hayHuella().then(setHay); }, []);
  if (!hay) return <p className="apunte">Este equipo no tiene huella ni reconocimiento facial activado.</p>;
  const on = tieneHuella(yo);
  return <Interruptor on={on} poner={async (v) => { if (!v) return void quitarHuella(yo); if (await ponerHuella(yo)) avisar('Listo. La próxima vez entras así'); else avisar('No se activó', 'ojo'); }} sub="Úsalo solo en tu propio celular: cualquier huella guardada en este equipo entraría como tú">Entrar con {COMO}</Interruptor>;
}
function Seguridad() {
  const a = useAjustes();
  const yo = usePersonas().find((x) => x.id === a.personId);
  return (
    <div className="angosto">
      <Grupo t="Pedir PIN si nadie toca este equipo en" ayuda="La cocina no se bloquea mientras está en uso: pide el PIN al salir de ella."><Fichas valor={String(a.bloqueoMin)} opciones={[{ v: '5', t: '5 min' }, { v: '10', t: '10 min' }, { v: '30', t: '30 min' }, { v: '0', t: 'Nunca' }]} poner={(v) => { void ajustar({ bloqueoMin: Number(v) }); void anotar('seguridad', `Bloqueo en ${v === '0' ? 'nunca' : `${v} min`}`); }} /></Grupo>
      {yo && !PRACTICA && <Huellita yo={yo} />}
      {yo && !PRACTICA && <Renglon t="Cambiar mi PIN" sub="También te da un código de recuperación nuevo" onClick={async () => { await guardar('people', { ...yo, pinHash: undefined, recHash: undefined }); cerrarSesion(); }} />}
      <p className="apunte" style={{ marginTop: '1.5rem' }}>Lo que viaja entre equipos va cifrado. Lo guardado en cada equipo depende del bloqueo de pantalla de Android: déjalo activado.</p>
    </div>
  );
}
/** Lo delicado, en orden. No se puede editar ni borrar. */
function Huella() {
  const l = useTabla('registro');
  const gente = useTabla('people');
  const [t, setT] = useState('todo');
  const v = useMemo(() => [...l].filter((x) => t === 'todo' || (t === 'plata' ? ['cancelacion', 'devolucion', 'descuento', 'caja', 'precio', 'autorizacion'].includes(x.tipo) : ['entrada', 'seguridad', 'persona'].includes(x.tipo))).sort((a, b) => b.at - a.at).slice(0, 150), [l, t]);
  return <><Fichas valor={t} opciones={[{ v: 'todo', t: 'Todo' }, { v: 'plata', t: 'Plata' }, { v: 'gente', t: 'Personas' }]} poner={setT} /><div style={{ height: '1rem' }} />
    {v.map((x) => <Renglon key={x.id} t={x.detalle} sub={`${nombreCorto(gente, x.by) || 'Alguien'}${x.autorizo ? `, autorizó ${nombreCorto(gente, x.autorizo)}` : ''}. ${new Date(x.at).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}${x.equipo ? `, en ${x.equipo}` : ''}`} />)}
    {!v.length && <Vacio t="Nada todavía">Aquí queda quién entra, cancela, devuelve, descuenta o cambia precios.</Vacio>}</>;
}
function Equipos() {
  const a = useAjustes();
  const n = useNegocio();
  const st = useSincro();
  const ahora = useAhora();
  const equipos = useTabla('devices');
  const [ver, setVer] = useState<'' | 'qr' | 'rutas' | 'sacar'>('');
  const cerrar = () => setVer('');
  if (PRACTICA) return <Vacio t="Estás en práctica">Aquí los equipos no se conectan.</Vacio>;
  return (
    <>
      {st.relojMalo && <div className="ojo">La hora de este equipo no coincide con la de los otros. Ponla en automático en los ajustes de Android.</div>}
      {equipos.filter((d) => !d.deleted && ahora - d.lastSeen < 30 * 86400000).sort((x, y) => y.lastSeen - x.lastSeen).map((d) => <Renglon key={d.id} t={`${d.name}${d.id === a.deviceId ? ' (este)' : ''}`} sub={`${n.sedes.find((s) => s.id === d.sede)?.nombre ?? 'Sin sede'}, visto hace ${hace(d.lastSeen, ahora).replace('ahora', 'un momento')}`} />)}
      <div className="acc3"><Boton tono="naranja" onClick={() => setVer('qr')}>Conectar otro</Boton><Boton tono="suave" onClick={() => setVer('rutas')}>{st.conexion === 'enVivo' ? 'Conectado en vivo' : st.conexion === 'respaldo' ? 'Conexión lenta' : 'Sin conexión'}</Boton></div>
      <p style={{ marginTop: '1.5rem' }}><Enlace onClick={() => setVer('sacar')}>Se perdió o robaron un equipo</Enlace></p>
      <Conectar abierta={ver === 'qr'} cerrar={cerrar} /><Rutas abierta={ver === 'rutas'} cerrar={cerrar} />
      <Hoja abierta={ver === 'sacar'} cerrar={cerrar} titulo="Cambiar la llave" pie={<Boton g onClick={async () => { await (await motor()).cambiarLlave(); avisar('Llave nueva lista'); setVer('qr'); }}>Cambiar la llave</Boton>}>
        <p>El equipo perdido deja de recibir pedidos y ventas nuevas. Conserva lo que ya tenía guardado.</p><p style={{ marginTop: '1rem' }}><b>Los demás equipos también se desconectan.</b> Conéctalos otra vez con el código nuevo.</p>
      </Hoja>
    </>
  );
}
function Sedes() {
  const n = useNegocio();
  const [s, setS] = useState<Sede | null>(null);
  return <>{n.sedes.map((x) => <Renglon key={x.id} t={x.nombre} sub={`${x.meta ? `Meta ${dinero(x.meta)}` : 'Sin meta'}. Base ${dinero(x.base)}. Domicilio ${x.domicilio ? dinero(x.domicilio) : 'sin costo'}`} onClick={() => setS(x)} />)}<EditarSede s={s} cerrar={() => setS(null)} /></>;
}
function Tiempos() {
  const n = useNegocio();
  const min = (l: string[]) => l.map((v) => ({ v, t: `${v} min` }));
  return (
    <div className="angosto">
      <Grupo t="Un pedido debe salir en"><Fichas valor={String(n.prepTargetMin)} opciones={min(['6', '8', '10', '12', '15'])} poner={(v) => void guardarNegocio({ prepTargetMin: Number(v) })} /></Grupo>
      <Interruptor on={n.pagaPrimero !== false} poner={(pagaPrimero) => void guardarNegocio({ pagaPrimero })} sub="El pedido entra a la cocina cuando está pago. Apagado, se puede cocinar y cobrar después.">Primero se paga, después se cocina</Interruptor>
      <Grupo t="Recordar un cobro a los"><Fichas valor={String(n.reminderMinutes)} opciones={min(['3', '5', '10', '15'])} poner={(v) => void guardarNegocio({ reminderMinutes: Number(v) })} /></Grupo>
      <Grupo t="El día termina a las" ayuda="Lo que vendan después de medianoche cuenta para el día anterior."><Fichas valor={String(n.dayCutoffHour)} opciones={['0', '2', '4', '6'].map((v) => ({ v, t: horaCorta(Number(v)) }))} poner={(v) => void guardarNegocio({ dayCutoffHour: Number(v) })} /></Grupo>
    </div>
  );
}
function Cuentas() {
  const n = useNegocio();
  const [c, setC] = useState('');
  const quitar = (x: string) => { const antes = n.transferAccounts; void guardarNegocio({ transferAccounts: antes.filter((y) => y !== x) }); avisar(`${x} ya no aparece`, 'ok', { t: 'Deshacer', fn: () => void guardarNegocio({ transferAccounts: antes }) }); };
  return <div className="angosto">{n.transferAccounts.map((x) => <Renglon key={x} t={x}><Enlace onClick={() => quitar(x)}>Quitar</Enlace></Renglon>)}
    <div style={{ height: '1.5rem' }} /><Campo t="Agregar otra"><input className="entrada" value={c} onChange={(e) => setC(e.target.value)} /></Campo><Boton tono="naranja" disabled={!c.trim() || n.transferAccounts.includes(c.trim())} onClick={() => { void guardarNegocio({ transferAccounts: [...n.transferAccounts, c.trim()] }); setC(''); }}>Agregar</Boton></div>;
}
function Datos() {
  return (
    <div className="angosto">
      <Renglon t="Guardar un respaldo" sub="Una copia de todo, por si se pierden los equipos" onClick={() => void exportarRespaldo()} />
      {!PRACTICA && <label className="reng" style={{ cursor: 'pointer' }}><span className="t"><span className="pr">Recuperar un respaldo</span><small>Suma lo que falte, sin borrar lo nuevo</small></span><input type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { await importarRespaldo(f); } catch (x) { avisar((x as Error).message, 'ojo'); } }} /></label>}
      <Renglon t="Ventas para Excel" onClick={() => void exportarVentas()} />
      <Renglon t="Gastos para Excel" onClick={() => void exportarGastos()} />
      <h2 className="sub">Aprender</h2>{(Object.keys(LECCIONES) as Leccion[]).map((k) => <Renglon key={k} t={LECCIONES[k].nombre} sub={hechas().includes(k) ? 'Ya la hiciste en este equipo' : LECCIONES[k].que} onClick={() => empezar(k)} />)}
      {import.meta.env.VITE_DEMO !== '1' && <Renglon t={PRACTICA ? 'Salir de la práctica' : 'Practicar'} sub={PRACTICA ? 'Vuelve a los datos de verdad' : 'Para aprender sin tocar la plata de verdad'} onClick={() => { localStorage.setItem('pz.practica', PRACTICA ? '0' : '1'); location.replace(location.pathname); }} />}
    </div>
  );
}

/** Una sola serie, un solo color; se toca la barra para leer su valor. */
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
      <h2 className="sub">{porHora ? 'A qué hora se vende' : 'Cada día'}</h2>
      {x && <p aria-live="polite">{x.largo}{sel === null ? ', lo más alto' : ''}: <b>{dinero(x.v)}</b> en {plural(x.c, 'pedido', 'pedidos')}</p>}
      <div className="barras">{datos.map((y, k) => <button type="button" key={y.k} aria-pressed={k === i} aria-label={`${y.largo}: ${dinero(y.v)}`} onClick={() => setSel(k)}><span style={{ height: `${(y.v / max) * 100}%` }} /><em>{(rango === '30' && k % 5) || (porHora && datos.length > 9 && k % 2) ? '\u00a0' : y.eje}</em></button>)}</div>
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
    <Hoja abierta={!!p} cerrar={cerrar} titulo={d.id ? d.short : 'Producto nuevo'} pie={<Boton g disabled={!d.short.trim()} onClick={async () => {
      const por = { ...d.porSede?.[sede.id], price: propio && aqui ? aqui : undefined, _h: hlcNow() };
      const short = d.short.trim();
      await guardar('products', { ...d, id: d.id || uid(), short, name: d.name.trim() || nombreCompleto(short, d.category), porSede: { ...d.porSede, [sede.id]: por } });
      if (p && (p.price !== d.price || (p.porSede?.[sede.id]?.price ?? 0) !== (por.price ?? 0))) void anotar('precio', `${short}: de ${dinero(p.porSede?.[sede.id]?.price ?? p.price)} a ${dinero(por.price ?? d.price)}`);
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
      <Campo t="Minutos en la plancha" ayuda="La cocina avisa cuando se cumplen. Vacío: no avisa."><input className="entrada" inputMode="numeric" value={d.minutos ?? ''} onChange={(e) => poner({ minutos: Math.min(90, Number(e.target.value.replace(/\D/g, ''))) || undefined })} /></Campo>
      <Campo t="Cómo se hace" ayuda="Lo ve la cocina al tocar «Qué lleva»."><textarea className="entrada" rows={4} value={d.receta ?? ''} onChange={(e) => poner({ receta: e.target.value || undefined })} /></Campo>
      {d.porConfirmar && <><div className="ojo">La carta v4.3 y el menú de noviembre dicen ingredientes distintos. Aquí están los de noviembre.</div><Boton tono="suave" onClick={() => poner({ porConfirmar: false })}>Estos son los correctos</Boton></>}
    </Hoja>
  );
}

function EditarSede({ s, cerrar }: { s: Sede | null; cerrar: () => void }) {
  const [d, setD] = useState<Sede | null>(s);
  useEffect(() => { if (s) setD(s); }, [s]);
  if (!d) return null;
  const poner = (c: Partial<Sede>) => setD({ ...d, ...c });
  return (
    <Hoja abierta={!!s} cerrar={cerrar} titulo={d.nombre} pie={<Boton g onClick={async () => { await guardarSede(d.id, { ...d, whatsapp: d.whatsapp?.replace(/\D/g, '') }); avisar('Sede guardada'); cerrar(); }}>Guardar</Boton>}>
      <Campo t="WhatsApp de esta sede" ayuda="El cliente puede escribir a este número."><input className="entrada" inputMode="tel" value={d.whatsapp ?? ''} onChange={(e) => poner({ whatsapp: e.target.value })} /></Campo>
      <Campo t="Dirección" ayuda="Sale en el mensaje al cliente que recoge."><input className="entrada" value={d.direccion ?? ''} onChange={(e) => poner({ direccion: e.target.value })} /></Campo>
      <div className="pareja"><Campo t="Abre"><input className="entrada" type="time" value={d.abre ?? ''} onChange={(e) => poner({ abre: e.target.value || undefined })} /></Campo><Campo t="Cierra"><input className="entrada" type="time" value={d.cierra ?? ''} onChange={(e) => poner({ cierra: e.target.value || undefined })} /></Campo></div>
      <h2 className="sub">Domicilios</h2><Reparto d={d} poner={poner} />
      <Campo t="Domicilio desde" ayuda="Pedido mínimo para llevarlo. En cero, sin mínimo."><CampoPlata v={d.minimo ?? 0} poner={(v) => poner({ minimo: v || undefined })} /></Campo>
      <h2 className="sub">Pagos en la página</h2><Efectivo d={d} poner={poner} />
      <Campo t="Llave Bre-B" ayuda="El cliente solo la ve cuando ya hizo un pedido."><input className="entrada" autoComplete="off" value={d.llave?.valor ?? ''} onChange={(e) => poner({ llave: { ...d.llave, valor: e.target.value.trim() } })} /></Campo>
      {d.llave?.valor && <Campo t="¿A nombre de quién?" ayuda="El cliente lo compara antes de enviar la plata."><input className="entrada" value={d.llave.nombre ?? ''} onChange={(e) => poner({ llave: { ...d.llave!, nombre: e.target.value } })} /></Campo>}
      <Campo t="Meta de venta al día" ayuda="En cero no se muestra."><CampoPlata v={d.meta} poner={(meta) => poner({ meta })} /></Campo>
      <Campo t="Base de la caja"><CampoPlata v={d.base} poner={(base) => poner({ base })} /></Campo>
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
      <div className="ojo">Este código abre todo el negocio. Muéstralo solo a los equipos de ustedes.</div>
      <Boton tono="suave" onClick={() => void compartir(codigo)}>Enviar el código escrito</Boton>
    </Hoja>
  );
}

function Rutas({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const st = useSincro();
  const QUE = { enVivo: 'En vivo', respaldo: 'Lenta: esta red no deja la conexión directa', sin: 'Sin conexión' };
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Conexión" sub="Los equipos hablan por el servidor de Prenzao. Todo viaja cifrado.">
      <Fila a="Estado" b={QUE[st.conexion]} />
      {st.demora != null && <Fila a="Un cambio tarda" b={`${(st.demora / 1000).toFixed(2).replace('.', ',')} s`} />}
      <Fila a="Por enviar" b={st.pendientes} />
      <div className="acc3"><Boton tono="suave" onClick={async () => { await (await motor()).republicar(); avisar('Enviando todo otra vez'); }}>Volver a enviar todo</Boton></div>
    </Hoja>
  );
}
