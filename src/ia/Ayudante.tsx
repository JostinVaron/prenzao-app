// El «?» de toda la app. Primero dice qué falta ahora; si le preguntan, contesta con los datos de este equipo, sin internet.
// Solo cuando no sabe le pasa la pregunta a la IA, y lo dice.
import { reportar } from '../nucleo/fallas';
import { useEffect, useRef, useState } from 'react';
import { empezar } from '../ayuda/lecciones';
import { AYUDA, LECCIONES, type Tema } from '../ayuda/textos';
import { puestosDe, useCarta, useNegocio, usePersonas, useSede, useTabla, useYo } from '../nucleo/datos';
import { useHoy } from '../nucleo/hooks';
import { abiertaDe } from '../nucleo/jornada';
import { turnoAbierto } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import { useInventario } from '../nucleo/usoInv';
import { Boton, Fila, Hoja } from '../ui/kit';
import { irA } from '../ui/nav';
import { preguntar } from './pedir';
import { usePendientes } from './pendientes';
import { buscarAyuda, responder, resumen, type Falta, type Respuesta, type Saber } from './saber';

function useSaber(tema: Tema): Saber {
  const yo = useYo(),
    sede = useSede(),
    negocio = useNegocio(),
    dia = useHoy(),
    carta = useCarta(),
    os = useTabla('orders'),
    gastos = useTabla('expenses'),
    turno = turnoAbierto(useTabla('turnos'), sede.id),
    gente = usePersonas(),
    js = useTabla('jornadas'),
    inv = useInventario(sede.id);
  return {
    tema,
    yo,
    sede,
    negocio,
    dia,
    carta,
    os,
    gastos,
    turno,
    inv,
    faltan: usePendientes(inv),
    enTurno: gente.flatMap((p) => {
      const j = abiertaDe(js, p.id);
      return j ? [{ p, desde: j.inicio }] : [];
    }),
  };
}
const EJEMPLOS: Record<string, string[]> = {
  negocio: ['¿Cuánto llevamos hoy?', '¿Qué se está acabando?', '¿Qué es lo que más se vende?', '¿Quién está en turno?'],
  cocina: ['¿Qué se está acabando?', '¿Cuánto se demoran hoy?', '¿Qué lleva el prenzao mexicano?'],
  caja: ['¿Cuánto debe haber en la caja?', '¿Qué hay sin cerdo?', '¿Cómo cobro la mitad y la mitad?'],
  domicilios: ['¿Qué hago si no me abren?', '¿A qué hora cerramos?'],
};
interface Vuelta {
  q: string;
  r?: Respuesta;
}

