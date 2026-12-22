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
import { ajustar, PRACTICA, puestosDe, sinDisco, useAjustes, useNegocio, useSede, useYo } from './nucleo/datos';
import { primerNombre } from './nucleo/formato';
import { usePedidos } from './nucleo/hooks';
import { isNative, prepararAvisos } from './nucleo/plataforma';
import { ajustarSonido, despertarAudio } from './nucleo/sonido';
import { useSincro } from './nucleo/sync/estado';
import type { Puesto } from './nucleo/tipos';
import { DondeEsta, Inicio } from './pantallas/Inicio';
import { Caja } from './puestos/Caja';
import { Cocina } from './puestos/Cocina';
import { Domicilios } from './puestos/Domicilios';
import { alLogo, Avisos, Capa, Capas, Enlace, Hoja, irAtras, Renglon, type Tono } from './ui/kit';
import { BotonAyuda } from './ayuda/BotonAyuda';
import { Vigia } from './ui/vigia';

// lo que no hace falta para vender se carga después: el primer arranque pesa menos
const Negocio = lazy(() => import('./puestos/Negocio').then((m) => ({ default: m.Negocio })));
const Turnos = lazy(() => import('./pantallas/Turnos').then((m) => ({ default: m.Turnos })));
const Guia = lazy(() => import('./ayuda/Guia').then((m) => ({ default: m.Guia })));

export default function App() {
  const a = useAjustes();
  const dentro = useSesion();
  useEffect(() => { document.documentElement.dataset.letra = String(a.letra); }, [a.letra]);
  useEffect(() => { document.documentElement.classList.toggle('liviano', !!a.liviano); }, [a.liviano]);
  useEffect(() => ajustarSonido(a.soundOn, a.fuerte), [a.soundOn, a.fuerte]);
  useEffect(() => { addEventListener('pointerdown', despertarAudio); if (isNative) void prepararAvisos(); return () => removeEventListener('pointerdown', despertarAudio); }, []);
  return <>{!a.onboarded ? <Inicio /> : !a.sede ? <DondeEsta /> : !dentro || !a.personId ? <Entrar /> : <Trabajo />}<Autorizaciones /><Avisos />{PRACTICA && <Suspense><Guia /></Suspense>}</>;
}

const TONO: Record<Puesto, Tono> = { caja: 'naranja', cocina: 'espresso', domicilios: 'dorado', negocio: 'ajo', turnos: 'naranja' };
const BARRA: Record<Tono, string> = { naranja: '#E65404', espresso: '#30261D', dorado: '#E1A526', ajo: '#EFDBB4' };

const LEC: Record<string, Puesto> = { caja: 'caja', plata: 'caja', cocina: 'cocina', domicilios: 'domicilios' };
function Trabajo() {
  const a = useAjustes();
  const yo = useYo();
  const mios = puestosDe(yo);
  const [leccion] = useState(() => (PRACTICA ? pendiente() : null));
  const [puesto, setPuesto] = useState<Puesto | undefined>(() => (leccion ? LEC[leccion] : a.puesto === 'negocio' ? undefined : a.puesto && (mios.includes(a.puesto) || a.puesto === 'turnos') ? a.puesto : mios.length === 1 ? mios[0] : undefined));
  const [gota, setGota] = useState<{ x: number; y: number; p: Puesto; abierta?: boolean } | null>(null);
  const [otro, setOtro] = useState(false);
  const pr = useRef(puesto);
  pr.current = puesto;
  const salir = () => { setPuesto(undefined); void ajustar({ puesto: undefined }); };
  const poner = (p: Puesto) => { setPuesto(p); void ajustar({ puesto: p }); };
  const entrar = (p: Puesto, e: { clientX: number; clientY: number }) => {
    if (a.liviano) return poner(p);
    setGota({ x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2, p });
    setTimeout(() => { poner(p); setGota((g) => g && { ...g, abierta: true }); setTimeout(() => setGota(null), 180); }, 240);
  };
  alLogo(salir);
  useEffect(() => { if (leccion) setTimeout(arrancar, 500); }, []);
  useEffect(() => {
    noBloquear(puesto === 'cocina' || puesto === 'turnos');
    document.body.dataset.puesto = puesto ?? '';
    const t = puesto ? TONO[puesto] : null;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t ? BARRA[t] : '#F7F0E2');
    if (isNative) StatusBar.setStyle({ style: t === 'espresso' || t === 'naranja' ? Style.Dark : Style.Light }).catch(() => {});
  }, [puesto]);
  // Atrás: un paso a la vez, luego los puestos, y nunca saca de la app por accidente
  useEffect(() => {
    const atras = () => { if (irAtras()) return true; if (pr.current) { salir(); return true; } return false; };
    if (isNative) {
      const h = Cap.addListener('backButton', () => { if (!atras()) void Cap.minimizeApp(); });
      const g = LocalNotifications.addListener('localNotificationActionPerformed', () => poner(pr.current ?? 'caja'));
      return () => { void h.then((x) => x.remove()); void g.then((x) => x.remove()); };
    }
    const pop = () => { atras(); history.pushState({ pz: 1 }, ''); };
    history.pushState({ pz: 1 }, '');
    addEventListener('popstate', pop);
    return () => removeEventListener('popstate', pop);
  }, []);
  if (otro) return <Entrar cambiando cerrar={() => setOtro(false)} />;
  return (
    <>
      {puesto === 'caja' ? <Caja puestos={salir} aDomicilios={() => poner('domicilios')} /> : puesto === 'cocina' ? <Cocina puestos={salir} /> : puesto === 'domicilios' ? <Domicilios puestos={salir} />
        : puesto === 'negocio' && mios.includes('negocio') ? <Suspense><Negocio puestos={salir} /></Suspense> : puesto === 'turnos' ? <Suspense><Turnos salir={salir} /></Suspense> : <Puestos mios={mios} entrar={entrar} otro={() => setOtro(true)} />}
      {gota && <div className={`t-${TONO[gota.p]}`}>{gota.abierta ? <div className="telon" /> : <div className="gota" style={{ left: gota.x, top: gota.y }} />}</div>}
      <Vigia puesto={puesto} />
    </>
  );
}

