// Íconos propios de Prenzao: macizos, redondos y a dos tonos, con el mismo peso que la Prenzao Bold.
// Lienzo de 48. El segundo tono sale de --i2; si no se define, es el mismo color más suave.
import type { ReactNode, SVGProps } from 'react';
import gota from './gota.json';

const T = { fill: 'none', stroke: 'currentColor', strokeWidth: 6.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const T2 = { ...T, stroke: 'var(--i2, currentColor)', opacity: 'var(--o2, .5)' } as const;
const B = { fill: 'var(--i2, currentColor)', opacity: 'var(--o2, .5)' } as const;
const H = { fill: 'var(--hueco, var(--f, #F7F0E2))' } as const; // perforación: color de lo que haya detrás

/** Gota oficial (hueco de la O) puesta donde haga falta. */
const Gota = ({ x, y, h, ...p }: { x: number; y: number; h: number } & SVGProps<SVGPathElement>) => (
  <path d={gota.d} transform={`translate(${x - (64 * h) / 234.67} ${y}) scale(${h / 234.67})`} {...p} />
);
const panA = 'M24 7c13.5 0 19 2.6 19 7.4 0 3-2 3.6-4.6 3.6H9.6C7 18 5 17.400 5 14.400 5 9.600 10.500 7 24 7Z';
const panB = 'M9.600 30.500h28.800c2.600 0 4.600.6 4.600 3.600 0 4.800-5.500 7.400-19 7.400S5 38.900 5 34.100c0-3 2-3.600 4.600-3.600Z';

const I: Record<string, ReactNode> = {
  vender: <><path d={panA} /><rect x="5" y="21" width="38" height="6.400" rx="3.200" {...B} /><path d={panB} /></>,
  cocina: <><path d="M25 3c2 7 14 12.500 14 25.500C39 38 32.500 45 24 45S9 38 9 28.800c0-6 3-9.800 6-13.300 1 3.500 2.600 5 4.600 5.300C19 14 21 7.500 25 3Z" /><Gota x={24} y={25} h={16} {...B} opacity={1} style={{ fill: 'var(--i2, var(--hueco, var(--f, #F7F0E2)))' }} /></>,
  entregar: <><path d="M11 17h26c2.600 0 4 1.500 4.300 4l1.900 16.500c.5 4.300-1.700 6.500-5.700 6.500h-27c-4 0-6.200-2.200-5.700-6.500L6.700 21c.3-2.500 1.700-4 4.300-4Z" /><path d="M16.500 19v-4.500C16.500 9.500 19.500 6 24 6s7.500 3.500 7.500 8.500V19" {...T} strokeWidth={5.600} /><Gota x={18} y={24} h={9.500} {...H} /><Gota x={30} y={24} h={9.500} {...H} /></>,
  caja: <><rect x="4" y="19" width="40" height="24" rx="8" /><path d="M12 19v-5c0-4.500 2.500-7 7-7h10c4.500 0 7 2.500 7 7v5" {...B} /><rect x="17" y="28" width="14" height="6" rx="3" {...H} /></>,
  negocio: <><rect x="5" y="25" width="10.500" height="18" rx="4.500" {...B} /><rect x="18.700" y="6" width="10.500" height="37" rx="4.500" /><rect x="32.500" y="16" width="10.500" height="27" rx="4.500" {...B} /></>,
  turnos: <><rect x="4" y="7" width="40" height="28" rx="8" /><path d="M16 42.500h16" {...T} strokeWidth={5.600} /><path d="M21 16.500l4.500-2V28" {...T} strokeWidth={4.600} style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))' }} /></>,
  aqui: <><path d="M24 6c9.500 0 14.500 2.300 14.500 6.800 0 2.200-1.300 3.200-3.300 3.200H12.800c-2 0-3.300-1-3.300-3.200C9.500 8.300 14.500 6 24 6Z" /><rect x="8" y="18.500" width="32" height="5.600" rx="2.800" {...B} /><path d="M12.800 26.500h22.400c2 0 3.300.8 3.300 2.600 0 1.500-1 2.700-3 3.400h-23c-2-.7-3-1.900-3-3.400 0-1.800 1.300-2.600 3.300-2.600Z" /><path d="M6 40h36" {...T} strokeWidth={5.600} /></>,
  llevar: <><path d="M10 14h28l3 26c.300 2.600-1 4-3.500 4h-27C8 44 6.700 42.600 7 40l3-26Z" /><path d="M10.500 14 14 5.500c.400-1 1-1.500 2-1.500h16c1 0 1.600.5 2 1.500L37.500 14Z" {...B} /><Gota x={24} y={21} h={14} {...H} /></>,
  domicilio: <><path d="M30 9h5.500c1.500 0 2.400.8 2.700 2.200L41 25" {...T} strokeWidth={5.600} /><path d="M6 21h17v9c0 2 1 3 3 3h4l8-9 4 1.500c3 1.200 4 3 4 6.500 0 2-1 3-3 3H8c-4 0-5-1.500-5-5v-6c0-2 1-3 3-3Z" /><path d="M4 12c0-2 1-3 3-3h11c2 0 3 1 3 3v6H4Z" {...B} /><circle cx="13" cy="37" r="7" /><circle cx="37" cy="37" r="7" /><circle cx="13" cy="37" r="2.600" {...H} /><circle cx="37" cy="37" r="2.600" {...H} /></>,
  efectivo: <><rect x="3" y="11" width="42" height="26" rx="7" /><Gota x={24} y={16.500} h={15} {...H} /><circle cx="10.500" cy="24" r="2.600" {...H} /><circle cx="37.500" cy="24" r="2.600" {...H} /></>,
  transferencia: <><rect x="11" y="3" width="26" height="42" rx="8" /><path d="M18 24.500l4.600 4.600 8-9" {...T} strokeWidth={5} style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))' }} /></>,
  mixto: <><rect x="3" y="8" width="28" height="19" rx="6" /><Gota x={17} y={12} h={11} {...H} /><rect x="27" y="17" width="18" height="28" rx="6" style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))', strokeWidth: 3 }} /></>,
  mas: <path d="M24 9v30M9 24h30" {...T} strokeWidth={8} />,
  menos: <path d="M9 24h30" {...T} strokeWidth={8} />,
  check: <path d="M8 26l11 11 21-25" {...T} strokeWidth={8.500} />,
  x: <path d="M12 12l24 24M36 12 12 36" {...T} strokeWidth={8} />,
  atras: <path d="M30 9 15 24l15 15" {...T} strokeWidth={8} />,
  ver: <path d="M18 9l15 15-15 15" {...T} strokeWidth={8} />,
  deshacer: <path d="M16 8 7 17l9 9M9 17h18c8 0 13 5 13 12s-5 12-13 12H17" {...T} />,
  editar: <><path d="M31 8.500c2-2 5-2 7 0l1.500 1.500c2 2 2 5 0 7L18 38.500 7 41l2.500-11Z" /><path d="M29 41.500h13" {...T2} /></>,
  nota: <><path d="M12 5h24c4.500 0 7 2.500 7 7v16c0 4.500-2.500 7-7 7H25l-9.500 8c-1.500 1.200-3 .5-3-1.300V35H12c-4.500 0-7-2.500-7-7V12c0-4.500 2.500-7 7-7Z" /><path d="M15 15.500h18M15 24.500h11" {...T} strokeWidth={4.600} style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))' }} /></>,
  buscar: <><circle cx="21" cy="21" r="13.500" {...T} strokeWidth={7} /><path d="M32 32l9 9" {...T} strokeWidth={8} /></>,
  ajustes: <><path d="M19.500 5.500C20 3.500 21.700 3 24 3s4 .5 4.500 2.500l.8 3.300 3.300 1.900 3.300-1c2-.6 3.300.6 4.400 2.600s1.600 3.700.1 5.200L38 20v4.000l2.400 2.500c1.500 1.500 1 3.200-.1 5.200s-2.400 3.200-4.400 2.600l-3.300-1-3.300 1.900-.8 3.300C28 44.500 26.300 45 24 45s-4-.5-4.500-2.500l-.8-3.300-3.300-1.900-3.300 1c-2 .6-3.300-.6-4.400-2.600s-1.600-3.700-.1-5.200L10 28v-4L7.600 17.500c-1.500-1.500-1-3.200.1-5.200s2.400-3.200 4.400-2.600l3.300 1 3.300-1.900Z" /><circle cx="24" cy="24" r="6.800" {...H} /></>,
  persona: <><circle cx="24" cy="14.500" r="10.500" /><path d="M24 28c11 0 18 5 18 11.500 0 3-1.500 4.500-4.500 4.500h-27C7.500 44 6 42.500 6 39.500 6 33 13 28 24 28Z" {...B} /></>,
  gente: <><circle cx="17" cy="16" r="9.500" /><path d="M17 28.500c9 0 14.500 4.500 14.500 10.500 0 3-1.500 4.500-4 4.500h-21c-2.500 0-4-1.500-4-4.500 0-6 5.500-10.500 14.500-10.500Z" /><path d="M31 7.500a8.500 8.500 0 0 1 0 17M36 29.500c6 1.300 9.500 5 9.500 9.500 0 3-1.500 4.500-4 4.500h-3" {...B} /></>,
  lugar: <><path d="M24 3c10 0 17 7 17 16.500C41 31 30.500 40 26.500 44c-1.600 1.500-3.400 1.500-5 0C17.500 40 7 31 7 19.500 7 10 14 3 24 3Z" /><circle cx="24" cy="19" r="6.800" {...H} /></>,
  llamar: <path d="M11.500 5.500c2.500-1.800 5-1.300 6.800 1l4 5.300c1.700 2.300 1.500 4.500-.3 6.500L19.500 21c1.500 3.500 4 6 7.500 7.500l2.700-2.500c2-1.800 4.200-2 6.500-.3l5.300 4c2.300 1.800 2.800 4.300 1 6.800-3 4.300-7 6.300-12 5C18.500 38.500 9.500 29.500 6.500 17.500c-1.300-5 .7-9 5-12Z" />,
  chat: <><path d="M24 4c11.500 0 20 8 20 19s-8.500 19-20 19c-3 0-6-.6-8.500-1.700L7 43c-2 .7-3.500-.8-2.800-2.800L7 32c-2-2.700-3-5.700-3-9C4 12 12.500 4 24 4Z" /><Gota x={15.500} y={17.500} h={9} {...H} /><Gota x={24} y={17.500} h={9} {...H} /><Gota x={32.500} y={17.500} h={9} {...H} /></>,
  camara: <><path d="M17 8.500C17.800 7 19 6 21 6h6c2 0 3.200 1 4 2.500L33 12h4c4.500 0 7 2.500 7 7v15c0 4.500-2.500 7-7 7H11c-4.500 0-7-2.500-7-7V19c0-4.500 2.500-7 7-7h4Z" /><circle cx="24" cy="26" r="8.500" {...H} /></>,
  basura: <><path d="M10 16h28l-2.200 23c-.3 3.300-2.200 5-5.500 5H17.700c-3.300 0-5.200-1.700-5.500-5Z" /><path d="M7 11.500h34M19 5.500h10" {...T} strokeWidth={5.600} /></>,
  candado: <><rect x="7" y="20" width="34" height="24" rx="8" /><path d="M14.500 20v-4.500C14.500 9 18 5.500 24 5.500S33.500 9 33.500 15.500V20" {...T} strokeWidth={5.600} /><Gota x={24} y={26} h={12} {...H} /></>,
  sonido: <><path d="M6 17.500h7L23 9c1.800-1.500 4-.6 4 1.700v26.600c0 2.300-2.200 3.200-4 1.700l-10-8.500H6c-2 0-3-1-3-3v-7c0-2 1-3 3-3Z" /><path d="M34 17c3.500 4 3.500 10 0 14M40 10.500c7 7.500 7 19.500 0 27" {...T2} strokeWidth={5.200} /></>,
  mudo: <><path d="M6 17.500h7L23 9c1.800-1.500 4-.6 4 1.700v26.600c0 2.300-2.200 3.200-4 1.700l-10-8.500H6c-2 0-3-1-3-3v-7c0-2 1-3 3-3Z" /><path d="M34 18.500l10 11M44 18.500l-10 11" {...T2} strokeWidth={5.200} /></>,
  senal: <><path d="M5 20c10.500-11 27.500-11 38 0" {...T2} /><path d="M12.500 28.500c6.500-6.500 16.500-6.500 23 0" {...T} /><circle cx="24" cy="38" r="5" /></>,
  sinsenal: <><path d="M5 20c10.500-11 27.500-11 38 0" {...T2} /><circle cx="24" cy="38" r="5" /><path d="M9 7l30 34" {...T} /></>,
  alerta: <><path d="M20 6.500c1.800-3.300 6.200-3.300 8 0l16 29c1.800 3.300-.3 6.500-4 6.500H8c-3.700 0-5.800-3.200-4-6.500Z" /><path d="M24 17v9.500" {...T} strokeWidth={5.200} style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))' }} /><circle cx="24" cy="34.500" r="3" {...H} /></>,
  rayo: <path d="M28 3.500 9.500 24.500c-1.500 1.800-.7 3.500 1.600 3.500H21l-3 14.500c-.5 2.300 1.300 3 2.800 1.300L39 22.500c1.500-1.800.7-3.500-1.600-3.500H27.500L31 5c.5-2.200-1.500-3.200-3-1.500Z" />,
  reloj: <><circle cx="24" cy="24" r="20" /><path d="M24 13.500V25l7.500 4.500" {...T} strokeWidth={5.200} style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))' }} /></>,
  qr: <><rect x="5" y="5" width="16" height="16" rx="5" /><rect x="27" y="5" width="16" height="16" rx="5" /><rect x="5" y="27" width="16" height="16" rx="5" /><rect x="10.500" y="10.500" width="5" height="5" rx="1.800" {...H} /><rect x="32.500" y="10.500" width="5" height="5" rx="1.800" {...H} /><rect x="10.500" y="32.500" width="5" height="5" rx="1.800" {...H} /><path d="M30 30v.01M40 30v10M30 40h.01" {...T2} /></>,
  compartir: <><path d="M24 29V8M15 15.500 24 6.500l9 9" {...T} /><path d="M8 27v9c0 4 2 6 6 6h20c4 0 6-2 6-6v-9" {...T2} /></>,
  descargar: <><path d="M24 6v21M15 19.500l9 9 9-9" {...T} /><path d="M8 29v7c0 4 2 6 6 6h20c4 0 6-2 6-6v-7" {...T2} /></>,
  trailer: <><path d="M3 15c0-4 2-6 6-6h30c4 0 6 2 6 6v17c0 3-1.500 4.500-4.500 4.500h-33C4.500 36.500 3 35 3 32Z" /><path d="M9 15h22v9H9Z" {...H} /><path d="M7 14.500h26l1.500 5c-1.700 2-4.500 2-6 0-1.700 2-4.500 2-6 0-1.700 2-4.500 2-6 0-1.700 2-4.500 2-6 0-1.300 1.700-4 2-5.500.5Z" {...B} /><circle cx="15" cy="37" r="6.500" style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))', strokeWidth: 2.500 }} /><circle cx="33" cy="37" r="6.500" style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))', strokeWidth: 2.500 }} /></>,
  local: <><path d="M7 21h34v18c0 3-1.500 4.500-4.500 4.500h-25C8.500 43.500 7 42 7 39Z" {...B} /><path d="M10 5h28c1.600 0 2.500.7 3 2.200L44.500 18c.4 5-6 7-9.800 3-3 3.500-7.700 3.500-10.700 0-3 3.500-7.700 3.500-10.700 0-3.800 4-10.200 2-9.800-3L7 7.200C7.500 5.700 8.400 5 10 5Z" /><rect x="18.500" y="29" width="11" height="14.500" rx="4" /></>,
  recibo: <><path d="M9 8c0-3 1.500-4.500 4.500-4.500h21C37.500 3.500 39 5 39 8v33.500c0 2-1.500 2.700-3 1.500l-4-3-4 3c-1.200 1-2.800 1-4 0-1.200 1-2.800 1-4 0l-4-3-4 3c-1.500 1.200-3 .5-3-1.500Z" /><path d="M17 14h14M17 23h9" {...T} strokeWidth={4.600} style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))' }} /></>,
  descuento: <><path d="M11 37 37 11" {...T} strokeWidth={7} /><circle cx="14" cy="14" r="8" /><circle cx="34" cy="34" r="8" /></>,
  borrar: <><path d="M17 9h20c4.500 0 7 2.500 7 7v16c0 4.500-2.500 7-7 7H17c-2 0-3.500-.8-4.800-2.300L3.500 26.500c-1.300-1.600-1.300-3.400 0-5l8.700-10.200C13.500 9.800 15 9 17 9Z" /><path d="M22 18.500l11 11M33 18.500l-11 11" {...T} strokeWidth={4.800} style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))' }} /></>,
  cierre: <><rect x="4" y="19" width="40" height="24" rx="8" /><path d="M15 19v-4C15 9 18.500 5.500 24 5.500S33 9 33 15v4" {...T} strokeWidth={5.600} /><path d="M16.500 31l5 5 10-10.500" {...T} strokeWidth={4.800} style={{ stroke: 'var(--hueco, var(--f, #F7F0E2))' }} /></>,
  mover: <><path d="M15 41V11M7 18.500l8-8.500 8 8.500" {...T} /><path d="M33 7v30M25 29.500l8 8.500 8-8.500" {...T2} /></>,
  volver: <path d="M39 24a15 15 0 1 1-4.500-10.700M36 5v9.500h-9.500" {...T} />,
  gota: <Gota x={24} y={4} h={40} />,
};
export type NombreIcono = keyof typeof I & string;

export function Icono({ n, t = 24, ...p }: { n: string; t?: number | string } & Omit<SVGProps<SVGSVGElement>, 'n'>) {
  return (
    <svg viewBox="0 0 48 48" width={typeof t === 'number' ? `${t / 16}rem` : t} height={typeof t === 'number' ? `${t / 16}rem` : t} fill="currentColor" aria-hidden="true" className="ico" {...p}>
      {I[n]}
    </svg>
  );
}
export const NOMBRES_ICONOS = Object.keys(I);
