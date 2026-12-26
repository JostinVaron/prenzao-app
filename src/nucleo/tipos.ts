// Modelo de datos v3. Todo funciona sin internet y se sincroniza entre equipos.
// Los nombres de tablas y campos base se conservan de la v0.2 para no perder datos.

export type Canal = 'aqui' | 'llevar' | 'domicilio';
/** nuevo = lo pidió un cliente en la página y nadie lo ha aceptado todavía. */
export type Estado = 'nuevo' | 'preparando' | 'listo' | 'enviado' | 'entregado' | 'cancelado';
export type Metodo = 'efectivo' | 'transferencia';
/** Puestos de trabajo: cada uno es una app enfocada en una sola tarea. */
export type Puesto = 'caja' | 'cocina' | 'domicilios' | 'negocio' | 'turnos';

export interface Sinc {
  id: string;
  _hlc?: string;
  deleted?: 0 | 1;
}

export interface Sede {
  id: string;
  nombre: string;
  direccion?: string;
  whatsapp?: string;
  meta: number; // 0 = sin meta
  base: number; // con cuánto suele abrir la caja
  domicilio: number;
  canales: Canal[];
  abre?: string; // «13:00»
  cierra?: string;
  web?: boolean; // recibe pedidos por prenzao.com
  gratisMin?: number; // hasta cuántos minutos a pie el domicilio va sin costo
  maxMin?: number; // más lejos de esto no se lleva
  lat?: number;
  lng?: number; // dónde queda la sede, para medir la distancia
  pagos?: { recoger?: boolean; entrega?: boolean; caja?: boolean }; // efectivo desde la página
  minimo?: number; // desde cuánto se lleva a domicilio
  llave?: { valor: string; banco?: string; nombre?: string; qr?: string };
}

/** Turno de trabajo de una persona: cuándo entró y cuándo salió. */
export interface Jornada extends Sinc {
  personId: string;
  sede: string;
  dayKey: string;
  inicio: number;
  fin?: number;
}

export interface PorSede {
  price?: number;
  agotado?: string; // 'AAAA-MM-DD' = solo ese día · 'siempre' = hasta que se reactive
  oculto?: boolean;
  _h?: string;
}

export interface Producto extends Sinc {
  name: string; // nombre completo: cocina, tiquete y cliente
  short: string; // nombre en la carta
  category: string;
  price: number; // 0 = falta definir precio
  description: string;
  ing?: string[]; // ingredientes sueltos, como los ve el cliente. Sin esto se leen de description
  frase?: string; // una línea que antoja
  alerg?: string[]; // alérgenos confirmados por quien cocina
  porConfirmar?: boolean; // la carta y el menú de noviembre no coinciden
  receta?: string; // cómo se hace, en palabras de quien cocina
  gasta?: { i: string; n: number }[]; // qué insumos usa y cuánto, en la unidad de cada uno
  minutos?: number; // minutos en la plancha; la cocina avisa al cumplirse
  foto?: string;
  sort: number;
  active: boolean;
  porSede?: Record<string, PorSede>;
}

export interface Extra {
  productId: string;
  name: string;
  price: number;
}

export interface Renglon {
  id: string;
  productId: string;
  name: string;
  price: number;
  qty: number;
  note?: string;
  extras?: Extra[];
}

export interface Pago {
  id: string;
  metodo: Metodo;
  cuenta?: string;
  monto: number; // lo que queda en caja, ya sin el cambio
  recibido?: number; // con cuánto pagó
  at: number;
  by?: string;
  anulado?: { at: number; by?: string; motivo?: string; medio?: Metodo }; // medio: cómo se devolvió, si no fue por donde entró
}

export interface Suceso {
  status: Estado | 'pago' | 'nota' | 'cambio' | 'devolucion' | 'aviso'; // aviso = la cocina le habla a la caja
  at: number;
  by?: string;
  detail?: string;
}

