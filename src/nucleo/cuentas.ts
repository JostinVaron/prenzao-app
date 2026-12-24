// Cuentas puras (sin base de datos): totales, pagos, caja y etiquetas. Todo probado en /pruebas.
import type { Gasto, Metodo, Pago, Pedido, Renglon, Turno } from './tipos';

export const valorUnidad = (r: Pick<Renglon, 'price' | 'extras'>) => r.price + (r.extras?.reduce((a, e) => a + e.price, 0) ?? 0);
export const valorRenglon = (r: Pick<Renglon, 'price' | 'extras' | 'qty'>) => valorUnidad(r) * r.qty;
export const subtotalDe = (rs: Renglon[]) => rs.reduce((a, r) => a + valorRenglon(r), 0);
export const unidades = (rs: Pick<Renglon, 'qty'>[]) => rs.reduce((a, r) => a + r.qty, 0);
export const totalDe = (rs: Renglon[], domicilio = 0, descuento = 0) => Math.max(0, subtotalDe(rs) + domicilio - descuento);

export const pagosVivos = (o: Pick<Pedido, 'payments'>): Pago[] => o.payments.filter((p) => !p.anulado);
export const pagado = (o: Pick<Pedido, 'payments'>) => pagosVivos(o).reduce((a, p) => a + p.monto, 0);
export const saldo = (o: Pick<Pedido, 'payments' | 'total' | 'status'>) => (o.status === 'cancelado' ? 0 : o.total - pagado(o));
/** Primero se paga y después se cocina: este pedido todavía está esperando la plata. */
export const sinPagar = (o: Pedido) => !!o.espera && !o.entro && o.status === 'preparando' && saldo(o) > 0;
/** Desde cuándo corre el tiempo de la cocina. */
export const desdeCocina = (o: Pick<Pedido, 'entro' | 'createdAt'>) => o.entro ?? o.createdAt;
export const estadoPago = (o: Pick<Pedido, 'payments' | 'total' | 'status'>): Pedido['payStatus'] => (saldo(o) > 0 ? 'pendiente' : 'pagado');

export function textoPago(o: Pedido): string {
  const v = pagosVivos(o);
  if (!v.length) return '';
  return [...new Set(v.map((p) => (p.metodo === 'efectivo' ? 'Efectivo' : (p.cuenta ?? 'Transferencia'))))].join(' + ');
}

/** Billetes con los que un cliente probablemente paga ese total. */
export function billetesProbables(total: number): number[] {
  if (total <= 0) return [];
  const s = new Set<number>();
  for (const b of [2000, 5000, 10000, 20000, 50000, 100000]) {
    const v = Math.ceil(total / b) * b;
    if (v > total) s.add(v);
  }
  return [...s].sort((a, b) => a - b).slice(0, 5);
}

/** Cada peso que entra o sale por ventas, con su hora. Una devolución sale cuando se devuelve. */
export function flujo(pedidos: Pedido[]): { at: number; monto: number; metodo: Metodo; cuenta?: string }[] {
  const out: ReturnType<typeof flujo> = [];
  for (const o of pedidos)
    for (const p of o.payments) {
      out.push({ at: p.at, monto: p.monto, metodo: p.metodo, cuenta: p.cuenta });
      if (p.anulado) out.push({ at: p.anulado.at, monto: -p.monto, metodo: p.anulado.medio ?? p.metodo, cuenta: p.cuenta });
    }
  return out;
}

export interface CuentaCaja {
  base: number;
  ventas: number;
  gastos: number;
  movimientos: number;
  esperado: number;
  transferencias: number;
}

/** Efectivo que debería haber: base + ventas en efectivo − gastos de la caja ± movimientos. */
export function cuentaCaja(t: Pick<Turno, 'sede' | 'base' | 'desde' | 'moves'>, pedidos: Pedido[], gastos: Gasto[], hasta = Infinity): CuentaCaja {
  const dentro = (at: number) => at >= t.desde && at < hasta;
  const f = flujo(pedidos.filter((o) => o.sede === t.sede)).filter((x) => dentro(x.at));
  const ventas = f.filter((x) => x.metodo === 'efectivo').reduce((a, x) => a + x.monto, 0);
  const transferencias = f.filter((x) => x.metodo === 'transferencia').reduce((a, x) => a + x.monto, 0);
  const g = gastos
    .filter((x) => x.sede === t.sede && !x.deleted && x.fromCash && x.method === 'efectivo' && dentro(x.createdAt))
    .reduce((a, x) => a + x.amount, 0);
  const mov = t.moves.reduce((a, m) => a + m.monto, 0);
  return { base: t.base, ventas, gastos: g, movimientos: mov, esperado: t.base + ventas - g + mov, transferencias };
}

/** "12"; si dos equipos sin señal tomaron el mismo número, el segundo queda "12B" en todos. */
export function etiquetas(pedidos: Pedido[]): Map<string, string> {
  const g = new Map<string, Pedido[]>();
  for (const o of pedidos) {
    const k = `${o.sede}|${o.dayKey}|${o.source === 'web' ? 'w' : ''}${o.number}`;
    const l = g.get(k);
    if (l) l.push(o);
    else g.set(k, [o]);
  }
  const m = new Map<string, string>();
  for (const l of g.values()) {
    if (l.length > 1) l.sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
    l.forEach((o, i) => m.set(o.id, `${o.source === 'web' ? 'W' : ''}${o.number}${i ? String.fromCharCode(65 + i) : ''}`));
  }
  return m;
}

export function masVendidos(pedidos: Pedido[]): { id: string; nombre: string; n: number; valor: number }[] {
  const m = new Map<string, { id: string; nombre: string; n: number; valor: number }>();
  const suma = (id: string, nombre: string, n: number, valor: number) => {
    const c = m.get(id) ?? { id, nombre, n: 0, valor: 0 };
    c.n += n;
    c.valor += valor;
    m.set(id, c);
  };
  for (const o of pedidos)
    if (o.status !== 'cancelado')
      for (const r of o.items) {
        suma(r.productId, r.name, r.qty, r.qty * r.price);
        r.extras?.forEach((e) => suma(e.productId, e.name, r.qty, r.qty * e.price));
      }
  return [...m.values()].sort((a, b) => b.n - a.n || b.valor - a.valor);
}

export const resumenItems = (rs: Renglon[]) => rs.map((r) => `${r.qty} ${r.name}`).join(', ');
