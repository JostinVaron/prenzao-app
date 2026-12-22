import { useState } from 'react';
import { Icono } from '../marca/Iconos';
import { Logo } from '../marca/Logo';
import { ajustar, hashPin, useAjustes, useNegocio, usePersonas } from '../nucleo/datos';
import { primerNombre } from '../nucleo/formato';
import { toque } from '../nucleo/plataforma';
import { sfx } from '../nucleo/sonido';
import type { Persona } from '../nucleo/tipos';
import { Cara, Hoja, Pin, Seg } from '../ui/kit';
import { EditarPersona, personaNueva } from './Negocio';

export function Quien({ hoja, cerrar }: { hoja?: boolean; cerrar?: () => void }) {
  const l = usePersonas();
  const a = useAjustes();
  const n = useNegocio();
  const [pin, setPin] = useState<Persona | null>(null);
  const [nueva, setNueva] = useState<Persona | null>(null);
  const entrar = async (p: Persona) => { toque.success(); sfx.done(); await ajustar({ personId: p.id }); cerrar?.(); };
  const cuerpo = pin ? <Pin titulo={`Hola, ${primerNombre(pin.name)}`} sub="Escribe tu PIN" cancelar={() => setPin(null)} revisar={async (x) => (await hashPin(x)) === pin.pinHash} listo={() => { const p = pin; setPin(null); void entrar(p); }} /> : (
    <>
      {hoja && <><Seg etiqueta="Sede" valor={a.sede ?? ''} poner={(sede) => void ajustar({ sede })} opciones={n.sedes.map((s) => ({ v: s.id, t: s.nombre, i: s.id === 'trailer' ? 'trailer' : 'local' }))} /><div style={{ height: '1rem' }} /></>}
      <div className="personas">
        {l.map((p) => <button type="button" className="persona" key={p.id} aria-pressed={hoja && a.personId === p.id} onClick={() => { toque.tap(); p.pinHash && p.id !== a.personId ? setPin(p) : void entrar(p); }}><Cara p={p} t={64} /><b>{primerNombre(p.name)}</b>{p.pinHash && <small>Con PIN</small>}</button>)}
        <button type="button" className="persona" onClick={() => setNueva(personaNueva(l.length))}><span className="cara c3" style={{ width: '4rem', height: '4rem' }}><Icono n="mas" t={28} /></span><b>Soy nuevo</b></button>
      </div>
      <EditarPersona p={nueva} cerrar={() => setNueva(null)} listo={(p) => void entrar(p)} />
    </>
  );
  if (hoja) return <Hoja abierta cerrar={cerrar!} titulo="¿Quién está aquí?">{cuerpo}</Hoja>;
  return <div className="inicio"><div className="arte"><Logo alto={90} /></div><div className="cont"><h1>¿Quién está aquí?</h1><p>Así queda anotado quién toma y cobra cada pedido.</p>{cuerpo}</div></div>;
}
