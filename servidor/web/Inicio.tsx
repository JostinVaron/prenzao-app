// El inicio: la mesa servida. Se escoge deslizando bandejas y se pide sin salir de aquí.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { acabado, EXTRAS, h12, memoria, plata, vende, type Linea, type Menu, type Sede } from './datos';
import { Bandeja, Escenario, tieneBandeja, useLlega, type Como } from './Escenario';
import { Encaje, vibra } from './piezas';
import { A, estadoSede, type Ir } from './Sitio';

const ORDEN = [
  'prenzado-mexicano',
  'hamburguesa-criolla',
  'salchipapa-de-la-casa',
  'hotdog-especial',
  'patacon-mixto',
  'prenzado-pollo-champinon',
  'mazorcada',
];
export const Precio = ({ v }: { v: number }) => {
  const t = plata(v).slice(1),
    k = t.lastIndexOf('.');
  return (
    <span class="precio" aria-label={plata(v)}>
      <sup>$</sup>
      {k < 0 ? t : t.slice(0, k + 1)}
      {k > 0 && <sup>{t.slice(k + 1)}</sup>}
    </span>
  );
};

export function Inicio({
  m,
  s,
  lineas,
  sumar,
  abrir,
  repetir,
  ir,
}: {
  m: Menu;
  s: Sede;
  lineas: Linea[];
  sumar: (p: PlatoWeb) => void;
  abrir: (p: PlatoWeb) => void;
  repetir: (l: Linea[]) => void;
  ir: Ir;
}) {
  const l = useMemo(() => {
    const hay = m.platos.filter((p) => tieneBandeja(p.id) && p.cat !== EXTRAS && vende(m, p, s.id) && !acabado(m, p, s.id));
    const a = ORDEN.map((id) => hay.find((p) => p.id === id)).filter(Boolean) as PlatoWeb[];
    return a.length ? a : hay.slice(0, 6);
  }, [m, s.id]);
  const [i, setI] = useState(0);
  const riel = useRef<HTMLDivElement>(null);
  const p = l[Math.min(i, l.length - 1)];
  const n = p ? lineas.reduce((a, x) => a + (x.id === p.id ? x.qty : 0), 0) : 0;
  // quien ya pidió vuelve a lo suyo en un toque
  const [vez, setVez] = useState<Linea[] | null>(null);
  useEffect(() => {
    const x = memoria.leer<{ l: Linea[] } | null>('pz.siempre', null)?.l,
      ok = (y: Linea) => {
        const q = m.platos.find((z) => z.id === y.id);
        return q && vende(m, q, s.id) && !acabado(m, q, s.id);
      };
    setVez(x?.length && x.every(ok) ? x : null);
  }, [m.v, s.id]);
  const ve = (k: number) => {
    const r = riel.current,
      e = r?.children[k] as HTMLElement | undefined;
    if (r && e) r.scrollTo({ left: e.offsetLeft - (r.clientWidth - e.clientWidth) / 2, behavior: 'smooth' });
  };
  useEffect(() => {
    const r = riel.current;
    if (!r) return;
    let pide = 0;
    const f = () => {
      pide ||= requestAnimationFrame(() => {
        pide = 0;
        const c = r.scrollLeft + r.clientWidth / 2;
        let q = 0,
          d = 1e9;
        [...r.children].forEach((e, k) => {
          const x = Math.abs((e as HTMLElement).offsetLeft + (e as HTMLElement).clientWidth / 2 - c);
          if (x < d) ((d = x), (q = k));
        });
        setI(q);
      });
    };
    r.addEventListener('scroll', f, { passive: true });
    return () => r.removeEventListener('scroll', f);
  }, [l]);
  if (!p) return null;
  return (
    <main class="inicio">
      <link rel="preload" as="image" type="image/avif" href="/sitio/toscana.avif" fetchpriority="high" />
      <section class="ini" aria-label="Lo que sale de la plancha">
        <h1 class="lema">
          <span key={p.id}>Prenzaos</span>
        </h1>
        <div class="riel" ref={riel} tabIndex={0} role="group" aria-label="Desliza para ver más platos">
          {l.map((x, k) => (
            <button
              type="button"
              key={x.id}
              class={x === p ? 'on' : ''}
              tabIndex={x === p ? 0 : -1}
              aria-label={`Ver ${x.nombre}`}
              onClick={() => (x === p ? abrir(x) : ve(k))}
            >
              <Bandeja id={x.id} pronto={!k} m="(min-width: 62rem) 46vw, 96vw" />
            </button>
          ))}
        </div>
        <div class="ini-p">
          <div class="ini-n" aria-live="polite">
            <div>
              <h2 key={p.id}>{p.nombre}</h2>
              {vez && !lineas.length && (
                <button type="button" class="otra-vez" onClick={() => repetir(vez)}>
                  <span>
                    <b>Repetir</b> {vez.map((x) => `${x.qty} ${m.platos.find((z) => z.id === x.id)!.corto}`).join(', ')}
                  </span>
                </button>
              )}
            </div>
            <p class="puntos" aria-hidden="true">
              {l.map((x) => (
                <i key={x.id} class={x === p ? 'on' : ''} />
              ))}
            </p>
          </div>
          <Encaje>
            <span class="enc-t">
              <Precio v={p.precio[s.id]} />
            </span>
            <button type="button" class="btn g" onClick={() => sumar(p)}>
              {n ? `Otro, llevas ${n}` : 'Agregar'}
            </button>
          </Encaje>
        </div>
      </section>
      <Plancha />
      <Servida m={m} s={s} ir={ir} />
      <Donde m={m} p={p} ir={ir} />
      <section class="nace">
        <p>Nació en un tráiler, en un parque de Ciudad Bolívar. La segunda plancha va en El Tunal y todavía no abre.</p>
        <A a="/historia" ir={ir} c="btn claro g">
          Conoce la historia
        </A>
      </section>
      <Horas m={m} ir={ir} />
    </main>
  );
}

