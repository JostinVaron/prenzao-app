import logo from './logo.json';

const [W, H] = logo.vb;
/** Logo oficial P1, tal cual el SVG de prenzao-marca. Nunca se deforma. */
export const Logo = ({ alto = 48, className = '' }: { alto?: number; className?: string }) => (
  <svg
    viewBox={`0 0 ${W} ${H}`}
    height={`${alto / 16}rem`}
    width={`${(alto * W) / H / 16}rem`}
    fill="currentColor"
    className={className}
    role="img"
    aria-label="Prenzao"
  >
    <path fillRule="evenodd" d={logo.d} />
  </svg>
);

const P = logo.piezas;
const FILAS = [[P[0]], [P[1] + P[2], P[3] + P[4], P[5], P[6]], [P[7], P[8] + P[9], P[10] + P[11], P[12]]];
/** El logo se arma como un sándwich: cae el pan de abajo, el relleno y el pan de arriba lo prensa. Solo se mueven las piezas. */
export const LogoArmado = ({ alto = 150, className = '' }: { alto?: number; className?: string }) => (
  <svg
    viewBox={`0 0 ${W} ${H}`}
    height={`${alto / 16}rem`}
    width={`${(alto * W) / H / 16}rem`}
    fill="currentColor"
    className={`armado ${className}`}
    role="img"
    aria-label="Prenzao"
  >
    {FILAS.map((f, i) => (
      <g key={i} className={`fila f${i}`}>
        {f.map((d, k) => (
          <path key={k} fillRule="evenodd" d={d} style={{ ['--k' as string]: k }} />
        ))}
      </g>
    ))}
  </svg>
);
export const PAN_ARRIBA = P[0];
