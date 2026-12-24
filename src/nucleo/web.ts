// Lo que cruza entre la app y prenzao.com. El menú que ve el cliente y el estado de su pedido salen de aquí.
import type { MenuWeb } from '../../servidor/src/tipos';
import { CATEGORIAS, ingredientesDe, precioEn, prenzaos } from './carta';
import { estadoPago, saldo, sinPagar } from './cuentas';
import { mem, verNegocio } from './datos';
import { SEMILLA } from './carta';
import { corto } from './redaccion';
import type { Canal, Pedido, Renglon } from './tipos';

export interface CrudoWeb {
  id: string;
  sede: string;
  numero: number;
  dia: string;
  at: number;
  para?: number;
  canal: Canal;
  punto?: number;
  items: Renglon[];
  subtotal: number;
  domicilio: number | null;
  nombre: string;
  celular?: string;
  direccion?: string;
  nota?: string;
  pago: 'efectivo' | 'transferencia' | 'llave' | 'pasarela';
  billete?: number;
  lugar?: { lat: number; lng: number };
  aPie?: number;
  cerca?: boolean;
  ajuste?: number;
  pagadoAt?: number;
  min?: number;
  pagos?: { id: string; monto: number; cuenta: string; at: number; by?: string }[];
}
const WEB = 'web-';
const plata = (n: number) =>
  `$${Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, '.')}`;
export const PUNTO: Record<number, string> = { 1: 'Mesa 1', 2: 'Mesa 2', 3: 'Mesa 3', 4: 'Caja', 5: 'Barra 1', 6: 'Barra 2' };

const cliente = (w: CrudoWeb) => ({
  name: w.nombre,
  phone: w.celular,
  address: w.direccion,
  ...(w.lugar ? { lugar: w.lugar } : {}),
  ...(w.canal === 'domicilio' ? { distancia: w.aPie ? `A ${w.aPie} min a pie` : w.cerca ? 'Dice que está cerca' : undefined } : {}),
});
/** Todos los equipos arman exactamente el mismo registro: nadie lo repite ni lo pisa. */
export function pedidoDeWeb(w: CrudoWeb): Pedido {
  const h = `${String(w.at).padStart(13, '0')}:0000:web`;
  if (w.pagos?.length) {
    // ya está pago: entra directo a la plancha, salvo que sea para cuando abran
    const at = w.pagadoAt ?? w.at,
      luego = !!w.para && w.para > at,
      status = luego ? ('nuevo' as const) : ('preparando' as const);
    return {
      id: WEB + w.id,
      sede: w.sede,
      number: w.numero,
      dayKey: w.dia,
      createdAt: at,
      updatedAt: at,
      _hlc: h,
      _c: h,
      channel: w.canal,
      items: w.items,
      subtotal: w.subtotal,
      deliveryFee: w.domicilio ?? 0,
      descuento: w.ajuste,
      total: w.subtotal + (w.domicilio ?? 0) - (w.ajuste ?? 0),
      punto: w.punto,
      para: w.para,
      prometido: w.min,
      customer: cliente(w),
      note: w.nota,
      status,
      statusAt: at,
      payments: w.pagos.map((p) => ({ ...p, metodo: 'transferencia' as const })),
      payStatus: 'pagado',
      pagaCon: { metodo: 'transferencia', cuenta: w.pagos[0].cuenta },
      source: 'web',
      log: [
        { status: 'nuevo', at: w.at, detail: 'Pidió en la página' },
        ...w.pagos.map((p) => ({
          status: 'pago' as const,
          at: p.at,
          detail: `${p.cuenta} ${plata(p.monto)}${p.by ? ', confirmado a mano' : ', confirmado por el banco'}`,
          by: p.by,
        })),
        ...(luego ? [] : [{ status: 'preparando' as const, at }]),
      ],
    };
  }
  const caja = w.canal === 'aqui' && w.pago === 'efectivo'; // pide en la mesa y paga en la caja: no se cocina hasta que pague
  return {
    id: WEB + w.id,
    sede: w.sede,
    number: w.numero,
    dayKey: w.dia,
    createdAt: w.at,
    updatedAt: w.at,
    _hlc: h,
    _c: h,
    channel: w.canal,
    items: w.items,
    subtotal: w.subtotal,
    deliveryFee: w.domicilio ?? 0,
    domPend: w.domicilio === null || undefined,
    total: w.subtotal + (w.domicilio ?? 0),
    punto: w.punto,
    para: w.para,
    customer: cliente(w),
    note: w.nota,
    status: caja ? 'preparando' : 'nuevo',
    statusAt: w.at,
    payments: [],
    payStatus: 'pendiente',
    espera: caja ? w.at : undefined,
    pagaCon:
      w.pago === 'efectivo'
        ? { metodo: 'efectivo', billete: w.billete }
        : { metodo: 'transferencia', cuenta: w.pago === 'llave' ? 'Llave Bre-B' : w.pago === 'pasarela' ? 'En línea' : undefined },
    source: 'web',
    log: [{ status: 'nuevo', at: w.at, detail: 'Pidió en la página' }],
  };
}
export function estadoParaWeb(o: Pedido) {
  if (!o.id.startsWith(WEB)) return undefined;
  return {
    id: o.id.slice(WEB.length),
    estado: sinPagar(o) ? ('nuevo' as const) : o.status,
    domicilio: o.domPend ? null : o.deliveryFee,
    total: o.total,
    min: o.prometido,
    pagado: estadoPago(o) === 'pagado' && saldo(o) <= 0 && o.payments.length > 0,
    motivo: o.cancelReason,
    visto: !!o.visto,
    devol: o.devol && { monto: o.devol.monto, estado: o.devol.estado, medio: o.devol.medio, at: o.devol.at, llave: o.devol.llave },
  };
}

