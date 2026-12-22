import { useEffect, useRef, useState } from 'react';
import { App as Cap } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Icono } from './marca/Iconos';
import { Logo } from './marca/Logo';
import { PRACTICA, sinDisco, useAjustes, useSede, useYo } from './nucleo/datos';
import { usePedidos } from './nucleo/hooks';
import { alCompartir, isNative, leerPortapapeles, prepararAvisos, toque } from './nucleo/plataforma';
import { despertarAudio, sfx, sonidoActivo } from './nucleo/sonido';
import { useSincro } from './nucleo/sync/estado';
import type { Vista } from './nucleo/tipos';
import { Caja } from './pantallas/Caja';
import { Cocina } from './pantallas/Cocina';
import { Entregar } from './pantallas/Entregar';
import { DondeEsta, Inicio } from './pantallas/Inicio';
import { Negocio } from './pantallas/Negocio';
import { Quien } from './pantallas/Quien';
import { Turnos } from './pantallas/Turnos';
import { Vender } from './pantallas/Vender';
import { Avisos, BotonIcono, Cara, irAtras, Precio } from './ui/kit';
import { Prensa } from './ui/prensa';
import { Anunciador, Recordar } from './ui/recordar';
import { PedidoWhatsApp } from './ui/whatsapp';

export default function App() {
  const a = useAjustes();
  useEffect(() => { document.documentElement.dataset.letra = String(a.letra); }, [a.letra]);
  useEffect(() => sonidoActivo(a.soundOn), [a.soundOn]);
  useEffect(() => { addEventListener('pointerdown', despertarAudio, { once: true }); if (isNative) void prepararAvisos(); }, []);
  return <>{!a.onboarded ? <Inicio /> : !a.sede ? <DondeEsta /> : !a.personId ? <Quien /> : <Trabajo />}<Avisos /></>;
}

const NAV: { v: Vista; t: string }[] = [{ v: 'vender', t: 'Vender' }, { v: 'cocina', t: 'Cocina' }, { v: 'entregar', t: 'Entregar' }, { v: 'caja', t: 'Caja' }, { v: 'negocio', t: 'Negocio' }];

function Trabajo() {
  const a = useAjustes();
  const yo = useYo();
  const sede = useSede();
  const st = useSincro();
  const { cocina, listos, camino, porCobrar } = usePedidos();
  const [vista, setVista] = useState<Vista>(a.vista);
  const [quien, setQuien] = useState(false);
  const [wa, setWa] = useState<string | null>(null);
  const vr = useRef(vista);
  vr.current = vista;
  const ir = (v: Vista) => { if (v !== vr.current) { toque.tap(); sfx.tick(); } setVista(v); };
  useEffect(() => { if (vista === 'negocio' && !yo?.owner) setVista('vender'); }, [yo?.owner, vista]);
  useEffect(() => {
    const oscuro = vista === 'cocina';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', oscuro ? '#30261D' : vista === 'turnos' ? '#E65404' : '#F7F0E2');
    if (isNative) StatusBar.setStyle({ style: oscuro || vista === 'turnos' ? Style.Dark : Style.Light }).catch(() => {});
  }, [vista]);
  useEffect(() => alCompartir((t) => { setVista('vender'); setWa(t); }), []);
  // Atrás: cierra lo que esté abierto, vuelve a Vender, y nunca saca de la app por accidente
  useEffect(() => {
    const atras = () => { if (irAtras()) return true; if (vr.current !== 'vender') { setVista('vender'); return true; } return false; };
    if (isNative) {
      const h = Cap.addListener('backButton', () => { if (!atras()) void Cap.minimizeApp(); });
      const g = LocalNotifications.addListener('localNotificationActionPerformed', (n) => setVista((n.notification.title ?? '').includes('cobrar') ? 'caja' : 'entregar'));
      return () => { void h.then((x) => x.remove()); void g.then((x) => x.remove()); };
    }
    const pop = () => { atras(); history.pushState({ pz: 1 }, ''); };
    history.pushState({ pz: 1 }, '');
    addEventListener('popstate', pop);
    return () => removeEventListener('popstate', pop);
  }, []);
  const pegar = async () => setWa((await leerPortapapeles()) ?? '');
  const globos: Partial<Record<Vista, number>> = { cocina: cocina.length, entregar: listos.length + camino.length, caja: porCobrar.filter((o) => o.channel !== 'domicilio').length };
  const caida = st.vinculado && st.rutas.length > 0 && !st.rutas.some((r) => r.ok);
  const aviso = sinDisco && !PRACTICA ? 'Este navegador no guarda datos' : caida ? 'Sin conexión' : '';
  if (vista === 'turnos') return <Turnos salir={() => setVista('entregar')} />;
  return (
    <div className={`app ${vista === 'cocina' ? 'oscura' : ''}`}>
      <header className="cab">
        <button type="button" className="sede crece" onClick={() => setQuien(true)}><Icono n={sede.id === 'trailer' ? 'trailer' : 'local'} t={30} />{sede.nombre}</button>
        {aviso && <span className="sincro"><Icono n="sinsenal" t={18} />{aviso}</span>}
        {vista === 'vender' && <BotonIcono n="chat" etiqueta="Pegar pedido de WhatsApp" className="wa" onClick={() => void pegar()} />}
        <button type="button" onClick={() => setQuien(true)} aria-label={`${yo?.name ?? 'Elegir persona'}. Cambiar`}><Cara p={yo} /></button>
      </header>
      {vista === 'cocina' ? <Cocina /> : (
        <main className="cuerpo" key={vista}>
          {PRACTICA && <div className="practica">Modo práctica: nada de esto es de verdad</div>}
          {(vista === 'entregar' || vista === 'caja') && <Recordar />}
          {vista === 'vender' && <Vender pegar={() => void pegar()} />}
          {vista === 'entregar' && <Entregar irA={ir} />}
          {vista === 'caja' && <Caja irAVender={() => ir('vender')} />}
          {vista === 'negocio' && yo?.owner && <Negocio />}
        </main>
      )}
      <nav className="nav" aria-label="Pantallas">
        <div className="marca"><Logo alto={52} /></div>
        {NAV.filter((n) => n.v !== 'negocio' || yo?.owner).map((n) => <button type="button" key={n.v} aria-current={vista === n.v ? 'page' : undefined} onClick={() => ir(n.v)}><Icono n={n.v} t={28} /><span>{n.t}</span>{!!globos[n.v] && vista !== n.v && <b className="globo">{globos[n.v]}</b>}</button>)}
        <div className="pie">{aviso && <span title={aviso} style={{ color: 'var(--dorado)' }}><Icono n="sinsenal" t={24} /></span>}<button type="button" onClick={() => setQuien(true)} aria-label={`${yo?.name ?? ''} en ${sede.nombre}. Cambiar`}><Cara p={yo} t={42} /><span>{sede.nombre}</span></button></div>
      </nav>
      {quien && <Quien hoja cerrar={() => setQuien(false)} />}
      <PedidoWhatsApp texto={wa} cerrar={() => setWa(null)} alaCarta={() => ir('vender')} />
      <Anunciador vista={vista} />
      <Prensa plata={(n) => <Precio llana v={n} />} />
    </div>
  );
}
