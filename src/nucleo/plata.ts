// Entender el aviso del banco y saber de cuál pedido es. Puro y probado: aquí un error es plata.
import { saldo } from './cuentas';
import type { Pedido } from './tipos';

export interface AvisoBanco {
  id: string;
  pkg: string;
  app: string;
  texto: string;
  at: number;
  srv?: string;
}
const llano = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const SALE =
  /\b(pagaste|enviaste|envio exitoso|transferiste|compraste|compra (?:por|aprobada|de)|retiraste|retiro|hiciste|realizaste|debito|debitamos|descontamos|tu pago (?:de|por|fue)|cobro|factura|cuota|avance|rechaz\w*|devol\w*)\b/;
const ENTRA = /\b(recibi\w*|te (?:envi|transfiri|pag|consign|mand)\w*|lleg\w*|abon\w*|consignaci\w*|entr[oa]\w*|ingres\w*)\b/;
/** Pedir plata no es mandarla: «Laura te envió una solicitud por $16.999» no paga nada. */
const PIDE = /\b(solicit\w*|te (?:pid|cobr)\w*|cobro|pendiente|por aprobar|aprueba\w*|acepta\w*|programad\w*)\b/;
/** Las palabras del propio banco no son el nombre de nadie: quien se registre como «Recibiste» no se queda con el pago de otro. */
export const esNombre = (n: string) =>
  n.length > 2 &&
  !ENTRA.test(n) &&
  !SALE.test(n) &&
  !/^(envi[oa]\w*|transf\w*|transac\w*|pag[oa]\w*|deposit\w*|llaves?|cuentas?|banc\w*|nequi|daviplata|davivienda|breb?|pesos?|plata|dinero|valor|fecha|hora|nuev[oa]|exitos\w*|tienes|mediante|desde|hasta|para|por|con|del|una|los|las|que|sus|cop|hola|prenzao)$/.test(
    n,
  );
/** Pesos que entraron, o null si el aviso no es de plata que entra. «$3,200», «$ 24.500», «$17.000,00». */
export function entro(texto: string): number | null {
  const t = llano(texto);
  const s = t.search(SALE),
    e = t.search(ENTRA);
  if (e < 0 || (s >= 0 && s < e) || PIDE.test(t)) return null;
  const m = t.match(/\$\s?(\d[\d.,]*)/) ?? t.match(/(\d[\d.,]*)\s?(?:pesos|cop)\b/);
  if (!m) return null;
  const v = Number(
    m[1]
      .replace(/[.,]+$/, '')
      .replace(/[.,]\d{1,2}$/, '')
      .replace(/[.,]/g, ''),
  );
  return v > 0 && v < 5_000_000 ? v : null;
}
export type Cruce = { id: string } | { dudas: string[] };
const HORAS = 6 * 3600_000;
/** Un pedido y solo uno, o se le pregunta a una persona. Nunca adivina entre dos. */
export function cruzar(a: Pick<AvisoBanco, 'texto' | 'at'>, valor: number, pedidos: Pedido[]): Cruce {
  const vivos = pedidos.filter(
    (o) =>
      !o.deleted &&
      o.status !== 'cancelado' &&
      o.status !== 'nuevo' &&
      saldo(o) === valor &&
      o.createdAt < a.at + 60_000 &&
      a.at - o.createdAt < HORAS,
  );
  const espera = vivos.filter((o) => o.pagaCon?.metodo === 'transferencia');
  const t = ` ${llano(a.texto).replace(/[^a-z ]/g, ' ')} `;
  const suyo = (l: Pedido[]) =>
    l.filter((o) => {
      const n = llano(o.customer?.name ?? '').split(/\s+/)[0];
      return esNombre(n) && t.includes(` ${n} `);
    });
  if (espera.length === 1) return { id: espera[0].id };
  if (espera.length > 1) {
    const x = suyo(espera);
    return x.length === 1 ? { id: x[0].id } : { dudas: espera.map((o) => o.id) };
  }
  return { dudas: vivos.map((o) => o.id) };
}
