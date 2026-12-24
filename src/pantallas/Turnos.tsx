import { useEffect } from 'react';
import { Logo } from '../marca/Logo';
import { limpiar, primerNombre } from '../nucleo/formato';
import { useEtiquetas, usePedidos } from '../nucleo/hooks';
import { pantallaEncendida } from '../nucleo/plataforma';
import { useAtras } from '../ui/kit';

/** Para un televisor o una tablet mirando al cliente: qué está en la plancha y qué ya puede recoger. */
export function Turnos({ salir }: { salir: () => void }) {
  const { listos, cocina } = usePedidos();
  const et = useEtiquetas();
  useAtras(true, salir);
  useEffect(() => {
    void pantallaEncendida(true);
    return () => void pantallaEncendida(false);
  }, []);
  const mios = (l: typeof listos) => l.filter((o) => o.channel !== 'domicilio');
  return (
    <div className="turnos">
      <button type="button" className="marca" aria-label="Salir de la pantalla de turnos" onClick={salir}>
        <Logo alto={92} />
      </button>
      <section className="ya">
        <h2>Ya puedes recoger</h2>
        <div className="nums">
          {mios(listos)
            .slice(-8)
            .reverse()
            .map((o) => (
              <span key={o.id}>
                {et(o)}
                {o.customer?.name && <small>{limpiar(primerNombre(o.customer.name))}</small>}
              </span>
            ))}
        </div>
      </section>
      <section className="va">
        <h2>En la plancha</h2>
        <div className="nums">
          {mios(cocina)
            .slice(0, 14)
            .map((o) => (
              <span key={o.id}>{et(o)}</span>
            ))}
        </div>
      </section>
    </div>
  );
}
