import { useEffect, useState } from 'react';
import { agotadoEn, CATEGORIAS, nombreCompleto, precioEn } from '../nucleo/carta';
import { anotar, guardar, guardarNegocio, PRACTICA, rolDe, uid, useCarta, useNegocio, usePersonas, useSede, useTabla } from '../nucleo/datos';
import { dinero, hora, moverDia, plural } from '../nucleo/formato';
import { hlcNow } from '../nucleo/hlc';
import { useHoy } from '../nucleo/hooks';
import { toque } from '../nucleo/plataforma';
import { useSincro } from '../nucleo/sync/estado';
import type { Persona, Producto, Sede } from '../nucleo/tipos';
import { PagarPersona } from '../ui/dinero';
import { Foto } from '../ui/foto';
import { Pan } from '../ui/hecho';
import { pedirPermiso } from '../acceso/Autorizar';
import { Cuentas, Datos, EditarSede, Equipos, EsteEquipo, Sedes, Seguridad, Tiempos } from './Ajustes';
import { Huella } from './Registro';
import { Tablero } from './Tablero';
import { Salud } from './Salud';
import { Ventas } from './Ventas';
import { ROL } from '../acceso/Entrar';
import { EditarPersona, personaNueva } from './Personas';
import { avisar, Boton, Campo, CampoPlata, Fichas, Grupo, Hoja, Interruptor, Pantalla, Renglon, useRuta } from '../ui/kit';
import { alternarAgotado } from './Cocina';
import { Pagina, Revisar } from './Pagina';
import { abiertaDe, enHoras, useJornadas } from '../nucleo/jornada';

type V = 'inicio' | 'ventas' | 'carta' | 'cat' | 'equipo' | 'ajustes' | 'este' | 'equipos' | 'sedes' | 'tiempos' | 'cuentas' | 'datos' | 'registro' | 'seguridad' | 'pagina' | 'revisar' | 'salud';

/** Para quien ve la plata. Primero la cifra que importa; lo demás, a un toque. */
export function Negocio({ puestos }: { puestos: () => void }) {
  const { r, dir, ir, volver } = useRuta<{ v: V; id?: string }>({ v: 'inicio' });
  const n = useNegocio();
  const carta = useCarta();
  const st = useSincro();
  const sede = useSede();
  const p = { tono: 'ajo' as const, dir, nombre: r.v + (r.id ?? ''), volver };
  switch (r.v) {
    case 'ventas': return <Pantalla {...p} titulo="Ventas"><Ventas /></Pantalla>;
    case 'carta': return <Pantalla {...p} titulo="La carta"><div className="torre"><Pan />{CATEGORIAS.map((c, i) => { const l = carta.filter((x) => x.category === c.id), f = l.filter((x) => x.active && !precioEn(x, sede.id)).length; return <button type="button" key={c.id} className={`piso p-${i % 4}`} onClick={() => ir({ v: 'cat', id: c.id })}><b>{c.nombre}</b><span>{plural(l.length, 'plato', 'platos')}{f > 0 && <em>{f} sin precio</em>}</span><Foto id={l[0]?.foto} /></button>; })}<Pan aba /></div></Pantalla>;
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
        <div><h2 className="sub">Este celular</h2><Renglon t="Letra y sonido" sub="Tamaño, timbre y dónde está" onClick={() => ir({ v: 'este' })} />
          <Renglon t="Seguridad" sub="Bloqueo, huella y tu PIN" onClick={() => ir({ v: 'seguridad' })} />
          <h2 className="sub">Los demás</h2><Renglon t="Equipos conectados" sub={st.pendientes ? `${st.pendientes} cambios por enviar` : 'Agregar otro o sacar uno perdido'} onClick={() => ir({ v: 'equipos' })} />
          <Renglon t="Copias y archivos" sub="Respaldo, Excel y práctica" onClick={() => ir({ v: 'datos' })} /></div>
        <div><h2 className="sub">El negocio</h2><Renglon t="Sedes" sub={`Horario, domicilios y pagos de ${n.sedes.map((s) => s.nombre).join(' y ')}`} onClick={() => ir({ v: 'sedes' })} />
          <Renglon t="Cuentas para recibir" sub={n.transferAccounts.join(', ')} onClick={() => ir({ v: 'cuentas' })} />
          <Renglon t="Tiempos" sub={`Un pedido debe salir en ${n.prepTargetMin} min`} onClick={() => ir({ v: 'tiempos' })} />
          <Interruptor on={!!n.oficial} poner={async (si) => { if (!(await pedirPermiso(si ? 'Arrancar oficialmente: prenzao.com empieza a recibir pedidos y pagos' : 'Volver a modo ensayo: prenzao.com deja de recibir pedidos'))) return; void guardarNegocio({ oficial: si ? Date.now() : undefined }); void anotar('seguridad', si ? 'Arrancó oficialmente' : 'Volvió a modo ensayo'); }} sub={n.oficial ? `Oficial desde el ${new Date(n.oficial).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}` : 'En ensayo, prenzao.com muestra la carta pero no recibe pedidos'}>Ya vendemos de verdad</Interruptor>
          <p className="apunte" style={{ marginTop: '1.5rem' }}>Versión {__VERSION__}</p></div>
      </div></Pantalla>
    );
    case 'salud': return <Pantalla {...p} titulo="Salud"><Salud /></Pantalla>;
    default: return <Pantalla {...p} titulo="Negocio" volver={puestos} volverT="Puestos" ayuda="negocio"><Tablero ir={(v) => ir({ v })} /></Pantalla>;
  }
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
  const semana = useJornadas(moverDia(dia, -6));
  return (
    <Pantalla {...p} titulo="El equipo" pie={<Boton g onClick={() => setEd(personaNueva(l.length))}>Agregar persona</Boton>}>
      <div className="gente">{l.map((x) => { const j = abiertaDe(js, x.id), h = semana.get(x.id); return <article key={x.id} className={j ? 'aqui' : ''}><button type="button" className="crece" onClick={() => setEd(x)}><b>{x.name}</b><span>{j ? `En turno desde las ${hora(j.inicio)}` : ROL[rolDe(x)]}</span><small>{[h ? `${enHoras(h)} en 7 días` : 'Sin horas esta semana', x.dailyRate ? `${dinero(x.dailyRate)} al día` : '', x.pinHash || PRACTICA ? '' : 'Le falta crear su PIN'].filter(Boolean).join('. ')}</small></button><Boton tono="suave" onClick={() => setPago({ p: x })}>Pagarle</Boton></article>; })}</div>
      <EditarPersona p={ed} cerrar={() => setEd(null)} />
      <PagarPersona abierta={!!pago} persona={pago?.p} cerrar={() => setPago(null)} />
    </Pantalla>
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
