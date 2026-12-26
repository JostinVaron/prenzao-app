import { useEffect, useState } from 'react';
import { agotadoEn, CATEGORIAS, precioEn } from '../nucleo/carta';
import { anotar, guardarNegocio, PRACTICA, rolDe, useCarta, useNegocio, usePersonas, useSede, useTabla } from '../nucleo/datos';
import { dinero, hora, moverDia, plural } from '../nucleo/formato';
import { useHoy } from '../nucleo/hooks';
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
import { Boton, Fichas, Interruptor, Pantalla, Renglon, useRuta } from '../ui/kit';
import { alternarAgotado } from './Cocina';
import { Legal, Pagina, Revisar } from './Pagina';
import { EditarPlato, platoNuevo } from './Plato';
import { Inventario } from './Inventario';
import { destino } from '../ui/nav';
import { conMando } from '../ui/mando';
import { abiertaDe, enHoras, useJornadas } from '../nucleo/jornada';

type V =
  | 'inicio'
  | 'ventas'
  | 'carta'
  | 'cat'
  | 'equipo'
  | 'ajustes'
  | 'este'
  | 'equipos'
  | 'sedes'
  | 'tiempos'
  | 'cuentas'
  | 'datos'
  | 'registro'
  | 'seguridad'
  | 'pagina'
  | 'revisar'
  | 'salud'
  | 'inventario'
  | 'legal';

