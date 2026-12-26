import { sinPagar } from './nucleo/cuentas';
import { reportar } from './nucleo/fallas';
import { daIgual } from './nucleo/calma';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { App as Cap } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Autorizaciones } from './acceso/Autorizar';
import { Entrar } from './acceso/Entrar';
import { noBloquear, useSesion } from './acceso/sesion';
import { arrancar, empezar, hechas, pendiente } from './ayuda/lecciones';
import { LECCIONES, type Leccion } from './ayuda/textos';
import { Logo } from './marca/Logo';
import { ajustar, olvidar, PRACTICA, puestosDe, sinDisco, useAjustes, useNegocio, useSede, useTabla, useYo, verNegocio } from './nucleo/datos';
import { dinero, primerNombre } from './nucleo/formato';
import { isNative, prepararAvisos } from './nucleo/plataforma';
import { ajustarSonido, despertarAudio } from './nucleo/sonido';
import type { Puesto } from './nucleo/tipos';
import { DondeEsta, Inicio } from './pantallas/Inicio';
import { Caja } from './puestos/Caja';
import { Cocina } from './puestos/Cocina';
import { Domicilios } from './puestos/Domicilios';
import { motor, useSincro, verSincro } from './nucleo/sync/estado';
import { avisar, alLogo, Avisos, Capa, Capas, Enlace, Hoja, irAtras, Renglon, type Tono } from './ui/kit';
import { BotonAyuda } from './ayuda/BotonAyuda';
import { EmpezarTurno, TerminarTurno } from './pantallas/Turno';
import { enHoras, minutosDe, useMiJornada } from './nucleo/jornada';
import { useAhora, usePedidos } from './nucleo/hooks';
import { turnoAbierto } from './nucleo/pedidos';
import { diaDe, hora } from './nucleo/formato';
import { Arriba, Esperan } from './ui/arriba';
import { ArteCaja, ArteCocina, ArteDomicilios, ArteNegocio } from './ui/arte';
import { alConfirmar, enAndroid, montarGuardia, vigilarPagos } from './nucleo/cobros';
import { Lista, SiFalla, useFaltan } from './pantallas/Lista';
import { Conectar } from './ui/conectar';
import { VigiaInsumos } from './ui/vigiaInv';
import { Vigia } from './ui/vigia';
import { alIr } from './ui/nav';
import { PRUEBAS } from './nucleo/ambiente';

// lo que no hace falta para vender se carga después: el primer arranque pesa menos
const Negocio = lazy(() => import('./puestos/Negocio').then((m) => ({ default: m.Negocio })));
const Turnos = lazy(() => import('./pantallas/Turnos').then((m) => ({ default: m.Turnos })));
const Guia = lazy(() => import('./ayuda/Guia').then((m) => ({ default: m.Guia })));

export default function App() {
  const a = useAjustes();
  const dentro = useSesion();
  useEffect(() => {
    if (!dentro) mirando = false;
  }, [dentro]);
  useEffect(() => {
    document.documentElement.dataset.letra = String(a.letra);
  }, [a.letra]);
  useEffect(() => {
    document.documentElement.classList.toggle('liviano', !!a.liviano);
  }, [a.liviano]);
  useEffect(() => ajustarSonido(a.soundOn, a.fuerte), [a.soundOn, a.fuerte]);
  useEffect(() => {
    addEventListener('pointerdown', despertarAudio);
    if (isNative) void prepararAvisos();
    return () => removeEventListener('pointerdown', despertarAudio);
  }, []);
  const hs = useNegocio()
    .sedes.map((s) => `${s.web}${s.abre}${s.cierra}`)
    .join();
  const vinc = useSincro().vinculado;
  // una copia al día, cuando el equipo está quieto
  useEffect(() => {
    const c = () => {
      void import('./nucleo/copias').then((m) => m.hacerCopia()).catch((e) => reportar(e, 'copia'));
      if (verSincro().nivel !== 1) void olvidar().catch((e) => reportar(e, 'olvidar'));
    };
    const t = setTimeout(c, 90_000),
      i = setInterval(c, 3600_000);
    return () => {
      clearTimeout(t);
      clearInterval(i);
    };
  }, []);
  useEffect(() => {
    alConfirmar((t) => avisar(t));
    return vigilarPagos();
  }, []);
  // con la app cerrada, este teléfono sigue pendiente de prenzao.com
  useEffect(() => {
    if (enAndroid && a.onboarded)
      void motor().then((m) => {
        const t = m.timbre();
        return montarGuardia(!!t && a.guardia !== false, t?.url, t?.clave);
      });
  }, [vinc, a.onboarded, a.guardia, hs]);
  return (
    <div className="marco">
      <Ensayo />
      <div className="marco-c">
        {!a.onboarded ? (
          <Inicio />
        ) : !a.sede ? (
          <DondeEsta />
        ) : !dentro || !a.personId ? (
          <div className="todo">
            <Esperan />
            <div className="cuerpo">
              <Entrar />
            </div>
          </div>
        ) : (
          <Jornada />
        )}
      </div>
      <Autorizaciones />
      <Avisos />
      {PRACTICA && (
        <Suspense>
          <Guia />
        </Suspense>
      )}
    </div>
  );
}

