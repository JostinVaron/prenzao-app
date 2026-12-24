import { CATEGORIAS } from './carta';
import { estadoPago, pagado, pagosVivos, resumenItems, saldo, subtotalDe, totalDe, unidades } from './cuentas';
import { cambiar, cortoId, db, guardar, hoy, mem, mutar, sinDisco, uid, verAjustes, verNegocio, verSede } from './datos';
import { diaDe, dinero, inicioDelDia, primerNombre, soloDigitos } from './formato';
import { hlcNow } from './hlc';
import { avisoCobro, quitarAvisoCobro } from './plataforma';
import type { Canal, Estado, Metodo, Pago, Pedido, Renglon, Suceso, Turno } from './tipos';

export const ESTADO: Record<Estado, string> = {
  nuevo: 'Por aceptar',
  preparando: 'En la plancha',
  listo: 'Listo',
  enviado: 'En camino',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};
export const CANAL: Record<Canal, string> = { aqui: 'Comer aquí', llevar: 'Para llevar', domicilio: 'Domicilio' };
export const siguiente = (o: Pick<Pedido, 'status' | 'channel'>): Estado | null =>
  o.status === 'preparando'
    ? 'listo'
    : o.status === 'listo'
      ? o.channel === 'domicilio'
        ? 'enviado'
        : 'entregado'
      : o.status === 'enviado'
        ? 'entregado'
        : null;

const yo = () => verAjustes()?.personId;
const suceso = (status: Suceso['status'], at: number, detail?: string): Suceso => ({ status, at, by: yo(), detail });
export const nuevoPago = (metodo: Metodo, monto: number, x: { cuenta?: string; recibido?: number } = {}): Pago => ({
  id: cortoId(),
  metodo,
  monto,
  at: Date.now(),
  by: yo(),
  ...x,
});
const detallePago = (p: Pago) => `${p.metodo === 'efectivo' ? 'Efectivo' : (p.cuenta ?? 'Transferencia')} ${dinero(p.monto)}`;

export interface Borrador {
  channel: Canal;
  items: Renglon[];
  deliveryFee: number;
  descuento?: number;
  customer?: Pedido['customer'];
  note?: string;
  pagaCon?: Pedido['pagaCon'];
  source?: Pedido['source'];
  tomo?: Pedido['tomo'];
}

const limpiarCliente = (c?: Pedido['customer']): Pedido['customer'] => {
  if (!c) return undefined;
  const r = {
    name: c.name?.trim() || undefined,
    phone: soloDigitos(c.phone ?? '') || undefined,
    address: c.address?.trim() || undefined,
    urgent: c.urgent || undefined,
    lugar: c.lugar,
    distancia: c.distancia,
  };
  return Object.values(r).some(Boolean) ? r : undefined;
};
const vaACocina = (rs: Renglon[]) => rs.some((r) => CATEGORIAS.find((c) => c.id === mem.products.m.get(r.productId)?.category)?.cocina ?? true);

