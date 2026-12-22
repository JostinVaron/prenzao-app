import S from './signos.json';

export type NombreSigno = keyof typeof S;
/** Signos de la interfaz: son los glifos de Prenzao Bold, no dibujos aparte. */
export const Signo = ({ n, t = 26 }: { n: NombreSigno; t?: number }) => (
  <svg className="signo" viewBox="-2 -2 104 104" width={`${t / 16}rem`} height={`${t / 16}rem`} aria-hidden="true">{(S[n] as string[][]).map(([, d], i) => <path key={i} fillRule="evenodd" d={d} />)}</svg>
);

/** Íconos de puesto: solo aparecen si Jostin los dibujó (src/marca/iconos). */
const SVG = import.meta.glob('./iconos/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
export const IconoPuesto = ({ n }: { n: string }) => { const s = SVG[`./iconos/${n}.svg`]; return s ? <span className="ico-p" aria-hidden="true" dangerouslySetInnerHTML={{ __html: s }} /> : null; };