/** Para quien ve la plata. Primero la cifra que importa; lo demás, a un toque. */
export function Negocio({ puestos }: { puestos: () => void }) {
  const { r, dir, ir, irA, volver } = useRuta<{ v: V; id?: string }>({ v: 'inicio' });
  useEffect(() => {
    const d = destino('negocio');
    if (d?.v) irA({ v: d.v as V, id: d.id });
  }, []);
  const n = useNegocio();
  const carta = useCarta();
  const st = useSincro();
  const sede = useSede();
  const p = { tono: 'ajo' as const, dir, nombre: r.v + (r.id ?? ''), volver, ayuda: 'negocio' as const };
  switch (r.v) {
    case 'ventas':
      return (
        <Pantalla {...p} titulo="Ventas">
          <Ventas />
        </Pantalla>
      );
    case 'carta':
      return (
        <Pantalla {...p} titulo="La carta">
          <div className="torre">
            <Pan />
            {CATEGORIAS.map((c, i) => {
              const l = carta.filter((x) => x.category === c.id),
                f = l.filter((x) => x.active && !precioEn(x, sede.id)).length;
              return (
                <button type="button" key={c.id} className={`piso p-${i % 4}`} onClick={() => ir({ v: 'cat', id: c.id })}>
                  <b>{c.nombre}</b>
                  <span>
                    {plural(l.length, 'plato', 'platos')}
                    {f > 0 && <em>{f} sin precio</em>}
                  </span>
                  <Foto id={l[0]?.foto} />
                </button>
              );
            })}
            <Pan aba />
          </div>
        </Pantalla>
      );
    case 'cat':
      return (
        <Pantalla {...p} titulo={CATEGORIAS.find((c) => c.id === r.id)?.nombre} volverT="Carta">
          <Productos cat={r.id!} />
        </Pantalla>
      );
    case 'equipo':
      return <Equipo p={p} />;
    case 'este':
      return (
        <Pantalla {...p} titulo="Este equipo">
          <EsteEquipo />
        </Pantalla>
      );
    case 'equipos':
      return (
        <Pantalla {...p} titulo="Equipos conectados">
          <Equipos />
        </Pantalla>
      );
    case 'sedes':
      return (
        <Pantalla {...p} titulo="Sedes">
          <Sedes />
        </Pantalla>
      );
    case 'tiempos':
      return (
        <Pantalla {...p} titulo="Tiempos">
          <Tiempos />
        </Pantalla>
      );
    case 'cuentas':
      return (
        <Pantalla {...p} titulo="Cuentas para recibir">
          <Cuentas />
        </Pantalla>
      );
    case 'pagina':
      return (
        <Pantalla {...p} titulo="prenzao.com">
          <PaginaWeb ir={(v) => ir({ v })} />
        </Pantalla>
      );
    case 'revisar':
      return (
        <Pantalla {...p} titulo="¿Qué lleva?">
          <Revisar volver={volver} />
        </Pantalla>
      );
    case 'registro':
      return (
        <Pantalla {...p} titulo="Registro">
          <Huella />
        </Pantalla>
      );
    case 'seguridad':
      return (
        <Pantalla {...p} titulo="Seguridad">
          <Seguridad />
        </Pantalla>
      );
    case 'datos':
      return (
        <Pantalla {...p} titulo="Copias y archivos">
          <Datos />
        </Pantalla>
      );
    case 'ajustes':
      return (
        <Pantalla {...p} titulo="Ajustes">
          <div className="dos">
            <div>
              <h2 className="sub">Este celular</h2>
              <Renglon t="Letra y sonido" sub="Tamaño, timbre y dónde está" onClick={() => ir({ v: 'este' })} />
              <Renglon t="Seguridad" sub="Bloqueo, huella y tu PIN" onClick={() => ir({ v: 'seguridad' })} />
              <h2 className="sub">Los demás</h2>
              <Renglon
                t="Equipos conectados"
                sub={st.pendientes ? `${st.pendientes} cambios por enviar` : 'Agregar otro o sacar uno perdido'}
                onClick={() => ir({ v: 'equipos' })}
              />
              <Renglon t="Copias y archivos" sub="Respaldo, Excel y práctica" onClick={() => ir({ v: 'datos' })} />
            </div>
            <div>
              <h2 className="sub">El negocio</h2>
              <Renglon
                t="Sedes"
                sub={`Horario, domicilios y pagos de ${n.sedes.map((s) => s.nombre).join(' y ')}`}
                onClick={() => {
                  if (conMando()) ir({ v: 'sedes' });
                }}
              />
              <Renglon
                t="Cuentas para recibir"
                sub={n.transferAccounts.join(', ')}
                onClick={() => {
                  if (conMando()) ir({ v: 'cuentas' });
                }}
              />
              <Renglon
                t="Tiempos"
                sub={`Un pedido debe salir en ${n.prepTargetMin} min`}
                onClick={() => {
                  if (conMando()) ir({ v: 'tiempos' });
                }}
              />
              <Interruptor
                on={!!n.oficial}
                poner={async (si) => {
                  if (
                    !conMando() ||
                    !(await pedirPermiso(
                      si
                        ? 'Arrancar oficialmente: prenzao.com empieza a recibir pedidos y pagos'
                        : 'Volver a modo ensayo: prenzao.com deja de recibir pedidos',
                    ))
                  )
                    return;
                  void guardarNegocio({ oficial: si ? Date.now() : undefined });
                  void anotar('seguridad', si ? 'Arrancó oficialmente' : 'Volvió a modo ensayo');
                }}
                sub={
                  n.oficial
                    ? `Oficial desde el ${new Date(n.oficial).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}`
                    : 'En ensayo, prenzao.com muestra la carta pero no recibe pedidos'
                }
              >
                Ya vendemos de verdad
              </Interruptor>
              <p className="apunte" style={{ marginTop: '1.5rem' }}>
                Versión {__VERSION__}
              </p>
            </div>
          </div>
        </Pantalla>
      );
    case 'inventario':
      return (
        <Pantalla {...p} titulo="Inventario" ayuda="inventario">
          <Inventario dueno />
        </Pantalla>
      );
    case 'legal':
      return (
        <Pantalla {...p} titulo="Datos legales">
          <Legal volver={volver} />
        </Pantalla>
      );
    case 'salud':
      return (
        <Pantalla {...p} titulo="Salud">
          <Salud />
        </Pantalla>
      );
    default:
      return (
        <Pantalla {...p} titulo="Negocio" volver={puestos} volverT="Puestos" ayuda="negocio">
          <Tablero
            ir={(v) => {
              if (v !== 'pagina' || conMando()) ir({ v });
            }}
          />
        </Pantalla>
      );
  }
}

