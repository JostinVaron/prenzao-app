// Las secciones del inicio, armadas con lo que la marca ya tiene: panes, capas, ola y letra. Nada de tarjetas en fila.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { PlatoWeb } from '../src/tipos';
import { COMBO, EXTRAS, plata, type Menu, type Sede } from './datos';
import { Boton, Escena, Foto, ingDe, Letras, Llena, mide, Pan, vibra } from './piezas';
import { A, type Ir } from './Sitio';

const CAPA: Record<string, [string, string]> = {
  // color de la capa y qué foto la cuenta
  prenzados: ['n', 'prenzado-de-la-casa'],
  hamburguesas: ['e', 'hamburguesa-criolla'],
  hotdogs: ['d', 'hotdog-sencillo'],
  salchipapas: ['a', 'salchipapa-de-la-casa'],
  patacones: ['n', 'patacon-mixto'],
  mazorcada: ['e', 'mazorcada'],
  bebidas: ['a', 'limonada-natural'],
};
/** La carta entera es un prenzao: cada categoría es una capa, y la que más platos tiene es la más gruesa. */
export function Torre({ m, sede, ir }: { m: Menu; sede: Sede; ir: Ir }) {
  const l = m.cats
    .filter((c) => c.id !== EXTRAS)
    .map((c) => ({ c, p: m.platos.filter((p) => p.cat === c.id && p.precio[sede.id] > 0) }))
    .filter((x) => x.p.length);
  return (
    <section class="torre" aria-label="La carta por capas">
      <Pan />
      <nav>
        {l.map(({ c, p }, k) => {
          const [col, foto] = CAPA[c.id] ?? ['neda'[k % 4], p[0].foto ?? ''];
          const f = m.platos.some((x) => x.foto === foto) ? foto : p[0].foto;
          return (
            <A
              key={c.id}
              a={`/carta#${c.id}`}
              ir={ir}
              c={`capa k-${col}`}
              s={{ '--n': Math.min(13, p.length), '--em': mide(c.nombre.toUpperCase()) }}
            >
              <b>{c.nombre.toUpperCase()}</b>
              <span class="capa-d">
                {p.length > 1 ? 'Desde ' : ''}
                {plata(Math.min(...p.map((x) => x.precio[sede.id])))}
              </span>
              <span class="capa-f">
                <Foto id={f} />
              </span>
            </A>
          );
        })}
      </nav>
      <Pan aba />
    </section>
  );
}

