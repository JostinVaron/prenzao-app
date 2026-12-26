// Fusión determinista: dos equipos que reciben los mismos cambios, en cualquier orden,
// llegan exactamente al mismo estado. Nadie pisa lo del otro.
import { estadoPago } from './cuentas';
import { hlcMax } from './hlc';
import type { Estado, Jornada, Movimiento, NombreTabla, Pago, Pedido, Persona, PorSede, Producto, Sinc, Suceso, Turno } from './tipos';

const RANGO: Record<Estado, number> = { nuevo: 0, preparando: 1, listo: 2, enviado: 3, entregado: 4, cancelado: 5 };

/** Texto estable de un registro: sirve para comparar y para desempatar igual en todos los equipos. */
export function canon(v: unknown): string {
  return JSON.stringify(v, (k, val) => {
    if (k === 'photo' || k === 'lastNudgeAt') return undefined;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const o = val as Record<string, unknown>;
      return Object.keys(o)
        .sort()
        .reduce<Record<string, unknown>>((a, key) => ((a[key] = o[key]), a), {});
    }
    return val;
  });
}
export const igual = (a: unknown, b: unknown) => canon(a) === canon(b);

function gana<T>(a: T, b: T, ha = '', hb = ''): T {
  if (ha !== hb) return hb > ha ? b : a;
  return canon(b) > canon(a) ? b : a;
}

export function fusionar<T extends Sinc>(tabla: NombreTabla, a: T | undefined, b: T): T {
  if (!a) return b;
  if (tabla === 'registro') return canon(b) > canon(a) ? b : a; // nunca se edita
  if (tabla === 'orders') return fusionarPedido(a as never, b as never) as never;
  const out = { ...gana(a, b, a._hlc, b._hlc) };
  if (tabla === 'products') {
    const pa = (a as unknown as Producto).porSede ?? {};
    const pb = (b as unknown as Producto).porSede ?? {};
    const claves = [...new Set([...Object.keys(pa), ...Object.keys(pb)])].sort();
    if (claves.length) {
      const por: Record<string, PorSede> = {};
      for (const s of claves) por[s] = !pa[s] ? pb[s] : !pb[s] ? pa[s] : gana(pa[s], pb[s], pa[s]._h, pb[s]._h);
      (out as unknown as Producto).porSede = por;
    }
  }
  if (tabla === 'turnos') {
    const ta = a as unknown as Turno,
      tb = b as unknown as Turno;
    const base = !!ta.closedAt === !!tb.closedAt ? (out as unknown as Turno) : { ...(ta.closedAt ? ta : tb) };
    base.moves = union<Movimiento>(ta.moves, tb.moves, (m) => m.id);
    Object.assign(out, base);
  }
  if (tabla === 'jornadas') {
    // si uno la cerró y otro aún no lo sabía, queda cerrada
    const ja = a as unknown as Jornada,
      jb = b as unknown as Jornada;
    if (!!ja.fin !== !!jb.fin) (out as unknown as Jornada).fin = ja.fin ?? jb.fin;
  }
  if (tabla === 'expenses') {
    const foto = (a as { photo?: Blob }).photo ?? (b as { photo?: Blob }).photo; // la foto completa no viaja
    if (foto) (out as { photo?: Blob }).photo = foto;
  }
  out._hlc = hlcMax(a._hlc, b._hlc);
  if (a.deleted || b.deleted) out.deleted = 1;
  return out;
}

/**
 * Lo que manda un equipo sin mando no cambia precios, ingredientes, permisos ni los ajustes del negocio, ni aunque alguien altere su app.
 * Sí puede decir que algo se acabó, crear su PIN y anotar inventario. `corrige`: lo que llegó no se aceptó completo y hay que devolver lo bueno.
 */
export function limitar<T extends Sinc>(t: NombreTabla, a: T | undefined, b: T): { r: T; corrige: boolean } {
  // una persona nueva entra sin poderes: quién manda y cuánto gana solo lo dice un equipo del dueño
  if (!a && t === 'people') {
    const x = b as unknown as Persona;
    if (!x.owner && (x.rol ?? 'equipo') === 'equipo' && !x.puestos && x.dailyRate === undefined) return { r: b, corrige: false };
    return { r: { ...b, owner: false, rol: 'equipo', puestos: undefined, dailyRate: undefined, recHash: undefined } as unknown as T, corrige: true };
  }
  // lo que ya quedó escrito en el registro no se reescribe
  if (a && t === 'registro') return igual(a, b) ? { r: b, corrige: false } : { r: a, corrige: true };
  if (!a || (t !== 'products' && t !== 'config' && t !== 'people')) return { r: b, corrige: false };
  let r: T = a;
  if (t === 'products') {
    const pa = a as unknown as Producto,
      pb = b as unknown as Producto,
      por: Record<string, PorSede> = { ...pa.porSede };
    for (const [s, x] of Object.entries(pb.porSede ?? {}))
      if ((x._h ?? '') > (por[s]?._h ?? '')) por[s] = { ...por[s], agotado: x.agotado, _h: x._h };
    r = { ...a, porSede: por };
  } else if (t === 'people') {
    const x = a as unknown as Persona;
    const y = b as unknown as Persona & { deleted?: number },
      manda = x.owner || (x.rol ?? 'equipo') !== 'equipo';
    r = {
      ...b,
      owner: x.owner,
      rol: x.rol,
      active: x.active,
      name: x.name,
      puestos: x.puestos,
      dailyRate: x.dailyRate,
      recHash: x.recHash,
    } as unknown as T;
    if (manda && x.pinHash) (r as unknown as Persona).pinHash = x.pinHash; // el PIN de quien manda no se cambia desde un equipo sin mando
    if (y.deleted && !(a as { deleted?: number }).deleted) delete (r as { deleted?: number }).deleted;
    for (const k of ['puestos', 'dailyRate', 'recHash'] as const) if (x[k] === undefined && y[k] === undefined) delete (r as unknown as Persona)[k];
  }
  const sin = (x: T) => ({ ...x, _hlc: '', updatedAt: 0 });
  return igual(sin(r), sin(b)) ? { r: b, corrige: false } : { r, corrige: true };
}

