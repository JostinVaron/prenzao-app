// Para mandar sin adivinar: cómo va el día contra los mismos días de antes, cómo va cada sede y qué platos dejan plata.
import { useEffect, useMemo, useState } from 'react';
import { masVendidos } from '../nucleo/cuentas';
import { historia, useNegocio, useTabla } from '../nucleo/datos';
import { dinero, moverDia, plural } from '../nucleo/formato';
import { useAhora, useHoy } from '../nucleo/hooks';
import { costo } from '../nucleo/inventario';
import type { Pedido } from '../nucleo/tipos';

const vale = (o: Pedido) => !o.deleted && o.status !== 'cancelado';
const suma = (l: Pedido[]) => l.reduce((a, o) => a + o.total, 0);
const reloj = (t: number) => {
  const d = new Date(t);
  return d.getHours() * 60 + d.getMinutes();
};
/** Con menos de tres días iguales no se compara: sería adivinar. */
export function rumbo(hoy: Pedido[], antes: Pedido[][], ahora: number) {
  const dias = antes.filter((d) => d.length);
  if (dias.length < 3) return null;
  const m = reloj(ahora),
    hasta = dias.map((d) => suma(d.filter((o) => reloj(o.createdAt) <= m))),
    todo = dias.map(suma),
    media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length,
    a = media(hasta),
    t = media(todo),
    v = suma(hoy);
  return {
    dias: dias.length,
    normal: a,
    va: v,
    dif: a > 0 ? (v - a) / a : null,
    cierre: a > 0 && a / t > 0.15 ? Math.round(v / (a / t) / 1000) * 1000 : null,
  };
}

export function Rumbo({ quien }: { quien: string }) {
  const n = useNegocio(),
    dia = useHoy(),
    ahora = useAhora(),
    vivos = useTabla('orders');
  const [antes, setAntes] = useState<Pedido[]>([]);
  useEffect(() => {
    let vivo = true;
    void historia('orders', moverDia(dia, -35), moverDia(dia, -1)).then((l) => vivo && setAntes(l));
    return () => {
      vivo = false;
    };
  }, [dia]);
  const hoy = vivos.filter((o) => o.dayKey === dia && vale(o)),
    iguales = [7, 14, 21, 28, 35].map((k) => moverDia(dia, -k));
  const de = (s: string) => {
    const mio = (o: Pedido) => vale(o) && (s === 'todas' || o.sede === s);
    return rumbo(
      hoy.filter(mio),
      iguales.map((d) => antes.filter((o) => o.dayKey === d && mio(o))),
      ahora,
    );
  };
  const r = de(quien),
    sem = new Date(ahora).toLocaleDateString('es-CO', { weekday: 'long' });
  const pc = (x: number) => `${Math.abs(Math.round(x * 100))} % ${x >= 0 ? 'arriba' : 'abajo'}`;
  return (
    <section className="rumbo">
      {r?.dif != null && (
        <>
          <p className="rumbo-g">
            Vas <b className={r.dif >= 0 ? 'sube' : 'baja'}>{pc(r.dif)}</b> de un {sem} normal a esta hora.
          </p>
          <p>
            Lo normal es {dinero(r.normal)}, según {plural(r.dias, 'día', 'días')} como hoy.
            {r.cierre ? ` Si sigue así, cierras cerca de ${dinero(r.cierre)}. Es un estimado.` : ''}
          </p>
        </>
      )}
      {!r && <p>Cuando haya tres {sem} completos, aquí se ve si el día va mejor o peor que lo normal.</p>}
      {quien === 'todas' && n.sedes.length > 1 && (
        <div className="rumbo-s">
          {n.sedes.map((s) => {
            const x = de(s.id),
              v = suma(hoy.filter((o) => o.sede === s.id)),
              c = hoy.filter((o) => o.sede === s.id).length;
            return (
              <div key={s.id}>
                <b>{s.nombre}</b>
                <span>{dinero(v)}</span>
                <small>
                  {plural(c, 'pedido', 'pedidos')}
                  {x?.dif != null ? `, ${pc(x.dif)}` : ''}
                </small>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Lo que deja cada plato: precio menos lo que cuestan sus insumos, por las veces que se vendió. Solo platos con receta y compra anotadas. */
export function LoQueDeja({ ps }: { ps: Pedido[] }) {
  const prod = useTabla('products'),
    ins = useTabla('insumos');
  const l = useMemo(() => {
    const I = new Map(ins.map((x) => [x.id, x])),
      P = new Map(prod.map((x) => [x.id, x]));
    return masVendidos(ps)
      .map((x) => {
        const p = P.get(x.id),
          c = p ? costo(p, I) : null;
        return c === null || !x.n ? null : { ...x, uno: x.valor / x.n - c, deja: x.valor - c * x.n, pct: 1 - c / (x.valor / x.n) };
      })
      .filter((x) => x !== null)
      .sort((a, b) => b.deja - a.deja);
  }, [ps, prod, ins]);
  const sin = masVendidos(ps).length - l.length;
  return (
    <section className="deja">
      <h2 className="sub">Lo que más deja</h2>
      {l.slice(0, 6).map((x) => (
        <div key={x.id}>
          <span>
            {x.nombre}
            <small>
              {dinero(x.uno)} por cada uno, el {Math.round(x.pct * 100)} %
            </small>
          </span>
          <b>{dinero(x.deja)}</b>
        </div>
      ))}
      {sin > 0 && (
        <p>{l.length ? `Faltan ${sin}` : 'Todavía no se puede saber'}: anota en Inventario qué lleva cada plato y cuánto cuesta el paquete.</p>
      )}
    </section>
  );
}