export interface Pedido extends Sinc {
  sede: string;
  number: number;
  dayKey: string;
  createdAt: number;
  updatedAt: number;
  createdBy?: string;
  device?: string;
  // --- contenido (gana el último que lo editó, según _c)
  _c?: string;
  channel: Canal;
  items: Renglon[];
  subtotal: number;
  deliveryFee: number;
  descuento?: number;
  total: number;
  customer?: { name?: string; phone?: string; address?: string; urgent?: boolean; lugar?: { lat: number; lng: number }; distancia?: string };
  note?: string;
  cambios?: number; // cuántas veces se editó después de mandarlo a cocina
  // --- estado (solo avanza; para devolverlo sube _s)
  status: Estado;
  statusAt: number;
  _s?: number;
  cancelReason?: string;
  // --- plata
  payments: Pago[];
  olvidado?: 1; // pasó el tiempo de guardar los datos de quien pidió
  payStatus: 'pagado' | 'pendiente';
  pagaCon?: { metodo?: Metodo; cuenta?: string; billete?: number }; // lo que dijo el cliente
  source?: 'caja' | 'whatsapp' | 'link' | 'web';
  punto?: number; // QR desde donde pidió: 1 a 3 mesas, 4 caja, 5 y 6 barra
  para?: number; // la hora en que abre la sede, si lo pidieron con el local cerrado
  domPend?: boolean; // falta decirle al cliente cuánto vale el domicilio
  prometido?: number; // minutos que se le dijeron al cliente
  log: Suceso[];
  espera?: number; // se tomó sin pagar: no entra a la cocina hasta que pague
  entro?: number; // cuándo entró de verdad a la cocina
  visto?: { at: number; by?: string }; // alguien del equipo ya vio este pedido pagado de la página
  devol?: { monto: number; estado: 'pendiente' | 'hecha'; medio?: Metodo; at: number; by?: string; llave?: string }; // plata que hay que devolverle al cliente
  tomo?: { s: number; t: number }; // segundos y toques que costó tomarlo
  lastNudgeAt?: number; // solo de este equipo
}

export interface Gasto extends Sinc {
  sede: string;
  dayKey: string;
  createdAt: number;
  amount: number;
  category: string;
  kind?: 'gasto' | 'nomina' | 'adelanto';
  personId?: string;
  payroll?: { days: number; rate: number; bonus: number; deduct: number };
  supplier?: string;
  method: Metodo;
  fromCash: boolean;
  note?: string;
  by?: string;
  thumb?: string;
  photo?: Blob; // solo en el equipo que la tomó
}

export interface Movimiento {
  id: string;
  at: number;
  by?: string;
  monto: number;
  motivo: string;
}

/** Turno de caja: se abre con una base y se cierra contando la plata. */
export interface Turno extends Sinc {
  sede: string;
  base: number;
  desde: number; // desde cuándo cuentan las ventas en efectivo
  openedAt: number;
  openedBy?: string;
  moves: Movimiento[]; // entradas (+) y retiros (−)
  closedAt?: number;
  closedBy?: string;
  cashSales?: number;
  cashExpenses?: number;
  expected?: number;
  counted?: number;
  diff?: number;
  conteo?: Record<string, number>;
  note?: string;
}

/** Dueño: todo. Encargado: autoriza devoluciones, descuentos y cierres. Equipo: solo su puesto. */
export type Rol = 'dueno' | 'encargado' | 'equipo';
export interface Persona extends Sinc {
  name: string;
  owner: boolean; // ve Negocio
  rol?: Rol;
  puestos?: Puesto[]; // a cuáles entra; vacío = caja, cocina y domicilios
  recHash?: string; // código de recuperación del dueño
  tono: number; // combinación de color de la paleta
  pinHash?: string; // «v2$sal$hash» (PBKDF2)
  dailyRate?: number;
  active: boolean;
  createdAt: number;
}

