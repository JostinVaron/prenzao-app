import { useState } from 'react';
import { useNegocio } from '../nucleo/datos';
import { dinero } from '../nucleo/formato';
import { nuevoPago } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import type { Pago, Pedido } from '../nucleo/tipos';
import { Boton, Enlace, Fichas, Grupo, Pantalla, Precio, Teclado, type Tono } from './kit';
import { Vueltas } from './vueltas';

export interface Cobrado {
  pagos: Pago[];
  cambio: number;
  pagaCon?: Pedido['pagaCon'];
}
const EF = '~efectivo',
  TR = '~transferencia',
  YA = '~ya',
  DOS = '~dos',
  DESPUES = '~despues'; // ~ para no chocar con el nombre de una cuenta

/** Los billetes con que de verdad se paga: el múltiplo que sigue de 5, 10, 20, 50 y 100 mil. */
export const conQue = (total: number) =>
  [...new Set([5000, 10000, 20000, 50000, 100000].map((b) => Math.ceil(total / b) * b))].filter((b) => b > total).sort((a, b) => a - b);

/** Cobrar en una sola pantalla: cómo paga a un lado, y al otro solo lo que esa forma necesita. */
export function Cobrar({
  tono,
  total,
  sugerido,
  contraentrega: alRecibir,
  despues: luego,
  volver,
  listo,
}: {
  tono: Tono;
  total: number;
  sugerido?: Pedido['pagaCon'];
  contraentrega?: boolean;
  despues?: boolean;
  volver: () => void;
  listo: (c: Cobrado) => void;
}) {
  const n = useNegocio();
  // primero se paga y después se cocina: sin plata el pedido queda esperando, no entra a la plancha
  const primero = n.pagaPrimero !== false,
    contraentrega = alRecibir && !primero,
    despues = luego || (alRecibir && primero);
  const [m, setM] = useState<string>(
    sugerido?.metodo === 'transferencia'
      ? contraentrega
        ? TR
        : sugerido.cuenta && n.transferAccounts.includes(sugerido.cuenta)
          ? sugerido.cuenta
          : (n.transferAccounts[0] ?? EF)
      : EF,
  );
  const [dio, setDio] = useState(sugerido?.billete && sugerido.billete >= total ? sugerido.billete : 0);
  const [otro, setOtro] = useState(false);
  const [puesto, setPuesto] = useState(dio > 0); // el billete ya venía anotado: la primera tecla lo reemplaza
  const [formas, setFormas] = useState(false);
  const [parte, setParte] = useState(0);
  const [cuenta, setCuenta] = useState('');
  const efectivo = (d: number) =>
    contraentrega
      ? listo({ pagos: [], cambio: 0, pagaCon: { metodo: 'efectivo', billete: d || undefined } })
      : listo({ pagos: [nuevoPago('efectivo', total, { recibido: d })], cambio: d - total });
  const cambio = dio - total,
    resto = total - parte;
  const forma = contraentrega
    ? [
        { v: EF, t: 'Efectivo al recibir' },
        { v: TR, t: 'Transferencia al recibir' },
        { v: YA, t: 'Ya pagó' },
      ]
    : [
        { v: EF, t: 'Efectivo' },
        ...n.transferAccounts.map((a) => ({ v: a, t: a })),
        { v: DOS, t: 'Las dos' },
        ...(despues ? [{ v: DESPUES, t: primero ? 'Aún no paga' : 'Después' }] : []),
      ];
  const deCuenta = n.transferAccounts.includes(m);
  const Cuentas = <Fichas valor={cuenta} opciones={n.transferAccounts} poner={setCuenta} />;

  // en la caja el efectivo es una sola pantalla: te dio, devuelve y teclado
  const enCaja = m === EF && !contraentrega;
  const pie = enCaja ? (
    <Boton g data-g="billete" className="ya-cobre" disabled={dio > 0 && cambio < 0} onClick={() => efectivo(dio || total)}>
      {dio ? 'Ya cobré' : 'Pagó exacto'}
    </Boton>
  ) : m === EF && !dio && !otro && !contraentrega ? undefined : m === EF ? (
    <>
      <div className="cuenta-pie">
        <span>{!dio ? 'Total' : cambio < 0 ? 'Faltan' : cambio ? (contraentrega ? 'Lleva cambio' : 'Devuelve') : 'Completo'}</span>
        <Precio v={dio && cambio ? Math.abs(cambio) : total} />
      </div>
      {(otro || contraentrega || dio > 0) && (
        <Boton g data-g="confirmar" disabled={(!dio && !contraentrega) || (dio > 0 && cambio < 0)} onClick={() => efectivo(dio)}>
          {contraentrega ? 'A cocina' : 'Cobrar'}
        </Boton>
      )}
    </>
  ) : m === TR ? (
    <Boton g onClick={() => listo({ pagos: [], cambio: 0, pagaCon: { metodo: 'transferencia', cuenta: sugerido?.cuenta } })}>
      A cocina
    </Boton>
  ) : m === YA ? (
    <Boton g disabled={!cuenta} onClick={() => listo({ pagos: [nuevoPago('transferencia', total, { cuenta })], cambio: 0 })}>
      {cuenta ? 'A cocina' : 'Elige la cuenta'}
    </Boton>
  ) : m === DOS ? (
    <>
      <div className="cuenta-pie">
        <span>El resto</span>
        <Precio v={Math.max(0, resto)} />
      </div>
      <Boton
        g
        disabled={!parte || resto <= 0 || !cuenta}
        onClick={() => listo({ pagos: [nuevoPago('efectivo', parte), nuevoPago('transferencia', resto, { cuenta })], cambio: 0 })}
      >
        {parte && resto <= 0 ? 'Muy alto' : parte && !cuenta ? 'Elige cuenta' : 'Cobrar'}
      </Boton>
    </>
  ) : m === DESPUES ? (
    <Boton g onClick={() => listo({ pagos: [], cambio: 0 })}>
      {primero ? 'Dejarlo esperando' : 'Dejar por cobrar'}
    </Boton>
  ) : (
    <>
      {despues && <Enlace onClick={() => listo({ pagos: [], cambio: 0, pagaCon: { metodo: 'transferencia', cuenta: m } })}>No ha llegado</Enlace>}
      <Boton g data-g="confirmar" onClick={() => listo({ pagos: [nuevoPago('transferencia', total, { cuenta: m })], cambio: 0 })}>
        Sí, ya llegó
      </Boton>
    </>
  );

  const elegir = (v: string) => {
    setM(v);
    setOtro(false);
    setFormas(false);
  };
  if (enCaja)
    return (
      <Pantalla tono={tono} titulo="Cobrar" volver={volver} pie={pie} ayuda="cobrar" dir="ade">
        <div className="cobro">
          <div className="cobro-a">
            <div className="cobro-t">
              <span>Total</span>
              <Precio llana v={total} />
              <button
                type="button"
                className="ficha"
                data-g="metodo"
                aria-expanded={formas}
                onClick={() => {
                  toque.tap();
                  setFormas(!formas);
                }}
              >
                {formas ? 'Cerrar' : 'Otra forma'}
              </button>
            </div>
            {formas ? <Fichas valor={m} opciones={forma} poner={elegir} /> : <Vueltas total={total} dio={dio} />}
          </div>
          <Teclado
            v={puesto ? 0 : dio}
            poner={(v) => {
              setPuesto(false);
              setDio(v);
            }}
          />
        </div>
      </Pantalla>
    );

  return (
    <Pantalla tono={tono} titulo="Cobrar" volver={volver} pie={pie} ayuda="cobrar" dir="ade">
      <div className="partido">
        <div>
          <div className="plata-g">
            <span>Total</span>
            <Precio v={total} />
          </div>
          <div data-g="metodo">
            <Grupo t="¿Cómo paga?">
              <Fichas valor={m} opciones={forma} poner={elegir} />
            </Grupo>
          </div>
        </div>
        <div>
          {m === EF &&
            (otro ? (
              <>
                <Grupo t="¿Cuánto te da?">
                  <Precio llana v={dio} />
                </Grupo>
                <Teclado v={dio} poner={setDio} />
              </>
            ) : (
              <Grupo t={contraentrega ? '¿Con qué billete? Si no sabes, sigue' : '¿Con cuánto paga?'}>
                <div className="billetes" data-g="billete">
                  <button
                    type="button"
                    className="billete"
                    onClick={() => {
                      toque.tap();
                      efectivo(total);
                    }}
                  >
                    Exacto
                    <small>No hay vueltas</small>
                  </button>
                  {(dio && !conQue(total).slice(0, 4).includes(dio)
                    ? [...conQue(total).slice(0, 3), dio].sort((x, y) => x - y)
                    : conQue(total).slice(0, 4)
                  ).map((b) => (
                    <button
                      type="button"
                      key={b}
                      className="billete"
                      aria-pressed={dio === b}
                      onClick={() => {
                        toque.tap();
                        efectivo(b);
                      }}
                    >
                      {dinero(b)}
                      <small>
                        {contraentrega ? 'Lleva' : 'Devuelve'} <b>{dinero(b - total)}</b>
                      </small>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="billete"
                    onClick={() => {
                      toque.tap();
                      setDio(0);
                      setOtro(true);
                    }}
                  >
                    Otro valor
                  </button>
                </div>
              </Grupo>
            ))}
          {deCuenta && (
            <Grupo
              t={`Mira en ${m} que haya llegado`}
              ayuda={
                primero && despues
                  ? 'No te fíes del pantallazo: revisa tu cuenta. Si aún no llega, toca «No ha llegado»: entra a la cocina solo, cuando el banco avise.'
                  : 'No te fíes del pantallazo del cliente: revisa tu propia cuenta.'
              }
            >
              <Precio v={total} />
            </Grupo>
          )}
          {m === TR && <p className="apunte">El domiciliario confirma la transferencia al entregar.</p>}
          {m === YA && <Grupo t="¿A qué cuenta llegó?">{Cuentas}</Grupo>}
          {m === DOS && (
            <>
              <Grupo t="¿Cuánto en efectivo?">
                <Precio llana v={parte} />
              </Grupo>
              <Teclado v={parte} poner={setParte} />
              <div style={{ height: '1.5rem' }} />
              <Grupo t="El resto llega a">{Cuentas}</Grupo>
            </>
          )}
          {m === DESPUES && (
            <p className="apunte">
              {primero
                ? 'Queda guardado, sin entrar a la cocina. Apenas pague, entra solo y suena.'
                : `El pedido sale a cocina y la app te recuerda cobrarlo cada ${n.reminderMinutes} minutos.`}
            </p>
          )}
        </div>
      </div>
    </Pantalla>
  );
}
