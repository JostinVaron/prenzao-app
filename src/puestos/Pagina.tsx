// prenzao.com desde la app: conectarla, abrir o pausar cada sede y revisar qué lleva cada plato.
import { useEffect, useState } from 'react';
import CARTA43 from '../marca/carta43.json';
import { ingredientesDe } from '../nucleo/carta';
import { SITIO } from '../nucleo/ambiente';
import { digitoNit, nitBien } from '../nucleo/nit';
import { ingredientes, texto } from '../nucleo/redaccion';
import { anotar, cambiar, guardarNegocio, guardarSede, PRACTICA, useCarta, useNegocio } from '../nucleo/datos';
import { plural } from '../nucleo/formato';
import { compartir, toque } from '../nucleo/plataforma';
import { motor, useSincro } from '../nucleo/sync/estado';
import type { Sede } from '../nucleo/tipos';
import { Foto } from '../ui/foto';
import { avisar, Boton, Campo, Enlace, Hoja, Interruptor, Renglon, Vacio } from '../ui/kit';
import { h12 } from './horas';

export const usePorRevisar = () => useCarta().filter((p) => p.active && p.porConfirmar);

export function Pagina({ ir, editar }: { ir: (v: 'revisar' | 'legal') => void; editar: (s: Sede) => void }) {
  const n = useNegocio();
  const st = useSincro();
  const faltan = usePorRevisar().length;
  const [e, setE] = useState<string>();
  const [c, setC] = useState('');
  const [va, setVa] = useState(false);
  const [pq, setPq] = useState<Awaited<ReturnType<Awaited<ReturnType<typeof motor>>['peticiones']>>>([]);
  const [verPq, setVerPq] = useState(false);
  const mirar = async (cod?: string) => {
    if (PRACTICA) return;
    const r = await (await motor()).pagina(cod);
    if (r.error && cod !== undefined) avisar(r.error, 'ojo');
    if (r.estado === 'mia' && cod !== undefined) {
      toque.success();
      avisar('prenzao.com quedó conectada');
    }
    setE((x) => r.estado ?? (r.error && !x ? 'red' : x));
  };
  useEffect(() => {
    void mirar();
    if (!PRACTICA)
      void motor()
        .then((m) => m.peticiones())
        .then(setPq);
  }, [st.conexion]);
  if (PRACTICA) return <Vacio t="Estás en práctica">Aquí la página no se conecta.</Vacio>;
  return (
    <div className="dos">
      <div>
        {(e === 'libre' || e === 'ocupada') && (
          <>
            <div className="ojo">
              {e === 'libre'
                ? 'Aún no está conectada a este negocio.'
                : 'Hoy los pedidos llegan a una instalación anterior de la app. Con tu código pasan a este equipo.'}
            </div>
            <Campo t="Código de activación" ayuda="Es solo del dueño. No lo compartas.">
              <input className="entrada" autoCapitalize="characters" autoComplete="off" value={c} onChange={(x) => setC(x.target.value)} />
            </Campo>
            <Boton
              g
              tono="naranja"
              disabled={c.replace(/\W/g, '').length < 12 || va}
              onClick={async () => {
                setVa(true);
                await mirar(c);
                setVa(false);
              }}
            >
              Conectar prenzao.com
            </Boton>
            <div style={{ height: '1.5rem' }} />
          </>
        )}
        {e === 'mia' && <p className="apunte">Conectada. Lo que cambies en la carta sale en prenzao.com al instante.</p>}
        {e === 'red' && <div className="ojo">No hay internet en este momento.</div>}
        {n.sedes.map((s) => (
          <Interruptor
            key={s.id}
            on={s.web !== false}
            poner={(web) => {
              void guardarSede(s.id, { web });
              avisar(web ? `${s.nombre} recibe pedidos` : `${s.nombre} en pausa`);
            }}
            sub={s.abre ? `De ${h12(s.abre)} a ${h12(s.cierra!)}. Fuera de esa hora quedan para cuando abran` : 'Sin horario'}
          >
            Recibir pedidos en {s.nombre}
          </Interruptor>
        ))}
      </div>
      <div>
        <Renglon
          t="Revisar ingredientes"
          hay={faltan}
          sub={faltan ? 'Hasta que los apruebes, la página no los muestra' : 'Todos los platos están revisados'}
          onClick={faltan ? () => ir('revisar') : undefined}
        />
        <Renglon
          t="Datos legales"
          sub={n.legal?.nit ? 'La página ya dice quién vende' : 'La ley pide mostrar nombre, NIT, dirección y contacto de quien vende'}
          onClick={() => ir('legal')}
        />
        <Renglon t="La carta para imprimir" sub="Siempre con los precios de hoy" onClick={() => window.open(`${SITIO}/imprimir`, '_blank')} />
        <Renglon
          t="Compartir la página"
          sub="Manda prenzao.com a tus clientes"
          onClick={() => void compartir('Pide en Prenzao: https://prenzao.com')}
        />
        <Renglon
          t="Peticiones y quejas"
          hay={pq.filter((q) => !q.respuesta).length}
          sub={pq.some((q) => !q.respuesta) ? 'Hay que responder en máximo 15 días hábiles' : pq.length ? 'Todas respondidas' : 'No hay ninguna'}
          onClick={pq.length ? () => setVerPq(true) : undefined}
        />
        {n.sedes.map((s) => (
          <Renglon
            key={s.id}
            t={`Datos de ${s.nombre}`}
            sub={
              [s.domicilio ? '' : 'falta el valor del domicilio', s.llave?.valor ? '' : 'falta la llave Bre-B']
                .filter(Boolean)
                .join(', ')
                .replace(/^f/, 'F') || 'Horario, domicilio y llave'
            }
            onClick={() => editar(s)}
          />
        ))}
      </div>
      <Hoja abierta={verPq} cerrar={() => setVerPq(false)} titulo="Peticiones y quejas">
        {pq.map((q) => (
          <Pqr
            key={q.radicado}
            q={q}
            listo={(t) => setPq((l) => l.map((x) => (x.radicado === q.radicado ? { ...x, respuesta: t, respAt: Date.now() } : x)))}
          />
        ))}
      </Hoja>
    </div>
  );
}