/** Siempre se sabe si lo que se hace cuenta de verdad. Cuando el negocio arranca oficialmente, la franja se va. */
function Ensayo() {
  const n = useNegocio(),
    a = useAjustes();
  if (PRACTICA || (!PRUEBAS && (n.oficial || !a.onboarded))) return null;
  return (
    <div className={`ensayo ${PRUEBAS ? 'pru' : ''}`} role="status">
      <b>{PRUEBAS ? 'App de pruebas' : 'Ensayo'}</b>
      <span>{PRUEBAS ? 'Nada de aquí llega al negocio' : 'Todavía no vendemos de verdad'}</span>
    </div>
  );
}
const TONO: Record<Puesto, Tono> = { caja: 'naranja', cocina: 'espresso', domicilios: 'dorado', negocio: 'ajo', turnos: 'naranja' };
const BARRA: Record<Tono, string> = { naranja: '#E65404', espresso: '#241b13', dorado: '#E1A526', ajo: '#EFDBB4', verde: '#006939' };

/** Primero el turno, después el trabajo. */
let mirando = false; // «solo vengo a mirar»: vale hasta cerrar sesión
function Jornada() {
  const j = useMiJornada();
  const [paso, setPaso] = useState(
    () => PRACTICA || mirando || (!!j && diaDe(j.inicio, verNegocio().dayCutoffHour) === diaDe(Date.now(), verNegocio().dayCutoffHour)),
  );
  if (!paso)
    return (
      <div className="todo">
        <Arriba />
        <div className="cuerpo">
          <EmpezarTurno
            listo={() => setPaso(true)}
            mirar={() => {
              mirando = true;
              setPaso(true);
            }}
          />
        </div>
      </div>
    );
  return (
    <Trabajo
      empezar={() => {
        mirando = false;
        setPaso(false);
      }}
    />
  );
}

