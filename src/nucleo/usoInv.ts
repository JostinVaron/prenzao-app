// Junta pedidos, recetas, conteos y compras, y dice de cada insumo cuánto hay y cuándo se acaba.
import { useEffect, useMemo, useState } from 'react';
import { historia, hoy, useNegocio, useTabla } from './datos';
import { moverDia } from './formato';
import { useAhora, useHoy } from './hooks';
import { alcanza, curva, existencia, gastado, pronosticar, realidad, usoDe, type Gastado, type Pronostico } from './inventario';
import type { Insumo, Producto } from './tipos';

const SEMANAS = 8;
let pasado: Gastado[] = [],
  de = '';
const oy = new Set<() => void>();
/** Los días ya cerrados se leen una vez del disco; lo de ayer y hoy sale de la memoria, en vivo. */
async function cargar() {
  const h = hoy();
  if (de === h) return;
  de = h;
  pasado = (await historia('orders', moverDia(h, -7 * SEMANAS), moverDia(h, -2))).map(gastado).filter((x): x is Gastado => !!x);
  oy.forEach((o) => o());
}
export interface EstadoInsumo {
  i: Insumo;
  p: Pronostico;
  real: { factor: number; veces: number } | null;
}
export interface Inventario {
  l: EstadoInsumo[];
  de: (id: string) => EstadoInsumo | undefined;
  hay: (id: string) => number | null;
  platos: (p: Producto) => number | null;
}

export function useInventario(sede: string): Inventario {
  const insumos = useTabla('insumos'),
    movs = useTabla('movs'),
    products = useTabla('products'),
    orders = useTabla('orders'),
    dia = useHoy(),
    n = useNegocio();
  const [v, setV] = useState(0),
    ahora = useAhora(),
    rato = Math.floor(ahora / 300_000);
  useEffect(() => {
    const f = () => setV((x) => x + 1);
    oy.add(f);
    void cargar();
    return () => void oy.delete(f);
  }, [dia]);
  const vivos = useMemo(() => insumos.filter((i) => i.active && !i.deleted), [insumos]);
  const ins = useMemo(() => new Map(vivos.map((i) => [i.id, i])), [vivos]),
    prod = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const s = n.sedes.find((x) => x.id === sede) ?? n.sedes[0];
  const viejo = useMemo(
    () => (ins.size ? pasado.filter((g) => g.sede === sede).map((g) => ({ ...g, u: usoDe(g, prod, ins) })) : []),
    [v, ins, prod, sede],
  );
  const nuevo = useMemo(() => {
    if (!ins.size) return [];
    const lim = moverDia(dia, -1);
    return orders
      .filter((o) => o.sede === sede && o.dayKey >= lim)
      .map(gastado)
      .filter((x): x is Gastado => !!x)
      .map((g) => ({ ...g, u: usoDe(g, prod, ins) }));
  }, [orders, ins, prod, sede, dia]);
  return useMemo(() => {
    const gs = [...viejo, ...nuevo],
      dias = [...new Set(gs.filter((g) => g.dia < dia).map((g) => g.dia))].sort(),
      horas = Array<number>(24).fill(0);
    for (const g of gs) if (g.dia < dia) horas[new Date(g.at).getHours()]++;
    const c = curva(horas, s),
      l = vivos.map((i): EstadoInsumo => {
        const real = realidad(i, sede, movs, gs),
          f = real && real.veces > 1 ? real.factor : 1,
          por = new Map(dias.map((d) => [d, 0]));
        let hoyU = 0;
        for (const g of gs) {
          const u = (g.u.get(i.id) ?? 0) * f;
          if (!u) continue;
          if (g.dia === dia) hoyU += u;
          else por.set(g.dia, (por.get(g.dia) ?? 0) + u);
        }
        const hist = [...por].map(([d, x]) => ({ dia: d, n: x })),
          primero = hist.findIndex((x) => x.n > 0);
        return {
          i,
          real,
          p: pronosticar(i, existencia(i, sede, movs, gs, f), primero < 0 ? [] : hist.slice(primero), {
            hoy: dia,
            ahora: Date.now(),
            usadoHoy: hoyU,
            curva: c,
            sede,
          }),
        };
      });
    const ORDEN = { nada: 0, hoy: 1, pedir: 2, sin: 3, bien: 4 };
    l.sort((a, b) => ORDEN[a.p.nivel] - ORDEN[b.p.nivel] || (a.p.fin ?? Infinity) - (b.p.fin ?? Infinity) || a.i.sort - b.i.sort);
    const m = new Map(l.map((x) => [x.i.id, x])),
      hay = (id: string) => m.get(id)?.p.hay ?? null;
    return { l, de: (id) => m.get(id), hay, platos: (p) => alcanza(p, hay) };
    // «rato» lo refresca cada cinco minutos aunque no entre nada: la hora también cambia el pronóstico
  }, [viejo, nuevo, vivos, movs, dia, sede, s, rato]);
}
