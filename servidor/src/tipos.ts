// Lo que la app publica y lo que la página del cliente lee. Es lo único que el servidor ve sin cifrar.
export interface SedeWeb {
  id: string; nombre: string; direccion?: string; whatsapp?: string;
  canales: ('aqui' | 'llevar' | 'domicilio')[];
  abre?: string; cierra?: string; // «13:00», hora de Bogotá
  web: boolean; // recibir pedidos por la página
  domicilio: number; // 0 = lo dice la caja al aceptar
  minimo?: number;
  llave?: { valor: string; banco?: string; nombre?: string };
}
export interface PlatoWeb {
  id: string; nombre: string; corto: string; cat: string; foto?: string;
  precio: Record<string, number>; // por sede; si no está, no se vende ahí
  ag?: Record<string, string>; // agotado: 'siempre' o el día
  ing?: string[]; // solo si el dueño ya los confirmó
}
export interface MenuWeb { pasarela?: boolean; v: string; corte: number; sedes: SedeWeb[]; cats: { id: string; nombre: string }[]; platos: PlatoWeb[] }
export interface ItemWeb { id: string; qty: number; sin?: string[]; extras?: string[]; nota?: string }
export interface PedidoNuevo {
  idem: string; sede: string; punto?: number; canal: 'aqui' | 'llevar' | 'domicilio'; items: ItemWeb[];
  nombre: string; celular?: string; direccion?: string; nota?: string;
  pago: 'efectivo' | 'transferencia' | 'llave' | 'pasarela'; billete?: number;
}
export type EstadoWeb = 'nuevo' | 'preparando' | 'listo' | 'enviado' | 'entregado' | 'cancelado';
/** Lo que el cliente ve de su pedido. */
export interface Seguimiento {
  id: string; numero: number; sede: string; canal: string; punto?: number; estado: EstadoWeb; at: number;
  subtotal: number; domicilio: number | null; total: number; min?: number; pagado?: boolean; enLinea?: number; txs?: string[]; pago: string; para?: number; // hecho fuera de horario: a qué hora abre la sede
  motivo?: string;
  items: { nombre: string; qty: number; valor: number; detalle?: string }[];
}
