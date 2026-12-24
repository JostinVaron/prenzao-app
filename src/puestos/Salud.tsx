// ¿Todo está funcionando? Se contesta con un vistazo, y si algo falla dice qué.
import { useEffect, useState } from 'react';
import { copias, hacerCopia, sacarCopia, type Copia } from '../nucleo/copias';
import { PRACTICA } from '../nucleo/datos';
import { hace, plural } from '../nucleo/formato';
import { motor, useSincro } from '../nucleo/sync/estado';
import type { Salud as S } from '../nucleo/sync/motor';
import { enAndroid } from '../nucleo/cobros';
import { Pan } from '../ui/hecho';
import { avisar, Boton, Fila, Renglon, Vacio } from '../ui/kit';

const MODO: Record<string, string> = { oficial: 'Recibe pedidos de verdad', ensayo: 'Ensayo: muestra la carta', pruebas: 'Página de pruebas' };
export function Salud() {
  const st = useSincro();
  const [s, setS] = useState<S | null | undefined>();
  const [l, setL] = useState<Copia[]>([]);
  const mirar = () =>
    void motor()
      .then((m) => m.salud())
      .then(setS);
  useEffect(() => {
    mirar();
    void copias().then(setL);
    const t = setInterval(mirar, 20000);
    return () => clearInterval(t);
  }, []);
  if (PRACTICA) return <Vacio t="Estás en práctica">Aquí no hay nada que revisar.</Vacio>;
  const hoy = (s?.fallas ?? []).filter((f) => s!.hora - f.at < 86400_000),
    bien = !!s && !hoy.length && st.conexion === 'enVivo',
    viejo = l[0] && Date.now() - l[0].at > 2 * 86400_000;
  return (
    <div className="dos">
      <div>
        <div className={`pulso ${s === undefined ? '' : bien ? 'bien' : 'mal'}`} role="status">
          <Pan />
          <b>{s === undefined ? 'MIRANDO' : bien ? 'TODO BIEN' : !s ? 'SIN SEÑAL' : hoy.length ? 'OJO' : 'LENTO'}</b>
          <Pan aba />
        </div>
        <p className="pulso-d">
          {s === undefined
            ? ''
            : !s
              ? 'No pudimos hablar con el servidor. La caja y la cocina siguen funcionando.'
              : hoy.length
                ? `${plural(hoy.length, 'falla distinta', 'fallas distintas')} en las últimas 24 horas. Mándale esta pantalla a quien arregla la app.`
                : bien
                  ? 'La página contesta, los equipos están conectados y no hay fallas hoy.'
                  : 'La conexión directa no pasa por esta red. Los pedidos llegan, pero más despacio.'}
        </p>
        {hoy.map((f) => (
          <div className="falla" key={f.de + f.msg}>
            <b>
              {f.de === 'app' ? 'App' : 'Página'} {f.v}, {plural(f.n, 'vez', 'veces')}
            </b>
            <code>{f.msg}</code>
            <small>Hace {hace(f.at)}</small>
          </div>
        ))}
      </div>
      <div>
        <h2 className="sub">La página</h2>
        {s && (
          <>
            <Fila a="Estado" b={MODO[s.modo] ?? s.modo} />
            <Fila a="Pedidos en 24 horas" b={s.pedidos} />
            <Fila a="Equipos conectados ahora" b={s.equipos} />
            <Fila a="Los pagos Bre-B se confirman" b={s.lector ? 'Solos' : 'A mano'} />
            {st.demora != null && (
              <Fila a="Un cambio tarda" b={st.demora < 100 ? 'Menos de 0,1 s' : `${(st.demora / 1000).toFixed(1).replace('.', ',')} s`} />
            )}
          </>
        )}
        <h2 className="sub">Copias</h2>
        {enAndroid ? (
          <>
            <p className="apunte">
              {l.length
                ? `Este celular guarda una copia cada día y conserva las últimas siete.${viejo ? ' La última ya está vieja.' : ''}`
                : 'Todavía no hay copias en este celular.'}
            </p>
            {l.map((c) => (
              <Renglon
                key={c.nombre}
                t={new Date(c.at).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}
                sub={`${(c.peso / 1024).toLocaleString('es-CO', { maximumFractionDigits: 0 })} KB`}
              >
                <Boton tono="suave" onClick={() => void sacarCopia(c).catch((e) => avisar((e as Error).message, 'ojo'))}>
                  Compartir
                </Boton>
              </Renglon>
            ))}
            <Boton
              tono="naranja"
              onClick={async () => {
                await hacerCopia(true);
                setL(await copias());
                avisar('Copia guardada');
              }}
            >
              Hacer una ahora
            </Boton>
          </>
        ) : (
          <p className="apunte">
            Las copias diarias las guardan los celulares con la app de Android. Aquí puedes sacar una en Ajustes, Copias y archivos.
          </p>
        )}
      </div>
    </div>
  );
}