let creando = false; // un toque doble no crea dos pedidos
export async function crearPedido(b: Borrador, pagos: Pago[] = []): Promise<Pedido | undefined> {
  if (creando || !b.items.length) return;
  creando = true;
  try {
    const n = verNegocio();
    const sede = verSede().id;
    const at = Date.now();
    const dayKey = diaDe(at, n.dayCutoffHour);
    const number =
      mem.orders.todos().reduce((m, o) => (o.sede === sede && o.dayKey === dayKey && o.source !== 'web' ? Math.max(m, o.number) : m), 0) + 1;
    const fee = b.channel === 'domicilio' ? b.deliveryFee : 0;
    const status: Estado = vaACocina(b.items) ? 'preparando' : 'listo';
    const o: Pedido = {
      id: uid(),
      sede,
      number,
      dayKey,
      createdAt: at,
      updatedAt: at,
      createdBy: yo(),
      device: verAjustes().deviceId,
      _c: hlcNow(),
      channel: b.channel,
      items: b.items,
      subtotal: subtotalDe(b.items),
      deliveryFee: fee,
      descuento: b.descuento || undefined,
      total: totalDe(b.items, fee, b.descuento),
      customer: limpiarCliente(b.customer),
      note: b.note?.trim() || undefined,
      pagaCon: b.pagaCon,
      source: b.source ?? 'caja',
      tomo: b.tomo,
      status,
      statusAt: at,
      payments: pagos,
      payStatus: 'pendiente',
      log: [
        suceso('preparando', at),
        ...(status === 'listo' ? [suceso('listo', at + 1)] : []),
        ...pagos.map((p) => suceso('pago', p.at, detallePago(p))),
      ],
    };
    o.payStatus = estadoPago(o);
    if (n.pagaPrimero !== false && o.payStatus === 'pendiente' && status === 'preparando') {
      o.espera = at;
      o.log = [suceso('nota', at, 'Espera el pago para entrar a la cocina')];
    }
    await guardar('orders', o);
    recordarCliente(o);
    if (o.payStatus === 'pendiente' && (o.espera || o.channel !== 'domicilio'))
      avisoCobro(o.id, `Falta cobrar el ${o.number}`, `${dinero(saldo(o))} sin confirmar`, n.reminderMinutes);
    return o;
  } finally {
    creando = false;
  }
}

/** Cambiar un pedido que ya está en cocina: la cocina ve el aviso y la plata se ajusta sola. */
export function editarPedido(id: string, b: Borrador) {
  return mutar('orders', id, (o) => {
    if (!o || o.status === 'cancelado') return;
    const at = Date.now();
    const fee = b.channel === 'domicilio' ? b.deliveryFee : 0;
    const antes = resumenItems(o.items),
      ahora = resumenItems(b.items);
    const mas = unidades(b.items) > unidades(o.items);
    const vuelve = antes !== ahora && mas && (o.status === 'listo' || o.status === 'entregado') && vaACocina(b.items);
    const n: Pedido = {
      ...o,
      channel: b.channel,
      items: b.items,
      subtotal: subtotalDe(b.items),
      deliveryFee: fee,
      descuento: b.descuento || undefined,
      total: totalDe(b.items, fee, b.descuento),
      customer: limpiarCliente(b.customer),
      note: b.note?.trim() || undefined,
      _c: hlcNow(),
      updatedAt: at,
      cambios: (o.cambios ?? 0) + 1,
      ...(vuelve ? { status: 'preparando' as const, statusAt: at, _s: (o._s ?? 0) + 1 } : {}),
      log: [...o.log, suceso('cambio', at, antes === ahora ? 'Datos del pedido' : ahora)],
    };
    n.payStatus = estadoPago(n);
    return n;
  });
}

/** Aceptar un pedido de la página: entra a la cocina y el cliente ve el tiempo y el total en su celular. */
export async function aceptar(id: string, x: { domicilio?: number; minutos: number }) {
  const o = await mutar('orders', id, (c) => {
    if (!c || c.status !== 'nuevo') return;
    const at = Date.now();
    const fee = c.channel === 'domicilio' ? (x.domicilio ?? c.deliveryFee) : 0;
    const status: Estado = vaACocina(c.items) ? 'preparando' : 'listo';
    const n: Pedido = {
      ...c,
      status,
      statusAt: at,
      updatedAt: at,
      deliveryFee: fee,
      domPend: undefined,
      prometido: x.minutos,
      total: totalDe(c.items, fee, c.descuento),
      _c: hlcNow(),
      log: [...c.log, suceso('preparando', at, 'Aceptado'), ...(status === 'listo' ? [suceso('listo', at + 1)] : [])],
    };
    n.payStatus = estadoPago(n);
    return n;
  });
  if (o) void recordarCliente(o);
  return o;
}