/** Cómo se hace, con la foto de la plancha: la placa baja y la palabra se aplasta con ella. */
export function Plancha() {
  const { ref, ya } = useLlega<HTMLElement>();
  return (
    <section class={`plan ${ya ? 'ya' : ''}`} ref={ref}>
      <h2>
        <span>Se saltea.</span> <span>Se rellena.</span> <span class="pr">Se prensa.</span>
      </h2>
      <div class="plan-f" aria-hidden="true">
        <img class="ab" src="/sitio/plancha-1400.webp" width={1400} height={621} alt="" loading="lazy" decoding="async" />
        <img class="ar" src="/sitio/plancha-1400.webp" width={1400} height={621} alt="" loading="lazy" decoding="async" />
      </div>
    </section>
  );
}

/** La carta por antojos: cada categoría es una bandeja puesta sobre la madera. */
function Servida({ m, s, ir }: { m: Menu; s: Sede; ir: Ir }) {
  const cats = m.cats
    .filter((c) => c.id !== EXTRAS && c.id !== 'bebidas')
    .map((c) => ({ ...c, l: m.platos.filter((p) => p.cat === c.id && vende(m, p, s.id)) }))
    .filter((c) => c.l.some((p) => tieneBandeja(p.id)));
  const foto: Record<string, string> = {
    prenzados: 'prenzado-de-la-casa',
    hamburguesas: 'hamburguesa-de-la-casa',
    hotdogs: 'hotdog-hawaiano',
    patacones: 'patacon-sencillo',
  };
  return (
    <section class="servida">
      <h2>¿Qué se te antoja?</h2>
      <div class="serv-l">
        {cats.map((c) => {
          const f = c.l.find((p) => p.id === foto[c.id]) ?? c.l.find((p) => tieneBandeja(p.id))!,
            de = Math.min(...c.l.map((p) => p.precio[s.id]));
          return (
            <A key={c.id} a={`/carta#${c.id}`} ir={ir}>
              <Bandeja id={f.id} m="(min-width: 62rem) 32vw, 60vw" />
              <b>{c.nombre}</b>
              <small>{c.l.length > 1 ? `${c.l.length} para escoger, desde ${plata(de)}` : plata(de)}</small>
            </A>
          );
        })}
      </div>
      <A a="/carta" ir={ir} c="btn g">
        Ver toda la carta
      </A>
    </section>
  );
}

