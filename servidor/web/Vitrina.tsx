// La vitrina: arriba la comida servida en grande, abajo la carta. El plato que queda pegado a la foto es el que se ve.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { acabado, EXTRAS, frase, plata, vende, type Linea, type Menu, type Sede } from './datos';
import { Bandeja, tieneBandeja } from './Escenario';
import MANCHAS from './marca/platos.json';
import { Foto, Llena, vibra } from './piezas';

const M = MANCHAS as Record<string, string>;
export const MEDIDAS = '(min-width: 62rem) 56vw, 84vw';
const juegoB = (id: string, e: string) => `/bandeja/${id}-520.${e} 520w, /bandeja/${id}-1000.${e} 1000w`;
const juego = (id: string, e: string) => `/platos/${id}-560.${e} 560w, /platos/${id}-900.${e} 900w, /platos/${id}-1400.${e} 1400w`;
/** El plato servido sobre su papel. Si un plato nuevo todavía no tiene mesa, sale su foto recortada. */
export const Servido = ({ p, c = '', pronto, m = MEDIDAS }: { p: PlatoWeb; c?: string; pronto?: boolean; m?: string }) =>
  tieneBandeja(p.id) ? (
    <Bandeja id={p.id} c={`sv ${c}`} pronto={pronto} m={m} alt={p.nombre} />
  ) : M[p.id] ? (
    <picture class={`sv ${c}`} style={{ backgroundImage: `url(data:image/webp;base64,${M[p.id]})` }}>
      <source type="image/avif" srcset={juego(p.id, 'avif')} sizes={m} />
      <img
        src={`/platos/${p.id}-900.webp`}
        width={900}
        height={900}
        alt={p.nombre}
        decoding="async"
        draggable={false}
        {...(pronto ? { fetchpriority: 'high' } : {})}
      />
    </picture>
  ) : (
    <span class={`sv solo ${c}`}>
      <Foto id={p.foto} pronto grande alt={p.nombre} />
    </span>
  );
const listas = new Map<string, Promise<void>>();
/** Trae la foto antes de mostrarla: nunca se ve a medias. */
const trae = (id: string) => {
  let x = listas.get(id);
  if (!x) {
    x = new Promise<void>((ok) => {
      if (!M[id]) return ok();
      const f = document.createElement('picture'),
        a = document.createElement('source'),
        i = new Image();
      a.type = 'image/avif';
      a.srcset = tieneBandeja(id) ? juegoB(id, 'avif') : juego(id, 'avif');
      a.sizes = MEDIDAS;
      f.appendChild(a);
      f.appendChild(i);
      i.onload = () => void i.decode().then(ok, ok);
      i.onerror = () => ok();
      i.src = tieneBandeja(id) ? `/bandeja/${id}-520.webp` : `/platos/${id}-900.webp`;
    });
    listas.set(id, x);
  }
  return x;
};
/** La curva naranja de la carta impresa: separa la mesa de la lista. */
const Curva = () => (
  <svg class="vi-o" viewBox="0 0 412 26" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 9C70 -1 128 1 206 8S342 19 412 7V26H0Z" />
  </svg>
);

