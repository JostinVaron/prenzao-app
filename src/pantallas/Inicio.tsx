import { useEffect, useRef, useState } from 'react';
import { Icono } from '../marca/Iconos';
import { LogoArmado } from '../marca/Logo';
import { ajustar, guardar, guardarNegocio, uid, useAjustes, useNegocio, useTabla } from '../nucleo/datos';
import { cuidarDatos, toque } from '../nucleo/plataforma';
import { despertarAudio, sfx } from '../nucleo/sonido';
import { motor, useSincro } from '../nucleo/sync/estado';
import type { Vista } from '../nucleo/tipos';
import { Letra } from '../ui/dinero';
import { avisar, Boton, Campo, Fichas, Grupo } from '../ui/kit';
import { personaNueva, VISTAS } from './Negocio';

const Marco = ({ children, alto = 170 }: { children: React.ReactNode; alto?: number }) => <div className="inicio"><div className="arte"><LogoArmado alto={alto} /></div><div className="cont">{children}</div></div>;

export function Inicio() {
  const [paso, setPaso] = useState<'hola' | 'crear' | 'unir'>('hola');
  const [nombre, setNombre] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (paso === 'unir') return <Unir volver={() => setPaso('hola')} />;
  if (paso === 'crear') return (
    <Marco alto={110}>
      <h1>¿Cómo te llamas?</h1><p>Vas a ver la plata del negocio. A los demás los agregas después.</p>
      <Campo t="Tu nombre"><input className="entrada" autoFocus autoComplete="off" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
      <Boton tam="g" ancho tono="naranja" disabled={!nombre.trim() || ocupado} onClick={async () => {
        setOcupado(true);
        const p = await guardar('people', { ...personaNueva(0, true), id: uid(), name: nombre.trim() });
        await guardarNegocio({});
        await (await motor()).crear('Prenzao');
        cuidarDatos();
        sfx.done();
        await ajustar({ onboarded: true, personId: p.id });
      }}>Seguir</Boton>
      <Boton ancho tono="suave" onClick={() => setPaso('hola')}>Volver</Boton>
    </Marco>
  );
  return (
    <Marco>
      <h1>Todo el negocio, bien prenzao</h1>
      <p>Pedidos, cocina, domicilios y caja del tráiler y de El Tunal. Funciona aunque se vaya el internet.</p>
      <button type="button" className="opcion" onClick={() => { despertarAudio(); toque.tap(); setPaso('crear'); }}><Icono n="vender" t={40} /><span><b>Empezar aquí</b><small>Si es el primer equipo</small></span></button>
      <button type="button" className="opcion" onClick={() => { despertarAudio(); toque.tap(); setPaso('unir'); }}><Icono n="qr" t={40} /><span><b>Conectar con otro equipo</b><small>Si ya hay uno con Prenzao</small></span></button>
      <button type="button" className="opcion" onClick={() => { localStorage.setItem('pz.practica', '1'); location.reload(); }}><Icono n="cocina" t={40} /><span><b>Practicar primero</b><small>Con pedidos inventados</small></span></button>
    </Marco>
  );
}

/** ¿Dónde está este equipo y para qué se usa? Se pregunta una vez. */
export function DondeEsta() {
  const n = useNegocio();
  const a = useAjustes();
  const [sede, setSede] = useState(a.sede ?? '');
  const [vista, setVista] = useState<Vista>(a.vista);
  return (
    <Marco alto={90}>
      <h1>¿Dónde está este equipo?</h1>
      {n.sedes.map((s) => <button type="button" className="opcion" key={s.id} aria-pressed={sede === s.id} onClick={() => { toque.tap(); setSede(s.id); }}><Icono n={s.id === 'trailer' ? 'trailer' : 'local'} t={40} /><span><b>{s.nombre}</b><small>{s.direccion}</small></span></button>)}
      <Grupo t="¿Con qué pantalla abre?" ayuda="Después puedes cambiar de pantalla con un toque."><Fichas<Vista> valor={vista} opciones={VISTAS} poner={setVista} /></Grupo>
      <Grupo t="Tamaño de la letra"><Letra /></Grupo>
      <Boton tam="g" ancho tono="naranja" disabled={!sede} onClick={() => void ajustar({ sede, vista })}>Listo</Boton>
    </Marco>
  );
}

