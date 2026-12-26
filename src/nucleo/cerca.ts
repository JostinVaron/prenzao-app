// Cuánto se demora alguien caminando desde la sede, y si por eso el domicilio va sin costo.
// Lo usan la página, el servidor y la app: así los tres cobran exactamente lo mismo.
export interface Lugar {
  lat: number;
  lng: number;
}
export interface Reparto {
  domicilio: number;
  gratisMin?: number;
  maxMin?: number;
  lat?: number;
  lng?: number;
}
export const GRATIS_MIN = 10;
const METROS_POR_MIN = 75; // 4,5 km/h, paso de quien lleva un paquete
const VUELTAS = 1.35; // las calles no van en línea recta
const rad = (x: number) => (x * Math.PI) / 180;
export const esLugar = (p: unknown): p is Lugar => {
  const x = p as Lugar;
  return !!x && Number.isFinite(x.lat) && Number.isFinite(x.lng) && Math.abs(x.lat) <= 90 && Math.abs(x.lng) <= 180;
};
export function caminando(a: Lugar, b: Lugar) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.max(1, Math.ceil((2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h))) * VUELTAS) / METROS_POR_MIN));
}
/** Con la ubicación se mide. Sin ella se le cree al cliente: quien reparte ve lo que dijo. */
export function envio(s: Reparto, x: { lugar?: unknown; cerca?: boolean }): { valor: number; min?: number; lejos?: boolean } {
  const cobro = Math.max(0, s.domicilio || 0),
    hasta = s.gratisMin ?? GRATIS_MIN;
  if (esLugar(x.lugar) && esLugar(s)) {
    const min = caminando(s, x.lugar);
    return { valor: min <= hasta ? 0 : cobro, min, lejos: !!s.maxMin && min > s.maxMin };
  }
  return { valor: x.cerca && hasta > 0 ? 0 : cobro };
}
