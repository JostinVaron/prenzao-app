// La entrada de Negocio: no es un menú, es el negocio de hoy. Cada bloque muestra lo que pasa adentro.
import { useMemo } from 'react';
import { ArteNegocio } from '../ui/arte';
import { precioEn } from '../nucleo/carta';
import { rolDe, useCarta, useNegocio, usePersonas, useSede, useTabla } from '../nucleo/datos';
import { dinero, hora, plural, primerNombre } from '../nucleo/formato';
import { useHoy } from '../nucleo/hooks';
import { abiertaDe } from '../nucleo/jornada';
import { toque } from '../nucleo/plataforma';
import { decir } from '../nucleo/inventario';
import { useInventario } from '../nucleo/usoInv';
import { Foto } from '../ui/foto';
import { Pan } from '../ui/hecho';
import { Precio } from '../ui/kit';
import { usePorRevisar } from './Pagina';

type Va = 'inventario' | 'ventas' | 'carta' | 'pagina' | 'equipo' | 'registro' | 'ajustes' | 'salud';
export function Tablero({ ir }: { ir: (v: Va) => void }) {
  const n = useNegocio(),
    dia = useHoy(),
    os = useTabla('orders'),
    carta = useCarta(),
    sede = useSede(),
    gente = usePersonas(),
    js = useTabla('jornadas'),
    reg = useTabla('registro'),
    revisar = usePorRevisar().length;
  const hoy = useMemo(() => os.filter((o) => o.dayKey === dia && !o.deleted && o.status !== 'cancelado'), [os, dia]);
  const suma = (s?: string) => hoy.reduce((a, o) => a + (!s || o.sede === s ? o.total : 0), 0),
    total = suma();
  const faltan = carta.filter((x) => x.active && !precioEn(x, sede.id)).length,
    aqui = gente.filter((x) => abiertaDe(js, x.id));
  const ult = useMemo(() => reg.reduce<(typeof reg)[number] | undefined>((a, x) => (!a || x.at > a.at ? x : a), undefined), [reg]);
  const abiertas = n.sedes.filter((s) => s.web !== false);
  const inv = useInventario(sede.id),
    urge = inv.l.filter((e) => e.p.nivel === 'nada' || e.p.nivel === 'hoy' || e.p.nivel === 'pedir');
  const va = (v: Va) => () => {
    toque.tap();
    ir(v);
  };
  return (
    <div className="tablero">
      <button type="button" className="tb tb-v" onClick={va('ventas')}>
        <span className="prensa-v">
          <Pan />
          <Precio v={total} />
          <Pan aba />
        </span>
        <span className="tb-t">Hoy van {plural(hoy.length, 'pedido', 'pedidos')}</span>
        {n.sedes.filter((s) => suma(s.id) > 0).length > 1 && (
          <span className="reparte">
            {n.sedes
              .filter((s) => suma(s.id) > 0)
              .map((s) => (
                <i key={s.id} style={{ flexGrow: suma(s.id) }}>
                  <b>{s.nombre}</b> {dinero(suma(s.id))}
                </i>
              ))}
          </span>
        )}
      </button>
      <button type="button" className="tb tb-h" onClick={va('ventas')}>
        <b className="tb-n">Ventas</b>
        <span>A qué hora y qué se vende</span>
        <ArteNegocio os={hoy} />
      </button>
      <button type="button" className="tb tb-c" onClick={va('carta')}>
        <b className="tb-n">La carta</b>
        <span>{faltan ? <em>{faltan} sin precio</em> : `${carta.filter((x) => x.active).length} platos`}</span>
        <Foto id="prenzado-mexicano" />
      </button>
      <button type="button" className={`tb tb-w ${n.oficial && abiertas.length ? 'abre' : ''}`} onClick={va('pagina')}>
        <b className="tb-n">prenzao.com</b>
        <span>
          {!n.oficial
            ? 'En ensayo: muestra la carta y no recibe pedidos'
            : abiertas.length
              ? `Recibe pedidos en ${abiertas.map((s) => s.nombre).join(' y ')}`
              : 'En pausa en las dos sedes'}
        </span>
        {revisar > 0 && <em>{plural(revisar, 'plato', 'platos')} por revisar</em>}
      </button>
      <button type="button" className="tb tb-e" onClick={va('equipo')}>
        <b className="tb-n">El equipo</b>
        <span>
          {aqui.length
            ? `En turno: ${aqui.map((x) => primerNombre(x.name)).join(', ')}`
            : `Nadie en turno. Son ${gente.filter((x) => rolDe(x)).length}`}
        </span>
      </button>
      <button type="button" className={`tb tb-i ${urge.length ? 'urge' : ''}`} onClick={va('inventario')}>
        <b className="tb-n">Inventario</b>
        <span>
          {!inv.l.length
            ? 'Avisa antes de que se acabe el pan o la carne'
            : urge.length
              ? urge
                  .slice(0, 2)
                  .map((e) => `${e.i.nombre}: ${decir(e.i, e.p).toLowerCase()}`)
                  .join('. ')
              : 'Todo alcanza'}
        </span>
        {urge.length > 0 && <em>{urge.length === 1 ? '1 por mirar' : `${urge.length} por mirar`}</em>}
      </button>
      <button type="button" className="tb tb-r" onClick={va('registro')}>
        <b className="tb-n">Registro</b>
        <span>
          {ult ? (
            <>
              {hora(ult.at)}. {ult.detalle}
            </>
          ) : (
            'Quién hizo qué, y a qué hora'
          )}
        </span>
      </button>
      <button type="button" className="tb tb-s" onClick={va('salud')}>
        <b className="tb-n">Salud</b>
        <span>La página, las copias y las fallas</span>
      </button>
      <button type="button" className="tb tb-a" onClick={va('ajustes')}>
        <b className="tb-n">Ajustes</b>
        <span>Sedes, pagos, equipos y sonido</span>
      </button>
    </div>
  );
}
