// Hasta dónde se lleva, cuánto va sin costo y qué pagos en efectivo se reciben. Lo cambia un administrador cuando quiera.
import { useState } from 'react';
import { esLugar, GRATIS_MIN } from '../nucleo/cerca';
import { dinero } from '../nucleo/formato';
import { toque } from '../nucleo/plataforma';
import type { Sede } from '../nucleo/tipos';
import { avisar, Boton, Campo, CampoPlata, Enlace, Fichas, Grupo, Interruptor } from './kit';

const op = (l: number[], cero: string) => l.map((x) => ({ v: String(x), t: x ? `${x} min` : cero }));
export function Reparto({ d, poner }: { d: Sede; poner: (c: Partial<Sede>) => void }) {
  const [va, setVa] = useState(false);
  const gratis = d.gratisMin ?? GRATIS_MIN,
    max = d.maxMin ?? 0;
  const aqui = () => {
    setVa(true);
    navigator.geolocation?.getCurrentPosition(
      ({ coords: c }) => {
        setVa(false);
        if (c.accuracy > 120) return avisar('La señal de ubicación está muy floja. Sal a la puerta e intenta otra vez', 'ojo');
        poner({ lat: Math.round(c.latitude * 1e5) / 1e5, lng: Math.round(c.longitude * 1e5) / 1e5 });
        toque.success();
        avisar('Ubicación lista. Falta guardar');
      },
      () => {
        setVa(false);
        avisar('No se pudo leer la ubicación. Revisa el permiso', 'ojo');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };
  return (
    <>
      <Grupo t="Va sin costo hasta" ayuda="Minutos caminando desde la sede.">
        <Fichas valor={String(gratis)} opciones={op([5, 8, 10, 15, 0], 'Nunca')} poner={(v) => poner({ gratisMin: Number(v) })} />
      </Grupo>
      <Campo t="Más lejos se cobra" ayuda="En cero, el domicilio nunca se cobra.">
        <CampoPlata v={d.domicilio} poner={(domicilio) => poner({ domicilio })} />
      </Campo>
      <Grupo t="No se lleva más allá de">
        <Fichas valor={String(max)} opciones={op([0, 15, 20, 30, 45], 'Sin límite')} poner={(v) => poner({ maxMin: Number(v) || undefined })} />
      </Grupo>
      <p className="apunte">
        {gratis ? `Hasta ${gratis} minutos a pie: sin costo.` : ''} {d.domicilio ? `Más lejos: ${dinero(d.domicilio)}.` : 'Más lejos: sin costo.'}
        {max ? ` A más de ${max} minutos la página no recibe el domicilio.` : ''}
      </p>
      <div className="acc3">
        <Boton tono="suave" disabled={va} onClick={aqui}>
          {va ? 'Buscando' : 'Estoy en la sede: guardar dónde queda'}
        </Boton>
        {esLugar(d) && (
          <Enlace onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}`, '_blank')}>
            Ver el punto en el mapa
          </Enlace>
        )}
      </div>
    </>
  );
}
export function Efectivo({ d, poner }: { d: Sede; poner: (c: Partial<Sede>) => void }) {
  const p = d.pagos ?? {},
    pon = (x: Sede['pagos']) => poner({ pagos: { ...p, ...x } });
  return (
    <>
      <Interruptor on={p.recoger !== false} poner={(recoger) => pon({ recoger })} sub="La sede confirma el pedido antes de cocinar">
        Efectivo al recoger
      </Interruptor>
      <Interruptor on={p.entrega !== false} poner={(entrega) => pon({ entrega })} sub="Llama al cliente antes de cocinar si no lo conoces">
        Efectivo contra entrega
      </Interruptor>
      <Interruptor on={p.caja !== false} poner={(caja) => pon({ caja })} sub="Pide desde la mesa y no se cocina hasta que pague en la caja">
        Pagar en la caja del local
      </Interruptor>
    </>
  );
}
