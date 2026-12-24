// Convierte registros de la v0.2 a la v3. Se usa al actualizar, al importar un respaldo viejo
// y al recibir datos de un equipo que aún no se actualiza. Aplicarlo dos veces no cambia nada.
import { CARTA, CATEGORIAS, deFabrica, SEMILLA } from './carta';
import { estadoPago } from './cuentas';
import type { Negocio, NombreTabla, Pedido, Persona, Producto, Sede, Turno } from './tipos';

type Fila = Record<string, any>;

export const SEDES: Sede[] = [
  {
    id: 'trailer',
    nombre: 'Express',
    direccion: 'Parque Bonavista 2',
    whatsapp: '3206184428',
    abre: '18:00',
    cierra: '23:45',
    web: true,
    meta: 0,
    base: 0,
    domicilio: 2000,
    lat: 4.58808,
    lng: -74.16208,
    canales: ['aqui', 'llevar', 'domicilio'],
  },
  {
    id: 'tunal',
    nombre: 'Tunal',
    direccion: 'Cra 26 No. 48C-07 Sur, Local 01',
    whatsapp: '3001629507',
    abre: '13:00',
    cierra: '22:00',
    web: true,
    meta: 0,
    base: 0,
    domicilio: 2000,
    lat: 4.5806,
    lng: -74.13202,
    canales: ['aqui', 'llevar', 'domicilio'],
  },
];

export const NEGOCIO: Negocio = {
  id: 'business',
  name: 'Prenzao',
  sedes: SEDES,
  transferAccounts: ['Nequi', 'Daviplata', 'Bancolombia', 'Llave Bre-B'],
  reminderMinutes: 5,
  readyMinutes: 8,
  deliveryMinutes: 40,
  dayCutoffHour: 4,
  prepTargetMin: 10,
};

const VIEJOS: Record<string, string> = {
  'hamburguesa-artesanal-especial': 'hamburguesa-especial',
  'hamburguesa-artesanal-sencilla': 'hamburguesa-sencilla',
  'hamburguesa-artesanal-de-la-casa': 'hamburguesa-de-la-casa',
  'chiripapa-costeno': 'salchipapa-chiripapa-costeno',
  'papas-y-gaseosa': 'combo-papas-y-gaseosa',
  'salsa-de-ajo-adicional': 'adicional-salsa-de-ajo',
};
export function idProducto(id: string): string {
  if (VIEJOS[id]) return VIEJOS[id];
  if (id.startsWith('sandwich-')) return id.replace('sandwich-', 'prenzado-');
  if (id.startsWith('hot-dog-')) return id.replace('hot-dog-', 'hotdog-');
  return id;
}

const CATS: Record<string, string> = {
  Sándwich: 'prenzados',
  Hamburguesa: 'hamburguesas',
  'Hot Dog': 'hotdogs',
  Salchipapa: 'salchipapas',
  Patacón: 'patacones',
  Especial: 'mazorcada',
  Combo: 'combos-y-adicionales',
  Adicional: 'combos-y-adicionales',
  Bebidas: 'bebidas',
};

function producto(r: Fila): Producto {
  const id = idProducto(r.id);
  if (CATEGORIAS.some((c) => c.id === r.category) && !('soldOut' in r) && !('emoji' in r)) return { ...r, id } as Producto;
  const { soldOut, emoji, ...resto } = r;
  void emoji;
  const f = deFabrica(id);
  const tocado = r._hlc && r._hlc !== SEMILLA;
  const base = f
    ? { ...f, price: tocado ? r.price : f.price, active: r.active ?? true }
    : { ...resto, short: r.short || r.name, category: CATS[r.category] ?? 'combos-y-adicionales', active: r.active ?? true };
  return {
    ...base,
    id,
    _hlc: r._hlc ?? SEMILLA,
    ...(r.deleted ? { deleted: 1 } : {}),
    ...(soldOut ? { porSede: { trailer: { agotado: 'siempre' } } } : {}),
  } as Producto;
}

