// Armar el plato: cae el pan, caen los ingredientes en capas de letra y al final se prensa. Es el logo hecho comida.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { acabado, bajo, COMBO, EXTRAS, plata, valor, vende, type Linea, type Menu } from './datos';
import { Boton, Foto, Palabra, Pan, vibra } from './piezas';

const TONO: [RegExp, string][] = [
  [/lechuga|jalape|piment|vegetal|hierba|cilantro/i, 'verde'], [/queso|ma[ií]z|pi[nñ]a|papa|papita|pl[aá]tan|patac|huevo/i, 'dorado'],
  [/tomate|jam[oó]n|salami|mortadela|tocineta|chorizo|salchicha|pernil/i, 'naranja'], [/salsa|cebolla|champi|pan/i, 'ajo'], [/carne|res|pollo|pechuga|seit[aá]n/i, 'espresso'],
];
export const tonoDe = (s: string) => TONO.find(([r]) => r.test(s))?.[1] ?? 'ajo';
/** Orden de sándwich: abajo lo verde, en medio la proteína, arriba el queso y la salsa. */
const PESO: Record<string, number> = { verde: 0, naranja: 2, espresso: 3, dorado: 4, ajo: 5 };
const CON_PAN = new Set(['prenzados', 'hamburguesas', 'hotdogs']);

export function Armar({ m, sede, plato, linea, cerrar, listo }: { m: Menu; sede: string; plato: PlatoWeb; linea?: Linea; cerrar: () => void; listo: (l: Linea) => void }) {
  const [sin, setSin] = useState<string[]>(linea?.sin ?? []);
  const [ex, setEx] = useState<string[]>(linea?.extras ?? []);
  const [qty, setQty] = useState(linea?.qty ?? 1);
  const [nota, setNota] = useState(linea?.nota ?? '');
  const [escribe, setEscribe] = useState(!!linea?.nota);
  const [fase, setFase] = useState<'arma' | 'prensa' | 'sale'>('arma');
  const caja = useRef<HTMLDivElement>(null);
  const capas = useMemo(() => (plato.ing ?? []).filter((x) => !/^pan\b/i.test(x)).map((n) => ({ n, t: tonoDe(n) })).sort((a, b) => PESO[b.t] - PESO[a.t]), [plato]);
  const pan = CON_PAN.has(plato.cat);
  const extras = m.platos.filter((x) => (x.cat === EXTRAS || x.cat === 'bebidas') && x.id !== plato.id && vende(m, x, sede) && !acabado(m, x, sede));
  const total = valor(m, { k: '', id: plato.id, qty, sin, extras: ex }, sede);
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && cerrar(); addEventListener('keydown', f); caja.current?.focus(); return () => removeEventListener('keydown', f); }, []);
  const quitar = (n: string) => { vibra(8); setSin(sin.includes(n) ? sin.filter((x) => x !== n) : [...sin, n]); };
  const poner = (id: string) => { vibra(12); setEx(ex.includes(id) ? ex.filter((x) => x !== id) : [...ex, id]); };
  const prensar = () => {
    if (fase !== 'arma') return;
    const l: Linea = { k: linea?.k ?? crypto.randomUUID(), id: plato.id, qty, sin, extras: ex, nota: nota.trim() || undefined };
    const rapido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rapido) return listo(l);
    caja.current?.querySelector('.sand')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setFase('prensa');
    setTimeout(() => vibra([30, 40, 60]), 170);
    setTimeout(() => setFase('sale'), 620);
    setTimeout(() => listo(l), 1150);
  };
  const puestas = capas.filter((c) => !sin.includes(c.n));
  const adic = ex.filter((e) => e !== COMBO).map((e) => m.platos.find((x) => x.id === e)!).filter(Boolean);
  return (
    <div class={`armar ${fase}`} role="dialog" aria-modal="true" aria-label={plato.nombre} ref={caja} tabIndex={-1}>
      <header><button type="button" class="atras" onClick={cerrar}>Carta</button><h1>{plato.nombre}</h1></header>
      <div class="esc">
        <div class="sand">
          {pan && <Pan />}
          <div class="capas">
            {adic.map((x) => <div key={x.id} class="capa t-ajo mas"><Palabra>{`Más ${bajo(x.corto)}`}</Palabra></div>)}
            {capas.length ? capas.map((c, i) => (
              <button type="button" key={c.n} class={`capa t-${c.t} ${sin.includes(c.n) ? 'fuera' : ''}`} style={{ '--i': capas.length - i }} aria-pressed={!sin.includes(c.n)} aria-label={`${c.n}${sin.includes(c.n) ? ', quitado' : ''}`} onClick={() => quitar(c.n)}><Palabra>{sin.includes(c.n) ? `Sin ${bajo(c.n)}` : c.n}</Palabra></button>
            )) : <div class="capa sola t-espresso" style={{ '--i': 1 }}><Palabra>{plato.corto}</Palabra></div>}
          </div>
          {pan ? <Pan aba /> : <i class="base" />}
        </div>
        <div class="real" aria-hidden={fase !== 'sale'}><Foto id={plato.foto} pronto /></div>
      </div>
      <div class="opc">
        <p class="guia">{capas.length ? (puestas.length === capas.length ? 'Toca lo que no quieras y se va.' : `Va sin ${bajo(sin.join(', '))}. Tócalo para que vuelva.`) : 'Para saber qué lleva o si tienes alergias, pregúntanos antes de pedir.'}</p>
        {extras.length > 0 && <div class="extras">{extras.map((x) => <button type="button" key={x.id} class={`extra ${ex.includes(x.id) ? 'va' : ''}`} aria-pressed={ex.includes(x.id)} onClick={() => poner(x.id)}><Foto id={x.foto} pronto /><span><b>{x.id === COMBO ? 'En combo' : x.corto}</b><small>{x.id === COMBO ? 'Papas y gaseosa' : 'Adicional'}</small></span><em>{ex.includes(x.id) ? 'Va' : `+${plata(x.precio[sede])}`}</em></button>)}</div>}
        {escribe ? <label class="campo"><span>Algo más para la cocina</span><input maxLength={80} value={nota} autoFocus={!linea} onInput={(e) => setNota(e.currentTarget.value)} /></label> : <button type="button" class="enlace" onClick={() => setEscribe(true)}>Decirle algo a la cocina</button>}
      </div>
      <footer class="barra"><div class="cuanto"><button type="button" aria-label="Uno menos" disabled={qty < 2} onClick={() => setQty(qty - 1)}>-</button><output>{qty}</output><button type="button" aria-label="Uno más" disabled={qty > 19} onClick={() => { vibra(8); setQty(qty + 1); }}>+</button></div><Boton class="g" onClick={prensar}><b>{linea ? 'Guardar' : pan ? 'Prénzalo' : 'Agregar'}</b><i class="precio">{plata(total)}</i></Boton></footer>
    </div>
  );
}
