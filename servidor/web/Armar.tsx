// Armar el plato: cada ingrediente cae en su sitio, se quita tocándolo y al final baja la prensa.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { acabado, bajo, COMBO, EXTRAS, plata, valor, vende, type Linea, type Menu } from './datos';
import { Boton, enCapas, Foto, Plato, Prensa, seArma, vibra } from './piezas';

export function Armar({ m, sede, plato, linea, cerrar, listo }: { m: Menu; sede: string; plato: PlatoWeb; linea?: Linea; cerrar: () => void; listo: (l: Linea) => void }) {
  const [sin, setSin] = useState<string[]>(linea?.sin ?? []);
  const [ex, setEx] = useState<string[]>(linea?.extras ?? []);
  const [qty, setQty] = useState(linea?.qty ?? 1);
  const [nota, setNota] = useState(linea?.nota ?? '');
  const [fase, setFase] = useState<'arma' | 'prensa' | 'sale'>('arma');
  const caja = useRef<HTMLDivElement>(null);
  const dibujado = seArma(plato), dePrensa = plato.cat === 'prenzados';
  const ing = enCapas(plato.ing ?? []);
  const extras = m.platos.filter((x) => (x.cat === EXTRAS || x.cat === 'bebidas') && x.id !== plato.id && vende(m, x, sede) && !acabado(m, x, sede));
  const total = valor(m, { k: '', id: plato.id, qty, sin, extras: ex }, sede);
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && cerrar(); addEventListener('keydown', f); caja.current?.focus({ preventScroll: true }); return () => removeEventListener('keydown', f); }, []);
  const quitar = (n: string) => { vibra(8); setSin(sin.includes(n) ? sin.filter((x) => x !== n) : [...sin, n]); };
  const poner = (id: string) => { vibra(12); setEx(ex.includes(id) ? ex.filter((x) => x !== id) : [...ex, id]); };
  const prensar = () => {
    if (fase !== 'arma') return;
    const l: Linea = { k: linea?.k ?? crypto.randomUUID(), id: plato.id, qty, sin, extras: ex, nota: nota.trim() || undefined };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return listo(l);
    caja.current?.querySelector('.arm-s')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const t = dePrensa ? 780 : 0;
    if (dePrensa) { setFase('prensa'); setTimeout(() => vibra([30, 40, 60]), 260); } else setFase('sale');
    setTimeout(() => setFase('sale'), t); setTimeout(() => listo(l), t + 700);
  };
  const adic = ex.filter((e) => e !== COMBO).map((e) => m.platos.find((x) => x.id === e)?.corto ?? '').filter((x) => /salsa/i.test(x));
  const combo = ex.includes(COMBO);
  return (
    <div class="velo" onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div class={`arm ${fase} ${dibujado ? '' : 'solo'}`} role="dialog" aria-modal="true" aria-label={plato.nombre} ref={caja} tabIndex={-1}>
        <button type="button" class="cierra" aria-label="Cerrar" onClick={cerrar}>×</button>
        <div class="arm-s"><div class="arm-f">
          {dibujado && <Plato p={plato} sin={sin} mas={adic} alTocar={quitar} prensa={dePrensa} />}
          <div class="arm-r"><Foto id={plato.foto} pronto alt={plato.nombre} />{!dibujado && dePrensa && <Prensa />}</div>
          <i class="humo" /><i class="humo b" />
        </div>{combo && <div class="arm-c"><Foto id={COMBO} pronto /></div>}</div>
        <div class="arm-o">
          <h2>{plato.nombre}</h2><p class="pre">{plata(plato.precio[sede])}</p>
          {ing.length > 0 ? <fieldset><legend>Ármalo a tu gusto</legend><p class="gris">Toca un ingrediente para quitarlo.</p>
            <div class="chips">{ing.map((x) => <button type="button" key={x.n} aria-pressed={!sin.includes(x.n)} onClick={() => quitar(x.n)}>{x.n}</button>)}</div></fieldset>
            : <p class="aviso">Para saber qué lleva, o si tienes alergias, pregúntanos antes de pedir.</p>}
          {extras.length > 0 && <fieldset><legend>Acompáñalo</legend>{extras.map((x) => <button type="button" key={x.id} class="mas" aria-pressed={ex.includes(x.id)} onClick={() => poner(x.id)}><Foto id={x.foto} pronto /><span><b>{x.id === COMBO ? 'En combo' : x.corto}</b><small>{x.id === COMBO ? 'Papas y gaseosa' : 'Porción adicional'}</small></span><em>+{plata(x.precio[sede])}</em><i class="marca" /></button>)}</fieldset>}
          <label class="campo"><span>¿Algo más para la cocina?</span><input maxLength={80} placeholder="Ejemplo: partido a la mitad" value={nota} onInput={(e) => setNota(e.currentTarget.value)} /></label>
          {sin.length > 0 && <p class="gris">Va sin {bajo(sin.join(', '))}.</p>}
        </div>
        <footer class="arm-p"><div class="cuanto"><button type="button" aria-label="Uno menos" disabled={qty < 2} onClick={() => setQty(qty - 1)}>−</button><output>{qty}</output><button type="button" aria-label="Uno más" disabled={qty > 19} onClick={() => { vibra(8); setQty(qty + 1); }}>+</button></div><Boton c="g" onClick={prensar}><span>{linea ? 'Guardar' : dePrensa ? 'Prénzalo' : 'Agregar'}</span><b>{plata(total)}</b></Boton></footer>
      </div>
    </div>
  );
}
