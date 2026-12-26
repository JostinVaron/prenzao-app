// En qué orden sacar lo que hay en cocina. No adivina cuánto cabe en la plancha: junta platos iguales de pedidos cercanos y nunca deja atrás al que más espera.
import { CATEGORIAS } from './carta';
import { desdeCocina } from './cuentas';
import { llano } from './texto';
import type { Pedido, Producto } from './tipos';

export interface Tanda {
  plato: string;
  id: string;
  n: number;
  de: { o: Pedido; n: number; nota?: string }[];
}
export interface Plan {
  tandas: Tanda[];
  tarde: { o: Pedido; min: number }[];
  pronto: Pedido[]; // les quedan 3 minutos o menos
  mediana?: number; // cuánto se está demorando hoy un pedido
  cada?: number; // cada cuántos minutos está saliendo uno
  espera?: number; // cuánto esperaría un pedido que entre ya
  platos: number;
}
const deCocina = (p?: Producto) => CATEGORIAS.find((c) => c.id === p?.category)?.cocina ?? true;
const clave = (o: Pedido, r: { id: string; productId: string }) => `${o.id}/${r.id}/${r.productId}`;

export function planear(
  cocina: Pedido[], // ya en orden de llegada, con los urgentes primero
  hoy: Pedido[],
  x: { ahora: number; meta: number; productos: Map<string, Producto>; hechos?: Record<string, { e: string }> },
): Plan {
  const va = (o: Pedido) => (x.ahora - desdeCocina(o)) / 60000,
    falta = (o: Pedido) =>
      o.items.filter((r) => deCocina(x.productos.get(r.productId)) && x.hechos?.[clave(o, r)]?.e !== 'hecho').map((r) => ({ o, r }));
  // primero el que más lleva esperando entre los que ya van tarde; después, el orden de siempre
  const orden = [...cocina].sort(
    (a, b) => Number(va(b) >= x.meta) - Number(va(a) >= x.meta) || Number(!!b.customer?.urgent) - Number(!!a.customer?.urgent) || va(b) - va(a),
  );
  const pend = orden.map(falta),
    ya = new Set<string>(),
    tandas: Tanda[] = [];
  pend.forEach((l, i) => {
    for (const { o, r } of l) {
      if (ya.has(clave(o, r))) continue;
      const t: Tanda = { plato: r.name, id: r.productId, n: 0, de: [] };
      // se adelanta el mismo plato de los tres pedidos que siguen, o de cualquiera que ya vaya a la mitad de su tiempo
      for (let j = i; j < pend.length; j++) {
        if (j > i + 3 && va(orden[j]) < x.meta / 2) continue;
        for (const y of pend[j])
          if (y.r.productId === r.productId && !ya.has(clave(y.o, y.r))) {
            ya.add(clave(y.o, y.r));
            t.n += y.r.qty;
            t.de.push({
              o: y.o,
              n: y.r.qty,
              nota: [y.r.note, ...(y.r.extras ?? []).filter((e) => deCocina(x.productos.get(e.productId))).map((e) => `con ${llano(e.name)}`)]
                .filter(Boolean)
                .join(', '),
            });
          }
      }
      tandas.push(t);
    }
  });
  const salidas = hoy
      .map((o) => ({ o, at: o.log.find((e) => e.status === 'listo')?.at ?? 0 }))
      .filter((s) => s.at > 0 && s.at - desdeCocina(s.o) > 30_000 && s.at - desdeCocina(s.o) < 180 * 60000),
    dur = salidas.map((s) => (s.at - desdeCocina(s.o)) / 60000).sort((a, b) => a - b),
    mediana = dur.length > 2 ? Math.round(dur[dur.length >> 1]) : undefined;
  // el ritmo solo se mide cuando había fila: entre dos salidas seguidas, si el segundo ya estaba esperando cuando salió el primero.
  // Contar los ratos sin clientes haría creer que la cocina es lenta.
  const s2 = salidas.filter((s) => x.ahora - s.at < 3 * 3600_000).sort((a, b) => a.at - b.at),
    huecos = s2
      .slice(1)
      .flatMap((s, i) => (desdeCocina(s.o) <= s2[i].at ? [(s.at - s2[i].at) / 60000] : []))
      .filter((h) => h > 0.2)
      .sort((a, b) => a - b),
    cada = huecos.length > 2 ? huecos[huecos.length >> 1] : undefined;
  const cola = cocina.length + 1,
    espera = cada ? Math.max(mediana ?? 0, Math.round(cola * cada)) : cocina.length < 3 ? mediana : undefined; // con fila y sin ritmo medido no se inventa
  return {
    tandas,
    tarde: orden.filter((o) => va(o) >= x.meta).map((o) => ({ o, min: Math.floor(va(o) - x.meta) })),
    pronto: orden.filter((o) => va(o) < x.meta && x.meta - va(o) <= 3),
    mediana,
    cada: cada && Math.round(cada * 10) / 10,
    espera,
    platos: tandas.reduce((a, t) => a + t.n, 0),
  };
}
/** Desde cuándo vale la pena ofrecer ayuda. */
export const hayAfan = (cocina: number, tarde: number) => cocina >= 5 || tarde >= 2;