type Q = Awaited<ReturnType<Awaited<ReturnType<typeof motor>>['peticiones']>>[number];
/** Quince días hábiles desde que llegó, sin contar sábados ni domingos. Los festivos dan más plazo, nunca menos. */
const limite = (at: number) => {
  const d = new Date(at);
  for (let k = 0; k < 15;) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() % 6) k++;
  }
  return d;
};
function Pqr({ q, listo }: { q: Q; listo: (t: string) => void }) {
  const [t, setT] = useState(''),
    [va, setVa] = useState(false);
  return (
    <div className="pq">
      <h3>
        {q.tipo} {q.radicado}
      </h3>
      <p className="apunte">
        {new Date(q.at).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long', timeStyle: 'short' })}, {q.nombre}, {q.contacto}
      </p>
      <p>{q.texto}</p>
      {q.respuesta ? (
        <p className="pq-r">
          <b>Respondiste:</b> {q.respuesta}
        </p>
      ) : (
        <>
          <Campo
            t="Tu respuesta"
            ayuda={`Tienes hasta el ${limite(q.at).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}. El cliente la ve en la página con su número.`}
          >
            <textarea className="entrada" lang="es-CO" spellCheck rows={3} value={t} onChange={(e) => setT(e.target.value)} />
          </Campo>
          <Boton
            tono="espresso"
            disabled={t.trim().length < 5 || va}
            onClick={async () => {
              setVa(true);
              const ok = await (await motor()).responderPqr(q.radicado, t.trim());
              setVa(false);
              if (ok) {
                toque.success();
                avisar('Respuesta guardada');
                void anotar('seguridad', `Respondió ${q.radicado}`);
                listo(t.trim());
              } else avisar('No se pudo enviar. Intenta otra vez', 'ojo');
            }}
          >
            Responder
          </Boton>
        </>
      )}
    </div>
  );
}

/** Los platos donde la carta y el menú no coinciden, de a uno. Lo que se apruebe sale en la página. */
export function Revisar({ volver }: { volver: () => void }) {
  const l = usePorRevisar();
  const [salta, setSalta] = useState<string[]>([]);
  const [t, setT] = useState<string | null>(null);
  const p = l.find((x) => !salta.includes(x.id)) ?? l[0];
  useEffect(() => {
    setT(null);
  }, [p?.id]);
  if (!p)
    return (
      <Vacio t="Todo revisado">
        <Boton g tono="naranja" onClick={volver}>
          Listo
        </Boton>
      </Vacio>
    );
  const carta = (CARTA43 as Record<string, string>)[p.id];
  const ok = async (d: string) => {
    toque.success();
    const ing = ingredientes(d);
    await cambiar('products', p.id, { ing, description: `${texto(ing)}.`, porConfirmar: false });
    void anotar('carta', `Confirmó qué lleva ${p.short}`, {
      antes: JSON.stringify({ id: p.id, description: p.description, ing: p.ing, porConfirmar: true }),
    });
  };
  const ver = (d: string) => (
    <span className="chips">
      {ingredientesDe({ description: d }).map((x) => (
        <i key={x}>{x}</i>
      ))}
    </span>
  );
  return (
    <div className="revisa">
      <div className="rev-f">
        <Foto id={p.foto} />
        <h2>{p.name}</h2>
        <p className="apunte">Faltan {plural(l.length, 'plato', 'platos')}</p>
      </div>
      <div>
        {t === null ? (
          <>
            <h3>Según el menú de noviembre</h3>
            {ver(p.description)}
            <Boton tono="naranja" onClick={() => void ok(p.description)}>
              Lleva esto
            </Boton>
            {carta && (
              <>
                <h3>Según la carta v4.3</h3>
                {ver(carta)}
                <Boton tono="naranja" onClick={() => void ok(carta)}>
                  Lleva esto
                </Boton>
              </>
            )}
            <div className="acc3">
              <Boton tono="suave" onClick={() => setT(p.description)}>
                Escribirlo yo
              </Boton>
              {l.length > 1 && (
                <Enlace
                  onClick={() =>
                    setSalta([...salta.filter((x) => l.some((y) => y.id === x)).slice(l.length > salta.length + 1 ? 0 : l.length), p.id])
                  }
                >
                  Después
                </Enlace>
              )}
            </div>
          </>
        ) : (
          <>
            <Campo t="Ingredientes, separados por comas">
              <textarea className="entrada" rows={4} value={t} onChange={(e) => setT(e.target.value)} />
            </Campo>
            <p className="apunte">El cliente ve esto:</p>
            {ver(t)}
            <div className="acc3">
              <Boton tono="naranja" disabled={!t.trim()} onClick={() => void ok(t)}>
                Guardar
              </Boton>
              <Boton tono="suave" onClick={() => setT(null)}>
                Volver
              </Boton>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Quién vende. Lo escribe el dueño en su celular: así ningún documento pasa por un chat ni queda en el código. */
export function Legal({ volver }: { volver: () => void }) {
  const n = useNegocio(),
    s = n.sedes.find((x) => x.id === 'tunal') ?? n.sedes[0];
  const [d, setD] = useState(() => ({ nombre: '', nit: '', direccion: s.direccion ?? '', correo: '', telefono: s.whatsapp ?? '', ...n.legal }));
  const poner = (c: Partial<typeof d>) => setD({ ...d, ...c }),
    solo = d.nit.replace(/[^\d]/g, ''),
    mal = solo.length > 6 && !nitBien(d.nit),
    correoMal = !!d.correo && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(d.correo);
  return (
    <div className="angosto">
      <p className="apunte">
        Sale al final de prenzao.com y en los términos. Es lo que pide el artículo 50 de la Ley 1480 a quien vende por internet.
      </p>
      <Campo t="Nombre completo o razón social" ayuda="Como aparece en el RUT.">
        <input className="entrada" autoComplete="off" value={d.nombre} onChange={(e) => poner({ nombre: e.target.value })} />
      </Campo>
      <Campo
        t="NIT con su dígito"
        ayuda={
          mal
            ? `Con ese número el dígito sería ${digitoNit(solo.slice(0, -1))}. Revísalo en el RUT.`
            : 'Los números y, después del guion, el dígito de verificación.'
        }
      >
        <input
          className="entrada"
          inputMode="numeric"
          autoComplete="off"
          value={d.nit}
          onChange={(e) => poner({ nit: e.target.value.replace(/[^\d.-]/g, '') })}
        />
      </Campo>
      <Campo t="Dirección para notificaciones" ayuda="Usa la del local, no la de tu casa: esto es público.">
        <input className="entrada" autoComplete="off" value={d.direccion} onChange={(e) => poner({ direccion: e.target.value })} />
      </Campo>
      <div className="pareja">
        <Campo t="Correo del negocio" ayuda={correoMal ? 'Le falta algo a ese correo.' : undefined}>
          <input className="entrada" type="email" autoComplete="off" value={d.correo} onChange={(e) => poner({ correo: e.target.value.trim() })} />
        </Campo>
        <Campo t="Teléfono">
          <input className="entrada" inputMode="tel" autoComplete="off" value={d.telefono} onChange={(e) => poner({ telefono: e.target.value })} />
        </Campo>
      </div>
      <Boton
        g
        tono="naranja"
        disabled={
          !d.nombre.trim() || solo.length < 7 || mal || !d.direccion.trim() || !d.correo || correoMal || d.telefono.replace(/\D/g, '').length < 7
        }
        onClick={async () => {
          await guardarNegocio({
            legal: { ...d, nombre: d.nombre.trim(), nit: `${Number(solo.slice(0, -1)).toLocaleString('es-CO')}-${solo.slice(-1)}` },
          });
          void anotar('seguridad', 'Cambió los datos legales de la página');
          toque.success();
          avisar('Guardado. Ya sale en la página');
          volver();
        }}
      >
        Guardar y publicar
      </Boton>
    </div>
  );
}
