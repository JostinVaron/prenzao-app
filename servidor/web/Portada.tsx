// La portada: la palabra es el relleno. Los panes del logo se cierran sobre la letra y, al abrirse, sale el plato de verdad.
// Todo se mueve con transform y opacity: lo dibuja la tarjeta gráfica y no se traba en un celular sencillo.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { acabado, plata, type Menu, type Sede } from './datos';
import { Boton, Foto, GotaS, Llena, Pan, vibra } from './piezas';

const ORDEN = [
  'prenzado-mexicano',
  'hamburguesa-especial',
  'prenzado-pollo-teriyaki',
  'salchipapa-de-la-casa',
  'prenzado-desmechado',
  'patacon-mixto',
];
const TINTA = ['n', 'd', 'a', 'v'];

export function Portada({
  m,
  sede,
  abrir,
  pedir,
}: {
  m: Menu;
  sede: Sede;
  abrir: (p: PlatoWeb) => void;
  pedir: (c: 'domicilio' | 'llevar') => void;
}) {
  const l = ORDEN.map((id) => m.platos.find((p) => p.id === id)).filter(
    (p): p is PlatoWeb => !!p && p.precio[sede.id] > 0 && !acabado(m, p, sede.id),
  );
  const [i, setI] = useState(0); // 0 es la frase; de ahí en adelante, los platos
  const [antes, setAntes] = useState(0);
  const [fase, setFase] = useState<'' | 'cierra' | 'abre'>('');
  const ref = useRef<HTMLElement>(null),
    ve = useRef(false),
    n = l.length + 1;
  const tinta = (k: number) => (k ? TINTA[k % 4] : 'n');
  useEffect(() => {
    const o = new IntersectionObserver(
      ([e]) => {
        ve.current = e.isIntersecting;
      },
      { threshold: 0.35 },
    );
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let vivo = true;
    const t: ReturnType<typeof setTimeout>[] = [],
      en = (f: () => void, ms: number) => t.push(setTimeout(() => vivo && f(), ms));
    const sig = (i + 1) % n;
    const sigue = () => {
      if (!ve.current || document.hidden) return void en(sigue, 700);
      setFase('cierra');
      en(() => {
        setAntes(i);
        setI(sig);
        setFase('abre');
      }, 330);
    };
    // no se cierra hasta tener la siguiente foto: con mala señal la portada se queda quieta y completa, nunca a medias
    const t0 = Date.now();
    void (sig ? precarga(l[sig - 1].foto) : Promise.resolve()).then(() => vivo && en(sigue, Math.max(0, (i ? 3100 : 3800) - (Date.now() - t0))));
    return () => {
      vivo = false;
      t.forEach(clearTimeout);
    };
  }, [i, n]);
  const p = i ? l[i - 1] : null;
  return (
    <section class={`hx t-${tinta(i)} ${fase && `hx-${fase}`}`} ref={ref}>
      <i class={`hx-f f-${tinta(antes)}`} />
      <i key={i} class={`hx-f hx-w f-${tinta(i)}`} />
      <div class="hx-p">
        <Pan />
        <div class="hx-m">
          <h1 class={p ? 'fuera' : ''}>
            <Llena t="SAZÓN" /> <Llena t="COLOMBIANO" /> <Llena t="BIEN PRENZAO" />
          </h1>
          {p && (
            <button
              type="button"
              class="hx-d"
              key={p.id}
              onClick={() => {
                vibra(8);
                abrir(p);
              }}
              aria-label={`${p.nombre}, ${plata(p.precio[sede.id])}`}
            >
              <Llena t={p.corto.toUpperCase()} max={17} />
              <Foto id={p.foto} pronto grande />
            </button>
          )}
        </div>
        <Pan aba />
        {fase === 'abre' && (
          <span class="hx-g" key={i} aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <GotaS key={k} c={`g${k}`} />
            ))}
          </span>
        )}
      </div>
      <div class="hx-t">
        <p>
          {p ? (
            <>
              <b>{p.nombre}</b> {plata(p.precio[sede.id])}
            </>
          ) : (
            'Hecho al momento y a tu gusto.'
          )}
        </p>
        <div class="fila">
          <Boton c="g" onClick={() => pedir('domicilio')}>
            Pedir a domicilio
          </Boton>
          <Boton c="g claro" onClick={() => pedir('llevar')}>
            Pasar por él
          </Boton>
        </div>
      </div>
    </section>
  );
}
const ya = new Map<string, Promise<void>>();
/** Trae la foto en el mismo formato y tamaño que va a pedir la página: si no, se bajaría dos veces. */
const precarga = (id?: string) => {
  if (!id) return Promise.resolve();
  let x = ya.get(id);
  if (!x) {
    x = AVIF.then((av) => traer(id, av));
    ya.set(id, x);
  }
  return x;
};
const traer = (id: string, av: boolean) =>
  new Promise<void>((ok) => {
    const i = new Image(),
      e = av ? 'avif' : 'webp';
    i.onload = () => void i.decode().then(ok, ok);
    i.onerror = () => setTimeout(ok, 4000);
    if (av) {
      i.sizes = '(min-width: 46rem) 40rem, 90vw';
      i.srcset = `/fotos/${id}-s.${e} 340w, /fotos/${id}.${e} 800w`;
    } else i.src = `/fotos/${id}.${e}`;
  });
const AVIF =
  typeof Image === 'undefined'
    ? Promise.resolve(false)
    : new Promise<boolean>((ok) => {
        const i = new Image();
        i.onload = () => ok(i.width > 0);
        i.onerror = () => ok(false);
        i.src =
          'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAIQAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAQAAAAEAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAKW1kYXQSAAoIGAAGiAhoNCAyEx2Hh4Wd3HHHAsAAAJA1jjx9IcA=';
      });