export async function avanzar(id: string, a?: Estado) {
  return mutar('orders', id, (o) => {
    const s = o && (a ?? siguiente(o));
    if (!o || !s || o.status === s || o.status === 'cancelado') return;
    const at = Date.now();
    return { ...o, status: s, statusAt: at, updatedAt: at, lastNudgeAt: undefined, log: [...o.log, suceso(s, at)] };
  });
}

/** Deshacer un toque por error. Sube _s para que el regreso también gane en los otros equipos. */
export async function devolver(id: string, a: Estado) {
  return mutar('orders', id, (o) => {
    if (!o || o.status === a) return;
    const at = Date.now();
    return {
      ...o,
      status: a,
      statusAt: a === 'preparando' ? o.createdAt : at,
      _s: (o._s ?? 0) + 1,
      updatedAt: at,
      log: [...o.log, suceso(a, at, 'Corregido')],
    };
  });
}

/** Pagó: ahora sí corre el tiempo de la cocina. */
// `statusAt` no se toca: al fusionar gana la hora más vieja, y este equipo quedaría distinto de los demás. Desde cuándo cocina lo dice `entro`.
export const entrar = (o: Pedido, por?: string, at = Date.now()): Pedido =>
  !o.espera || o.entro ? o : { ...o, entro: at, log: [...o.log, suceso('preparando', at, por)] };
/** Solo el encargado: cocinar antes de cobrar. Queda escrito quién lo decidió. */
export const cocinarSinPagar = (id: string) =>
  mutar('orders', id, (c) => (c?.espera && !c.entro ? { ...entrar(c, 'Sin cobrar'), updatedAt: Date.now() } : undefined));
export async function pagar(id: string, pagos: Pago[]) {
  const o = await mutar('orders', id, (c) => {
    pagos = pagos.filter((p) => !c?.payments.some((x) => x.id === p.id)); // el mismo aviso visto por dos equipos no paga dos veces
    if (!c || !pagos.length) return;
    const n: Pedido = {
      ...c,
      payments: [...c.payments, ...pagos],
      updatedAt: Date.now(),
      lastNudgeAt: undefined,
      log: [...c.log, ...pagos.map((p) => suceso('pago', p.at, detallePago(p)))],
    };
    n.payStatus = estadoPago(n);
    return n.payStatus === 'pagado' ? entrar(n) : n;
  });
  if (o?.payStatus === 'pagado') quitarAvisoCobro(id);
  return o;
}

export function anularPago(id: string, pagoId: string, motivo: string) {
  return mutar('orders', id, (o) => {
    const p = o?.payments.find((x) => x.id === pagoId && !x.anulado);
    if (!o || !p) return;
    const at = Date.now();
    const n: Pedido = {
      ...o,
      payments: o.payments.map((x) => (x.id === pagoId ? { ...x, anulado: { at, by: yo(), motivo } } : x)),
      updatedAt: at,
      log: [...o.log, suceso('devolucion', at, `${detallePago(p)}, ${motivo}`)],
    };
    n.payStatus = estadoPago(n);
    return n;
  });
}

/** Cancelar un pedido pago siempre dice qué pasó con la plata: se devolvió ya, y cómo, o queda pendiente a la vista de todos. */
/** Lo canceló el cliente desde la página. Si ya lo aceptaron o ya pagó, no hace nada: gana la cocina. */
export const canceladoPorCliente = (id: string, at: number) =>
  mutar('orders', id, (c) => {
    if (!c || pagado(c) > 0 || !(c.status === 'nuevo' || (c.status === 'preparando' && c.espera && !c.entro))) return;
    return {
      ...c,
      status: 'cancelado' as const,
      statusAt: at,
      updatedAt: at,
      cancelReason: 'Lo canceló el cliente',
      log: [...c.log, suceso('cancelado', at, 'Lo canceló el cliente')],
    };
  });
