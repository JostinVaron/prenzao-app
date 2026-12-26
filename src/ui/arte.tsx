// Lo que muestra cada puesto en la entrada: su propio trabajo de hoy, dibujado con el logo y la «I» de la letra. Nada de adorno.
import GOTA from '../marca/gota.json';
import { useEtiquetas } from '../nucleo/hooks';
import { dinero } from '../nucleo/formato';
import type { Pedido } from '../nucleo/tipos';
import { Pan } from './hecho';

/** Caja: el último tiquete, saliendo. */
export function ArteCaja({ o }: { o?: Pedido }) {
  const et = useEtiquetas();
  return (
    <span className="arte a-tiq" aria-hidden="true">
      <span className="tiq">
        <b className="pr">{o ? et(o) : 1}</b>
        {o ? (
          o.items.slice(0, 2).map((r) => (
            <i key={r.id}>
              {r.qty} {r.name}
            </i>
          ))
        ) : (
          <i>El primero</i>
        )}
        <em>{o ? dinero(o.total) : ''}</em>
      </span>
    </span>
  );
}
/** Cocina: la prensa. Con más pedidos, el número va más aplastado. */
export const ArteCocina = ({ n }: { n: number }) => (
  <span className="arte a-pre" aria-hidden="true">
    <Pan />
    {n > 0 && <b style={{ fontVariationSettings: `'PRNS' ${Math.min(70, 10 + n * 8)}` }}>{n}</b>}
    <Pan aba />
  </span>
);
/** Domicilios: el camino y la gota de la letra puesta de cabeza, que es un punto en el mapa. */
export const ArteDomicilios = ({ n }: { n: number }) => (
  <span className="arte a-ruta" aria-hidden="true">
    <svg viewBox="0 0 170 104" preserveAspectRatio="xMaxYMax meet">
      <path className="cam" d="M12 88C46 96 40 48 74 54S96 92 130 88" />
      <circle className="sale" cx="12" cy="88" r="7" />
      <g className={`pin-m ${n ? 'hay' : ''}`}>
        <path transform="translate(130 88) rotate(180) scale(.36)" d={GOTA.d} style={{ translate: '23px 0' }} />
        {n ? (
          <text x="130" y="38" textAnchor="middle">
            {n}
          </text>
        ) : (
          <circle cx="130" cy="27" r="8.5" />
        )}
      </g>
    </svg>
  </span>
);
/** Negocio: la venta de hoy por horas, una «I» por hora. */
export function ArteNegocio({ os }: { os: Pedido[] }) {
  const v = Array.from({ length: 24 }, () => 0);
  os.forEach((o) => {
    v[new Date(o.createdAt).getHours()] += o.total;
  });
  const h = new Date().getHours(),
    l = Array.from({ length: 7 }, (_, i) => v[(h - 6 + i + 24) % 24]),
    max = Math.max(...l);
  return (
    <span className="arte a-bar" aria-hidden="true">
      {l.map((x, i) => (
        <i key={i} className={x ? '' : 'nada'} style={{ height: `${max ? 26 + (x / max) * 74 : 26}%` }} />
      ))}
    </span>
  );
}