const LEC: Record<string, Puesto> = { caja: 'caja', plata: 'caja', cocina: 'cocina', domicilios: 'domicilios' };
function Trabajo({ empezar }: { empezar: () => void }) {
  const [plata, setPlata] = useState(false);
  const a = useAjustes();
  const yo = useYo();
  const mios = puestosDe(yo);
  const [leccion] = useState(() => (PRACTICA ? pendiente() : null));
  const [puesto, setPuesto] = useState<Puesto | undefined>(() =>
    leccion
      ? LEC[leccion]
      : a.puesto === 'negocio'
        ? undefined
        : a.puesto && (mios.includes(a.puesto) || a.puesto === 'turnos')
          ? a.puesto
          : mios.length === 1
            ? mios[0]
            : undefined,
  );
  const [gota, setGota] = useState<{ x: number; y: number; p: Puesto; abierta?: boolean } | null>(null);
  const [otro, setOtro] = useState(false);
  const [vez, setVez] = useState(0);
  const pr = useRef(puesto);
  pr.current = puesto;
  const salir = () => {
    setPlata(false);
    setPuesto(undefined);
    void ajustar({ puesto: undefined });
  };
  const poner = (p: Puesto) => {
    setPuesto(p);
    void ajustar({ puesto: p });
  };
  const entrar = (p: Puesto, e: { clientX: number; clientY: number }) => {
    if (a.liviano) return poner(p);
    setGota({ x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2, p });
    setTimeout(() => {
      poner(p);
      setGota((g) => g && { ...g, abierta: true });
      setTimeout(() => setGota(null), 180);
    }, 240);
  };
  alLogo(salir);
  // desde el ayudante o un aviso se llega directo; la pantalla se abre de nuevo aunque ya se esté en ese puesto
  alIr((d) => {
    if (!mios.includes(d.p)) return;
    setPlata(d.v === 'plata');
    setVez((x) => x + 1);
    poner(d.p);
  });
  useEffect(() => {
    if (leccion) setTimeout(arrancar, 500);
  }, []);
  useEffect(() => {
    noBloquear(puesto === 'cocina' || puesto === 'turnos');
    document.body.dataset.puesto = puesto ?? '';
    const t = puesto ? TONO[puesto] : null;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t ? BARRA[t] : '#fbeed1');
    if (isNative) StatusBar.setStyle({ style: t === 'espresso' || t === 'naranja' ? Style.Dark : Style.Light }).catch(daIgual);
  }, [puesto]);
  // Atrás: un paso a la vez, luego los puestos, y nunca saca de la app por accidente
  useEffect(() => {
    const atras = () => {
      if (irAtras()) return true;
      if (pr.current) {
        salir();
        return true;
      }
      return false;
    };
    if (isNative) {
      const h = Cap.addListener('backButton', () => {
        if (!atras()) void Cap.minimizeApp();
      });
      const g = LocalNotifications.addListener('localNotificationActionPerformed', () => poner(pr.current ?? 'caja'));
      return () => {
        void h.then((x) => x.remove());
        void g.then((x) => x.remove());
      };
    }
    const pop = () => {
      atras();
      history.pushState({ pz: 1 }, '');
    };
    history.pushState({ pz: 1 }, '');
    addEventListener('popstate', pop);
    return () => removeEventListener('popstate', pop);
  }, []);
  if (otro) return <Entrar cambiando cerrar={() => setOtro(false)} />;
  return (
    <div className="todo">
      {puesto !== 'turnos' && <Arriba cocina={puesto === 'cocina'} />}
      <div className="cuerpo">
        {puesto === 'caja' ? (
          <Caja key={vez} aLaPlata={plata} puestos={salir} aDomicilios={() => poner('domicilios')} />
        ) : puesto === 'cocina' ? (
          <Cocina key={vez} puestos={salir} />
        ) : puesto === 'domicilios' ? (
          <Domicilios key={vez} puestos={salir} />
        ) : puesto === 'negocio' && mios.includes('negocio') ? (
          <Suspense>
            <Negocio key={vez} puestos={salir} />
          </Suspense>
        ) : puesto === 'turnos' ? (
          <Suspense>
            <Turnos salir={salir} />
          </Suspense>
        ) : (
          <Puestos
            mios={mios}
            entrar={entrar}
            otro={() => setOtro(true)}
            empezar={empezar}
            aCaja={(p) => {
              setPlata(!!p);
              poner('caja');
            }}
          />
        )}
      </div>
      {gota && (
        <div className={`t-${TONO[gota.p]}`}>
          {gota.abierta ? <div className="telon" /> : <div className="gota" style={{ left: gota.x, top: gota.y }} />}
        </div>
      )}
      <Vigia puesto={puesto} />
      {!PRACTICA && <VigiaInsumos />}
    </div>
  );
}

