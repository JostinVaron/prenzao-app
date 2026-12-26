// Armar el plato: lo que lleva está escrito entre los dos panes del logo; se toca para quitarlo y al final los panes se cierran.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { acabado, bajo, COMBO, EXTRAS, plata, valor, vende, type Linea, type Menu } from './datos';
import { Bandeja, tieneBandeja } from './Escenario';
import { Boton, Encaje, Foto, ingDe, Letras, useTrampa, vibra } from './piezas';
import { Servido } from './Vitrina';

export function Armar({
  m,
  sede,
  plato,
  linea,
  cerrar,
  guarda,
  listo,
}: {
  m: Menu;
  sede: string;
  plato: PlatoWeb;
  linea?: Linea;
  cerrar: () => void;
  /** queda en el pedido apenas se toca, aunque cierren o se vaya la señal en plena animación */
  guarda: (l: Linea) => void;
  listo: () => void;
}) {
  const [sin, setSin] = useState<string[]>(linea?.sin ?? []);
  const [ex, setEx] = useState<string[]>(linea?.extras ?? []);
  const [qty, setQty] = useState(linea?.qty ?? 1);
  const [nota, setNota] = useState(linea?.nota ?? '');
  const [fase, setFase] = useState<'arma' | 'prensa'>('arma');
  const caja = useRef<HTMLDivElement>(null);
  const abierto = useRef(true);
  useEffect(
    () => () => {
      abierto.current = false;
    },
    [],
  );
  const ing = ingDe(plato);
  const extras = m.platos.filter((x) => (x.cat === EXTRAS || x.cat === 'bebidas') && x.id !== plato.id && vende(m, x, sede) && !acabado(m, x, sede));
  const total = valor(m, { k: '', id: plato.id, qty, sin, extras: ex }, sede);
  useTrampa(caja, cerrar);
  const quitar = (n: string) => {
    vibra(8);
    setSin(sin.includes(n) ? sin.filter((x) => x !== n) : [...sin, n]);
  };
  const poner = (id: string) => {
    vibra(12);
    setEx(ex.includes(id) ? ex.filter((x) => x !== id) : [...ex, id]);
  };
  const prensar = () => {
    if (fase !== 'arma') return;
    const l: Linea = { k: linea?.k ?? crypto.randomUUID(), id: plato.id, qty, sin, extras: ex, nota: nota.trim() || undefined };
    guarda(l);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return listo();
    // con los ingredientes a la vista, los panes se cierran sobre lo que escogió; si no, sale de una
    const t = ing.length ? 420 : 0;
    if (t) {
      caja.current?.querySelector('.letras')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setFase('prensa');
      setTimeout(() => vibra([30, 40, 60]), 200);
    }
    setTimeout(() => abierto.current && listo(), t + 60);
  };
  return (
    <div class="velo" onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div class={`arm ${fase}`} role="dialog" aria-modal="true" aria-label={plato.nombre} ref={caja} tabIndex={-1}>
        <button type="button" class="cierra" aria-label="Cerrar" onClick={cerrar}>
          ×
        </button>
        <div class="arm-s">
          {tieneBandeja(plato.id) ? (
            <Bandeja id={plato.id} alt={plato.nombre} pronto m="(min-width: 46rem) 40rem, 96vw" />
          ) : (
            <Servido p={plato} pronto m="90vw" />
          )}
        </div>
        <div class="arm-o">
          <h2>
            {plato.nombre} <em>{plata(plato.precio[sede])}</em>
          </h2>
          {plato.frase && <p class="antoja">{plato.frase}</p>}
          {ing.length > 0 ? (
            <fieldset class="arma-l">
              <legend>Toca lo que no quieras</legend>
              <Letras l={ing} sin={sin} alTocar={quitar} cierra={fase !== 'arma'} />
            </fieldset>
          ) : (
            <p class="gris">Si tienes alergias, pregúntanos qué lleva antes de pedir.</p>
          )}
          {extras.length > 0 && (
            <fieldset>
              <legend>¿Con algo más?</legend>
              {extras.map((x) => (
                <button type="button" key={x.id} class="mas" aria-pressed={ex.includes(x.id)} onClick={() => poner(x.id)}>
                  <Foto id={x.foto} pronto />
                  <span>
                    <b>{x.id === COMBO ? 'Papas y gaseosa' : x.corto}</b>
                  </span>
                  <em>+{plata(x.precio[sede])}</em>
                  <i class="marca" />
                </button>
              ))}
            </fieldset>
          )}
          <label class="campo">
            <span>¿Algo para la cocina? Si quieres</span>
            <input maxLength={80} placeholder="Ejemplo: partido a la mitad" value={nota} onInput={(e) => setNota(e.currentTarget.value)} />
          </label>
          {!!plato.alerg?.length && (
            <p class="alerg">
              <b>Contiene {bajo(plato.alerg.join(', '))}.</b> Se hace en una plancha donde también pasan otros alimentos.
            </p>
          )}
          {sin.length > 0 && <p class="gris">Va sin {bajo(sin.join(', '))}.</p>}
        </div>
        <Encaje c="arm-p">
          <div class="cuanto">
            <button type="button" aria-label="Uno menos" disabled={qty < 2} onClick={() => setQty(qty - 1)}>
              −
            </button>
            <output>{qty}</output>
            <button
              type="button"
              aria-label="Uno más"
              disabled={qty > 19}
              onClick={() => {
                vibra(8);
                setQty(qty + 1);
              }}
            >
              +
            </button>
          </div>
          <Boton c="g" onClick={prensar}>
            <span>{linea ? 'Guardar' : 'Agregar'}</span>
            <b>{plata(total)}</b>
          </Boton>
        </Encaje>
      </div>
    </div>
  );
}