type Lector = (v: HTMLVideoElement) => Promise<string | null>;
async function lectorQR(): Promise<Lector> {
  const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
  if (BD) try { const d = new BD({ formats: ['qr_code'] }); return async (v) => (await d.detect(v))[0]?.rawValue ?? null; } catch { /* sin soporte real */ }
  const jsQR = (await import('jsqr')).default;
  const c = document.createElement('canvas');
  return async (v) => {
    c.width = 480;
    c.height = Math.round((480 * v.videoHeight) / v.videoWidth);
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(v, 0, 0, c.width, c.height);
    const i = x.getImageData(0, 0, c.width, c.height);
    return jsQR(i.data, i.width, i.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
  };
}

function Unir({ volver }: { volver: () => void }) {
  const st = useSincro();
  const gente = useTabla('people');
  const video = useRef<HTMLVideoElement>(null);
  const [uniendo, setUniendo] = useState(false);
  const [sinCamara, setSinCamara] = useState(false);
  const [codigo, setCodigo] = useState('');
  const probar = async (c: string) => {
    const { parsePairCode } = await import('../nucleo/sync/cifrado');
    const p = parsePairCode(c);
    if (!p) return false;
    toque.success(); sfx.done();
    setUniendo(true);
    cuidarDatos();
    await (await motor()).unirse(p.secret, p.relays, p.name);
    return true;
  };
  useEffect(() => {
    if (uniendo) return;
    let s: MediaStream | null = null, fin = false, t: ReturnType<typeof setTimeout>;
    void (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (fin || !video.current) return void s.getTracks().forEach((x) => x.stop());
        video.current.srcObject = s;
        await video.current.play();
        const leer = await lectorQR();
        const tic = async () => {
          if (fin || !video.current) return;
          const r = video.current.videoWidth ? await leer(video.current).catch(() => null) : null;
          if (r && (await probar(r))) return;
          t = setTimeout(tic, 160);
        };
        void tic();
      } catch { setSinCamara(true); }
    })();
    return () => { fin = true; clearTimeout(t); s?.getTracks().forEach((x) => x.stop()); };
  }, [uniendo]);
  const listo = gente.length > 0 && st.listo;
  if (uniendo) return (
    <Marco alto={110}>
      <h1>{listo ? 'Conectado' : 'Trayendo el negocio'}</h1>
      <p aria-live="polite">{st.recibidos} datos recibidos por {st.rutas.filter((x) => x.ok).length} rutas.</p>
      {st.listo && !gente.length && <div className="nota-ojo">Aún no llega nada. Deja el otro equipo prendido, con internet y con el código en pantalla.</div>}
      <Boton tam="g" ancho tono="naranja" disabled={!listo} onClick={() => void ajustar({ onboarded: true, personId: undefined })}>Seguir</Boton>
    </Marco>
  );
  return (
    <Marco alto={80}>
      <h1>Escanea el código</h1><p>En el otro equipo: Negocio, Ajustes, Conectar otro equipo.</p>
      {sinCamara ? <div className="nota-ojo">No se pudo abrir la cámara. Pega el código que te enviaron.</div> : <div className="camara"><video ref={video} playsInline muted /></div>}
      <Campo t="O pega el código escrito"><input className="entrada" autoComplete="off" value={codigo} onChange={(e) => setCodigo(e.target.value)} /></Campo>
      <Boton ancho disabled={!codigo.trim()} onClick={async () => { if (!(await probar(codigo))) avisar('Ese código no sirve. Pide uno nuevo', 'ojo'); }}>Conectar</Boton>
      <Boton ancho tono="suave" onClick={volver}>Volver</Boton>
    </Marco>
  );
}