/** Entrada: cada quien ve solo los puestos donde trabaja. El equipo recuerda en cuál. */
function Puestos({ mios, entrar, otro }: { mios: Puesto[]; otro: () => void; entrar: (p: Puesto, e: { clientX: number; clientY: number }) => void }) {
  const yo = useYo();
  const sede = useSede();
  const n = useNegocio();
  const st = useSincro();
  const [donde, setDonde] = useState(false);
  const [aprender, setAprender] = useState(false);
  const mias = (Object.keys(LECCIONES) as Leccion[]).filter((k) => mios.includes(LEC[k]));
  const { cocina, listos, camino, porCobrar } = usePedidos();
  const mano = listos.filter((o) => o.channel !== 'domicilio').length;
  const dom = listos.length - mano;
  const cobrar = porCobrar.filter((o) => o.channel !== 'domicilio' || o.status === 'entregado').length;
  const caida = !PRACTICA && st.vinculado && st.rutas.length > 0 && !st.rutas.some((r) => r.ok);
  const T: { p: Puesto; x: number; nom: string; que: string }[] = [
    { p: 'caja', x: 42, nom: 'Caja', que: mano ? `${mano} por entregar` : cobrar ? `${cobrar} por cobrar` : 'Tomar pedidos' },
    { p: 'cocina', x: 58, nom: 'Cocina', que: cocina.length ? `${cocina.length} por hacer` : 'Nada pendiente' },
    { p: 'domicilios', x: 68, nom: 'Domicilios', que: dom ? `${dom} por llevar` : camino.length ? `${camino.length} en camino` : 'Nada por llevar' },
    { p: 'negocio', x: 50, nom: 'Negocio', que: 'Ventas, carta y equipo' },
  ];
  return (
    <div className="puestos">
      <header><Logo alto={92} /><h1>¿Dónde vas a trabajar?</h1>
        <div className="soy"><button type="button" onClick={() => setDonde(true)}>{sede.nombre}</button><button type="button" onClick={otro}><b>{primerNombre(yo?.name)}</b></button></div><BotonAyuda tema="puestos" /></header>
      {(sinDisco && !PRACTICA) && <div className="ojo" style={{ margin: '0 var(--lado)' }}>Este navegador no guarda datos. Instala la app.</div>}
      {caida && <div className="ojo" style={{ margin: '0 var(--lado)' }}>Sin internet. Puedes seguir trabajando: se pone al día solo.</div>}
      <Capas>{T.filter((t) => mios.includes(t.p)).map((t) => <Capa key={t.p} tono={TONO[t.p]} x={t.x} i={t.p} nom={t.nom} que={t.que} onClick={(e) => entrar(t.p, e)} />)}</Capas>
      <div className="pie-p"><Enlace onClick={() => setAprender(true)}>Aprender a usarla</Enlace><Enlace onClick={(e) => entrar('turnos', e)}>Turnos</Enlace>{PRACTICA && <span className="practica">Práctica</span>}</div>
      <Hoja abierta={aprender} cerrar={() => setAprender(false)} titulo="Aprender a usarla" sub="Con pedidos inventados. La app te señala qué tocar y no puedes dañar nada.">{mias.map((k) => <Renglon key={k} t={LECCIONES[k].nombre} sub={hechas().includes(k) ? 'Ya la hiciste. Puedes repetirla' : LECCIONES[k].que} onClick={() => empezar(k)} />)}</Hoja>
      <Hoja abierta={donde} cerrar={() => setDonde(false)} titulo="¿En qué sede estás?" sub="Los pedidos y la caja de cada sede van aparte.">{n.sedes.map((s) => <Renglon key={s.id} t={s.nombre} sub={s.id === sede.id ? 'Aquí está este equipo' : undefined} onClick={() => { void ajustar({ sede: s.id }); setDonde(false); }} />)}</Hoja>
    </div>
  );
}
