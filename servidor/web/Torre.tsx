// Las secciones del inicio, armadas con lo que la marca ya tiene: panes, capas, ola y letra. Nada de tarjetas en fila.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { PlatoWeb } from '../src/tipos';
import { COMBO, EXTRAS, plata, type Menu, type Sede } from './datos';
import { Boton, Foto, ingDe, Letras, Llena, mide, Pan, vibra } from './piezas';
import { A, type Ir } from './Sitio';

const CAPA: Record<string, [string, string]> = { // color de la capa y qué foto la cuenta
  prenzados: ['n', 'prenzado-de-la-casa'], hamburguesas: ['e', 'hamburguesa-criolla'], hotdogs: ['d', 'hotdog-sencillo'], salchipapas: ['v', 'salchipapa-de-la-casa'],
  patacones: ['n', 'patacon-mixto'], mazorcada: ['e', 'mazorcada'], bebidas: ['d', 'limonada-natural'],
};
/** La carta entera es un prenzao: cada categoría es una capa, y la que más platos tiene es la más gruesa. */
export function Torre({ m, sede, ir }: { m: Menu; sede: Sede; ir: Ir }) {
  const l = m.cats.filter((c) => c.id !== EXTRAS).map((c) => ({ c, p: m.platos.filter((p) => p.cat === c.id && p.precio[sede.id] > 0) })).filter((x) => x.p.length);
  return (
    <section class="torre" aria-label="La carta por capas"><Pan />
      <nav>{l.map(({ c, p }, k) => { const [col, foto] = CAPA[c.id] ?? ['ndev'[k % 4], p[0].foto ?? '']; const f = m.platos.some((x) => x.foto === foto) ? foto : p[0].foto;
        return <A key={c.id} a={`/carta#${c.id}`} ir={ir} c={`capa k-${col}`} s={{ '--n': Math.min(13, p.length), '--em': mide(c.nombre.toUpperCase()) }}><b>{c.nombre.toUpperCase()}</b><span class="capa-d">{p.length > 1 ? 'Desde ' : ''}{plata(Math.min(...p.map((x) => x.precio[sede.id])))}</span><span class="capa-f"><Foto id={f} /></span></A>; })}</nav>
      <Pan aba /></section>
  );
}

/** Se arma de verdad, aquí mismo: lo que se toca se va, y así llega a la cocina. */
export function Arma({ m, sede, abrir }: { m: Menu; sede: Sede; abrir: (p: PlatoWeb, sin: string[]) => void }) {
  const l = m.platos.filter((p) => p.cat === 'prenzados' && p.precio[sede.id] > 0 && ingDe(p).length > 2);
  const [i, setI] = useState(0), [sin, setSin] = useState<string[]>([]), [solo, setSolo] = useState(true);
  const ref = useRef<HTMLElement>(null), p = l[i % (l.length || 1)];
  // una vez, al llegar: una capa se tacha y vuelve sola, para que se entienda que se toca
  useEffect(() => {
    if (!p || !solo || !ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t: ReturnType<typeof setTimeout>[] = [];
    const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; o.disconnect(); const x = ingDe(p).find((y) => /tomate|cebolla|lechuga/i.test(y)) ?? ingDe(p)[0]; t.push(setTimeout(() => setSin([x]), 900), setTimeout(() => { setSin([]); setSolo(false); }, 2300)); }, { threshold: .6 });
    o.observe(ref.current); return () => { o.disconnect(); t.forEach(clearTimeout); };
  }, [solo]);
  if (!p) return null;
  const tocar = (x: string) => { vibra(8); setSolo(false); setSin(sin.includes(x) ? sin.filter((y) => y !== x) : [...sin, x]); };
  return (
    <section class="bloque arma-b" ref={ref}><div class="arma-x"><Letras l={ingDe(p)} sin={sin} alTocar={tocar} /></div>
      <div><h2>Quítale lo que no te guste</h2><p>Este es el {p.corto}. Toca una capa y se va.</p>
        <div class="fila"><Boton c="g claro" onClick={() => abrir(p, sin)}>{sin.length ? 'Pedirlo así' : `Pedirlo, ${plata(p.precio[sede.id])}`}</Boton>{l.length > 1 && <button type="button" class="otro" onClick={() => { vibra(8); setSolo(false); setSin([]); setI(i + 1); }}>Ver otro</button>}</div></div></section>
  );
}
/** La comida de cerca, apenas se baja: es lo que abre el hambre. El plato de la foto es el que se pide. */
export function Corte({ m, sede, abrir }: { m: Menu; sede: Sede; abrir: (p: PlatoWeb) => void }) {
  const p = m.platos.find((x) => x.id === 'prenzado-pollo-teriyaki'), v = p?.precio[sede.id], u = '/sitio/corte';
  return p && v ? <section class="corte"><div><h2><Llena t="MIRA" /><Llena t="ADENTRO" /></h2><Boton c="g" onClick={() => abrir(p)}>{p.nombre}, {plata(v)}</Boton></div>
    <picture><source type="image/avif" srcset={`${u}-s.avif 1000w, ${u}.avif 1624w`} sizes="(min-width: 56rem) 70vw, 165vw" /><img src={`${u}-s.webp`} srcset={`${u}-s.webp 1000w, ${u}.webp 1624w`} sizes="(min-width: 56rem) 70vw, 165vw" width="1624" height="725" loading="lazy" decoding="async" alt={`${p.nombre} partido por la mitad, visto de cerca`} /></picture></section> : null;
}
export function Combo({ m, sede, ir }: { m: Menu; sede: Sede; ir: Ir }) {
  const c = m.platos.find((p) => p.id === COMBO), v = c?.precio[sede.id];
  return c && v ? <section class="comb"><Foto id={COMBO} grande m="(min-width: 46rem) 26rem, 60vw" /><div><h2><Llena t="CON PAPAS" /><Llena t="Y GASEOSA" /></h2><p>{plata(v)} más, en cualquier plato.</p><Boton c="g" onClick={() => ir('/carta')}>Escoger el plato</Boton></div></section> : null;
}
/** Una palabra enorme que la prensa aplasta cuando llega a la pantalla. */
function Paso({ t, children }: { t: string; children: ComponentChildren }) {
  const ref = useRef<HTMLLIElement>(null), [ve, setVe] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVe(true); o.disconnect(); } }, { threshold: .55 }); if (ref.current) o.observe(ref.current); return () => o.disconnect(); }, []);
  return <li ref={ref} class={ve ? 've' : ''}><h3><Llena t={t} /></h3><p>{children}</p></li>;
}
export const Pasos = ({ m, ir }: { m: Menu; ir: Ir }) => (
  <section class="pasos" id="como"><h2 class="oculto">Cómo se pide</h2><ol><Paso t="PIDES">Aquí mismo, o con el QR de tu mesa. No hay que descargar nada.</Paso><Paso t="PAGAS">Por Bre-B{m.pasarela ? ', PSE o tarjeta' : ''} o en efectivo. Vale lo mismo que en la carta.</Paso><Paso t="TE SIRVEN">Ves en vivo cuándo entra a la plancha y cuándo sale.</Paso></ol><A a="/carta" ir={ir} c="btn g">Pedir ya</A></section>
);
