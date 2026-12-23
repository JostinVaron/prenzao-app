import MENU from '../marca/menu.json';
import type { Producto } from './tipos';

export const CATEGORIAS: { id: string; nombre: string; corto?: string; uno: string; cocina: boolean }[] = [
  { id: 'prenzados', nombre: 'Prenzados', uno: 'Prenzado', cocina: true },
  { id: 'hamburguesas', nombre: 'Hamburguesas', uno: 'Hamburguesa', cocina: true },
  { id: 'hotdogs', nombre: 'Hot dogs', uno: 'Hot dog', cocina: true },
  { id: 'salchipapas', nombre: 'Salchipapas', uno: 'Salchipapa', cocina: true },
  { id: 'patacones', nombre: 'Patacones', uno: 'Patacón', cocina: true },
  { id: 'mazorcada', nombre: 'Mazorcada', uno: '', cocina: true },
  { id: 'combos-y-adicionales', nombre: 'Combos y adicionales', corto: 'Extras', uno: '', cocina: true },
  { id: 'bebidas', nombre: 'Bebidas', uno: '', cocina: false },
];
export const EXTRAS = 'combos-y-adicionales';
export const COMBO = 'combo-papas-y-gaseosa';
export const nombreCategoria = (id: string) => CATEGORIAS.find((c) => c.id === id)?.nombre ?? id;
export const SEMILLA = '0000000000000:0000:seed';

const NOMBRES: Record<string, [string, string]> = {
  'combo-papas-y-gaseosa': ['Hazlo combo', 'Combo papas y gaseosa'],
  'adicional-salsa-de-ajo': ['Salsa de ajo', 'Salsa de ajo adicional'],
};
/** "Prenzado" + "Pollo Teriyaki" → "Prenzado Pollo Teriyaki" */
export function nombreCompleto(short: string, categoria: string): string {
  const uno = CATEGORIAS.find((c) => c.id === categoria)?.uno;
  return !uno || short.toLowerCase().startsWith(uno.toLowerCase()) ? short : `${uno} ${short}`;
}

/** Carta de fábrica: sale tal cual de prenzao-marca/datos/menu.json. Precio nulo = 0 = "falta precio". */
export const CARTA: Producto[] = MENU.map((p, i) => {
  const uno = CATEGORIAS.find((c) => c.id === p.cat)?.uno ?? '';
  const sinUno = uno && p.nombre.toLowerCase().startsWith(uno.toLowerCase() + ' ') ? p.nombre.slice(uno.length + 1) : p.nombre;
  const [short, name] = NOMBRES[p.id] ?? [sinUno, nombreCompleto(p.nombre, p.cat)];
  return {
    id: p.id, short, name, category: p.cat, price: p.precio ?? 0, description: p.ingredientes, porConfirmar: p.porConfirmar,
    foto: p.id, sort: i, active: true, _hlc: SEMILLA,
  };
});
const POR_ID = new Map(CARTA.map((p) => [p.id, p]));
export const deFabrica = (id: string) => POR_ID.get(id);

export const precioEn = (p: Producto, sede?: string) => (sede && p.porSede?.[sede]?.price) || p.price;
export function agotadoEn(p: Producto, sede: string | undefined, dia: string) {
  const a = sede ? p.porSede?.[sede]?.agotado : undefined;
  return a === 'siempre' || a === dia;
}
export const visibleEn = (p: Producto, sede?: string) => p.active && !p.deleted && !(sede && p.porSede?.[sede]?.oculto) && precioEn(p, sede) > 0;

export function ordenarCarta(ps: Producto[]) {
  const o = new Map(CATEGORIAS.map((c, i) => [c.id, i]));
  return [...ps].sort((a, b) => (o.get(a.category) ?? 99) - (o.get(b.category) ?? 99) || a.sort - b.sort);
}

/** Ingredientes sueltos de un plato, tal como están en el menú: «Pollo, Tomate, Salsa de ajo.» → 3 */
export const ingredientesDe = (p: Pick<Producto, 'description'>) => p.description.replace(/\.\s*$/, '').replace(/verduras cebolla y pimenton/i, 'cebolla con pimentón').split(/,| y (?=[a-záéíóú])/i).map((x) => x.trim().replace(/^(deliciosa|delicioso|jugosa|jugoso)\s+/i, '')).filter((x) => x.length > 2 && x.length < 90).map((x) => x[0].toUpperCase() + x.slice(1));
export const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
