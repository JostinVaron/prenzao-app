import type { Env } from './base';
import { salaPublica } from './sala-publica';

/** Wompi: PSE, Nequi, Bancolombia y tarjetas. Se enciende solo cuando existen sus tres llaves en el servidor. */
export const wompi = (env: Env) =>
  env.WOMPI_PUB && env.WOMPI_INT && env.WOMPI_EVT
    ? { pub: env.WOMPI_PUB, api: env.WOMPI_PUB.startsWith('pub_test_') ? 'https://sandbox.wompi.co/v1' : 'https://production.wompi.co/v1' }
    : null;
export interface Tx {
  id: string;
  status: string;
  reference: string;
  amount_in_cents: number;
  currency: string;
  payment_method_type?: string;
}
export async function anotarTx(env: Env, t: Tx) {
  const id = String(t.reference ?? '').split('.')[0];
  if (t.status !== 'APPROVED' || t.currency !== 'COP' || !/^[A-Za-z0-9-]{16,40}$/.test(id)) return false;
  return (await salaPublica(env)).cobro(
    id,
    String(t.id).slice(0, 60),
    Math.round(t.amount_in_cents / 100),
    { PSE: 'PSE', NEQUI: 'Nequi', CARD: 'Tarjeta' }[t.payment_method_type ?? ''] ?? 'Pago en línea',
  );
}