export function menuPublico(): MenuWeb {
  const n = verNegocio();
  const ps = mem.products
    .todos()
    .filter((p) => p.active && !p.deleted)
    .sort((a, b) => a.sort - b.sort);
  const v = [n._hlc ?? SEMILLA, ...mem.products.todos().map((p) => p._hlc ?? SEMILLA)].sort().pop()!;
  return {
    v: `6:${v}`,
    corte: n.dayCutoffHour,
    oficial: !!n.oficial,
    legal: n.legal,
    sedes: n.sedes.map((s) => ({
      id: s.id,
      nombre: s.nombre,
      direccion: s.direccion,
      whatsapp: s.whatsapp,
      canales: s.canales,
      abre: s.abre,
      cierra: s.cierra,
      web: s.web !== false,
      domicilio: s.domicilio,
      gratisMin: s.gratisMin,
      maxMin: s.maxMin,
      lat: s.lat,
      lng: s.lng,
      pagos: s.pagos,
      minimo: s.minimo,
      prep: n.prepTargetMin,
      llave: s.llave?.valor ? s.llave : undefined,
    })),
    cats: CATEGORIAS.map((c) => ({ id: c.id, nombre: c.nombre })),
    platos: ps
      .map((p) => ({
        id: p.id,
        nombre: prenzaos(p.name),
        corto: prenzaos(p.short),
        cat: p.category,
        foto: p.foto,
        precio: Object.fromEntries(n.sedes.filter((s) => !p.porSede?.[s.id]?.oculto && precioEn(p, s.id) > 0).map((s) => [s.id, precioEn(p, s.id)])),
        ag: Object.fromEntries(n.sedes.filter((s) => p.porSede?.[s.id]?.agotado).map((s) => [s.id, p.porSede![s.id].agotado!])),
        // un plato sin revisar no muestra ingredientes: hay riesgo de alergias
        ...(p.porConfirmar
          ? {}
          : (() => {
              const ing = ingredientesDe(p),
                c = ing.map(corto);
              return { ing, ingc: c.some((x, i) => x !== ing[i]) ? c : undefined, alerg: p.alerg?.length ? p.alerg : undefined };
            })()),
        frase: p.frase || undefined,
      }))
      .filter((p) => Object.keys(p.precio).length),
  };
}
