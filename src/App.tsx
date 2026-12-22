import { useEffect, useRef, useState } from 'react';
import { App as Cap } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Logo } from './marca/Logo';
import { ajustar, PRACTICA, sinDisco, useAjustes, useSede, useYo } from './nucleo/datos';
import { primerNombre } from './nucleo/formato';
import { usePedidos } from './nucleo/hooks';
import { isNative, prepararAvisos } from './nucleo/plataforma';
import { ajustarSonido, despertarAudio } from './nucleo/sonido';
import { useSincro } from './nucleo/sync/estado';
import type { Puesto } from './nucleo/tipos';
import { DondeEsta, Inicio } from './pantallas/Inicio';
import { Quien } from './pantallas/Quien';
import { Turnos } from './pantallas/Turnos';
import { Caja } from './puestos/Caja';
import { Cocina } from './puestos/Cocina';
import { Domicilios } from './puestos/Domicilios';
import { Negocio } from './puestos/Negocio';
import { alLogo, Avisos, Capa, Capas, Enlace, irAtras, type Tono } from './ui/kit';
import { Vigia } from './ui/vigia';

export default function App() {
  const a = useAjustes();
  useEffect(() => { document.documentElement.dataset.letra = String(a.letra); }, [a.letra]);
  useEffect(() => ajustarSonido(a.soundOn, a.fuerte), [a.soundOn, a.fuerte]);
  useEffect(() => { addEventListener('pointerdown', despertarAudio); if (isNative) void prepararAvisos(); return () => removeEventListener('pointerdown', despertarAudio); }, []);
  return <>{!a.onboarded ? <Inicio /> : !a.sede ? <DondeEsta /> : !a.personId ? <Quien /> : <Trabajo />}<Avisos /></>;
}

const TONO: Record<Puesto, Tono> = { caja: 'naranja', cocina: 'espresso', domicilios: 'dorado', negocio: 'ajo', turnos: 'naranja' };
const BARRA: Record<Tono, string> = { naranja: '#E65404', espresso: '#30261D', dorado: '#E1A526', ajo: '#EFDBB4' };

function Trabajo() {
  const a = useAjustes();
  const yo = useYo();
  const [puesto, setPuesto] = useState<Puesto | undefined>(a.puesto === 'negocio' ? undefined : a.puesto);
  const [gota, setGota] = useState<{ x: number; y: number; p: Puesto; abierta?: boolean } | null>(null);
  const [clave, setClave] = useState(false);
  const pr = useRef(puesto);
  pr.current = puesto;
  const salir = () => { setPuesto(undefined); void ajustar({ puesto: undefined }); };
  const poner = (p: Puesto) => { setPuesto(p); void ajustar({ puesto: p }); };
  const entrar = (p: Puesto, e: { clientX: number; clientY: number }) => {
    if (p === 'negocio' && !yo?.owner) return setClave(true);
    setGota({ x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2, p });
    setTimeout(() => { poner(p); setGota((g) => g && { ...g, abierta: true }); setTimeout(() => setGota(null), 220); }, 350);
  };
  alLogo(salir);
  useEffect(() => {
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
  return (
    <>
      {puesto === 'caja' ? <Caja puestos={salir} aDomicilios={() => poner('domicilios')} /> : puesto === 'cocina' ? <Cocina puestos={salir} /> : puesto === 'domicilios' ? <Domicilios puestos={salir} />
        : puesto === 'negocio' && yo?.owner ? <Negocio puestos={salir} /> : puesto === 'turnos' ? <Turnos salir={salir} /> : <Puestos entrar={entrar} />}
      {gota && <div className={`t-${TONO[gota.p]}`}>{gota.abierta ? <div className="telon" /> : <div className="gota" style={{ left: gota.x, top: gota.y }} />}</div>}
      {clave && <Quien hoja cerrar={() => setClave(false)} soloDuenos={() => { setClave(false); poner('negocio'); }} />}
      <Vigia puesto={puesto} />
    </>
  );
}

/** Entrada: cuatro puestos, cuatro apps. El equipo recuerda en cuál trabaja. */
function Puestos({ entrar }: { entrar: (p: Puesto, e: { clientX: number; clientY: number }) => void }) {
  const yo = useYo();
  const sede = useSede();
  const st = useSincro();
  const [quien, setQuien] = useState(false);
  const { cocina, listos, camino, porCobrar } = usePedidos();
  const mano = listos.filter((o) => o.channel !== 'domicilio').length;
  const dom = listos.length - mano;
  const cobrar = porCobrar.filter((o) => o.channel !== 'domicilio' || o.status === 'entregado').length;
  const caida = !PRACTICA && st.vinculado && st.rutas.length > 0 && !st.rutas.some((r) => r.ok);
  return (
    <div className="puestos">
      <header><Logo alto={104} /><h1>¿Dónde vas a trabajar?</h1><button type="button" className="soy" onClick={() => setQuien(true)}>{sede.nombre}<b>{primerNombre(yo?.name)}</b></button></header>
      {(sinDisco && !PRACTICA) && <div className="ojo" style={{ margin: '0 var(--lado)' }}>Este navegador no guarda datos. Instala la app.</div>}
      {caida && <div className="ojo" style={{ margin: '0 var(--lado)' }}>Sin internet. Puedes seguir trabajando: se pone al día solo.</div>}
      <Capas>
        <Capa tono="naranja" x={42} i="caja" nom="Caja" que={mano ? `${mano} por entregar` : cobrar ? `${cobrar} por cobrar` : 'Tomar pedidos'} onClick={(e) => entrar('caja', e)} />
        <Capa tono="espresso" x={58} i="cocina" nom="Cocina" que={cocina.length ? `${cocina.length} por hacer` : 'Todo salió'} onClick={(e) => entrar('cocina', e)} />
        <Capa tono="dorado" x={68} i="domicilios" nom="Domicilios" que={dom ? `${dom} por llevar` : camino.length ? `${camino.length} en camino` : 'Nada por llevar'} onClick={(e) => entrar('domicilios', e)} />
        <Capa tono="ajo" x={50} i="negocio" nom="Negocio" que="Ventas, carta y equipo" onClick={(e) => entrar('negocio', e)} />
      </Capas>
      <div className="pie-p"><Enlace onClick={(e) => entrar('turnos', e)}>Pantalla de turnos para clientes</Enlace>{PRACTICA && <span className="practica">Modo práctica</span>}</div>
      {quien && <Quien hoja cerrar={() => setQuien(false)} />}
    </div>
  );
}
