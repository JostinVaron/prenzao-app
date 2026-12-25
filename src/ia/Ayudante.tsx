// El «?» de toda la app. Dice qué falta ahora, conversa, hace cuentas con los datos de verdad y ayuda cuando se juntan los pedidos.
// Sin internet sigue contestando lo que se puede sacar de este celular.
import { reportar } from '../nucleo/fallas';
import { useEffect, useRef, useState } from 'react';
import { empezar } from '../ayuda/lecciones';
import { AYUDA, LECCIONES, type Tema } from '../ayuda/textos';
import { PRACTICA, puestosDe, useCarta, useNegocio, usePersonas, useSede, useTabla, useYo } from '../nucleo/datos';
import { useHoy } from '../nucleo/hooks';
import { abiertaDe } from '../nucleo/jornada';
import { turnoAbierto } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import { useInventario } from '../nucleo/usoInv';
import { Boton, Fila, Hoja } from '../ui/kit';
import { irA } from '../ui/nav';
import { alInstante, conversar, primero, type Dicho } from './charla';
import { delManual, sinPensar } from './directo';
import { usePendientes } from './pendientes';
import { buscarAyuda, responder, type Falta, type Respuesta, type Saber } from './saber';
import { esDueno, plan, planDe, type Tarjeta } from './usar';
import { Velo } from './velo';
import { hayAfan } from '../nucleo/plancha';
import { dinero, plural, primerNombre } from '../nucleo/formato';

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
  negocio: [
    '¿Cómo vamos hoy contra ayer?',
    '¿Qué es lo que más se vende y a qué horas?',
    '¿Cuánto espero vender el sábado?',
    'Escribe un estado de WhatsApp para vender hoy',
  ],
  cocina: ['¿Por dónde empiezo?', 'Se acabó la tocineta', '¿Qué lleva el prenzao mexicano?', '¿Cuánto se demora un pedido nuevo?'],
  caja: [
    '2 mexicanos y 1 combo, me pagan con 100 mil',
    '¿Cuánto debe haber en la caja?',
    '¿Qué hay sin cerdo por menos de 20 mil?',
    'Un cliente dice que ya pagó y no aparece',
  ],
  domicilios: ['No me abren la puerta, ¿qué hago?', '¿Qué pedidos faltan por llevar?', '¿Cuánta plata tengo que cobrar?'],
};
interface Vuelta {
  q: string;
  de?: string; // lo que está haciendo mientras contesta
  va?: string; // lo que lleva escrito
  r?: Dicho & Pick<Respuesta, 'filas' | 'va'>;
}
// la conversación sigue ahí si cierran y vuelven a abrir; al cambiar de persona empieza otra
let viva: { yo?: string; at: number; l: Vuelta[]; v: Velo } = { at: 0, l: [], v: new Velo() };
const HOLA = /^\W*(hola+|buen(as|os)?( (tardes|noches|d[ií]as?))?|holi|hey|qu[eé] m[aá]s|quiubo|qu[eé] hubo)( (pues|parce|ayudante|prenzao))?\W*$/i;

function saludo(s: Saber): Dicho {
  const h = new Date().getHours(),
    p = planDe(s),
    enC = new Set(p.tandas.flatMap((t) => t.de.map((x) => x.o.id))).size,
    hoy = s.os.filter((o) => o.dayKey === s.dia && !o.deleted && !['cancelado', 'nuevo'].includes(o.status)),
    f = s.faltan[0];
  return {
    t: [
      `${h < 5 || h >= 19 ? 'Buenas noches' : h < 12 ? 'Buenos días' : 'Buenas tardes'}${s.yo ? `, ${primerNombre(s.yo.name)}` : ''}.`,
      enC ? `Hay ${plural(enC, 'pedido', 'pedidos')} en la cocina. ${primero(s)}` : 'La cocina está al día.',
      esDueno(s) && hoy.length ? `Hoy van ${dinero(hoy.reduce((a, o) => a + o.total, 0))} en ${plural(hoy.length, 'pedido', 'pedidos')}.` : '',
      f ? `Lo primero por resolver: ${f.t.charAt(0).toLowerCase()}${f.t.slice(1)}.` : '',
    ]
      .filter(Boolean)
      .join(' '),
    ver: [],
  };
}

