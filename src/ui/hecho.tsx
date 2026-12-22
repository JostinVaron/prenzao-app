// LA PRENSA: los dos panes del logo caen y aplastan el número con el eje PRNS de nuestra letra.
import type { ReactNode } from 'react';
import { PAN_ARRIBA } from '../marca/Logo';
import { Precio } from './kit';

export const Pan = ({ aba }: { aba?: boolean }) => <svg className={aba ? 'aba' : 'arr'} viewBox="0 0 2523.7 352" aria-hidden="true"><path fill="currentColor" d={PAN_ARRIBA} /></svg>;
export function Hecho({ numero, titulo, cambio = 0, tono = 'naranja', children }: { numero: string; titulo: string; cambio?: number; tono?: 'naranja' | 'verde'; children: ReactNode }) {
  return (
    <div className={`hecho t-${tono}`} role="status">
      <div className="sand"><Pan /><div className={`num ${numero.length > 3 ? 'largo' : ''}`}>{numero}</div><Pan aba /></div>
      <h1>{titulo}</h1>
      {cambio > 0 && <div className="cambio"><span>Devuelve</span><Precio v={cambio} /></div>}
      <div className="acc">{children}</div>
    </div>
  );
}
