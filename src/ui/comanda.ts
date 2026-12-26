// El pedido que se está armando. Vive fuera de las pantallas y sobrevive si la app se cierra.
import { useSyncExternalStore } from 'react';
import { precioEn } from '../nucleo/carta';
import { cortoId, mem, PRACTICA, verSede } from '../nucleo/datos';
import { subtotalDe, totalDe } from '../nucleo/cuentas';
import type { Borrador } from '../nucleo/pedidos';
import type { Canal, Pedido, Producto, Renglon } from '../nucleo/tipos';

export interface Comanda {
  channel: Canal;
  items: Renglon[];
  name: string;
  phone: string;
  address: string;
  urgent: boolean;
  fee: number | null; // null = el de la sede
  descuento: number;
  regalo?: { codigo: string; para: string }; // cupón de regalo: cubre toda la comida, aunque cambie el pedido
  note: string;
  pagaCon?: Pedido['pagaCon'];
  source?: Pedido['source'];
  editando?: string;
  dudas?: string[]; // renglones que el lector de WhatsApp no vio claros
  faltan?: string[]; // lo que pidió y hoy no se vende
  desde?: number;
  toques?: number; // cuánto se demora de verdad tomar un pedido
}
addEventListener(
  'pointerdown',
  () => {
    if (c?.desde) c.toques = (c.toques ?? 1) + 1;
  },
  true,
);
const vacia = (channel: Canal = 'aqui'): Comanda => ({
  channel,
  items: [],
  name: '',
  phone: '',
  address: '',
  urgent: false,
  fee: null,
  descuento: 0,
  note: '',
});
const LLAVE = PRACTICA ? 'pz.comanda.practica' : 'pz.comanda';
let c: Comanda = (() => {
  try {
    return { ...vacia(), ...JSON.parse(localStorage.getItem(LLAVE) ?? '{}') };
  } catch {
    return vacia();
  }
})();
const oy = new Set<() => void>();
export function ponerComanda(x: Partial<Comanda>) {
  c = { ...c, ...x };
  try {
    localStorage.setItem(LLAVE, JSON.stringify(c));
  } catch {
    /* sin almacenamiento */
  }
  oy.forEach((o) => o());
}
export const useComanda = () =>
  useSyncExternalStore(
    (o) => (oy.add(o), () => void oy.delete(o)),
    () => c,
  );
export const verComanda = () => c;
export const limpiarComanda = () =>
  ponerComanda({
    ...vacia(c.channel === 'domicilio' ? 'aqui' : c.channel),
    pagaCon: undefined,
    regalo: undefined,
    source: undefined,
    editando: undefined,
    dudas: undefined,
    faltan: undefined,
    desde: undefined,
    toques: undefined,
  });

export const domicilioDe = (x: Comanda) => (x.channel === 'domicilio' ? (x.fee ?? verSede().domicilio) : 0);
/** El cupón cubre hasta $100.000 de comida, no el domicilio. Lo que pase de ahí se cobra. */
export const descuentoDe = (x: Comanda) => (x.regalo ? Math.min(100_000, subtotalDe(x.items)) : x.descuento);
export const totalComanda = (x: Comanda) => totalDe(x.items, domicilioDe(x), descuentoDe(x));

export function agregar(p: Producto): string {
  const id = cortoId(),
    nuevo = !c.items.length && !c.editando ? { desde: Date.now(), toques: 1 } : {};
  const i = c.items.findIndex((r) => r.productId === p.id && !r.note && !r.extras?.length);
  ponerComanda({
    items:
      i >= 0
        ? c.items.map((r, k) => (k === i ? { ...r, qty: r.qty + 1 } : r))
        : [...c.items, { id, productId: p.id, name: p.name, price: precioEn(p, verSede().id), qty: 1 }],
    ...nuevo,
  });
  return i >= 0 ? c.items[i].id : id;
}
/** Cambiarle algo a un renglón. «Dos, uno sin lechuga»: si hay varios iguales solo cambia uno, y devuelve cuál quedó. */
export function modificar(id: string, x: Pick<Renglon, 'note' | 'extras'>, todos: boolean): string {
  const r = c.items.find((y) => y.id === id);
  if (!r) return id;
  if (r.qty < 2 || todos) {
    ponerRenglon(id, x);
    return id;
  }
  const n = cortoId();
  ponerComanda({
    items: c.items.flatMap((y) =>
      y.id === id
        ? [
            { ...y, qty: y.qty - 1 },
            { ...y, ...x, id: n, qty: 1 },
          ]
        : [y],
    ),
  });
  return n;
}
export const ponerRenglon = (id: string, x: Partial<Renglon>) =>
  ponerComanda({ items: x.qty === 0 ? c.items.filter((r) => r.id !== id) : c.items.map((r) => (r.id === id ? { ...r, ...x } : r)) });

