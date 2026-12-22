import { useState } from 'react';
import { billetesProbables } from '../nucleo/cuentas';
import { useNegocio } from '../nucleo/datos';
import { dinero } from '../nucleo/formato';
import { nuevoPago } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import type { Pago, Pedido } from '../nucleo/tipos';
import { Boton, Capa, Capas, Enlace, Grupo, Fichas, Pantalla, Precio, Teclado, useRuta, type Tono } from './kit';

type Paso = { v: 'como' | 'efectivo' | 'otro' | 'cuenta' | 'llego' | 'partes'; alRecibir?: boolean; cuenta?: string };
export interface Cobrado { pagos: Pago[]; cambio: number; pagaCon?: Pedido['pagaCon'] }

/** ¿Cómo paga? Cada pantalla hace una sola pregunta y lleva a la siguiente. */
export function Cobrar({ tono, total, sugerido, contraentrega, despues, volver, listo }: {
  tono: Tono; total: number; sugerido?: Pedido['pagaCon']; contraentrega?: boolean; despues?: boolean; volver: () => void; listo: (c: Cobrado) => void;
}) {
  const n = useNegocio();
  const { r, dir, ir, volver: paso } = useRuta<Paso>({ v: 'como' });
  const [dio, setDio] = useState(sugerido?.billete && sugerido.billete >= total ? sugerido.billete : 0);
  const [parte, setParte] = useState(0);
  const [cuenta, setCuenta] = useState('');
  const base = { tono, dir, nombre: r.v } as const;
  const Total = <div className="plata-g"><span>Total</span><Precio v={total} /></div>;

  if (r.v === 'como') return (
    <Pantalla {...base} titulo="¿Cómo paga?" volver={volver} sangre>
      <div className="total-r"><span>Total</span><Precio v={total} /></div>
      <Capas>
        <Capa tono="ajo" x={44} nom="Efectivo" que={contraentrega ? 'Cuando lo reciba' : sugerido?.metodo === 'efectivo' ? 'Dijo que así paga' : undefined} onClick={() => ir({ v: 'efectivo', alRecibir: contraentrega })} />
        <Capa tono="dorado" x={62} nom="Transferencia" que={contraentrega ? 'Cuando lo reciba' : sugerido?.metodo === 'transferencia' ? 'Dijo que así paga' : undefined} onClick={() => (contraentrega ? listo({ pagos: [], cambio: 0, pagaCon: { metodo: 'transferencia', cuenta: sugerido?.cuenta } }) : ir({ v: 'cuenta' }))} />
        {contraentrega ? <Capa tono="espresso" x={38} nom="Ya pagó" que="Ya llegó la plata" onClick={() => ir({ v: 'cuenta', alRecibir: true })} />
          : <Capa tono="espresso" x={52} nom="Las dos" que="Una parte y una parte" onClick={() => ir({ v: 'partes' })} />}
        {despues && <Capa tono="ajo" x={36} nom="Después" que="Queda por cobrar" onClick={() => listo({ pagos: [], cambio: 0 })} />}
      </Capas>
    </Pantalla>
  );
  if (r.v === 'efectivo' || r.v === 'otro') {
    const cambio = dio - total;
    const cerrar = () => (r.alRecibir ? listo({ pagos: [], cambio: 0, pagaCon: { metodo: 'efectivo', billete: dio || undefined } }) : listo({ pagos: [nuevoPago('efectivo', total, { recibido: dio })], cambio }));
    return (
      <Pantalla {...base} titulo={r.alRecibir ? '¿Con qué billete paga?' : '¿Con cuánto paga?'} volver={paso}
        pie={<><div className="cuenta-pie"><span>{!dio ? 'Total' : cambio < 0 ? 'Faltan' : cambio ? 'Devuelve' : 'Completo'}</span>{dio && !cambio ? <Precio v={total} /> : <Precio v={dio ? Math.abs(cambio) : total} />}</div><Boton g disabled={!dio || cambio < 0} onClick={cerrar}>{r.alRecibir ? 'Seguir' : 'Cobrar'}</Boton></>}>
        {r.v === 'otro' ? <div className="partido"><div className="plata-g"><span>Te da</span><Precio llana v={dio} /></div><Teclado v={dio} poner={setDio} /></div> : <>
          {Total}
          <div className="billetes">
            <button type="button" className="billete" aria-pressed={dio === total} onClick={() => { toque.tap(); setDio(total); }}>Exacto</button>
            {billetesProbables(total).slice(0, 4).map((b) => <button type="button" key={b} className="billete" aria-pressed={dio === b} onClick={() => { toque.tap(); setDio(b); }}>{dinero(b)}</button>)}
            <button type="button" className="billete" onClick={() => { setDio(0); ir({ v: 'otro', alRecibir: r.alRecibir }); }}>Otro</button>
          </div>
          {r.alRecibir && <p style={{ marginTop: '1.25rem' }}><Enlace onClick={() => listo({ pagos: [], cambio: 0, pagaCon: { metodo: 'efectivo' } })}>No sé con cuál</Enlace></p>}
        </>}
      </Pantalla>
    );
  }
  if (r.v === 'cuenta') return (
    <Pantalla {...base} titulo="¿A qué cuenta?" volver={paso} sangre>
      <Capas>{n.transferAccounts.map((a, i) => <Capa key={a} tono={(['ajo', 'dorado', 'espresso', 'ajo'] as Tono[])[i % 4]} x={[42, 60, 36, 52][i % 4]} nom={a} que={sugerido?.cuenta === a ? 'La que dijo' : undefined} onClick={() => (r.alRecibir ? listo({ pagos: [nuevoPago('transferencia', total, { cuenta: a })], cambio: 0 }) : ir({ v: 'llego', cuenta: a }))} />)}</Capas>
    </Pantalla>
  );
  if (r.v === 'llego') return (
    <Pantalla {...base} titulo="¿Ya llegó la plata?" volver={paso} sangre>
      <div className="total-r"><span>Mira {r.cuenta}</span><Precio v={total} /></div>
      <Capas>
        <Capa tono="dorado" x={40} nom="Sí, ya llegó" onClick={() => listo({ pagos: [nuevoPago('transferencia', total, { cuenta: r.cuenta })], cambio: 0 })} />
        <Capa tono="espresso" x={58} nom="Todavía no" que={despues ? 'Te lo recordamos' : 'Volver'} onClick={() => (despues ? listo({ pagos: [], cambio: 0, pagaCon: { metodo: 'transferencia', cuenta: r.cuenta } }) : volver())} />
      </Capas>
    </Pantalla>
  );
  const resto = total - parte;
  return (
    <Pantalla {...base} titulo="¿Cuánto en efectivo?" volver={paso}
      pie={<><div className="cuenta-pie"><span>El resto</span><Precio v={Math.max(0, resto)} /></div><Boton g disabled={!parte || resto <= 0 || !cuenta} onClick={() => listo({ pagos: [nuevoPago('efectivo', parte), nuevoPago('transferencia', resto, { cuenta })], cambio: 0 })}>{parte && resto <= 0 ? 'Muy alto' : parte && !cuenta ? 'Elige cuenta' : 'Cobrar'}</Boton></>}>
      <div className="partido"><div><div className="plata-g"><span>En efectivo</span><Precio llana v={parte} /></div><Grupo t="El resto llega a"><Fichas valor={cuenta} opciones={n.transferAccounts} poner={setCuenta} /></Grupo></div><Teclado v={parte} poner={setParte} /></div>
    </Pantalla>
  );
}