export function Ayudante({ tema, cerrar }: { tema: Tema; cerrar: () => void }) {
  const s = useSaber(tema),
    a = AYUDA[tema],
    mios = puestosDe(s.yo);
  const [t, setT] = useState(''),
    [l, setL] = useState<Vuelta[]>([]),
    [mas, setMas] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (l.length) fin.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [l.length]);
  const ej = EJEMPLOS[tema] ?? EJEMPLOS[mios.includes('negocio') ? 'negocio' : mios[0]] ?? [];
  const pregunta = async (q: string) => {
    if (!q.trim()) return;
    toque.tap();
    setT('');
    (document.activeElement as HTMLElement)?.blur();
    setL((x) => [...x, { q }]);
    const poner = (r: Respuesta) => setL((x) => x.map((y, i) => (i === x.length - 1 ? { ...y, r } : y)));
    const r = await responder(q, s).catch((e) => {
      reportar(e, 'ayudante');
      return null;
    });
    if (r) return poner(r);
    const parecidas = buscarAyuda(q).slice(0, 3);
    const ia = await preguntar(q, resumen(s), parecidas.map((x) => `${x.p} ${x.r}`).join('\n')).catch(() => null);
    poner(
      ia
        ? { t: ia, ia: true }
        : parecidas.length
          ? {
              t: 'No tengo esa respuesta exacta. Esto es lo más parecido:',
              filas: parecidas.slice(0, 2).map((x) => [x.p.replace(/^[^:]+: /, ''), x.r]),
            }
          : {
              t: navigator.onLine
                ? 'No sé responder eso. Pregúntalo de otra forma, o a un dueño.'
                : 'Sin internet solo respondo sobre pedidos, ventas, carta, inventario y cómo se usa la app.',
            },
    );
  };
  return (
    <Hoja
      abierta
      cerrar={cerrar}
      titulo="¿Qué necesitas?"
      pie={
        <form
          className="pide"
          onSubmit={(e) => {
            e.preventDefault();
            void pregunta(t);
          }}
        >
          <input
            className="entrada"
            enterKeyHint="send"
            autoComplete="off"
            aria-label="Escribe tu pregunta"
            placeholder="Pregunta lo que sea"
            value={t}
            onChange={(e) => setT(e.target.value)}
          />
          <Boton tono="naranja" type="submit" disabled={!t.trim()}>
            Preguntar
          </Boton>
        </form>
      }
    >
      {l.map((v, i) => (
        <div key={i} className="resp" ref={i === l.length - 1 ? fin : undefined}>
          <h2>{v.q}</h2>
          {!v.r ? (
            <p className="pensando" role="status">
              Buscando la respuesta
            </p>
          ) : (
            <div role="status">
              <p>{v.r.t}</p>
              {v.r.filas?.map(([x, y]) =>
                y.length > 40 ? (
                  <div key={x} className="larga">
                    <b>{x}</b>
                    <span>{y}</span>
                  </div>
                ) : (
                  <Fila key={x} a={x} b={y} />
                ),
              )}
              {v.r.va && (
                <div className="acc3">
                  {v.r.va
                    .filter((x) => mios.includes(x.d.p))
                    .map((x) => (
                      <Boton key={x.t} tono="espresso" onClick={() => irA(x.d)}>
                        {x.t}
                      </Boton>
                    ))}
                </div>
              )}
              {v.r.ia && <small>Esto lo escribió una IA con los datos de hoy y puede equivocarse. Si es de plata o de alergias, confírmalo.</small>}
            </div>
          )}
        </div>
      ))}
      {!l.length && (
        <>
          <Ahora l={s.faltan} todas={mas} ver={() => setMas(true)} />
          <div className="ing-i" style={{ marginTop: '1.5rem' }}>
            {ej.map((q) => (
              <button type="button" key={q} onClick={() => void pregunta(q)}>
                {q}
              </button>
            ))}
          </div>
          <h2 className="sub">{a.titulo}</h2>
          <dl className="dudas">
            {a.l.map(([p, r]) => (
              <details key={p}>
                <summary>{p}</summary>
                <p>{r}</p>
              </details>
            ))}
          </dl>
          {a.leccion && (
            <>
              <Boton tono="espresso" onClick={() => empezar(a.leccion!)}>
                Enséñame paso a paso
              </Boton>
              <p className="apunte" style={{ marginTop: '.75rem' }}>
                «{LECCIONES[a.leccion].nombre}» usa pedidos inventados. No toca tus ventas.
              </p>
            </>
          )}
        </>
      )}
    </Hoja>
  );
}

function Ahora({ l, todas, ver }: { l: Falta[]; todas: boolean; ver: () => void }) {
  if (!l.length)
    return (
      <p className="grande">
        <b>Todo está al día.</b>
      </p>
    );
  const v = todas ? l : l.slice(0, 3);
  return (
    <>
      <h2 className="sub">Falta ahora</h2>
      {v.map((f) => (
        <div key={f.t} className="reng fal">
          <span className="t">
            <b>{f.t}</b>
            {f.d && <small>{f.d}</small>}
          </span>
          {f.va && (
            <Boton tono="suave" onClick={() => irA(f.va!)}>
              {f.b ?? 'Ir'}
            </Boton>
          )}
        </div>
      ))}
      {l.length > v.length && (
        <button type="button" className="enlace" onClick={ver}>
          Ver {l.length - v.length} más
        </button>
      )}
    </>
  );
}