function union<X extends { at: number }>(a: X[] = [], b: X[] = [], id: (x: X) => string, mezcla: (p: X, q: X) => X = (p) => p): X[] {
  const m = new Map<string, X>();
  for (const x of [...a, ...b]) {
    const k = id(x);
    const y = m.get(k);
    m.set(k, y ? mezcla(y, x) : x);
  }
  return [...m.values()].sort((x, y) => x.at - y.at || (id(x) < id(y) ? -1 : 1));
}

const deSuceso = (x: Suceso) => `${x.status}|${x.at}|${x.detail ?? ''}|${x.by ?? ''}`;
/** Un solo orden posible para la historia y los pagos: así todas las copias son iguales letra por letra. */
export const enOrden = (o: Pedido): Pedido => ({ ...o, log: union<Suceso>(o.log, [], deSuceso), payments: union(o.payments, [], (p) => p.id) });
const unirPago = (p: Pago, q: Pago): Pago => {
  const fijo = () => (canon(q) > canon(p) ? q : p); // el mismo pago escrito por dos equipos: siempre queda el mismo texto
  if (!p.anulado && !q.anulado) return fijo();
  if (p.anulado && q.anulado) return p.anulado.at === q.anulado.at ? fijo() : p.anulado.at < q.anulado.at ? p : q;
  return p.anulado ? p : q;
};

const CONTENIDO = [
  'channel',
  'items',
  'subtotal',
  'deliveryFee',
  'descuento',
  'total',
  'customer',
  'note',
  'cambios',
  'pagaCon',
  'domPend',
  'prometido',
  '_c',
] as const;

function fusionarPedido(a: Pedido, b: Pedido): Pedido {
  const out: Pedido = { ...gana(a, b, a._hlc, b._hlc) };
  // Contenido: gana la última edición, aunque el otro equipo haya cambiado el estado
  const parte = (o: Pedido) => Object.fromEntries(CONTENIDO.map((k) => [k, o[k]]));
  const ca = a._c ?? '',
    cb = b._c ?? '';
  // misma edición, pero uno perdió los datos del cliente (cambió la llave del teléfono): vale el que los tiene
  Object.assign(out, ca === cb && !a.customer !== !b.customer ? parte(a.customer ? a : b) : gana(parte(a), parte(b), ca, cb));
  // Estado: avanza siempre; solo una devolución a propósito (_s) lo regresa
  const sa = a._s ?? 0,
    sb = b._s ?? 0;
  const e =
    sa !== sb
      ? sb > sa
        ? b
        : a
      : RANGO[a.status] !== RANGO[b.status]
        ? RANGO[b.status] > RANGO[a.status]
          ? b
          : a
        : a.statusAt !== b.statusAt
          ? b.statusAt < a.statusAt
            ? b
            : a
          : (b.cancelReason ?? '') > (a.cancelReason ?? '')
            ? b
            : a;
  out.status = e.status;
  out.statusAt = e.statusAt;
  out._s = e._s;
  out.cancelReason = e.cancelReason;
  // Plata: se suman los pagos de todos; una anulación nunca se deshace
  out.payments = union(a.payments, b.payments, (p) => p.id, unirPago);
  out.payStatus = estadoPago(out);
  // lo visto queda visto, y una devolución hecha no se vuelve pendiente
  out.visto = !a.visto
    ? b.visto
    : !b.visto
      ? a.visto
      : a.visto.at === b.visto.at
        ? gana(a.visto, b.visto)
        : a.visto.at < b.visto.at
          ? a.visto
          : b.visto;
  const da = a.devol,
    db = b.devol,
    peso = (d: NonNullable<typeof da>) => `${d.estado === 'hecha' ? 1 : 0}${String(d.at).padStart(14, '0')}${canon(d)}`;
  out.devol = !da ? db : !db ? da : { ...(peso(da) >= peso(db) ? da : db) };
  if (out.devol && !out.devol.llave && (da?.llave || db?.llave)) out.devol.llave = da?.llave ?? db?.llave;
  out.espera = a.espera && b.espera ? Math.min(a.espera, b.espera) : (a.espera ?? b.espera);
  out.entro = a.entro && b.entro ? Math.min(a.entro, b.entro) : (a.entro ?? b.entro);
  if (!out.espera) delete out.espera;
  if (!out.entro) delete out.entro;
  if (!out.visto) delete out.visto;
  if (!out.devol) delete out.devol;
  out.log = union<Suceso>(a.log, b.log, deSuceso);
  out.updatedAt = Math.max(a.updatedAt ?? 0, b.updatedAt ?? 0);
  out.lastNudgeAt = Math.max(a.lastNudgeAt ?? 0, b.lastNudgeAt ?? 0) || undefined;
  out._hlc = hlcMax(a._hlc, b._hlc);
  if (a.olvidado || b.olvidado) {
    out.olvidado = 1;
    out.customer = (a.olvidado ? a : b).customer;
  }
  if (a.deleted || b.deleted) out.deleted = 1;
  return out;
}
