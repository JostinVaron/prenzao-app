// Lo que la app publica y lo que la página del cliente lee. Es lo único que el servidor ve sin cifrar.
export interface SedeWeb {
  id: string;
  nombre: string;
  direccion?: string;
  whatsapp?: string;
  canales: ('aqui' | 'llevar' | 'domicilio')[];
  abre?: string;
  cierra?: string; // «13:00», hora de Bogotá
  web: boolean; // recibir pedidos por la página
  domicilio: number; // lo que se cobra si queda más lejos. 0 = nunca se cobra
  gratisMin?: number;
  maxMin?: number;
  lat?: number;
  lng?: number; // hasta cuántos minutos a pie va sin costo, y hasta dónde se lleva
  pagos?: { recoger?: boolean; entrega?: boolean; caja?: boolean }; // efectivo: al recoger, al recibir en la casa, en la caja del local
  minimo?: number;
  llave?: { valor: string; banco?: string; nombre?: string; qr?: string }; // qr: el texto del QR del banco, sin valor. Nunca sale en el menú público
  bre?: boolean; // lo único que se publica: que sí recibe por llave
  prep?: number; // minutos que se demora un pedido
}
export interface PlatoWeb {
  id: string;
  nombre: string;
  corto: string;
  cat: string;
  foto?: string;
  precio: Record<string, number>; // por sede; si no está, no se vende ahí
  ag?: Record<string, string>; // agotado: 'siempre' o el día
  ing?: string[]; // solo si el dueño ya los confirmó
  ingc?: string[]; // los mismos, con el nombre corto que lee la cocina
  frase?: string;
  alerg?: string[];
}
export type Modo = 'pruebas' | 'ensayo' | 'oficial';
export interface MenuWeb {
  pasarela?: boolean;
  oficial?: boolean;
  modo?: Modo;
  v: string;
  corte: number;
  legal?: { nombre?: string; nit?: string; direccion?: string; correo?: string; telefono?: string };
  sedes: SedeWeb[];
  cats: { id: string; nombre: string }[];
  platos: PlatoWeb[];
}
export interface ItemWeb {
  id: string;
  qty: number;
  sin?: string[];
  extras?: string[];
  nota?: string;
}
export interface PedidoNuevo {
  idem: string;
  sede: string;
  punto?: number;
  canal: 'aqui' | 'llevar' | 'domicilio';
  items: ItemWeb[];
  nombre: string;
  celular?: string;
  direccion?: string;
  nota?: string;
  pago: 'llave' | 'pasarela' | 'efectivo';
  billete?: number;
  lugar?: { lat: number; lng: number };
  cerca?: boolean; // para saber si el domicilio va sin costo
}
export type EstadoWeb = 'porpagar' | 'vencido' | 'nuevo' | 'preparando' | 'listo' | 'enviado' | 'entregado' | 'cancelado';
/** Lo que el cliente ve de su pedido. */
export interface Seguimiento {
  id: string;
  numero: number;
  sede: string;
  canal: string;
  punto?: number;
  estado: EstadoWeb;
  at: number;
  subtotal: number;
  domicilio: number | null;
  total: number;
  min?: number;
  pagado?: boolean;
  pago: string;
  para?: number; // hecho fuera de horario: a qué hora abre la sede
  motivo?: string;
  ajuste?: number; // pesos de menos que hacen único el valor
  vence?: number;
  aviso?: number;
  quien?: string;
  noVemos?: number;
  pagadoAt?: number;
  desde?: number;
  listoAt?: number;
  finAt?: number;
  visto?: boolean;
  devol?: { monto: number; estado: 'pendiente' | 'hecha'; medio?: 'transferencia' | 'efectivo'; at?: number; llave?: string };
  ahora?: number;
  cocina?: boolean;
  solo?: boolean; // hay quien cocine; el banco confirma solo
  pagar?: { llave: string; nombre?: string; banco?: string; qr?: string };
  items: { nombre: string; qty: number; valor: number; detalle?: string }[];
}