export async function cancelar(id: string, motivo: string, medio: Metodo | 'pendiente' | 'igual' = 'igual') {
  const o = await mutar('orders', id, (c) => {
    if (!c || c.status === 'cancelado') return;
    const at = Date.now(),
      vivos = pagosVivos(c),
      monto = pagado(c),
      luego = medio === 'pendiente';
    const n: Pedido = {
      ...c,
      status: 'cancelado',
      statusAt: at,
      updatedAt: at,
      cancelReason: motivo,
      payments: luego
        ? c.payments
        : c.payments.map((p) =>
            p.anulado ? p : { ...p, anulado: { at, by: yo(), motivo, ...(medio !== 'igual' && medio !== p.metodo ? { medio } : {}) } },
          ),
      ...(monto > 0
        ? {
            devol: {
              ...c.devol,
              monto,
              estado: luego ? ('pendiente' as const) : ('hecha' as const),
              at,
              by: yo(),
              ...(luego ? {} : { medio: medio === 'igual' ? vivos[0].metodo : (medio as Metodo) }),
            },
          }
        : {}),
      log: [
        ...c.log,
        ...(luego ? [] : vivos.map((p) => suceso('devolucion', at, detallePago({ ...p, metodo: medio === 'igual' ? p.metodo : (medio as Metodo) })))),
        suceso('cancelado', at, luego && monto ? `${motivo}. Falta devolver ${dinero(monto)}` : motivo),
      ],
    };
    n.payStatus = estadoPago(n);
    return n;
  });
  quitarAvisoCobro(id);
  return o;
}
/** La plata que había quedado pendiente ya se devolvió. */
export const devolverPlata = (id: string, medio: Metodo) =>
  mutar('orders', id, (c) => {
    if (!c?.devol || c.devol.estado === 'hecha') return;
    const at = Date.now();
    return {
      ...c,
      updatedAt: at,
      devol: { ...c.devol, estado: 'hecha' as const, medio, at, by: yo() },
      payments: c.payments.map((p) =>
        p.anulado ? p : { ...p, anulado: { at, by: yo(), motivo: 'Devolución', ...(medio !== p.metodo ? { medio } : {}) } },
      ),
      log: [...c.log, suceso('devolucion', at, `${medio === 'efectivo' ? 'Efectivo' : 'Transferencia'} ${dinero(c.devol.monto)}`)],
    };
  });
export const marcarVisto = (id: string) =>
  mutar('orders', id, (c) => (c && !c.visto ? { ...c, visto: { at: Date.now(), by: yo() }, updatedAt: Date.now() } : undefined));
export const llaveDevolucion = (id: string, llave: string) =>
  mutar('orders', id, (c) => (c?.devol && c.devol.llave !== llave ? { ...c, devol: { ...c.devol, llave }, updatedAt: Date.now() } : undefined));
/** Se demora más o menos: el cliente lo ve al instante. */
export const cambiarMinutos = (id: string, prometido: number) =>
  mutar('orders', id, (c) => (c ? { ...c, prometido, _c: hlcNow(), updatedAt: Date.now() } : undefined));

/** "Después": solo calla el aviso en este equipo. */
export async function posponer(id: string) {
  const o = mem.orders.m.get(id);
  if (!o) return;
  const n = { ...o, lastNudgeAt: Date.now() };
  mem.orders.poner([n]);
  if (!sinDisco) await db.table('orders').update(id, { lastNudgeAt: n.lastNudgeAt });
}

async function recordarCliente(o: Pedido) {
  const tel = o.customer?.phone ?? '';
  if (tel.length < 7) return;
  await mutar('customers', tel, (c) => ({
    ...(c ?? { orders: 0, spent: 0 }),
    id: tel,
    phone: tel,
    name: o.customer?.name ?? c?.name,
    address: o.customer?.address ?? c?.address,
    orders: (c?.orders ?? 0) + 1,
    spent: (c?.spent ?? 0) + o.total,
    lastAt: o.createdAt,
  }));
}

/** La cocina le habla a la caja, o el domiciliario deja una nota. Queda en la historia del pedido. */
export const anotarEnPedido = (id: string, detail: string, tipo: 'aviso' | 'nota' = 'nota') =>
  mutar('orders', id, (o) => o && { ...o, updatedAt: Date.now(), log: [...o.log, suceso(tipo, Date.now(), detail)] });

