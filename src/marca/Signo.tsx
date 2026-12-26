import S from './signos.json';

export type NombreSigno = keyof typeof S;
/** Signos de la interfaz: son los glifos de Prenzao Bold, no dibujos aparte. */
export const Signo = ({ n, t = 26 }: { n: NombreSigno; t?: number }) => (
  <svg className="signo" viewBox="-2 -2 104 104" width={`${t / 16}rem`} height={`${t / 16}rem`} aria-hidden="true">
    {(S[n] as string[][]).map(([, d], i) => (
      <path key={i} fillRule="evenodd" d={d} />
    ))}
  </svg>
);
