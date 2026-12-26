import { useEffect, useState } from 'react';
import { anotar, guardar, mem, PRACTICA, puestosDe, rolDe, uid, useAjustes, usePersonas } from '../nucleo/datos';
import { primerNombre } from '../nucleo/formato';
import { toque } from '../nucleo/plataforma';
import type { Persona, Puesto, Rol } from '../nucleo/tipos';
import { avisar, Boton, Campo, CampoPlata, Fichas, Grupo, Hoja } from '../ui/kit';

const QUE: Record<Rol, string> = {
  dueno: 'Hace todo: ve la plata, cambia la carta y maneja el equipo.',
  encargado: 'Autoriza descuentos, devoluciones y cancelaciones. No ve las ventas del negocio.',
  equipo: 'Trabaja en sus puestos. Para lo delicado pide permiso ahí mismo.',
};
export const personaNueva = (i = 0, owner = false): Persona => ({
  id: '',
  name: '',
  owner,
  rol: owner ? 'dueno' : 'equipo',
  tono: i % 5,
  active: true,
  createdAt: Date.now(),
});

export function EditarPersona({ p, cerrar, listo }: { p: Persona | null; cerrar: () => void; listo?: (p: Persona) => void }) {
  const [d, setD] = useState<Persona | null>(p);
  const yo = mem.people.m.get(useAjustes().personId ?? '');
  const unico = usePersonas().filter((x) => rolDe(x) === 'dueno').length === 1 && !!p && rolDe(p) === 'dueno';
  useEffect(() => {
    if (p) setD(p);
  }, [p]);
  if (!d) return null;
  const poner = (c: Partial<Persona>) => setD({ ...d, ...c });
  const mando = rolDe(yo) === 'dueno';
  const rol = rolDe(d);
  const puestos = puestosDe(d);
  const guardarla = async () => {
    const x = await guardar('people', { ...d, rol, owner: rol === 'dueno', id: d.id || uid(), name: d.name.trim() });
    void anotar('persona', `${d.id ? 'Cambió a' : 'Agregó a'} ${x.name}, ${rol === 'dueno' ? 'dueño' : rol}`);
    toque.success();
    cerrar();
    listo?.(x);
  };
  return (
    <Hoja
      abierta={!!p}
      cerrar={cerrar}
      titulo={d.id ? d.name : 'Persona nueva'}
      pie={
        <Boton g disabled={!d.name.trim()} onClick={() => void guardarla()}>
          Guardar
        </Boton>
      }
    >
      <Campo t="Nombre">
        <input className="entrada" autoFocus={!d.id} autoComplete="off" value={d.name} onChange={(e) => poner({ name: e.target.value })} />
      </Campo>
      {mando && (
        <>
          <Grupo t="¿Qué puede hacer?" ayuda={QUE[rol]}>
            <Fichas<Rol>
              valor={rol}
              opciones={[
                { v: 'equipo', t: 'Equipo' },
                { v: 'encargado', t: 'Encargado' },
                { v: 'dueno', t: 'Dueño' },
              ]}
              poner={(r) =>
                unico && r !== 'dueno' ? avisar('El negocio necesita al menos un dueño', 'ojo') : poner({ rol: r, owner: r === 'dueno' })
              }
            />
          </Grupo>
          {rol !== 'dueno' && (
            <Grupo t="¿Dónde trabaja?">
              <Fichas<Puesto>
                valor={puestos}
                opciones={[
                  { v: 'caja', t: 'Caja' },
                  { v: 'cocina', t: 'Cocina' },
                  { v: 'domicilios', t: 'Domicilios' },
                ]}
                poner={(v) => {
                  const n = puestos.includes(v) ? puestos.filter((x) => x !== v) : [...puestos, v];
                  if (n.length) poner({ puestos: n });
                }}
              />
            </Grupo>
          )}
          <Campo t="Pago por día">
            <CampoPlata v={d.dailyRate ?? 0} poner={(x) => poner({ dailyRate: x || undefined })} />
          </Campo>
          {d.id && !PRACTICA && (
            <div className="acc3">
              {d.pinHash && d.id !== yo?.id && (
                <Boton
                  tono="suave"
                  onClick={() => {
                    poner({ pinHash: undefined, recHash: undefined });
                    avisar('Al entrar va a crear un PIN nuevo. Falta guardar');
                  }}
                >
                  Que cree otro PIN
                </Boton>
              )}
              {!unico && d.id !== yo?.id && (
                <Boton
                  tono="suave"
                  onClick={async () => {
                    await guardar('people', { ...d, active: false });
                    void anotar('persona', `Sacó a ${d.name}`);
                    avisar(`${primerNombre(d.name)} ya no puede entrar`);
                    cerrar();
                  }}
                >
                  Ya no trabaja aquí
                </Boton>
              )}
            </div>
          )}
        </>
      )}
    </Hoja>
  );
}