const COMO: [Como, string, string][] = [
  ['domicilio', 'A domicilio', 'Sale recién hecho en la moto. Ves el valor del domicilio antes de pagar.'],
  ['llevar', 'Para llevar', 'Pides desde donde estés y pasas cuando te avisemos.'],
  ['aqui', 'En la mesa', 'En Tunal cada mesa tiene su código. Lo escaneas, pagas y te lo llevamos.'],
];
function Donde({ m, p, ir }: { m: Menu; p: PlatoWeb; ir: Ir }) {
  const [c, setC] = useState<Como>('domicilio');
  const combo = m.platos.find((x) => x.id === 'combo-papas-y-gaseosa');
  const lin: Linea[] = [{ k: 'a', id: p.id, qty: 1, sin: [], extras: combo ? [combo.id] : [] }];
  return (
    <section class="donde-c">
      <h2>¿Dónde te lo comes?</h2>
      <Escenario m={m} lineas={lin} como={c} key={c} />
      <div class="dc-t">
        <div class="tri" role="group" aria-label="Dónde te lo comes">
          {COMO.filter(([k]) => k !== 'aqui' || m.sedes.some((x) => x.id === 'tunal' && x.porque !== 'pronto')).map(([k, t]) => (
            <button
              type="button"
              key={k}
              aria-pressed={c === k}
              onClick={() => {
                vibra(8);
                setC(k);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <p>{COMO.find((x) => x[0] === c)![2]}</p>
        {c !== 'aqui' && (
          <A a="/carta" ir={ir} c="btn g">
            Pedir ahora
          </A>
        )}
      </div>
    </section>
  );
}

const min = (x = '0:00') => {
  const [h, k] = x.split(':').map(Number);
  return h * 60 + k;
};
/** Las sedes con su día dibujado: de qué hora a qué hora prende la plancha y dónde vamos ahora. */
export function Horas({ m, ir, solo }: { m: Menu; ir: Ir; solo?: boolean }) {
  const [ya, setYa] = useState<number | null>(null);
  useEffect(() => {
    const f = () => {
      const d = new Date(Date.now() - 5 * 3600000);
      setYa(d.getUTCHours() * 60 + d.getUTCMinutes());
    };
    f();
    const t = setInterval(f, 30000);
    return () => clearInterval(t);
  }, []);
  const D0 = 12 * 60,
    T = solo ? 'h2' : 'h3',
    pc = (x: number) => `${Math.max(0, Math.min(100, ((x - D0) / (1440 - D0)) * 100))}%`;
  return (
    <section class={`horas ${solo ? 'solo' : ''}`} id="sedes">
      {solo ? <h1>Dónde estamos</h1> : <h2>Dónde estamos</h2>}
      {m.sedes.map((s) => {
        const a = min(s.abre),
          c = min(s.cierra) || 1440;
        return (
          <article key={s.id}>
            <T>{s.nombre}</T>
            <p class={`est ${s.abierto && !s.para ? 'si' : ''}`}>{estadoSede(s)}</p>
            {s.abre && s.porque !== 'pronto' && (
              <div class="dia" role="img" aria-label={`Abre de ${h12(s.abre)} a ${h12(s.cierra)}`}>
                <span style={{ left: pc(a), right: `calc(100% - ${pc(c)})` }}>
                  <b>{h12(s.abre)}</b>
                  <b>{h12(s.cierra)}</b>
                </span>
                {ya !== null && ya >= D0 && <i style={{ left: pc(ya) }} />}
              </div>
            )}
            <p>{s.direccion}</p>
            <p class="fila" hidden={s.porque === 'pronto'}>
              <a
                class="btn"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.direccion}, ${s.id === 'trailer' ? 'Ciudad Bolívar, ' : ''}Bogotá`)}`}
                target="_blank"
                rel="noopener"
              >
                Cómo llegar
              </a>
              {s.whatsapp && (
                <a class="btn claro" href={`tel:+57${s.whatsapp}`}>
                  Llamar
                </a>
              )}
            </p>
          </article>
        );
      })}
      {!solo && (
        <p class="horas-m">
          <A a="/contacto" ir={ir}>
            Más formas de hablar con nosotros
          </A>
        </p>
      )}
    </section>
  );
}