// ------------------------------------------------------------------ caja
export const ENTREGO = 'Entregó lo de los domicilios';
export const turnoAbierto = (ts: Turno[], sede: string) =>
  ts.filter((t) => t.sede === sede && !t.closedAt && !t.deleted).sort((a, b) => b.openedAt - a.openedAt)[0];
export const ultimoCierre = (ts: Turno[], sede: string) =>
  ts.filter((t) => t.sede === sede && t.closedAt && !t.deleted).sort((a, b) => b.closedAt! - a.closedAt!)[0];

export function abrirCaja(base: number) {
  const n = verNegocio();
  const sede = verSede().id;
  const ya = turnoAbierto(mem.turnos.todos(), sede);
  if (ya) return cambiar('turnos', ya.id, { base });
  // Cuentan también las ventas hechas hoy antes de abrir la caja: nada queda por fuera
  const desde = Math.max(inicioDelDia(hoy(), n.dayCutoffHour), ultimoCierre(mem.turnos.todos(), sede)?.closedAt ?? 0);
  return guardar('turnos', { id: uid(), sede, base, desde, openedAt: Date.now(), openedBy: yo(), moves: [] });
}
export const moverCaja = (id: string, monto: number, motivo: string) =>
  mutar('turnos', id, (t) => t && { ...t, moves: [...t.moves, { id: cortoId(), at: Date.now(), by: yo(), monto, motivo }] });
export const cerrarCaja = (id: string, c: Pick<Turno, 'cashSales' | 'cashExpenses' | 'expected' | 'counted' | 'diff' | 'conteo' | 'note'>) =>
  mutar('turnos', id, (t) => (t && !t.closedAt ? { ...t, ...c, closedAt: Date.now(), closedBy: yo() } : undefined));

// ------------------------------------------------------------------ mensajes al cliente
export function mensajeCliente(o: Pedido, numero: string): string {
  const s = verSede(o.sede);
  const quien = o.customer?.name ? ` ${primerNombre(o.customer.name)}` : '';
  const que: Record<Estado, string> = {
    nuevo: `Hola${quien}, recibimos tu pedido *${numero}* de Prenzao.`,
    preparando: `Hola${quien}, tu pedido *${numero}* de Prenzao ya está en la plancha.`,
    listo: `Hola${quien}, tu pedido *${numero}* de Prenzao ya está listo.`,
    enviado: `Hola${quien}, tu pedido *${numero}* de Prenzao va en camino.`,
    entregado: `Gracias${quien}. Tu pedido *${numero}* fue entregado. ¡Buen provecho!`,
    cancelado: `Hola${quien}, tu pedido *${numero}* de Prenzao fue cancelado.`,
  };
  const items = o.items
    .map((r) => `• ${r.qty} ${r.name}${r.extras?.length ? ` + ${r.extras.map((e) => e.name).join(' + ')}` : ''}${r.note ? ` (${r.note})` : ''}`)
    .join('\n');
  const l = [que[o.status], '', items];
  if (o.deliveryFee) l.push(`Domicilio: ${dinero(o.deliveryFee)}`);
  if (o.descuento) l.push(`Descuento: ${dinero(o.descuento)}`);
  const falta = saldo(o);
  l.push(falta > 0 ? `Total: *${dinero(o.total)}*${pagado(o) ? ` · falta ${dinero(falta)}` : ''}` : `Total: *${dinero(o.total)}* · pagado`);
  if (o.channel === 'domicilio' && o.customer?.address && o.status === 'preparando') l.push(`Va para: ${o.customer.address}`);
  if (o.channel !== 'domicilio' && o.status !== 'entregado' && o.status !== 'cancelado' && s.direccion)
    l.push(`Recoges en: ${s.nombre}, ${s.direccion}`);
  return l.join('\n');
}