export function Vitrina({
  m,
  s,
  lineas,
  abrir,
  sumar,
}: {
  m: Menu;
  s: Sede;
  lineas: Linea[];
  abrir: (p: PlatoWeb) => void;
  sumar: (p: PlatoWeb) => void;
}) {
  const cats = useMemo(
    () =>
      m.cats
        .filter((c) => c.id !== EXTRAS)
        .map((c) => ({ ...c, l: m.platos.filter((p) => p.cat === c.id && vende(m, p, s.id)) }))
        .filter((c) => c.l.length),
    [m, s.id],
  );
  const todos = useMemo(() => cats.flatMap((c) => c.l), [cats]);
  const [act, setAct] = useState(todos[0]?.id);
  const p = todos.find((x) => x.id === act) ?? todos[0];
  const [ve, setVe] = useState<{ a?: PlatoWeb; b?: PlatoWeb }>({ b: p });
  const [dos, setDos] = useState(false);
  const lista = useRef<HTMLDivElement>(null),
    mesa = useRef<HTMLElement>(null),
    riel = useRef<HTMLElement>(null);
  // qué plato está pegado a la foto
  useEffect(() => {
    const ul = lista.current,
      me = mesa.current;
    if (!ul || !me) return;
    let filas: [string, number][] = [],
      pide = 0,
      dos = false;
    const mira = () => {
      pide = 0;
      const y0 = ul.getBoundingClientRect().top,
        raya = (dos ? innerHeight * 0.3 : me.getBoundingClientRect().bottom + 30) - y0;
      let cual = filas[0]?.[0];
      for (const [id, a] of filas) {
        if (a > raya) break;
        cual = id;
      }
      if (cual) setAct(cual);
    };
    const mueve = () => {
      if (!pide) pide = requestAnimationFrame(mira);
    };
    const mide = () => {
      dos = matchMedia('(min-width: 62rem), (min-width: 40rem) and (max-height: 32rem)').matches;
      setDos(dos);
      const y0 = ul.getBoundingClientRect().top;
      filas = [...ul.querySelectorAll<HTMLElement>('[data-p]')].map((e) => {
        // el primero de cada categoría manda desde que asoma su título
        const t = e.previousElementSibling ? e : e.closest('.cat')!;
        return [e.dataset.p!, t.getBoundingClientRect().top - y0];
      });
      mueve();
    };
    const o = new ResizeObserver(mide);
    o.observe(ul);
    addEventListener('scroll', mueve, { passive: true });
    addEventListener('resize', mide);
    return () => {
      o.disconnect();
      cancelAnimationFrame(pide);
      removeEventListener('scroll', mueve);
      removeEventListener('resize', mide);
    };
  }, [todos]);
  // la foto cambia cuando la nueva ya llegó, y se van trayendo las vecinas
  useEffect(() => {
    if (!p) return;
    let vivo = true;
    void trae(p.id).then(() => vivo && setVe((v) => (v.b?.id === p.id ? { b: p } : { a: v.b, b: p })));
    const i = todos.indexOf(p),
      lento = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const t = setTimeout(
      () => {
        if (vivo && !lento) [1, 2, 3, -1].forEach((k) => todos[i + k] && void trae(todos[i + k].id));
      },
      i ? 60 : 900,
    );
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [p?.id]);
  useEffect(() => {
    const r = riel.current,
      e = r?.querySelector<HTMLElement>('[aria-current=true]');
    if (r && e) r.scrollTo({ left: e.offsetLeft - r.clientWidth / 2 + e.clientWidth / 2, behavior: 'smooth' });
  }, [p?.cat]);
  // las descripciones salen en la lista cuando la mayoría de los platos ya tiene la suya confirmada
  const dice = m.platos.filter((x) => x.ing).length > m.platos.length * 0.6;
  const lleva = (id: string) => lineas.reduce((a, l) => a + (l.id === id ? l.qty : 0), 0);
  if (!p) return null;
  return (
    <div class="vit">
      <section class="vi" ref={mesa}>
        <h1>
          <Llena t={((dos && cats.find((c) => c.id === p.cat)) || cats[0]).nombre.toUpperCase()} />
        </h1>
        <button type="button" class="vi-f" onClick={() => abrir(p)} aria-label={`Ver ${p.nombre}`} disabled={acabado(m, p, s.id)}>
          {ve.a && <Servido key={ve.a.id} p={ve.a} />}
          {ve.b && <Servido key={ve.b.id} p={ve.b} c={ve.a ? 'entra' : ''} pronto />}
        </button>
        <nav class="cats" ref={riel} aria-label="Categorías">
          {cats.map((c) => (
            <a
              key={c.id}
              href={`#${c.id}`}
              aria-current={p.cat === c.id}
              onClick={(e) => {
                e.preventDefault();
                vibra(8);
                document
                  .getElementById(c.id)
                  ?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
              }}
            >
              {c.nombre}
            </a>
          ))}
        </nav>
        <Curva />
      </section>
      <div class="lista" ref={lista}>
        {cats.map((c, i) => (
          <section key={c.id} class="cat">
            <h2 class={i ? '' : 'oculto'}>{c.nombre}</h2>
            <ul id={c.id}>
              {c.l.map((x) => {
                const ag = acabado(m, x, s.id),
                  n = lleva(x.id),
                  on = x.id === p.id;
                return (
                  <li key={x.id} data-p={x.id} class={`${on ? 'on' : ''} ${ag ? 'ag' : ''}`}>
                    <button
                      type="button"
                      class="tarj"
                      disabled={ag}
                      onClick={() => abrir(x)}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && setAct(x.id)}
                      onFocus={(e) => e.currentTarget.matches(':focus-visible') && setAct(x.id)}
                      aria-label={`${x.nombre}, ${ag ? 'se acabó por hoy' : plata(x.precio[s.id])}`}
                    >
                      <span>
                        <b>{x.corto}</b>
                        {x.frase ? <small>{x.frase}</small> : dice && x.ing && <small>{frase(x.ing.filter((y) => !/^pan\b/i.test(y)))}</small>}
                      </span>
                      <em>{ag ? 'Se acabó hoy' : plata(x.precio[s.id])}</em>
                    </button>
                    {!ag && (
                      <button
                        type="button"
                        class={`pon ${n ? 'n' : ''}`}
                        onClick={() => sumar(x)}
                        aria-label={n ? `${n} Otro ${x.nombre}` : `Agregar ${x.nombre}`}
                      >
                        <i>{n || '+'}</i> <span>{n ? 'Otro' : 'Agregar'}</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
