import { useEffect, useState } from 'react';
import { anotar, anotarIntento, esperaPin, mem, pinCorrecto, PRACTICA, puedeAutorizar, usePersonas, verAjustes } from '../nucleo/datos';
import { primerNombre } from '../nucleo/formato';
import type { Persona } from '../nucleo/tipos';
import { avisar, Hoja, Pin, Renglon } from '../ui/kit';

type Pide = { accion: string; siempre?: boolean; fin: (id: string | null) => void };
let abrir: ((p: Pide) => void) | null = null;

/** Lo delicado lo autoriza un dueño o encargado con su PIN, ahí mismo y sin cambiar de persona.
 *  Devuelve quién autorizó, o null si nadie lo hizo. */
export function pedirPermiso(accion: string, siempre = false): Promise<string | null> {
  const yo = mem.people.m.get(verAjustes().personId ?? '');
  const jefes = mem.people.todos().filter((p) => p.active && !p.deleted && p.pinHash && puedeAutorizar(p));
  if (PRACTICA || (!siempre && puedeAutorizar(yo)) || !jefes.length) return Promise.resolve(yo?.id ?? 'nadie');
  return new Promise((fin) => (abrir ? abrir({ accion, siempre, fin }) : fin(null)));
}

export function Autorizaciones() {
  const [x, setX] = useState<Pide | null>(null);
  const [p, setP] = useState<Persona | null>(null);
  const jefes = usePersonas().filter((q) => q.pinHash && puedeAutorizar(q));
  useEffect(() => {
    abrir = (y) => {
      setX(y);
      setP(null);
    };
    return () => {
      abrir = null;
    };
  }, []);
  if (!x) return null;
  const acabar = (id: string | null) => {
    x.fin(id);
    setX(null);
  };
  const quien = p ?? (jefes.length === 1 ? jefes[0] : null);
  return (
    <div className="encima">
      <Hoja abierta cerrar={() => acabar(null)} titulo="Necesita permiso" sub={`${x.accion}. Lo autoriza un dueño o encargado con su PIN.`}>
        {quien ? (
          <Pin
            key={quien.id}
            titulo={primerNombre(quien.name)}
            sub="Escribe tu PIN"
            espera={() => esperaPin(quien.id)}
            cancelar={() => (jefes.length > 1 ? setP(null) : acabar(null))}
            revisar={async (c) => {
              const ok = await pinCorrecto(c, quien);
              anotarIntento(quien.id, ok);
              return ok;
            }}
            listo={() => {
              void anotar('autorizacion', x.accion, { autorizo: quien.id });
              avisar('Autorizado');
              acabar(quien.id);
            }}
          />
        ) : (
          jefes.map((q) => <Renglon key={q.id} t={q.name} onClick={() => setP(q)} />)
        )}
      </Hoja>
    </div>
  );
}