function pedido(r: Fila): Pedido {
  // un registro dañado nunca debe tumbar la pantalla de la cocina
  if (!Array.isArray(r.items) || !Array.isArray(r.log)) r = { ...r, items: r.items ?? [], log: r.log ?? [] };
  if (Array.isArray(r.payments) && r.sede) return r as Pedido;
  const { payMethod, payAccount, cashReceived, paidAt, ...o } = r;
  const pago = r.payStatus === 'pagado' && r.status !== 'cancelado';
  const p = {
    ...o,
    sede: r.sede ?? 'trailer',
    channel: r.channel === 'mostrador' ? 'llevar' : r.channel,
    items: (r.items ?? []).map((i: Fila, k: number) => ({ ...i, id: i.id ?? `r${k}`, productId: idProducto(i.productId) })),
    payments: pago
      ? [{ id: `v2-${r.id}`, metodo: payMethod ?? 'efectivo', cuenta: payAccount, monto: r.total, recibido: cashReceived, at: paidAt ?? r.createdAt }]
      : [],
    pagaCon: !pago && (payMethod || cashReceived) ? { metodo: payMethod, cuenta: payAccount, billete: cashReceived } : undefined,
    log: r.log ?? [],
    _c: r._c ?? r._hlc,
  } as unknown as Pedido;
  p.payStatus = estadoPago(p);
  return p;
}

function negocio(r: Fila): Negocio {
  if (Array.isArray(r.sedes)) {
    // desde la 6 el domicilio depende de la distancia: hace falta saber dónde queda cada sede
    if (r.sedes.some((s: Fila) => s.lat === undefined && SEDES.some((x) => x.id === s.id)))
      r = {
        ...r,
        sedes: r.sedes.map((s: Fila) => {
          const f = SEDES.find((x) => x.id === s.id);
          return f && s.lat === undefined ? { ...s, lat: f.lat, lng: f.lng } : s;
        }),
      };
    if (r.sedes.every((s: Fila) => s.abre)) return r as Negocio;
    // desde la 4.0 cada sede tiene horario, WhatsApp y página: se completa sin tocar lo que ya escribieron
    return {
      ...r,
      sedes: r.sedes.map((s: Fila) => {
        const f = SEDES.find((x) => x.id === s.id);
        return f && !s.abre
          ? {
              ...f,
              ...s,
              abre: f.abre,
              cierra: f.cierra,
              web: s.web ?? true,
              whatsapp: s.whatsapp || f.whatsapp,
              nombre: ['Tráiler', 'El Tunal'].includes(s.nombre) ? f.nombre : s.nombre,
            }
          : s;
      }),
    } as Negocio;
  }
  const { whatsapp, cashBase, defaultDeliveryFee, dailyGoal, ...n } = r;
  const sedes = SEDES.map((s) =>
    s.id === 'trailer' ? { ...s, whatsapp, base: cashBase ?? 0, domicilio: defaultDeliveryFee ?? 0, meta: dailyGoal ?? 0 } : s,
  );
  return { ...NEGOCIO, ...n, sedes } as Negocio;
}

function persona(r: Fila): Persona {
  if (typeof r.tono === 'number') return r as Persona;
  const { emoji, color, home, ...p } = r;
  void emoji;
  void home;
  let h = 0;
  for (const c of `${r.id}${color ?? ''}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { ...p, tono: h % 5 } as Persona;
}

/** Los cierres de la v0.2 quedan como turnos ya cerrados. */
export function cierreATurno(r: Fila): Turno {
  return {
    id: r.id,
    sede: 'trailer',
    base: r.base ?? 0,
    desde: r.createdAt,
    openedAt: r.createdAt,
    openedBy: r.by,
    moves: [],
    closedAt: r.createdAt,
    closedBy: r.by,
    cashSales: r.cashSales,
    cashExpenses: r.cashExpenses,
    expected: r.expected,
    counted: r.counted,
    diff: r.diff,
    note: r.note,
    _hlc: r._hlc,
  };
}

export function normalizar(tabla: NombreTabla, r: Fila): any {
  if (tabla === 'products') return producto(r);
  if (tabla === 'orders') return pedido(r);
  if (tabla === 'config') return negocio(r);
  if (tabla === 'people') return persona(r);
  if (tabla === 'registro') return r;
  if (tabla === 'turnos') return Array.isArray(r.moves) ? r : { ...r, moves: [] };
  if (tabla === 'expenses') return r.sede ? r : { ...r, sede: 'trailer' };
  return r;
}
export const cartaInicial = () => CARTA.map((p) => ({ ...p }));
