import P from './prensados.json';

export type NombrePrensado = keyof typeof P;
/** Ícono armado con los panes del logo y las letras de Prenzao Bold. Los dos tonos los pone el fondo (--a y --b). */
export const Prensado = ({ n, t = 64, className = '' }: { n: NombrePrensado; t?: number; className?: string }) => (
  <svg className={`pz-ico ${className}`} viewBox="-2 -2 104 104" width={`${t / 16}rem`} height={`${t / 16}rem`} aria-hidden="true">
    {(P[n] as string[][]).map(([tono, d], i) => <path key={i} className={tono} fillRule="evenodd" d={d} />)}
  </svg>
);