/** Lo delicado deja huella: quién, cuándo y qué. No se edita ni se borra. */
export interface Registro extends Sinc {
  at: number;
  by?: string;
  autorizo?: string;
  sede?: string;
  equipo?: string;
  tipo:
    'entrada' | 'autorizacion' | 'cancelacion' | 'devolucion' | 'descuento' | 'precio' | 'caja' | 'persona' | 'seguridad' | 'carta' | 'inventario';
  detalle: string;
  antes?: string; // cómo estaba, para poder volver atrás
}

/** Algo que se compra y se gasta: pan, queso, bolsas. */
export interface Insumo extends Sinc {
  nombre: string;
  unidad: 'g' | 'ml' | 'und';
  paquete?: { nombre: string; trae: number; precio?: number }; // cómo se compra: «Bolsa» trae 1.000 g
  proveedor?: string;
  entrega?: number; // días que tarda en llegar
  cubre?: number; // para cuántos días se pide
  dura?: number; // días que dura fresco
  minimo?: Record<string, number>; // por sede: aviso fijo mientras aprende
  porPedido?: Canal[]; // se gasta uno por pedido, no por plato: la bolsa
  sort: number;
  active: boolean;
}
/** Todo lo que entra o sale sin ser una venta. Las ventas no se anotan aquí: se deducen de los pedidos. */
export interface MovInv extends Sinc {
  at: number;
  sede: string;
  insumo: string;
  tipo: 'conteo' | 'compra' | 'merma' | 'traslado';
  n: number;
  a?: string; // traslado: a cuál sede
  costo?: number;
  by?: string;
  nota?: string;
}

export interface Cliente extends Sinc {
  phone?: string;
  name?: string;
  address?: string;
  orders: number;
  spent: number;
  lastAt: number;
}

export interface Equipo extends Sinc {
  name: string;
  platform: string;
  personId?: string;
  sede?: string;
  puesto?: Puesto;
  lastSeen: number;
}

export interface Negocio extends Sinc {
  id: 'business';
  name: string;
  sedes: Sede[];
  transferAccounts: string[];
  reminderMinutes: number;
  readyMinutes: number;
  deliveryMinutes: number;
  dayCutoffHour: number;
  prepTargetMin: number;
  oficial?: number; // desde cuándo se vende de verdad. Sin esto, la app y la página dicen «Ensayo»
  legal?: { nombre?: string; nit?: string; direccion?: string; correo?: string; telefono?: string }; // quién responde: lo exige el artículo 50 de la Ley 1480
  pagaPrimero?: boolean; // false = se puede cocinar sin haber cobrado
}

/** Ajustes de ESTE equipo. No se sincronizan. */
export interface Ajustes {
  deviceId: string;
  deviceName: string;
  sede?: string;
  puesto?: Puesto; // con cuál abre; vacío = pregunta
  personId?: string;
  soundOn: boolean;
  fuerte: boolean; // timbre más alto
  letra: 0 | 1 | 2;
  onboarded: boolean;
  bloqueoMin: number; // minutos sin uso para pedir PIN; 0 = nunca
  liviano?: boolean; // sin animaciones, para equipos lentos
  guardia?: boolean; // false = este equipo no timbra con la app cerrada
  vistas?: string[]; // lecciones terminadas
  huella?: Record<string, string>; // persona → con qué se reconoce en ESTE equipo
}

export interface Tablas {
  products: Producto;
  orders: Pedido;
  expenses: Gasto;
  turnos: Turno;
  people: Persona;
  customers: Cliente;
  devices: Equipo;
  config: Negocio;
  registro: Registro;
  jornadas: Jornada;
  insumos: Insumo;
  movs: MovInv;
}
export type NombreTabla = keyof Tablas;
export const TABLAS: NombreTabla[] = [
  'products',
  'orders',
  'expenses',
  'turnos',
  'people',
  'customers',
  'devices',
  'config',
  'registro',
  'jornadas',
  'insumos',
  'movs',
];
