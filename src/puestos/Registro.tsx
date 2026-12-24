// Lo delicado queda escrito: quién, qué y a qué hora.
import { useMemo, useState } from 'react';
import { useTabla } from '../nucleo/datos';
import { hora } from '../nucleo/formato';
import { Fichas, nombreCorto, Vacio } from '../ui/kit';

/** Lo delicado, en orden. No se puede editar ni borrar. */
export function Huella() {
  const l = useTabla('registro');
  const gente = useTabla('people');
  const [t, setT] = useState('todo');
  const v = useMemo(
    () =>
      [...l]
        .filter(
          (x) =>
            t === 'todo' ||
            (t === 'plata'
              ? ['cancelacion', 'devolucion', 'descuento', 'caja', 'precio', 'autorizacion'].includes(x.tipo)
              : ['entrada', 'seguridad', 'persona'].includes(x.tipo)),
        )
        .sort((a, b) => b.at - a.at)
        .slice(0, 150),
    [l, t],
  );
  const dias = useMemo(() => {
    const m = new Map<string, typeof v>();
    v.forEach((x) => {
      const k = new Date(x.at).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
      m.set(k, [...(m.get(k) ?? []), x]);
    });
    return [...m];
  }, [v]);
  const COLOR: Record<string, string> = { caja: 'n', cancelacion: 'r', devolucion: 'r', descuento: 'd', precio: 'd', autorizacion: 'd' };
  return (
    <>
      <Fichas
        valor={t}
        opciones={[
          { v: 'todo', t: 'Todo' },
          { v: 'plata', t: 'Plata' },
          { v: 'gente', t: 'Personas' },
        ]}
        poner={setT}
      />
      {dias.map(([d, l]) => (
        <section key={d} className="bitacora">
          <h2>{d[0].toUpperCase() + d.slice(1)}</h2>
          <ol>
            {l.map((x) => (
              <li key={x.id} className={`g-${COLOR[x.tipo] ?? 'e'}`}>
                <time>{hora(x.at)}</time>
                <div>
                  <b>{x.detalle}</b>
                  <small>
                    {nombreCorto(gente, x.by) || 'Alguien'}
                    {x.autorizo ? `, con permiso de ${nombreCorto(gente, x.autorizo)}` : ''}
                    {x.equipo ? `, en ${x.equipo}` : ''}
                  </small>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {!v.length && <Vacio t="Nada todavía">Aquí queda quién entra, cancela, devuelve, descuenta o cambia precios.</Vacio>}
    </>
  );
}
