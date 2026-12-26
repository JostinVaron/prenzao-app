// Cuánto se vendió, a qué hora y con qué se pagó.
import { useEffect, useMemo, useState } from 'react';
import { cuentaCaja, desdeCocina, masVendidos } from '../nucleo/cuentas';
import { historia, useNegocio, useTabla } from '../nucleo/datos';
import { diaCorto, dinero, hace, horaCorta, inicioDelDia, moverDia, plural } from '../nucleo/formato';
import { useHoy } from '../nucleo/hooks';
import type { Gasto, Pedido } from '../nucleo/tipos';
import { Fichas, Fila, Precio } from '../ui/kit';
import { LoQueDeja, Rumbo } from './Rumbo';

type Rango = 'hoy' | 'ayer' | '7' | '30';

export function Ventas() {
  const n = useNegocio();
  const dia = useHoy();
  const vivos = useTabla('orders');
  const vivosG = useTabla('expenses');
  const turnos = useTabla('turnos');
  const [quien, setQuien] = useState<string>('todas');
  const [r, setR] = useState<Rango>('hoy');
  const [viejos, setViejos] = useState<{ k: string; o: Pedido[]; g: Gasto[] }>({ k: '', o: [], g: [] });
  const [desde, hasta] = r === 'hoy' ? [dia, dia] : r === 'ayer' ? [moverDia(dia, -1), moverDia(dia, -1)] : [moverDia(dia, -(Number(r) - 1)), dia];
  useEffect(() => {
    if (r === 'hoy') return;
    let vivo = true;
    void Promise.all([historia('orders', desde, hasta), historia('expenses', desde, hasta)]).then(([o, g]) => vivo && setViejos({ k: r, o, g }));
    return () => {
      vivo = false;
    };
  }, [r, dia, vivos]);
  const base = r === 'hoy' ? vivos.filter((o) => o.dayKey === dia) : viejos.k === r ? viejos.o : [];
  const gBase = r === 'hoy' ? vivosG.filter((g) => g.dayKey === dia) : viejos.k === r ? viejos.g : [];
  const mio = (s: string) => quien === 'todas' || s === quien;
  const ps = base.filter((o) => mio(o.sede) && o.status !== 'cancelado' && !o.deleted);
  const f = ps.flatMap((o) => o.payments.filter((p) => !p.anulado));
  const por = (m: string) => f.filter((p) => p.metodo === m).reduce((x, p) => x + p.monto, 0);
  const venta = ps.reduce((x, o) => x + o.total, 0),
    ef = por('efectivo'),
    tr = por('transferencia');
  const gasto = gBase.filter((g) => mio(g.sede) && !g.deleted).reduce((x, g) => x + g.amount, 0);
  const mins = ps
    .map((o) => {
      const l = o.log.find((e) => e.status === 'listo');
      return l ? (l.at - desdeCocina(o)) / 60000 : 0;
    })
    .filter((m) => m > 0 && m < 180);
  const toma = ps.map((o) => o.tomo).filter((t): t is NonNullable<typeof t> => !!t && t.s < 600),
    prom = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  const acep = ps
    .filter((o) => o.source === 'web')
    .map((o) => (o.log.find((e) => e.status === 'preparando')?.at ?? 0) - o.createdAt)
    .filter((m) => m > 0 && m < 3600_000);
  const meta = r === 'hoy' || r === 'ayer' ? n.sedes.filter((s) => mio(s.id)).reduce((x, s) => x + s.meta, 0) : 0;
  const top = masVendidos(ps).slice(0, 6);
  const cierres = turnos
    .filter((t) => mio(t.sede))
    .sort((a, b) => b.openedAt - a.openedAt)
    .slice(0, 5);
  return (
    <>
      <Fichas<Rango>
        valor={r}
        poner={setR}
        opciones={[
          { v: 'hoy', t: 'Hoy' },
          { v: 'ayer', t: 'Ayer' },
          { v: '7', t: '7 días' },
          { v: '30', t: '30 días' },
        ]}
      />
      <div style={{ height: '.75rem' }} />
      <Fichas valor={quien} poner={setQuien} opciones={[{ v: 'todas', t: 'Las dos sedes' }, ...n.sedes.map((s) => ({ v: s.id, t: s.nombre }))]} />
      <div className="dos" style={{ marginTop: '1.75rem' }}>
        <div>
          <div className="van">
            {r === 'hoy' ? 'Vendido hoy' : r === 'ayer' ? 'Vendido ayer' : `Vendido en ${r} días`}
            <Precio v={venta} />
            {meta > 0 && (venta >= meta ? 'Meta cumplida' : `Faltan ${dinero(meta - venta)} para la meta`)}
          </div>
          {r === 'hoy' && <Rumbo quien={quien} />}
          <div style={{ marginTop: '1.25rem' }}>
            <Fila a="Pedidos" b={ps.length} />
            <Fila a="Promedio por pedido" b={dinero(ps.length ? venta / ps.length : 0)} />
            <Pagado
              l={[
                ['Efectivo', ef, 'd'],
                ['Transferencia', tr, 'v'],
                ['Por cobrar', Math.max(0, venta - ef - tr), 'e'],
              ]}
            />
            <Fila a="Gastos anotados" b={dinero(gasto)} />
            <Fila a="Ventas menos gastos" b={dinero(venta - gasto)} />
            {toma.length > 0 && (
              <Fila
                a="Promedio en tomar un pedido"
                b={`${Math.round(prom(toma.map((t) => t.s)))} s, ${Math.round(prom(toma.map((t) => t.t)))} toques`}
              />
            )}
            {acep.length > 0 && <Fila a="Promedio en aceptar los de la página" b={`${Math.round(prom(acep) / 1000)} s`} />}
            {mins.length > 0 && <Fila a="Promedio en cocina" b={`${Math.round(mins.reduce((x, y) => x + y, 0) / mins.length)} min`} />}
          </div>
        </div>
        <div>
          <Grafica ps={ps} rango={r} desde={desde} hasta={hasta} />
          {ps.length > 0 && <LoQueDeja ps={ps} />}
          {top.length > 0 && (
            <>
              <h2 className="sub">Lo más vendido</h2>
              <div className="mas-v">
                {top.map((x) => (
                  <div key={x.id}>
                    <span>{x.nombre}</span>
                    <b>{x.n}</b>
                    <i style={{ width: `${(x.n / top[0].n) * 100}%` }} />
                  </div>
                ))}
              </div>
            </>
          )}
          {r === 'hoy' && cierres.length > 0 && (
            <>
              <h2 className="sub">Cajas</h2>
              {cierres.map((t) => (
                <Fila
                  key={t.id}
                  a={`${n.sedes.find((s) => s.id === t.sede)?.nombre}, ${t.closedAt ? 'cerró' : 'abrió'} hace ${hace(t.closedAt ?? t.openedAt)}`}
                  b={
                    !t.closedAt
                      ? dinero(cuentaCaja(t, vivos, vivosG).esperado)
                      : !t.diff
                        ? 'Cuadró'
                        : t.diff > 0
                          ? `Sobró ${dinero(t.diff)}`
                          : `Faltó ${dinero(-t.diff)}`
                  }
                />
              ))}
            </>
          )}
          {!ps.length && <p className="apunte">No hay ventas en estos días.</p>}
        </div>
      </div>
    </>
  );
}

