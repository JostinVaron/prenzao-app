import { useEffect, useRef, useState } from 'react';
import { Logo } from '../marca/Logo';
import {
  anotar,
  anotarIntento,
  cambiar,
  codigoCorrecto,
  codigoNuevo,
  esperaPin,
  hashCodigo,
  hashPin,
  pinCorrecto,
  PRACTICA,
  rolDe,
  useAjustes,
  usePersonas,
} from '../nucleo/datos';
import { primerNombre } from '../nucleo/formato';
import { toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import type { Persona } from '../nucleo/tipos';
import { avisar, Boton, Campo, Enlace, Pin, Renglon, useAtras } from '../ui/kit';
import { EditarPersona, personaNueva } from '../puestos/Personas';
import { pedirPermiso } from './Autorizar';
import { COMO, conHuella, hayHuella, ponerHuella, tieneHuella } from './huella';
import { abrirSesion } from './sesion';

export const ROL = { dueno: 'Dueño', encargado: 'Encargado', equipo: 'Equipo' } as const;

/** Cada quien entra con su nombre y su PIN. Sin PIN no se entra: la primera vez se crea ahí mismo. */
export function Entrar({ cambiando, cerrar }: { cambiando?: boolean; cerrar?: () => void }) {
  const l = usePersonas();
  const { personId } = useAjustes();
  const yo = l.find((p) => p.id === personId);
  const [elegida, setP] = useState<Persona | null>(cambiando ? null : (yo ?? (l.length === 1 ? l[0] : null)));
  const p = elegida && (l.find((x) => x.id === elegida.id) ?? elegida); // siempre la versión viva: su PIN puede cambiar mientras tanto
  const creando = useRef<string | null>(null); // al guardar el PIN falta mostrar el código: no se sale de crear hasta terminar
  if (!p) creando.current = null;
  else if (!p.pinHash) creando.current = p.id;
  const [paso, setPaso] = useState<'pin' | 'olvido' | 'ofrecer'>('pin');
  const [nueva, setNueva] = useState<Persona | null>(null);
  useAtras(!!cerrar, () => (p ? setP(null) : cerrar!()));
  const entrar = async (x: Persona) => {
    toque.success();
    await abrirSesion(x.id);
    cerrar?.();
  };
  const huella = async (x: Persona) => {
    if (esperaPin(x.id)) return;
    if (await conHuella(x)) void entrar(x);
  };
  // si ya la activó en este equipo, se la pide de una vez; el PIN sigue ahí por si falla
  useEffect(() => {
    if (p && paso === 'pin' && tieneHuella(p)) void huella(p);
  }, [p?.id]);
  const conPin = async (x: Persona) => {
    let ya = false;
    try {
      ya = localStorage.getItem('pz.sinhuella') === x.id;
    } catch {
      /* sin almacenamiento */
    }
    if (!ya && !tieneHuella(x) && (await hayHuella())) setPaso('ofrecer');
    else void entrar(x);
  };
  const elegir = (x: Persona) => {
    setPaso('pin');
    PRACTICA ? void entrar(x) : setP(x);
  };
  return (
    <div className="inicio entrar">
      <div className="arte">
        <Logo alto={210} />
      </div>
      <div className="cont">
        {!p ? (
          <>
            <h1>¿Quién eres?</h1>
            {l.map((x) => (
              <Renglon
                key={x.id}
                t={x.name}
                sub={`${ROL[rolDe(x)]}${x.pinHash || PRACTICA ? '' : ', le falta crear su PIN'}`}
                onClick={() => elegir(x)}
              />
            ))}
            <div className="acc3">
              {!PRACTICA && (
                <Enlace
                  onClick={async () => {
                    if (await pedirPermiso('Agregar a una persona', true)) setNueva(personaNueva(l.length));
                  }}
                >
                  No estoy en la lista
                </Enlace>
              )}
              {cerrar && <Enlace onClick={cerrar}>Volver</Enlace>}
            </div>
            <EditarPersona p={nueva} cerrar={() => setNueva(null)} listo={elegir} />
          </>
        ) : creando.current === p.id ? (
          <CrearPin key={p.id} p={p} volver={() => setP(null)} listo={() => void entrar(p)} />
        ) : paso === 'ofrecer' ? (
          <>
            <h1>¿La próxima vez entras con {COMO}?</h1>
            <p>Actívalo solo si este celular es tuyo: cualquier huella o cara guardada en él entraría como tú.</p>
            <Boton
              g
              ancho
              tono="naranja"
              onClick={async () => {
                if (await ponerHuella(p)) avisar('Listo. La próxima vez entras así');
                void entrar(p);
              }}
            >
              Sí, activarlo
            </Boton>
            <Boton
              ancho
              tono="suave"
              onClick={() => {
                try {
                  localStorage.setItem('pz.sinhuella', p.id);
                } catch {
                  /* sin almacenamiento */
                }
                void entrar(p);
              }}
            >
              No, seguir con PIN
            </Boton>
          </>
        ) : paso === 'olvido' ? (
          <Olvido p={p} volver={() => setPaso('pin')} />
        ) : (
          <>
            <Pin
              key={p.id}
              titulo={`Hola, ${primerNombre(p.name)}`}
              sub="Escribe tu PIN"
              espera={() => esperaPin(p.id)}
              cancelar={() => setP(null)}
              volverT="No soy yo"
              revisar={async (x) => {
                const ok = await pinCorrecto(x, p);
                anotarIntento(p.id, ok);
                return ok;
              }}
              listo={() => void conPin(p)}
            />
            {tieneHuella(p) && (
              <p className="centro">
                <Boton tono="suave" onClick={() => void huella(p)}>
                  Entrar con {COMO}
                </Boton>
              </p>
            )}
            <p className="centro">
              <Enlace onClick={() => setPaso('olvido')}>Olvidé mi PIN</Enlace>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

const FACILES = new Set(['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '1234', '4321', '0123', '1212']);
export function CrearPin({ p, volver, listo }: { p: Persona; volver: () => void; listo: () => void }) {
  const [uno, setUno] = useState('');
  const [codigo, setCodigo] = useState('');
  const [ojo, setOjo] = useState('');
  if (codigo)
    return (
      <>
        <h1>Anota este código</h1>
        <p>Si olvidas tu PIN, es la única forma de entrar. Escríbelo en papel y guárdalo donde solo tú lo encuentres.</p>
        <p className="codigo">{codigo}</p>
        <Boton g ancho tono="naranja" onClick={listo}>
          Ya lo anoté
        </Boton>
      </>
    );
  const guardar = async (x: string) => {
    if (!uno) {
      if (FACILES.has(x)) {
        sonar('no');
        setOjo('Ese lo adivina cualquiera. Prueba otro');
        return;
      }
      setOjo('');
      setUno(x);
      return;
    }
    if (x !== uno) {
      sonar('no');
      setOjo('No coincidieron. Empecemos otra vez');
      setUno('');
      return;
    }
    const dueno = rolDe(p) === 'dueno';
    const c = dueno ? codigoNuevo() : '';
    await cambiar('people', p.id, { pinHash: await hashPin(x), ...(dueno ? { recHash: await hashCodigo(c) } : {}) });
    anotarIntento(p.id, true);
    void anotar('seguridad', `${p.name} creó su PIN`, { by: p.id });
    dueno ? setCodigo(c) : listo();
  };
  return (
    <Pin
      key={uno ? 'b' : 'a'}
      titulo={uno ? 'Escríbelo otra vez' : 'Crea tu PIN'}
      sub={uno ? 'Para confirmar' : ojo || 'Cuatro números que solo tú sepas'}
      cancelar={uno ? () => setUno('') : volver}
      listo={(x) => void guardar(x)}
    />
  );
}

function Olvido({ p, volver }: { p: Persona; volver: () => void }) {
  const [c, setC] = useState('');
  const probar = async () => {
    if (esperaPin(p.id)) return avisar(`Espera ${esperaPin(p.id)} segundos`, 'ojo');
    const ok = await codigoCorrecto(c, p);
    anotarIntento(p.id, ok);
    if (!ok) {
      sonar('no');
      return avisar('Ese código no es', 'ojo');
    }
    void anotar('seguridad', `${p.name} entró con el código de recuperación`, { by: p.id });
    await cambiar('people', p.id, { pinHash: undefined, recHash: undefined });
    avisar('Código correcto. Crea un PIN nuevo');
  };
  if (rolDe(p) !== 'dueno')
    return (
      <>
        <h1>Pide un PIN nuevo</h1>
        <p>El dueño entra a Negocio, El equipo, toca tu nombre y elige «Que cree otro PIN». La próxima vez que entres, lo creas tú.</p>
        <Boton g ancho tono="naranja" onClick={volver}>
          Entendido
        </Boton>
      </>
    );
  return (
    <>
      <h1>Escribe tu código</h1>
      <p>Son los ocho caracteres que anotaste al crear tu PIN.</p>
      <Campo t="Código de recuperación">
        <input className="entrada" autoCapitalize="characters" autoComplete="off" value={c} onChange={(e) => setC(e.target.value)} />
      </Campo>
      <Boton g ancho tono="naranja" disabled={c.replace(/\W/g, '').length < 8} onClick={() => void probar()}>
        Seguir
      </Boton>
      <Boton ancho tono="suave" onClick={volver}>
        Volver
      </Boton>
    </>
  );
}
