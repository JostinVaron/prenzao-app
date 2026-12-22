// LA PRENSA: el momento de marca. Cuando un pedido entra, los dos panes del logo bajan y
// aplastan el número con el eje "Prensa" de nuestra letra variable.
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icono } from '../marca/Iconos';
import { PAN_ARRIBA } from '../marca/Logo';
import { toque } from '../nucleo/plataforma';
import { sfx } from '../nucleo/sonido';
import { useAtras } from './kit';

interface Prensada { numero: string; titulo: string; cambio?: number; extra?: ReactNode; tono?: 'naranja' | 'verde' }
let lanzar: ((p: Prensada) => void) | null = null;
export const prensar = (p: Prensada) => lanzar?.(p);

const Pan = ({ abajo }: { abajo?: boolean }) => <svg className={`pan ${abajo ? 'abajo' : 'arriba'}`} viewBox="0 0 2523.7 352" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d={PAN_ARRIBA} /></svg>;

export function Prensa({ plata }: { plata: (n: number) => ReactNode }) {
  const [p, setP] = useState<Prensada | null>(null);
  useEffect(() => {
    lanzar = (x) => {
      setP(x);
      toque.success();
      sfx.prensa();
    };
    return () => { lanzar = null; };
  }, []);
  const queda = !!p?.cambio || !!p?.extra;
  useEffect(() => {
    if (!p || queda) return;
    const t = setTimeout(() => setP(null), 1250);
    return () => clearTimeout(t);
  }, [p]);
  useAtras(!!p, () => setP(null));
  if (!p) return null;
  return createPortal(
    <div className={`prensa ${p.tono ?? 'naranja'}`} role="dialog" aria-label={`Pedido ${p.numero}. ${p.titulo}`} onClick={() => setP(null)}>
      <div className="prensa-caja" key={p.numero}>
        <Pan />
        <div className="prensa-num" style={p.numero.length > 3 ? { fontSize: '5rem' } : undefined}>{p.numero}</div>
        <Pan abajo />
        <p className="prensa-tit">{p.titulo}</p>
        {!!p.cambio && <div className="prensa-cambio"><span>Devuelve</span>{plata(p.cambio)}</div>}
        {p.extra && <div onClick={(e) => e.stopPropagation()}>{p.extra}</div>}
        {queda && <button type="button" className="prensa-ok"><Icono n="check" t={24} />Listo</button>}
      </div>
    </div>,
    document.body,
  );
}
