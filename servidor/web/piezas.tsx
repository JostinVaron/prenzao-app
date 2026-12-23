import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import logo from './marca/logo.json';

const [W, H] = logo.vb;
export const Logo = ({ c = '' }: { c?: string }) => <svg class={`logo ${c}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Prenzao"><path fill-rule="evenodd" d={logo.d} /></svg>;
export const Boton = ({ children, c = '', ...p }: { children: ComponentChildren; c?: string; onClick?: () => void; disabled?: boolean; type?: 'button' | 'submit'; 'aria-label'?: string }) => <button type="button" class={`btn ${c}`} {...p}>{children}</button>;
export const Foto = ({ id, pronto, alt = '' }: { id?: string; pronto?: boolean; alt?: string }) => (id ? <img src={`/fotos/${id}.webp`} alt={alt} loading={pronto ? 'eager' : 'lazy'} decoding="async" draggable={false} /> : null);
export const vibra = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* sin vibración */ } };

/** El pan de arriba del logo, tal cual. El de abajo es el mismo, volteado. */
export const Pan = ({ aba }: { aba?: boolean }) => <svg class={aba ? 'pan aba' : 'pan arr'} viewBox="0 0 2523.7 352" aria-hidden="true"><path d={logo.pan} /></svg>;
export const ingDe = (p: Pick<PlatoWeb, 'ing'>) => (p.ing ?? []).filter((x) => !/^pan\b/i.test(x));

/** Un nombre largo va en dos renglones: así la letra no se vuelve hormiga. */
const parte = (x: string) => { if (x.length < 18) return [x]; const p = x.split(' '); let k = 1, m = 99; for (let i = 1; i < p.length; i++) { const d = Math.abs(p.slice(0, i).join(' ').length - p.slice(i).join(' ').length) + (/^(de|con|y)$/i.test(p[i - 1]) ? 9 : 0); if (d < m) { m = d; k = i; } } return [p.slice(0, k).join(' '), p.slice(k).join(' ')]; };
let regla: CanvasRenderingContext2D | null = null;
const ancho = (t: string) => { regla ??= document.createElement('canvas').getContext('2d'); if (!regla) return t.length * .66; regla.font = "100px Prensa, Prenzao"; return regla.measureText(t).width / 100; };
/** El sándwich hecho con la letra: lo mismo que hace el logo, con lo que lleva cada plato. Cada renglón llena el ancho del pan. */
export function Letras({ l, sin = [], alTocar, cierra }: { l: string[]; sin?: string[]; alTocar?: (n: string) => void; cierra?: boolean }) {
  const [lista, setLista] = useState(false);
  useEffect(() => { let v = true; void document.fonts?.load("20px Prensa", 'ñáé').then(() => v && setLista(true)); return () => { v = false; }; }, []);
  const filas = useMemo(() => {
    const f: string[][] = []; let u = 99;
    for (const x of l) { if (u + x.length <= 15) { f[f.length - 1].push(x); u += x.length; } else { f.push([x]); u = x.length; } }
    return f.map((r) => ({ r, em: r.length > 1 ? r.reduce((a, x) => a + ancho(x), 0) + (r.length - 1) * .38 : 0 }));
  }, [l.join(), lista]);
  let k = 0;
  return (
    <div class={`letras ${cierra ? 'cierra-l' : ''}`}><Pan /><div class="ls">{filas.map(({ r, em }, i) => <p key={r.join()} style={{ '--em': em || 9, '--i': i }}>{r.map((x) => { const c = `t${k++ % 2}`, T = parte(x).map((y) => <u key={y} style={{ '--em': em || ancho(y) }}>{y}</u>); return alTocar ? <button type="button" key={x} class={c} aria-pressed={!sin.includes(x)} aria-label={sin.includes(x) ? `Volver a poner ${x}` : `Quitar ${x}`} onClick={() => alTocar(x)}>{T}</button> : <span key={x} class={`${c} ${sin.includes(x) ? 'va' : ''}`}>{T}</span>; })}</p>)}</div><Pan aba /></div>
  );
}
/** Los dos panes del logo se cierran sobre lo que tengan en medio. */
export const Muerde = ({ children, on }: { children: ComponentChildren; on?: boolean }) => <div class={`muerde ${on ? 'on' : ''}`}><Pan />{children}<Pan aba /></div>;
