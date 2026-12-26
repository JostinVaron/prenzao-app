// El pedido se ve: servido en la mesa, empacado con rayos X o andando en la moto. Todo con fotos y renders propios, sin motor 3D.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { Moto } from './Barra';
import type { Linea, Menu } from './datos';
import { Logo } from './piezas';

const CON = new Set(
  'combo-papas-y-gaseosa hamburguesa-criolla hamburguesa-de-la-casa hamburguesa-especial hamburguesa-sencilla hotdog-especial hotdog-hawaiano hotdog-sencillo mazorcada patacon-mixto patacon-sencillo prenzado-colombiano prenzado-de-la-casa prenzado-desmechado prenzado-ligero prenzado-mexicano prenzado-mixto prenzado-pernil-ahumado prenzado-pollo prenzado-pollo-champinon prenzado-pollo-teriyaki prenzado-pollo-tocineta prenzado-seitan prenzado-super-dely prenzado-tropical salchipapa-chiripapa-costeno salchipapa-de-la-casa salchipapa-sencillo'.split(
    ' ',
  ),
);
export const tieneBandeja = (id: string) => CON.has(id);
/** Un plato en su bandeja negra, con el papel del logo. Fondo transparente: se posa donde haga falta. */
export const Bandeja = ({ id, alt = '', m = '90vw', pronto, c = '' }: { id: string; alt?: string; m?: string; pronto?: boolean; c?: string }) => (
  <picture class={`bj ${c}`}>
    <source type="image/avif" srcset={`/bandeja/${id}-520.avif 520w, /bandeja/${id}-1000.avif 1000w`} sizes={m} />
    <img
      src={`/bandeja/${id}-520.webp`}
      srcset={`/bandeja/${id}-520.webp 520w, /bandeja/${id}-1000.webp 1000w`}
      sizes={m}
      width={1000}
      height={920}
      alt={alt}
      draggable={false}
      decoding="async"
      loading={pronto ? 'eager' : 'lazy'}
      {...(pronto ? { fetchpriority: 'high' } : {})}
    />
  </picture>
);

export type Como = 'aqui' | 'llevar' | 'domicilio';
/** Lo pedido, unidad por unidad, hasta seis: después se dice cuántos más van. */
const unidades = (lineas: Linea[], de: (id: string) => PlatoWeb | undefined) => {
  const l: { k: string; id: string; foto?: string }[] = [];
  for (const x of lineas)
    for (let i = 0; i < x.qty; i++) {
      const p = de(x.id);
      if (p) l.push({ k: `${x.k}-${i}`, id: x.id, foto: p.foto });
      for (const e of x.extras) {
        const q = de(e);
        if (q && tieneBandeja(e)) l.push({ k: `${x.k}-${i}-${e}`, id: e, foto: q.foto });
      }
    }
  return l;
};
export function Escenario({ m, lineas, como, c = '' }: { m: Menu; lineas: Linea[]; como: Como; c?: string }) {
  const de = (id: string) => m.platos.find((x) => x.id === id);
  const u = unidades(lineas, de),
    ve = u.filter((x) => tieneBandeja(x.id) || x.foto).slice(0, 6),
    mas = u.length - ve.length;
  return (
    <div class={`esc e-${como} ${c}`} aria-hidden="true">
      {como === 'aqui' ? <Mesa l={ve} /> : como === 'llevar' ? <Bolsa l={ve} /> : <Calle />}
      {mas > 0 && como !== 'domicilio' && <span class="esc-mas">y {mas} más</span>}
    </div>
  );
}
type U = { k: string; id: string; foto?: string };
const Mesa = ({ l }: { l: U[] }) => (
  <div class={`mesa n${l.length}`}>
    {l.map((x) => (tieneBandeja(x.id) ? <Bandeja key={x.k} id={x.id} pronto m={l.length > 2 ? '48vw' : l.length > 1 ? '62vw' : '92vw'} /> : null))}
  </div>
);
/** La bolsa de papel. El círculo la atraviesa: adentro se ve lo que pidió. Se mueve sola y también con el dedo. */
function Bolsa({ l }: { l: U[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [mano, setMano] = useState(false);
  const mueve = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    ref.current!.style.setProperty('--x', `${((e.clientX - r.left) / r.width) * 100}%`);
    ref.current!.style.setProperty('--y', `${((e.clientY - r.top) / r.height) * 100}%`);
    setMano(true);
  };
  return (
    <div class={`bolsa-x ${mano ? 'mano' : ''}`} ref={ref} onPointerMove={mueve} onPointerDown={mueve}>
      <div class="bx-d">
        {l.slice(0, 4).map((x, i) => (
          <img key={x.k} src={`/fotos/${x.foto}.webp`} alt="" style={{ '--i': i, '--n': Math.min(4, l.length) }} decoding="async" />
        ))}
      </div>
      <div class="bx-f">
        <img src="/sitio/bolsa.webp" width={590} height={700} alt="" />
        <Logo />
      </div>
      <i class="bx-l" />
    </div>
  );
}
const Calle = () => (
  <div class="calle">
    <i class="luces" />
    <Moto c="g" />
    <i class="piso" />
  </div>
);

/** Corre una vez cuando la pieza entra en pantalla. */
export function useLlega<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [ya, setYa] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => e.isIntersecting && (setYa(true), o.disconnect()), { threshold: 0.35 });
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return { ref, ya };
}