export const aBorrador = (x: Comanda): Borrador => ({
  channel: x.channel,
  items: x.items,
  deliveryFee: domicilioDe(x),
  descuento: descuentoDe(x),
  note: x.note,
  tomo: x.desde && !x.editando ? { s: Math.round((Date.now() - x.desde) / 1000), t: x.toques ?? 0 } : undefined,
  pagaCon: x.pagaCon,
  source: x.source,
  customer: { name: x.name, phone: x.phone, address: x.channel === 'domicilio' ? x.address : '', urgent: x.urgent },
});
export function editarEnComanda(o: Pedido) {
  ponerComanda({
    regalo: undefined,
    dudas: undefined,
    faltan: undefined,
    source: o.source,
    editando: o.id,
    channel: o.channel,
    items: o.items,
    name: o.customer?.name ?? '',
    phone: o.customer?.phone ?? '',
    address: o.customer?.address ?? '',
    urgent: !!o.customer?.urgent,
    fee: o.deliveryFee,
    descuento: o.descuento ?? 0,
    note: o.note ?? '',
    pagaCon: o.pagaCon,
  });
}

// ---------------- En espera: el cliente que no se decide no detiene la fila ----------------
export type EnEspera = Comanda & { at: number };
const LLAVE_E = LLAVE + '.espera';
let esp: EnEspera[] = (() => {
  try {
    return JSON.parse(localStorage.getItem(LLAVE_E) ?? '[]');
  } catch {
    return [];
  }
})();
const ponerEspera = (l: EnEspera[]) => {
  esp = l;
  try {
    localStorage.setItem(LLAVE_E, JSON.stringify(l));
  } catch {
    /* sin almacenamiento */
  }
  oy.forEach((o) => o());
};
export const useEspera = () =>
  useSyncExternalStore(
    (o) => (oy.add(o), () => void oy.delete(o)),
    () => esp,
  );
export function dejarEnEspera() {
  if (!c.items.length || c.editando) return;
  ponerEspera([...esp, { ...c, at: Date.now() }]);
  limpiarComanda();
}
export function retomar(at: number) {
  const x = esp.find((e) => e.at === at);
  if (!x) return;
  const resto = esp.filter((e) => e.at !== at);
  ponerEspera(c.items.length && !c.editando ? [...resto, { ...c, at: Date.now() }] : resto); // lo que había abierto pasa a espera, no se pierde
  const { at: _, ...y } = x;
  void _;
  ponerComanda({ dudas: undefined, faltan: undefined, regalo: undefined, pagaCon: undefined, source: undefined, editando: undefined, ...y });
}

/** Solo ofrece quitar lo que ese plato lleva según el menú. */
const QUITABLES: [RegExp, string][] = [
  [/cebolla/i, 'Sin cebolla'],
  [/lechuga/i, 'Sin lechuga'],
  [/tomate/i, 'Sin tomate'],
  [/ma[ií]z/i, 'Sin maíz'],
  [/pl[aá]tan/i, 'Sin plátano'],
  [/jalape/i, 'Sin jalapeños'],
  [/pi[nñ]a/i, 'Sin piña'],
  [/tocineta/i, 'Sin tocineta'],
  [/huevo/i, 'Sin huevo'],
  [/piment/i, 'Sin pimentón'],
  [/champi/i, 'Sin champiñones'],
  [/bbq/i, 'Sin BBQ'],
  [/salsa|ajo/i, 'Sin salsa de ajo'],
];
export const notasDe = (id: string) => [
  ...QUITABLES.filter(([r]) => r.test(mem.products.m.get(id)?.description ?? '')).map(([, t]) => t),
  'Salsas aparte',
  'Bien tostado',
];
