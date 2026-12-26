// La burbuja: al tocar un plato ya entró al pedido, y aquí mismo se le cambia lo que pidan. Todo se guarda al tocar, no hay que confirmar nada.
import { useEffect, useMemo, useState } from 'react';
import { agotadoEn, COMBO, EXTRAS, precioEn, visibleEn } from '../nucleo/carta';
import { mem, useCarta, useSede } from '../nucleo/datos';
import { valorRenglon } from '../nucleo/cuentas';
import { dinero, limpiar } from '../nucleo/formato';
import { useHoy } from '../nucleo/hooks';
import { toque } from '../nucleo/plataforma';
import { Signo } from '../marca/Signo';
import { modificar, notasDe, ponerRenglon, useComanda } from './comanda';
import { Contador, Precio, useAtras } from './kit';

/** Lo que más le piden a ese plato va primero. */
const usos = (id: string) => {
  const m = new Map<string, number>();
  for (const o of mem.orders.todos())
    for (const r of o.items)
      if (r.productId === id) {
        for (const n of (r.note ?? '').split(', ')) if (n) m.set(n, (m.get(n) ?? 0) + 1);
        for (const e of r.extras ?? []) m.set(e.productId, (m.get(e.productId) ?? 0) + 1);
      }
  return m;
};

const F = ({ on, t, v, fn, g }: { on: boolean; t: string; v?: number; fn: () => void; g?: string }) => (
  <button type="button" className={`bu-f ${g ?? ''}`} aria-pressed={on} onClick={fn}>
    {t}
    {v ? <small>+{dinero(v)}</small> : null}
  </button>
);
export function Burbuja({ id, seguir, cerrar }: { id: string; seguir: (id: string) => void; cerrar: () => void }) {
  const c = useComanda(),
    sede = useSede(),
    dia = useHoy(),
    carta = useCarta();
  const r = c.items.find((x) => x.id === id);
  const pid = r?.productId;
  const [todos, setTodos] = useState(false);
  const [escribe, setEscribe] = useState(false);
  useAtras(true, cerrar);
  useEffect(() => {
    setTodos(false);
    setEscribe(false);
  }, [pid]);
  useEffect(() => {
    if (!r) cerrar();
  }, [!r]);
  const { combo, sin, mas } = useMemo(() => {
    const u = usos(pid ?? ''),
      por = (a: string, b: string) => (u.get(b) ?? 0) - (u.get(a) ?? 0);
    const x = carta.filter((p) => p.category === EXTRAS && visibleEn(p, sede.id) && !agotadoEn(p, sede.id, dia));
    return {
      combo: x.find((p) => p.id === COMBO),
      sin: notasDe(pid ?? '').sort(por),
      mas: x.filter((p) => p.id !== COMBO).sort((a, b) => por(a.id, b.id)),
    };
  }, [pid, carta, sede.id, dia]);
  if (!r) return null;
  const quita = sin.filter((n) => n.startsWith('Sin '));
  const notas = (r.note ?? '').split(', ').filter(Boolean),
    ex = r.extras ?? [];
  const libre = notas.filter((x) => !sin.includes(x)).join(', ');
  const cambiar = (x: { note?: string; extras?: typeof ex }) => {
    toque.tap();
    const n = modificar(id, { note: r.note, extras: r.extras, ...x }, todos);
    if (n !== id) seguir(n);
  };
  const nota = (n: string) => cambiar({ note: (notas.includes(n) ? notas.filter((x) => x !== n) : [...notas, n]).join(', ') || undefined });
  const extra = (p: { id: string; name: string }, precio: number) => {
    const l = ex.some((e) => e.productId === p.id)
      ? ex.filter((e) => e.productId !== p.id)
      : [...ex, { productId: p.id, name: p.name, price: precio }];
    cambiar({ extras: l.length ? l : undefined });
  };
  return (
    <div className="burbuja" role="group" aria-label={`Cambiarle algo a ${r.name}`} data-g="burbuja">
      <header>
        <b>{carta.find((p) => p.id === pid)?.short ?? r.name}</b>
        <Precio v={valorRenglon(r)} />
        <Contador valor={r.qty} nombre={r.name} poner={(qty) => ponerRenglon(id, { qty })} />
        <button type="button" className="bu-x" aria-label="Listo" onClick={cerrar}>
          <Signo n="x" t={22} />
        </button>
      </header>
      {r.qty > 1 && (
        <div className="vistas bu-n">
          <button type="button" aria-pressed={!todos} onClick={() => setTodos(false)}>
            Solo uno
          </button>
          <button type="button" aria-pressed={todos} onClick={() => setTodos(true)}>
            Los {r.qty}
          </button>
        </div>
      )}
      <div className="bu-l">
        {combo && (
          <F
            g="combo"
            on={ex.some((e) => e.productId === COMBO)}
            t="En combo"
            v={precioEn(combo, sede.id)}
            fn={() => extra(combo, precioEn(combo, sede.id))}
          />
        )}
        {quita.length > 0 && (
          <div className="bu-g">
            <span>Sin</span>
            {quita.map((n) => (
              <F key={n} g="sin" on={notas.includes(n)} t={n.slice(4)} fn={() => nota(n)} />
            ))}
          </div>
        )}
        {mas.length > 0 && (
          <div className="bu-g">
            <span>Con</span>
            {mas.map((p) => (
              <F
                key={p.id}
                g="mas"
                on={ex.some((e) => e.productId === p.id)}
                t={p.short.replace(/^(porción de|porción|adicional de|adicional|extra de) /i, '')}
                v={precioEn(p, sede.id)}
                fn={() => extra(p, precioEn(p, sede.id))}
              />
            ))}
          </div>
        )}
        {sin
          .filter((n) => !quita.includes(n))
          .map((n) => (
            <F key={n} on={notas.includes(n)} t={n} fn={() => nota(n)} />
          ))}
        {escribe ? (
          <input
            className="entrada"
            autoFocus
            autoComplete="off"
            aria-label="Otra indicación"
            placeholder="Otra indicación"
            defaultValue={libre}
            enterKeyHint="done"
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            onBlur={(e) => {
              setEscribe(false);
              const t = limpiar(e.target.value).trim();
              if (t !== libre) cambiar({ note: [...notas.filter((x) => sin.includes(x)), t].filter(Boolean).join(', ') || undefined });
            }}
          />
        ) : (
          <F on={!!libre} t={libre || 'Otra cosa'} fn={() => setEscribe(true)} />
        )}
      </div>
    </div>
  );
}
