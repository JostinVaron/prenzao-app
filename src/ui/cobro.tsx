import { useEffect, useState } from 'react';
import { billetesProbables } from '../nucleo/cuentas';
import { useNegocio } from '../nucleo/datos';
import { dinero } from '../nucleo/formato';
import { nuevoPago } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import { sfx } from '../nucleo/sonido';
import type { Metodo, Pago, Pedido } from '../nucleo/tipos';
import { Boton, Hoja, Precio, Seg, Teclado } from './kit';

type Modo = Metodo | 'dividido';
/** Cobrar en máximo dos toques: "Exacto", o el billete y listo. */
export function Cobro({ abierta, total, titulo, sugerido, cerrar, cobrar, despues }: {
  abierta: boolean; total: number; titulo: string; sugerido?: Pedido['pagaCon']; cerrar: () => void;
  cobrar: (p: Pago[], cambio: number) => void; despues?: (p: Pedido['pagaCon']) => void;
}) {
  const n = useNegocio();
  const [modo, setModo] = useState<Modo>('efectivo');
  const [recibido, setRecibido] = useState(0);
  const [parte, setParte] = useState(0);
  const [cuenta, setCuenta] = useState('');
  const [teclas, setTeclas] = useState(false);
  useEffect(() => {
    if (!abierta) return;
    setModo(sugerido?.metodo ?? 'efectivo');
    setRecibido(sugerido?.billete && sugerido.billete >= total ? sugerido.billete : 0);
    setCuenta(sugerido?.cuenta && n.transferAccounts.includes(sugerido.cuenta) ? sugerido.cuenta : '');
    setParte(0);
    setTeclas(false);
  }, [abierta]);
  const cambio = recibido - total;
  const resto = total - parte;
  const ef = (r?: number) => { cobrar([nuevoPago('efectivo', total, { recibido: r })], r ? r - total : 0); };
  const Cuentas = (
    <div className="cuentas">{n.transferAccounts.map((a) => <button type="button" key={a} aria-pressed={cuenta === a} onClick={() => { toque.tap(); sfx.pop(); setCuenta(a); }}>{a}</button>)}</div>
  );
  const pie = modo === 'efectivo'
    ? (recibido > 0 ? <Boton tam="g" ancho tono="verde" disabled={cambio < 0} onClick={() => ef(recibido)}>{cambio < 0 ? `Faltan ${dinero(-cambio)}` : 'Cobrar'}</Boton> : <Boton tam="g" ancho tono="verde" icono="check" onClick={() => ef()}>Pagó exacto</Boton>)
    : modo === 'transferencia'
      ? <><Boton tam="g" ancho tono="verde" icono="check" disabled={!cuenta} onClick={() => cobrar([nuevoPago('transferencia', total, { cuenta })], 0)}>{cuenta ? 'Ya llegó la plata' : 'Elige la cuenta'}</Boton>{despues && <Boton ancho tono="suave" onClick={() => despues({ metodo: 'transferencia', cuenta: cuenta || undefined })}>Todavía no llega, recordarme</Boton>}</>
      : <Boton tam="g" ancho tono="verde" disabled={!parte || resto <= 0 || !cuenta} onClick={() => cobrar([nuevoPago('efectivo', parte), nuevoPago('transferencia', resto, { cuenta })], 0)}>{!parte ? 'Escribe el efectivo' : resto <= 0 ? 'El efectivo cubre todo' : !cuenta ? 'Elige la cuenta' : 'Cobrar las dos partes'}</Boton>;

  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={titulo} ancha pie={pie}>
      <Seg<Modo> className="alto" etiqueta="Forma de pago" valor={modo} poner={setModo} opciones={[{ v: 'efectivo', t: 'Efectivo', i: 'efectivo' }, { v: 'transferencia', t: 'Transferencia', i: 'transferencia' }, { v: 'dividido', t: 'Dividido', i: 'mixto' }]} />
      <div style={{ height: '.875rem' }} />
      {modo === 'efectivo' && (
        <div className="cobro dos">
          <div className="col">
            <div className="cobro-total"><span>Total</span><Precio v={total} /></div>
            <div className="billetes">
              {billetesProbables(total).map((b) => <button type="button" key={b} className="billete" aria-pressed={recibido === b} onClick={() => { toque.tap(); sfx.pop(2); setRecibido(b); }}>{dinero(b)}</button>)}
              <button type="button" className="billete otro" aria-pressed={teclas} onClick={() => { toque.tap(); setTeclas(!teclas); setRecibido(0); }}>Otro</button>
            </div>
            <div className={`vueltas ${recibido === 0 ? 'quieto' : cambio < 0 ? 'corto' : ''}`} aria-live="polite">
              <span>{recibido === 0 ? 'Toca con cuánto te pagan' : cambio < 0 ? 'Todavía faltan' : 'Devuelve'}</span>{recibido > 0 && <Precio llana v={Math.abs(cambio)} />}
            </div>
          </div>
          <div className={`col teclas ${teclas ? 'ver' : ''}`}><Teclado v={recibido} poner={setRecibido} /></div>
        </div>
      )}
      {modo === 'transferencia' && <div className="cobro"><div className="cobro-total"><span>Total</span><Precio v={total} /></div>{Cuentas}</div>}
      {modo === 'dividido' && (
        <div className="cobro dos">
          <div className="col">
            <div className="cobro-total"><span>En efectivo</span><Precio llana v={parte} /></div>
            <div className={`vueltas ${resto <= 0 ? 'corto' : 'quieto'}`}><span>Por transferencia</span><Precio llana v={Math.max(0, resto)} /></div>
            {Cuentas}
          </div>
          <Teclado v={parte} poner={setParte} />
        </div>
      )}
    </Hoja>
  );
}
