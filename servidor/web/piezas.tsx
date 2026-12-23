import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { dibujo, MEDIDA, ORDEN, tipoDe, type Tipo } from './capas';
import logo from './marca/logo.json';

const [W, H] = logo.vb;
export const Logo = ({ c = '' }: { c?: string }) => <svg class={`logo ${c}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Prenzao"><path fill-rule="evenodd" d={logo.d} /></svg>;
export const Boton = ({ children, c = '', ...p }: { children: ComponentChildren; c?: string; onClick?: () => void; disabled?: boolean; type?: 'button' | 'submit'; 'aria-label'?: string }) => <button type="button" class={`btn ${c}`} {...p}>{children}</button>;
export const Foto = ({ id, pronto, alt = '' }: { id?: string; pronto?: boolean; alt?: string }) => (id ? <img src={`/fotos/${id}.webp`} alt={alt} loading={pronto ? 'eager' : 'lazy'} decoding="async" draggable={false} /> : null);
export const vibra = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* sin vibración */ } };

type Clave = Tipo | 'arriba' | 'arribaH' | 'abajo' | 'abajoH' | 'bandeja';
const Capa = ({ t }: { t: Clave }) => <svg viewBox={`0 0 340 ${MEDIDA[t][0]}`} preserveAspectRatio="none" aria-hidden="true" dangerouslySetInnerHTML={{ __html: dibujo(t) }} />;
export const seArma = (p: PlatoWeb) => (p.ing ?? []).filter((x) => !/^pan\b/i.test(x) && tipoDe(x)).length > 1;
/** Ingredientes en el orden en que se arman, de arriba hacia abajo. */
export const enCapas = (ing: string[]) => ing.filter((x) => !/^pan\b/i.test(x)).map((n) => ({ n, t: tipoDe(n) })).sort((a, b) => (b.t ? ORDEN.indexOf(b.t) : -1) - (a.t ? ORDEN.indexOf(a.t) : -1));
/** El plato ilustrado. Lo que se quita sale volando; lo que se agrega cae encima. */
/** La prensa: baja, marca el pan y sube. */
export const Prensa = () => <svg class="pr" viewBox="0 0 380 170" aria-hidden="true"><path d="M120 62V38Q120 14 144 14H236Q260 14 260 38V62" fill="none" stroke="#30261d" stroke-width="16" /><rect x="136" y="2" width="108" height="26" rx="13" fill="#e65404" /><rect x="14" y="58" width="352" height="58" rx="20" fill="#30261d" /><rect x="34" y="70" width="226" height="8" rx="4" fill="#6b4a30" /><rect x="2" y="108" width="376" height="32" rx="10" fill="#4d3a2a" />{[...Array(12)].map((_, i) => <rect key={i} x={12 + i * 30.4} y="134" width="21" height="16" rx="5" fill="#30261d" />)}</svg>;
export function Plato({ p, sin = [], mas = [], alTocar, vuelta = 0, prensa }: { prensa?: boolean; p: Pick<PlatoWeb, 'cat' | 'ing'>; sin?: string[]; mas?: string[]; alTocar?: (n: string) => void; vuelta?: number }) {
  const pan: [Clave | null, Clave] = p.cat === 'hamburguesas' ? ['arribaH', 'abajoH'] : p.cat === 'prenzados' || p.cat === 'hotdogs' ? ['arriba', 'abajo'] : [null, 'bandeja'];
  const l = useMemo(() => enCapas(p.ing ?? []).filter((x) => x.t), [p.ing]);
  const todas: { k: string; t: Clave; n?: string }[] = [...(pan[0] ? [{ k: 'arr', t: pan[0] }] : []), ...mas.map((n) => ({ k: `+${n}`, t: (tipoDe(n) ?? 'salsa') as Clave })), ...l.map((x) => ({ k: x.n, t: x.t as Clave, n: x.n })), { k: 'aba', t: pan[1] }];
  return (
    <div class="plt" key={vuelta}><div class="plt-c">{prensa && <Prensa />}
      {todas.map((c, i) => { const [h, tapa] = MEDIDA[c.t], va = !!c.n && sin.includes(c.n); return (
        <div key={c.k} class={`cp ${c.k === 'arr' ? 'arr' : ''} ${c.k === 'aba' ? 'aba' : ''} ${va ? 'va' : ''}`} style={{ '--h': h, '--t': i === todas.length - 1 ? 0 : tapa, '--i': todas.length - 1 - i, zIndex: 60 - i }} onClick={c.n && alTocar ? () => alTocar(c.n!) : undefined}><Capa t={c.t} /></div>); })}
    </div></div>
  );
}
