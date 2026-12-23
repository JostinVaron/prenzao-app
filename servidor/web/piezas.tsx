import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import logo from './marca/logo.json';

const [W, H] = logo.vb;
export const Logo = ({ alto = 48 }: { alto?: number }) => <svg class="logo" viewBox={`0 0 ${W} ${H}`} style={{ height: `${alto / 16}rem`, width: `${(alto * W) / H / 16}rem` }} role="img" aria-label="Prenzao"><path fill-rule="evenodd" d={logo.d} /></svg>;
const P = logo.piezas;
const FILAS = [[P[0]], [P[1] + P[2], P[3] + P[4], P[5], P[6]], [P[7], P[8] + P[9], P[10] + P[11], P[12]]];
export const LogoVivo = () => <svg class="logo vivo" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Prenzao">{FILAS.map((f, i) => <g key={i} class={`f${i}`}>{f.map((d, k) => <path key={k} fill-rule="evenodd" d={d} />)}</g>)}</svg>;
/** El pan del logo. El de abajo es el mismo, volteado: «pan espejo». */
export const Pan = ({ aba, class: c = '' }: { aba?: boolean; class?: string }) => <svg class={`pan ${aba ? 'aba' : 'arr'} ${c}`} viewBox="0 0 2523.7 352" preserveAspectRatio="none" aria-hidden="true"><path d={P[0]} /></svg>;

export const Boton = ({ children, class: c = '', ...p }: { children: ComponentChildren; class?: string; onClick?: () => void; disabled?: boolean; type?: 'button' | 'submit'; 'aria-label'?: string }) => <button type="button" class={`btn ${c}`} {...p}><span>{children}</span></button>;
export const Foto = ({ id, pronto }: { id?: string; pronto?: boolean }) => (id ? <img src={`/fotos/${id}.webp`} alt="" loading={pronto ? 'eager' : 'lazy'} decoding="async" draggable={false} /> : null);

/** La palabra llena el ancho del sándwich, como en el logo. */
export function Palabra({ children }: { children: string }) {
  const r = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const e = r.current!, c = e.parentElement!;
    const medir = () => {
      e.style.fontSize = '100px';
      const cs = getComputedStyle(c), a = c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = c.clientHeight;
      e.style.fontSize = `${Math.min((a / e.scrollWidth) * 100, h * 0.86)}px`;
    };
    medir();
    void document.fonts?.ready.then(medir);
    const o = new ResizeObserver(medir);
    o.observe(c);
    return () => o.disconnect();
  }, [children]);
  return <span class="pal" ref={r}>{children}</span>;
}
export const vibra = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* sin vibración */ } };