export function Ayudante({ tema, cerrar }: { tema: Tema; cerrar: () => void }) {
  const s = useSaber(tema),
    a = AYUDA[tema],
    mios = puestosDe(s.yo);
  if (viva.yo !== s.yo?.id || Date.now() - viva.at > 3600_000) viva = { yo: s.yo?.id, at: Date.now(), l: [], v: new Velo() };
  const [t, setT] = useState(''),
    [l, setL] = useState<Vuelta[]>(viva.l),
    [mas, setMas] = useState(false);
  const fin = useRef<HTMLDivElement>(null),
    primera = useRef(true);
  const ocupado = l.some((x) => !x.r);
  useEffect(() => {
    if (l.length) fin.current?.scrollIntoView({ behavior: primera.current ? 'auto' : 'smooth', block: 'start' });
    primera.current = false;
  }, [l.length]);
  const ej = EJEMPLOS[tema] ?? EJEMPLOS[mios.includes('negocio') ? 'negocio' : mios[0]] ?? [];
  const p = planDe(s),
    enCocina = new Set(p.tandas.flatMap((x) => x.de.map((y) => y.o.id))).size;
  const cambiar = (f: (x: Vuelta[]) => Vuelta[]) =>
    setL((x) => {
      viva.l = f(x).slice(-30);
      viva.at = Date.now();
      return viva.l;
    });
  const pregunta = async (cruda: string) => {
    const q = cruda.trim();
    if (!q || ocupado) return;
    toque.tap();
    setT('');
    (document.activeElement as HTMLElement)?.blur();
    const antes = l.flatMap((x) => (x.r ? [{ q: x.q, t: x.r.t }] : []));
    cambiar((x) => [...x, { q }]);
    const ultima = (c: Partial<Vuelta>) => cambiar((x) => x.map((y, i) => (i === x.length - 1 ? { ...y, ...c } : y)));
    for (const x of [...s.enTurno.map((y) => y.p.name), s.yo?.name]) viva.v.de(x, 'P');
    for (const o of s.os) if (o.dayKey === s.dia && o.customer?.name) viva.v.de(o.customer.name, 'C');
    const ya = HOLA.test(q) ? saludo(s) : alInstante(q, s);
    if (ya) return ultima({ r: ya });
    const claro = await sinPensar(q, s, viva.v, true).catch(() => null);
    if (claro) return ultima({ r: claro });
    const r = await conversar(
      q,
      antes,
      s,
      viva.v,
      (de) => ultima({ de, va: undefined }),
      (va) => ultima({ va }),
    ).catch((e) => {
      reportar(e, 'ayudante');
      return null;
    });
    if (r) return ultima({ r });
    // sin internet, sin cupo o en práctica: lo que se puede contestar con este celular
    const solo =
      (await sinPensar(q, s, viva.v, false).catch(() => null)) ??
      delManual(q) ??
      (await responder(q, s)
        .then((x) => x && { ver: [], ...x })
        .catch(() => null));
    if (solo) return ultima({ r: solo });
    const parecidas = buscarAyuda(q)
      .filter((x) => x.n >= 0.6) // si no se parece de verdad, estorba
      .slice(0, 2);
    ultima({
      r: {
        ver: [],
        t: `${PRACTICA ? 'En la práctica no uso internet, así que contesto lo básico.' : navigator.onLine ? 'Esa necesita pensarla con internet y ahora no contesta: se acabó el cupo de hoy o el servidor está ocupado.' : 'Esa necesita internet.'}${parecidas.length ? ' Esto del manual te puede servir:' : ' Mientras tanto te contesto ventas, pedidos, carta, inventario, cuentas y cómo se usa la app.'}`,
        filas: parecidas.map((x) => [x.p.replace(/^[^:]+: /, ''), x.r]),
      },
    });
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
            maxLength={600}
            aria-label="Escribe tu pregunta"
            placeholder="Pregunta o dicta"
            value={t}
            onChange={(e) => setT(e.target.value)}
          />
          <Boton tono="naranja" type="submit" disabled={!t.trim() || ocupado}>
            Enviar
          </Boton>
        </form>
      }
    >
      {l.map((v, i) => (
        <div key={i} className={`resp ${i === l.length - 1 ? 'ult' : ''}`} ref={i === l.length - 1 ? fin : undefined}>
          <h2>{v.q}</h2>
          {!v.r ? (
            <div>
              {v.va && <Texto t={v.va} />}
              <p className="pensando" role="status">
                {v.va ? 'Escribiendo' : (v.de ?? 'Pensando')}
              </p>
            </div>
          ) : (
            <div role="status">
              <Texto t={v.r.t} />
              {v.r.ver.map((x, k) => (
                <Ficha key={k} x={x} />
              ))}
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
              {v.r.ojo && <p className="ojo">{v.r.ojo}</p>}
            </div>
          )}
          {i === l.length - 1 && !ocupado && (
            <div className="otras">
              {l.some((x) => x.r?.ia) && (
                <small>Las cifras salen de la app; la explicación la escribe una IA y puede equivocarse. Con alergias o plata, confírmalo.</small>
              )}
              <button type="button" className="enlace" onClick={() => cambiar(() => [])}>
                Empezar otra conversación
              </button>
            </div>
          )}
        </div>
      ))}
      {!l.length && (
        <>
          {hayAfan(enCocina, p.tarde.length) && mios.some((x) => x === 'cocina' || x === 'negocio' || x === 'caja') ? (
            <section className="afan">
              <h2 className="pr">Se juntaron {enCocina}</h2>
              <p>{primero(s)}</p>
              <Ficha x={plan(s).ver!} />
            </section>
          ) : (
            <Ahora l={s.faltan} todas={mas} ver={() => setMas(true)} />
          )}
          <h2 className="sub">Prueba con esto</h2>
          <div className="ing-i largas">
            {ej.map((q) => (
              <button type="button" key={q} onClick={() => void pregunta(q)}>
                {q}
              </button>
            ))}
          </div>
          <h2 className="sub">{a.titulo}</h2>
          <div className="dudas">
            {a.l.map(([p, r]) => (
              <details key={p}>
                <summary>{p}</summary>
                <p>{r}</p>
              </details>
            ))}
          </div>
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
/** Párrafos y listas, nada más: así se lee de lejos. */
function Texto({ t }: { t: string }) {
  const b: { li: boolean; l: string[] }[] = [];
  for (const x of t.split(/\n+/).map((y) => y.trim())) {
    if (!x) continue;
    const m = x.match(/^(?:[-•*]|\d{1,2}[.)])\s+(.*)$/),
      u = b[b.length - 1];
    if (m) u?.li ? u.l.push(m[1]) : b.push({ li: true, l: [m[1]] });
    else b.push({ li: false, l: [x] });
  }
  return (
    <>
      {b.map((x, i) =>
        x.li ? (
          <ol key={i}>
            {x.l.map((y, k) => (
              <li key={k}>{y}</li>
            ))}
          </ol>
        ) : (
          <p key={i}>{x.l[0]}</p>
        ),
      )}
    </>
  );
}
function Ficha({ x }: { x: Tarjeta }) {
  const [hecho, setHecho] = useState<string | null>(null),
    [va, setVa] = useState(false);
  if (x.k === 'barras') {
    const m = Math.max(...x.l.map((y) => y[1]), 1);
    return (
      <div className="fi fi-b">
        <h3>{x.t}</h3>
        {x.l.map(([a, v, t]) => (
          <div key={a}>
            <span>{a}</span>
            <b>{t}</b>
            <i style={{ width: `${Math.max(1.5, (v / m) * 100)}%` }} />
          </div>
        ))}
      </div>
    );
  }
  if (x.k === 'cuenta')
    return (
      <div className="fi">
        {x.l.map(([a, b], i) => (
          <Fila key={i} a={a} b={b} />
        ))}
        <Fila total a={x.total[0]} b={x.total[1]} />
        {x.pie && <p className="fi-p">{x.pie}</p>}
      </div>
    );
  if (x.k === 'plan')
    return (
      <div className="fi fi-l">
        <ol>
          {x.pasos.slice(0, 12).map((y, i) => (
            <li key={i}>
              <b>{y.t}</b>
              <span>{y.de}</span>
              {y.nota && <small>{y.nota}</small>}
            </li>
          ))}
        </ol>
        {x.pie && <p className="fi-p">{x.pie}</p>}
      </div>
    );
  return (
    <div className={`fi fi-a ${hecho ? 'ya' : ''}`}>
      <span className="t">
        <b>{x.t}</b>
        {x.sub && <small>{x.sub}</small>}
      </span>
      {hecho ? (
        <em>{hecho}</em>
      ) : (
        <Boton
          tono="naranja"
          disabled={va}
          onClick={async () => {
            setVa(true);
            try {
              const r = await x.fn();
              if (r) {
                setHecho(r);
                toque.success();
              }
            } catch (e) {
              reportar(e, 'ayudante');
              setHecho('No se pudo. Hazlo desde su pantalla');
            }
            setVa(false);
          }}
        >
          {x.b}
        </Boton>
      )}
    </div>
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
