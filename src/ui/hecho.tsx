// LA PRENSA: el número se aplasta solo, con el eje PRNS de nuestra letra. Los panes quedan para el logo.
import { useEffect, type ReactNode } from 'react';
import { Precio } from './kit';

export function Hecho({
  numero,
  titulo,
  cambio = 0,
  tono = 'naranja',
  solo,
  children,
}: {
  numero: string;
  titulo: string;
  cambio?: number;
  tono?: 'naranja' | 'verde';
  solo?: () => void;
  children: ReactNode;
}) {
  // sin vueltas que dar, sigue sola: quien atiende no pierde un toque
  useEffect(() => {
    if (cambio || !solo) return;
    const t = setTimeout(solo, 3500);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={`hecho t-${tono}`} role="status">
      <div className="sand">
        <div className={`num ${numero.length > 3 ? 'largo' : ''}`}>{numero}</div>
      </div>
      <h1>{titulo}</h1>
      {cambio > 0 && (
        <div className="cambio">
          <span>Devuelve</span>
          <Precio v={cambio} />
        </div>
      )}
      <div className="acc">{children}</div>
    </div>
  );
}