/** Una sola serie, un solo color; se toca la barra para leer su valor. */
function Grafica({ ps, rango, desde, hasta }: { ps: Pedido[]; rango: Rango; desde: string; hasta: string }) {
  const porHora = rango === 'hoy' || rango === 'ayer';
  const n = useNegocio();
  const datos = useMemo(() => {
    if (porHora) {
      const ini = inicioDelDia(desde, n.dayCutoffHour);
      const v = Array.from({ length: 24 }, (_, i) => ({
        k: String(i),
        eje: ((h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`)((n.dayCutoffHour + i) % 24),
        largo: horaCorta((n.dayCutoffHour + i) % 24),
        v: 0,
        c: 0,
      }));
      ps.forEach((o) => {
        const i = Math.min(23, Math.max(0, Math.floor((o.createdAt - ini) / 3600000)));
        v[i].v += o.total;
        v[i].c++;
      });
      const con = v.map((x, i) => (x.c ? i : -1)).filter((i) => i >= 0);
      if (!con.length) return [];
      const a = Math.max(0, Math.min(con[0], 23 - 6)),
        b = Math.min(23, Math.max(con[con.length - 1], a + 6));
      const horas = v.slice(a, b + 1);
      if (horas.length <= 8) return horas;
      // noche larga: de a dos horas, para que cada barra se pueda leer y tocar en el celular
      return horas
        .filter((_, i) => i % 2 === 0)
        .map((x, i) => {
          const y = horas[i * 2 + 1];
          return {
            ...x,
            largo: `De ${x.largo} a ${horaCorta((n.dayCutoffHour + Number(x.k) + 2) % 24)}`,
            v: x.v + (y?.v ?? 0),
            c: x.c + (y?.c ?? 0),
          };
        });
    }
    const m = new Map<string, { v: number; c: number }>();
    ps.forEach((o) => {
      const x = m.get(o.dayKey) ?? { v: 0, c: 0 };
      x.v += o.total;
      x.c++;
      m.set(o.dayKey, x);
    });
    const out: { k: string; eje: string; largo: string; v: number; c: number }[] = [];
    for (let d = desde; d <= hasta; d = moverDia(d, 1))
      out.push({ k: d, eje: rango === '7' ? diaCorto(d).split(' ')[0] : d.slice(8), largo: diaCorto(d), v: 0, c: 0, ...m.get(d) });
    return out;
  }, [ps, rango, desde, n.dayCutoffHour]);
  const max = Math.max(1, ...datos.map((x) => x.v));
  const pico = datos.reduce((a, x, i) => (x.v > (datos[a]?.v ?? 0) ? i : a), 0);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(null), [rango, ps.length]);
  if (!ps.length) return null;
  const i = sel ?? pico;
  const x = datos[i];
  return (
    <>
      <h2 className="sub">{porHora ? 'A qué hora se vende' : 'Cada día'}</h2>
      {x && (
        <p aria-live="polite">
          {x.largo}
          {sel === null ? ', lo más alto' : ''}: <b>{dinero(x.v)}</b> en {plural(x.c, 'pedido', 'pedidos')}
        </p>
      )}
      <div className="barras">
        {datos.map((y, k) => (
          <button type="button" key={y.k} aria-pressed={k === i} aria-label={`${y.largo}: ${dinero(y.v)}`} onClick={() => setSel(k)}>
            <span style={{ height: `${(y.v / max) * 100}%` }} />
            <em>{(rango === '30' && k % 5) || (porHora && k % (datos.length > 14 ? 4 : datos.length > 9 ? 3 : 2)) ? '\u00a0' : y.eje}</em>
          </button>
        ))}
      </div>
    </>
  );
}

/** Con qué pagaron, en una sola barra: el ancho es la plata. */
function Pagado({ l }: { l: [string, number, string][] }) {
  const t = l.reduce((a, x) => a + x[1], 0);
  if (!t) return null;
  return (
    <div className="pagado">
      <span aria-hidden="true">
        {l
          .filter((x) => x[1] > 0)
          .map((x) => (
            <i key={x[0]} className={`g-${x[2]}`} style={{ flexGrow: x[1] }} />
          ))}
      </span>
      <ul>
        {l.map((x) => (
          <li key={x[0]} className={`g-${x[2]}`}>
            <small>{x[0]}</small>
            <b>{dinero(x[1])}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