/** Se arma de verdad, aquí mismo: lo que se toca se va, y así llega a la cocina. */
export function Arma({ m, sede, abrir }: { m: Menu; sede: Sede; abrir: (p: PlatoWeb, sin: string[]) => void }) {
  const l = m.platos.filter((p) => p.cat === 'prenzados' && p.precio[sede.id] > 0 && ingDe(p).length > 2);
  const [i, setI] = useState(0),
    [sin, setSin] = useState<string[]>([]),
    [solo, setSolo] = useState(true);
  const ref = useRef<HTMLElement>(null),
    p = l[i % (l.length || 1)];
  // una vez, al llegar: una capa se tacha y vuelve sola, para que se entienda que se toca
  useEffect(() => {
    if (!p || !solo || !ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t: ReturnType<typeof setTimeout>[] = [];
    const o = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        o.disconnect();
        const x = ingDe(p).find((y) => /tomate|cebolla|lechuga/i.test(y)) ?? ingDe(p)[0];
        t.push(
          setTimeout(() => setSin([x]), 900),
          setTimeout(() => {
            setSin([]);
            setSolo(false);
          }, 2300),
        );
      },
      { threshold: 0.6 },
    );
    o.observe(ref.current);
    return () => {
      o.disconnect();
      t.forEach(clearTimeout);
    };
  }, [solo]);
  if (!p) return null;
  const tocar = (x: string) => {
    vibra(8);
    setSolo(false);
    setSin(sin.includes(x) ? sin.filter((y) => y !== x) : [...sin, x]);
  };
  return (
    <section class="bloque arma-b" ref={ref}>
      <div class="arma-x">
        <Letras l={ingDe(p)} sin={sin} alTocar={tocar} />
      </div>
      <div>
        <h2>Quítale lo que no te guste</h2>
        <p>Este es el {p.corto}. Toca una capa y se va.</p>
        <div class="fila">
          <Boton c="g claro" onClick={() => abrir(p, sin)}>
            {sin.length ? 'Pedirlo así' : `Pedirlo, ${plata(p.precio[sede.id])}`}
          </Boton>
          {l.length > 1 && (
            <button
              type="button"
              class="otro"
              onClick={() => {
                vibra(8);
                setSolo(false);
                setSin([]);
                setI(i + 1);
              }}
            >
              Ver otro
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
/** La comida de cerca, apenas se baja: es lo que abre el hambre. El plato de la foto es el que se pide. */
export function Corte({ m, sede, abrir }: { m: Menu; sede: Sede; abrir: (p: PlatoWeb) => void }) {
  const p = m.platos.find((x) => x.id === 'prenzado-pollo-teriyaki'),
    v = p?.precio[sede.id],
    u = '/sitio/queso';
  return p && v ? (
    <section class="corte">
      <div>
        <h2>
          <Llena t="MIRA" />
          <Llena t="ADENTRO" />
        </h2>
        <Boton c="g" onClick={() => abrir(p)}>
          {p.nombre}, {plata(v)}
        </Boton>
      </div>
      <picture>
        <source
          media="(max-width: 47.99rem)"
          type="image/avif"
          srcset={`${u}-c-720.avif 720w, ${u}-c-1100.avif 1100w`}
          sizes="100vw"
          width="1100"
          height="1100"
        />
        <source media="(max-width: 47.99rem)" srcset={`${u}-c-720.webp 720w, ${u}-c-1100.webp 1100w`} sizes="100vw" width="1100" height="1100" />
        <source type="image/avif" srcset={`${u}-1200.avif 1200w, ${u}-1920.avif 1920w`} sizes="100vw" />
        <img
          src={`${u}-1200.webp`}
          srcset={`${u}-1200.webp 1200w, ${u}-1920.webp 1920w`}
          sizes="100vw"
          width="1920"
          height="1280"
          loading="lazy"
          decoding="async"
          alt={`${p.nombre} partido en dos, con el queso derretido estirándose entre las mitades`}
        />
      </picture>
    </section>
  ) : null;
}
export function Combo({ m, sede, ir }: { m: Menu; sede: Sede; ir: Ir }) {
  const c = m.platos.find((p) => p.id === COMBO),
    v = c?.precio[sede.id];
  return c && v ? (
    <section class="comb">
      <Foto id={COMBO} grande m="(min-width: 46rem) 26rem, 60vw" />
      <div>
        <h2>
          <Llena t="CON PAPAS" />
          <Llena t="Y GASEOSA" />
        </h2>
        <p>{plata(v)} más, en cualquier plato.</p>
        <Boton c="g" onClick={() => ir('/carta')}>
          Escoger el plato
        </Boton>
      </div>
    </section>
  ) : null;
}
/** Una palabra enorme que la prensa aplasta cuando llega a la pantalla. */
function Paso({ t, children }: { t: string; children: ComponentChildren }) {
  const ref = useRef<HTMLLIElement>(null),
    [ve, setVe] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVe(true);
          o.disconnect();
        }
      },
      { threshold: 0.55 },
    );
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return (
    <li ref={ref} class={ve ? 've' : ''}>
      <h3>
        <Llena t={t} />
      </h3>
      <p>{children}</p>
    </li>
  );
}
export const Pasos = ({ m, ir }: { m: Menu; ir: Ir }) => (
  <section class="pasos" id="como">
    <h2 class="oculto">Cómo se pide</h2>
    <ol>
      <Paso t="PIDES">Aquí mismo, o con el QR de tu mesa. No hay que descargar nada.</Paso>
      <Paso t="PAGAS">Por Bre-B{m.pasarela ? ', PSE o tarjeta' : ''} o en efectivo. Vale lo mismo que en la carta.</Paso>
      <Paso t="TE SIRVEN">Ves en vivo cuándo entra a la plancha y cuándo sale.</Paso>
    </ol>
    <Escena
      c="bolsa-k"
      n="bolsa"
      w={1100}
      h={1160}
      a={[640, 1100]}
      m="(min-width: 56rem) 36rem, 92vw"
      alt="Un prenzao partido en dos, delante de su bolsa de papel"
    />
    <A a="/carta" ir={ir} c="btn g">
      Pedir ya
    </A>
  </section>
);
