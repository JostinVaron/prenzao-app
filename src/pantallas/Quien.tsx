import { useState } from 'react';
import { Logo } from '../marca/Logo';
import { ajustar, pinCorrecto, useAjustes, useNegocio, usePersonas } from '../nucleo/datos';
import { primerNombre } from '../nucleo/formato';
import { toque } from '../nucleo/plataforma';
import type { Persona } from '../nucleo/tipos';
import { Enlace, Fichas, Grupo, Hoja, Pin, Renglon } from '../ui/kit';
import { EditarPersona, personaNueva } from '../puestos/Negocio';

export function Quien({ hoja, cerrar, soloDuenos }: { hoja?: boolean; cerrar?: () => void; soloDuenos?: () => void }) {
  const l = usePersonas().filter((p) => !soloDuenos || p.owner);
  const a = useAjustes();
  const n = useNegocio();
  const [pin, setPin] = useState<Persona | null>(null);
  const [nueva, setNueva] = useState<Persona | null>(null);
  const entrar = async (p: Persona) => { toque.success(); await ajustar({ personId: p.id }); soloDuenos ? soloDuenos() : cerrar?.(); };
  const cuerpo = pin ? <Pin titulo={`Hola, ${primerNombre(pin.name)}`} sub="Escribe tu PIN" cancelar={() => setPin(null)} revisar={(x) => pinCorrecto(x, pin)} listo={() => { const p = pin; setPin(null); void entrar(p); }} /> : (
    <>
      {hoja && !soloDuenos && <Grupo t="Este equipo está en"><Fichas valor={a.sede} opciones={n.sedes.map((s) => ({ v: s.id, t: s.nombre }))} poner={(sede) => void ajustar({ sede })} /></Grupo>}
      {l.map((p) => <Renglon key={p.id} t={p.name} sub={p.id === a.personId ? 'Está ahora' : p.pinHash ? 'Con PIN' : undefined} onClick={() => (p.pinHash && p.id !== a.personId ? setPin(p) : void entrar(p))} />)}
      {!soloDuenos && <p style={{ marginTop: '1rem' }}><Enlace onClick={() => setNueva(personaNueva(l.length))}>No estoy en la lista</Enlace></p>}
      <EditarPersona p={nueva} cerrar={() => setNueva(null)} listo={(p) => void entrar(p)} />
    </>
  );
  if (hoja) return <Hoja abierta cerrar={cerrar!} titulo={soloDuenos ? '¿Quién ve la plata?' : '¿Quién está aquí?'}>{cuerpo}</Hoja>;
  return <div className="inicio"><div className="arte"><Logo alto={170} /></div><div className="cont"><h1>¿Quién está aquí?</h1><p>Así queda anotado quién toma y cobra cada pedido.</p>{cuerpo}</div></div>;
}