/** Entrada: cada quien ve solo los puestos donde trabaja. El equipo recuerda en cuál. */
function Puestos({
  mios,
  entrar,
  otro,
  empezar: aEmpezar,
  aCaja,
}: {
  mios: Puesto[];
  otro: () => void;
  empezar: () => void;
  aCaja: (plata?: boolean) => void;
  entrar: (p: Puesto, e: { clientX: number; clientY: number }) => void;
}) {
  const yo = useYo();
  const sede = useSede();
  const n = useNegocio();
  const ahora = useAhora();
  const j = useMiJornada();
  const turno = turnoAbierto(useTabla('turnos'), sede.id);
  const [terminar, setTerminar] = useState(false);
  const [donde, setDonde] = useState(false);
  const [revisa, setRevisa] = useState(false);
  const [falla, setFalla] = useState(false);
  const falta = useFaltan();
  const hoyOs = useTabla('orders').filter(
    (o) => o.dayKey === diaDe(ahora, n.dayCutoffHour) && !o.deleted && o.status !== 'cancelado' && o.status !== 'nuevo',
  );
  const [aprender, setAprender] = useState(false);
  const mias = (Object.keys(LECCIONES) as Leccion[]).filter((k) => mios.includes(LEC[k]));
  const { cocina, listos, camino, porCobrar } = usePedidos();
  const mano = listos.filter((o) => o.channel !== 'domicilio').length;
  const dom = listos.length - mano;
  const cobrar = porCobrar.filter((o) => o.channel !== 'domicilio' || o.status === 'entregado' || sinPagar(o)).length;
  // lo primero que hay que hacer ahora, en una frase y con su botón
  const vieja = turno && diaDe(turno.openedAt, n.dayCutoffHour) !== diaDe(ahora, n.dayCutoffHour);
  const cajero = mios.includes('caja');
  const sigue: { t: string; b: string; fn: (e: React.MouseEvent) => void } | null = PRACTICA
    ? null
    : !j
      ? { t: 'Estás mirando, sin turno', b: 'Empezar turno', fn: aEmpezar }
      : cajero && vieja
        ? { t: 'La caja de otro día sigue abierta', b: 'Cerrarla', fn: () => aCaja(true) }
        : cajero && !turno
          ? { t: 'La caja está sin abrir', b: 'Abrirla', fn: () => aCaja(true) }
          : cajero && mano
            ? { t: `${mano} ${mano === 1 ? 'pedido listo' : 'pedidos listos'} por entregar`, b: 'Entregar', fn: (e) => entrar('caja', e) }
            : mios.includes('domicilios') && dom
              ? { t: `${dom} ${dom === 1 ? 'domicilio listo' : 'domicilios listos'} para llevar`, b: 'Llevar', fn: (e) => entrar('domicilios', e) }
              : mios.includes('cocina') && cocina.length
                ? { t: `${cocina.length} ${cocina.length === 1 ? 'pedido' : 'pedidos'} en cocina`, b: 'Ver', fn: (e) => entrar('cocina', e) }
                : null;
  const vendido = hoyOs.reduce((a, o) => a + o.total, 0);
  const T: { p: Puesto; arte: React.ReactNode; nom: string; que: string; hay?: boolean }[] = [
    {
      p: 'caja',
      arte: <ArteCaja o={hoyOs.filter((o) => o.sede === sede.id).sort((x, y) => y.createdAt - x.createdAt)[0]} />,
      nom: 'Caja',
      que: mano ? `${mano} por entregar` : cobrar ? `${cobrar} por cobrar` : 'Tomar pedidos',
      hay: !!(mano || cobrar),
    },
    {
      p: 'cocina',
      arte: <ArteCocina n={cocina.length} />,
      nom: 'Cocina',
      que: cocina.length ? `${cocina.length} por hacer` : 'Al día',
      hay: !!cocina.length,
    },
    {
      p: 'domicilios',
      arte: <ArteDomicilios n={dom + camino.length} />,
      nom: 'Domicilios',
      que: dom ? `${dom} por llevar` : camino.length ? `${camino.length} en camino` : 'Sin pedidos',
      hay: !!(dom || camino.length),
    },
    { p: 'negocio', arte: <ArteNegocio os={hoyOs} />, nom: 'Negocio', que: vendido ? `Hoy ${dinero(vendido)}` : 'Ventas y equipo', hay: !!vendido },
  ];
  return (
    <main className="puestos">
      <header>
        <Logo alto={56} />
        <div className="soy">
          <button type="button" onClick={() => setDonde(true)}>
            {sede.nombre}
          </button>
          <button type="button" onClick={otro}>
            <b>{primerNombre(yo?.name)}</b>
          </button>
        </div>
      </header>
      <h1>¿Dónde trabajas hoy?</h1>
      <BotonAyuda tema="puestos" texto="Pregúntale a la app" />
      {mios.includes('negocio') && !PRACTICA && falta > 0 && (
        <button type="button" className="sigue rev" onClick={() => setRevisa(true)}>
          <span>
            Antes de abrir<small>{falta === 1 ? 'Falta 1 cosa' : `Faltan ${falta} cosas`} por dejar lista</small>
          </span>
          <b className="pr">{falta}</b>
        </button>
      )}
      {sinDisco && !PRACTICA && (
        <div className="ojo" style={{ margin: 0 }}>
          Este navegador no guarda datos. Instala la app.
        </div>
      )}
      {/* siempre ocupa su puesto: si apareciera de golpe, correría los puestos debajo del dedo */}
      {!PRACTICA && (
        <div className={`sigue ahora ${sigue ? '' : 'nada'}`}>
          <span>
            <small>Ahora</small>
            {sigue?.t ?? 'Todo al día'}
          </span>
          {sigue && (
            <button type="button" className="btn b-espresso" onClick={sigue.fn}>
              <span>{sigue.b}</span>
            </button>
          )}
        </div>
      )}
      <Capas>
        {T.filter((t) => mios.includes(t.p)).map((t) => (
          <Capa key={t.p} tono={TONO[t.p]} nom={t.nom} que={t.que} hay={t.hay} foto={t.arte} onClick={(e) => entrar(t.p, e)} />
        ))}
      </Capas>
      {mios.includes('negocio') && <Conectar />}
      <div className="pie-p">
        {j && !PRACTICA && (
          <Enlace onClick={() => setTerminar(true)}>
            Terminar turno{' '}
            <small>
              {enHoras(minutosDe(j, ahora))}, desde las {hora(j.inicio)}
            </small>
          </Enlace>
        )}
        <Enlace onClick={() => setAprender(true)}>Aprender a usarla</Enlace>
        <Enlace onClick={(e) => entrar('turnos', e)}>Pantalla del cliente</Enlace>
        {!PRACTICA && mios.includes('negocio') && !falta && <Enlace onClick={() => setRevisa(true)}>Antes de abrir</Enlace>}
        {!PRACTICA && <Enlace onClick={() => setFalla(true)}>Si algo falla</Enlace>}
        {PRACTICA && <span className="practica">Práctica</span>}
      </div>
      <TerminarTurno abierta={terminar} cerrar={() => setTerminar(false)} aCaja={() => aCaja(true)} />
      <Hoja
        abierta={aprender}
        cerrar={() => setAprender(false)}
        titulo="Aprender a usarla"
        sub="Con pedidos inventados. La app te señala qué tocar y no puedes dañar nada."
      >
        {mias.map((k) => (
          <Renglon
            key={k}
            t={LECCIONES[k].nombre}
            sub={hechas().includes(k) ? 'Ya la hiciste. Puedes repetirla' : LECCIONES[k].que}
            onClick={() => empezar(k)}
          />
        ))}
      </Hoja>
      <Lista
        abierta={revisa}
        cerrar={() => setRevisa(false)}
        negocio={(e) => {
          setRevisa(false);
          entrar('negocio', e);
        }}
      />
      <SiFalla abierta={falla} cerrar={() => setFalla(false)} />
      <Hoja abierta={donde} cerrar={() => setDonde(false)} titulo="¿En qué sede estás?" sub="Los pedidos y la caja de cada sede van aparte.">
        {n.sedes.map((s) => (
          <Renglon
            key={s.id}
            t={s.nombre}
            sub={s.id === sede.id ? 'Aquí está este equipo' : undefined}
            onClick={() => {
              void ajustar({ sede: s.id });
              setDonde(false);
            }}
          />
        ))}
      </Hoja>
    </main>
  );
}