function PaginaWeb({ ir }: { ir: (v: 'revisar' | 'legal') => void }) {
  const [s, setS] = useState<Sede | null>(null);
  return (
    <>
      <Pagina ir={ir} editar={setS} />
      <EditarSede s={s} cerrar={() => setS(null)} />
    </>
  );
}

function Productos({ cat }: { cat: string }) {
  const n = useNegocio();
  const dia = useHoy();
  const carta = useCarta();
  const [s, setS] = useState(useSede().id);
  const [ed, setEd0] = useState<Producto | null>(null),
    setEd = (p: Producto | null) => {
      if (!p || conMando()) setEd0(p);
    };
  return (
    <>
      <Fichas valor={s} poner={setS} opciones={n.sedes.map((x) => ({ v: x.id, t: x.nombre }))} />
      <p className="apunte" style={{ marginTop: '1rem' }}>
        Toca un plato para cambiar precio, ingredientes o cómo se cuenta. Al guardar sale en prenzao.com.
      </p>
      {carta
        .filter((p) => p.category === cat)
        .map((p) => {
          const ag = agotadoEn(p, s, dia),
            pr = precioEn(p, s),
            oculto = !p.active || p.porSede?.[s]?.oculto;
          return (
            <Renglon
              key={p.id}
              foto={
                <span className="foto-m">
                  <Foto mini id={p.foto} />
                </span>
              }
              t={p.short}
              sub={oculto ? 'No se vende aquí' : pr ? `${dinero(pr)}${ag ? '. Se acabó hoy' : ''}` : 'Falta el precio'}
              onClick={() => setEd(p)}
            >
              {oculto || !pr ? (
                <Boton tono="naranja" onClick={() => setEd(p)}>
                  {pr ? 'Mostrar' : 'Poner precio'}
                </Boton>
              ) : (
                <Boton tono={ag ? 'dorado' : 'suave'} onClick={() => alternarAgotado(p, s, dia)}>
                  {ag ? 'Ya hay' : 'Se acabó'}
                </Boton>
              )}
            </Renglon>
          );
        })}
      <p style={{ marginTop: '1.5rem' }}>
        <Boton tono="espresso" onClick={() => setEd(platoNuevo(cat, 100 + carta.length))}>
          Agregar producto
        </Boton>
      </p>
      <EditarPlato p={ed} cerrar={() => setEd(null)} />
    </>
  );
}

function Equipo({ p }: { p: { tono: 'ajo'; dir: '' | 'ade' | 'atr'; nombre: string; volver: () => void } }) {
  const l = usePersonas();
  const [ed, setEd0] = useState<Persona | null>(null),
    setEd = (p: Persona | null) => {
      if (!p || conMando()) setEd0(p);
    };
  const [pago, setPago] = useState<{ p?: Persona } | null>(null);
  const dia = useHoy();
  const js = useTabla('jornadas');
  const semana = useJornadas(moverDia(dia, -6));
  return (
    <Pantalla
      {...p}
      titulo="El equipo"
      pie={
        <Boton g onClick={() => setEd(personaNueva(l.length))}>
          Agregar persona
        </Boton>
      }
    >
      <div className="gente">
        {l.map((x) => {
          const j = abiertaDe(js, x.id),
            h = semana.get(x.id);
          return (
            <article key={x.id} className={j ? 'aqui' : ''}>
              <button type="button" className="crece" onClick={() => setEd(x)}>
                <b>{x.name}</b>
                <span>{j ? `En turno desde las ${hora(j.inicio)}` : ROL[rolDe(x)]}</span>
                <small>
                  {[
                    h ? `${enHoras(h)} en 7 días` : 'Sin horas esta semana',
                    x.dailyRate ? `${dinero(x.dailyRate)} al día` : '',
                    x.pinHash || PRACTICA ? '' : 'Le falta crear su PIN',
                  ]
                    .filter(Boolean)
                    .join('. ')}
                </small>
              </button>
              <Boton tono="suave" onClick={() => setPago({ p: x })}>
                Pagarle
              </Boton>
            </article>
          );
        })}
      </div>
      <EditarPersona p={ed} cerrar={() => setEd(null)} />
      <PagarPersona abierta={!!pago} persona={pago?.p} cerrar={() => setPago(null)} />
    </Pantalla>
  );
}
