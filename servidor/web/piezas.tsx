import type { ComponentChildren } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import ANCHOS from './marca/anchos.json';
import FOTOS from './marca/fotos.json';
import GOTA from './marca/gota.json';
import logo from './marca/logo.json';

const [W, H] = logo.vb;
export const Logo = ({ c = '' }: { c?: string }) => (
  <svg class={`logo ${c}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Prenzao">
    <use href="#lg" />
  </svg>
);
/** Los trazos de la marca van una sola vez en la página y se reusan. */
export const Trazos = () => (
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <symbol id="lg" viewBox={`0 0 ${W} ${H}`}>
      <path fill-rule="evenodd" d={logo.d} />
    </symbol>
    <symbol id="pn" viewBox="0 0 2523.7 352">
      <path d={logo.pan} />
    </symbol>
    <symbol id="gt" viewBox="0 0 128 235">
      <path d={GOTA.d} />
    </symbol>
  </svg>
);
export const Boton = ({
  children,
  c = '',
  ...p
}: {
  children: ComponentChildren;
  c?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  'aria-label'?: string;
}) => (
  <button type="button" class={`btn ${c}`} {...p}>
    {children}
  </button>
);
type F = [number, number, string];
/** La foto llega en el tamaño justo para cada pantalla. Mientras tanto se ve su mancha de color, que ya viene en la página. */
export const Foto = ({ id, pronto, alt = '', grande, m }: { id?: string; pronto?: boolean; alt?: string; grande?: boolean; m?: string }) => {
  const f = id ? (FOTOS as unknown as Record<string, F>)[id] : undefined;
  if (!f) return null;
  const s = (e: string) => (grande ? `/fotos/${id}-s.${e} 340w, /fotos/${id}.${e} 800w` : `/fotos/${id}-s.${e}`);
  return (
    <picture class="ft" style={{ '--q': `url(data:image/webp;base64,${f[2]})` }}>
      <source type="image/avif" srcset={s('avif')} sizes={grande ? (m ?? '(min-width: 46rem) 40rem, 90vw') : undefined} />
      <img
        src={`/fotos/${id}${grande ? '' : '-s'}.webp`}
        width={f[0]}
        height={f[1]}
        alt={alt}
        loading={pronto ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={(e) => (e.currentTarget.parentElement as HTMLElement).classList.add('ok')}
        ref={(e) => {
          if (e?.complete && e.naturalWidth) e.parentElement?.classList.add('ok');
        }}
      />
    </picture>
  );
};
/** El teclado no se sale de la ventana abierta, y al cerrarla vuelve a donde estaba. */
export function useTrampa(ref: { current: HTMLElement | null }, cerrar: () => void) {
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return cerrar();
      if (e.key !== 'Tab' || !ref.current) return;
      const l = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, select, textarea')].filter(
          (x) => x.offsetParent,
        ),
        a = document.activeElement as HTMLElement;
      if (!l.length) return;
      if (!ref.current.contains(a) || (e.shiftKey ? a === l[0] || a === ref.current : a === l[l.length - 1])) {
        e.preventDefault();
        (e.shiftKey ? l[l.length - 1] : l[0]).focus();
      }
    };
    addEventListener('keydown', f);
    return () => {
      removeEventListener('keydown', f);
      antes?.focus?.({ preventScroll: true });
    };
  }, []);
}
export const vibra = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* sin vibración */
  }
};

/** El pan de arriba del logo, tal cual. El de abajo es el mismo, volteado. */
export const Pan = ({ aba }: { aba?: boolean }) => (
  <svg class={aba ? 'pan aba' : 'pan arr'} viewBox="0 0 2523.7 352" aria-hidden="true">
    <use href="#pn" />
  </svg>
);
export const ingDe = (p: Pick<PlatoWeb, 'ing'>) => (p.ing ?? []).filter((x) => !/^pan\b/i.test(x));

/** Un nombre largo va en dos renglones: así la letra no se vuelve hormiga. */
const parte = (x: string) => {
  if (x.length < 18) return [x];
  const p = x.split(' ');
  let k = 1,
    m = 99;
  for (let i = 1; i < p.length; i++) {
    const d = Math.abs(p.slice(0, i).join(' ').length - p.slice(i).join(' ').length) + (/^(de|con|y)$/i.test(p[i - 1]) ? 9 : 0);
    if (d < m) {
      m = d;
      k = i;
    }
  }
  return [p.slice(0, k).join(' '), p.slice(k).join(' ')];
};
/** Cuánto mide un texto en la letra Prenzao, en emes. Viene medido de la fuente: sirve antes de que cargue. */
export const mide = (t: string, de: 'b' | 'p' = 'b') => {
  let a = 0;
  for (const c of t) a += (ANCHOS[de] as Record<string, number>)[c] ?? 60;
  return a / 100;
};
const ancho = (t: string) => mide(t, 'p') * 1.02;
/** El sándwich hecho con la letra: lo mismo que hace el logo, con lo que lleva cada plato. Cada renglón llena el ancho del pan. */
export function Letras({ l, sin = [], alTocar, cierra }: { l: string[]; sin?: string[]; alTocar?: (n: string) => void; cierra?: boolean }) {
  const filas = useMemo(() => {
    const f: string[][] = [];
    let u = 99;
    for (const x of l) {
      if (u + x.length <= 15) {
        f[f.length - 1].push(x);
        u += x.length;
      } else {
        f.push([x]);
        u = x.length;
      }
    }
    return f.map((r) => ({ r, em: r.length > 1 ? r.reduce((a, x) => a + ancho(x), 0) + (r.length - 1) * 0.38 : 0 }));
  }, [l.join()]);
  let k = 0;
  return (
    <div class={`letras ${cierra ? 'cierra-l' : ''}`}>
      <div class="ls">
        {filas.map(({ r, em }, i) => (
          <p key={r.join()} style={{ '--em': em || 9, '--i': i }}>
            {r.map((x) => {
              const c = `t${k++ % 2}`,
                T = parte(x).map((y, j) => (
                  <>
                    {j > 0 && ' '}
                    <u key={y} style={{ '--em': em || ancho(y) }}>
                      {y}
                    </u>
                  </>
                ));
              return alTocar ? (
                <button type="button" key={x} class={c} aria-pressed={!sin.includes(x)} onClick={() => alTocar(x)}>
                  {T}
                </button>
              ) : (
                <span key={x} class={`${c} ${sin.includes(x) ? 'va' : ''}`}>
                  {T}
                </span>
              );
            })}
          </p>
        ))}
      </div>
    </div>
  );
}

export const GotaS = ({ c }: { c?: string }) => (
  <svg class={c} viewBox="0 0 128 235" aria-hidden="true">
    <use href="#gt" />
  </svg>
);
/** Una palabra que llena el ancho que tenga, como la letra dentro del logo. */
export const Llena = ({ t, max = 99 }: { t: string; max?: number }) => (
  <span class="llena" style={{ '--em': Math.max(mide(t), 96 / max) }}>
    {t}
  </span>
);
/** La letra misma se prensa: usa el eje PRNS de la fuente Prenzao. Sin adornos alrededor. */
export const Prensado = ({ children, quieto, c = '' }: { children: ComponentChildren; quieto?: boolean; c?: string }) => (
  <span class={`pz ${quieto ? '' : 'va-pz'} ${c}`}>
    <span class="pz-m">{children}</span>
  </span>
);
/** El número del pedido. La W va en la letra de texto, que a lo lejos no se confunde con una H. */
export const Num = ({ n }: { n: number | string }) => (
  <span class="num-w">
    <i>W</i>
    {n}
  </span>
);
/** El encaje: la barra repite por fuera la curva de la «I» que lleva adentro, como el 1 y el 6 de la letra. */
export const Encaje = ({ children, c = '', ...p }: { children: ComponentChildren; c?: string; key?: string }) => (
  <div class={`enc ${c}`} {...p}>
    {children}
  </div>
);

/** Una de las fotos aprobadas, en el tamaño que el celular necesita. */
export const Escena = ({
  n,
  w,
  h,
  a,
  alt,
  m = '100vw',
  c,
}: {
  n: string;
  w: number;
  h: number;
  a: [number, number];
  alt: string;
  m?: string;
  c?: string;
}) => (
  <picture class={c}>
    <source type="image/avif" srcset={`/sitio/${n}-${a[0]}.avif ${a[0]}w, /sitio/${n}-${a[1]}.avif ${a[1]}w`} sizes={m} />
    <img
      src={`/sitio/${n}-${a[0]}.webp`}
      srcset={`/sitio/${n}-${a[0]}.webp ${a[0]}w, /sitio/${n}-${a[1]}.webp ${a[1]}w`}
      sizes={m}
      width={w}
      height={h}
      loading="lazy"
      decoding="async"
      alt={alt}
    />
  </picture>
);
