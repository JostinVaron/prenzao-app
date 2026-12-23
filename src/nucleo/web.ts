// Lo que cruza entre la app y prenzao.com. El menú que ve el cliente y el estado de su pedido salen de aquí.
import type { MenuWeb } from '../../servidor/src/tipos';
import { CATEGORIAS, ingredientesDe, precioEn } from './carta';
import { estadoPago, saldo } from './cuentas';
import { mem, verNegocio } from './datos';
import { SEMILLA } from './carta';
import type { Canal, Pedido, Renglon } from './tipos';

export interface CrudoWeb { id: string; sede: string; numero: number; dia: string; at: number; para?: number; canal: Canal; punto?: number; items: Renglon[]; subtotal: number; domicilio: number | null; nombre: string; celular?: string; direccion?: string; nota?: string; pago: 'efectivo' | 'transferencia' | 'llave' | 'pasarela'; billete?: number }
const WEB = 'web-';
export const PUNTO: Record<number, string> = { 1: 'Mesa 1', 2: 'Mesa 2', 3: 'Mesa 3', 4: 'Caja', 5: 'Barra 1', 6: 'Barra 2' };

/** Todos los equipos arman exactamente el mismo registro: nadie lo repite ni lo pisa. */
export function pedidoDeWeb(w: CrudoWeb): Pedido {
  const h = `${String(w.at).padStart(13, '0')}:0000:web`;
  return {
    id: WEB + w.id, sede: w.sede, number: w.numero, dayKey: w.dia, createdAt: w.at, updatedAt: w.at, _hlc: h, _c: h, channel: w.canal, items: w.items,
    subtotal: w.subtotal, deliveryFee: w.domicilio ?? 0, domPend: w.domicilio === null || undefined, total: w.subtotal + (w.domicilio ?? 0), punto: w.punto, para: w.para,
    customer: { name: w.nombre, phone: w.celular, address: w.direccion }, note: w.nota, status: 'nuevo', statusAt: w.at, payments: [], payStatus: 'pendiente',
    pagaCon: w.pago === 'efectivo' ? { metodo: 'efectivo', billete: w.billete } : { metodo: 'transferencia', cuenta: w.pago === 'llave' ? 'Llave Bre-B' : w.pago === 'pasarela' ? 'En línea' : undefined },
    source: 'web', log: [{ status: 'nuevo', at: w.at, detail: 'Pidió en la página' }],
  };
}
export function estadoParaWeb(o: Pedido) {
  if (!o.id.startsWith(WEB)) return undefined;
  return { id: o.id.slice(WEB.length), estado: o.status, domicilio: o.domPend ? null : o.deliveryFee, total: o.total, min: o.prometido, pagado: estadoPago(o) === 'pagado' && saldo(o) <= 0 && o.payments.length > 0, motivo: o.cancelReason };
}

export function menuPublico(): MenuWeb {
  const n = verNegocio();
  const ps = mem.products.todos().filter((p) => p.active && !p.deleted).sort((a, b) => a.sort - b.sort);
  const v = [n._hlc ?? SEMILLA, ...mem.products.todos().map((p) => p._hlc ?? SEMILLA)].sort().pop()!;
  return {
    v: `4:${v}`, corte: n.dayCutoffHour,
    sedes: n.sedes.map((s) => ({ id: s.id, nombre: s.nombre, direccion: s.direccion, whatsapp: s.whatsapp, canales: s.canales, abre: s.abre, cierra: s.cierra, web: s.web !== false, domicilio: s.domicilio, minimo: s.minimo, llave: s.llave?.valor ? s.llave : undefined })),
    cats: CATEGORIAS.map((c) => ({ id: c.id, nombre: c.nombre })),
    platos: ps.map((p) => ({
      id: p.id, nombre: p.name, corto: p.short, cat: p.category, foto: p.foto,
      precio: Object.fromEntries(n.sedes.filter((s) => !p.porSede?.[s.id]?.oculto && precioEn(p, s.id) > 0).map((s) => [s.id, precioEn(p, s.id)])),
      ag: Object.fromEntries(n.sedes.filter((s) => p.porSede?.[s.id]?.agotado).map((s) => [s.id, p.porSede![s.id].agotado!])),
      // un plato sin revisar no muestra ingredientes: hay riesgo de alergias
      ing: p.porConfirmar ? undefined : ingredientesDe(p),
    })).filter((p) => Object.keys(p.precio).length),
  };
}
