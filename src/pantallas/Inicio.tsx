import { lazy, Suspense, useState } from 'react';
import { LogoArmado } from '../marca/Logo';
import { ajustar, anotar, guardar, guardarNegocio, uid, useNegocio, useTabla } from '../nucleo/datos';
import { cuidarDatos, toque } from '../nucleo/plataforma';
import { despertarAudio } from '../nucleo/sonido';
import { motor, useSincro } from '../nucleo/sync/estado';
import { Letra } from '../ui/dinero';
import { Boton, Campo, Fichas, Grupo, Renglon } from '../ui/kit';
import { personaNueva } from '../puestos/Personas';

const Escaner = lazy(() => import('../ui/escaner').then((m) => ({ default: m.Escaner })));

const Marco = ({ children, alto = 210 }: { children: React.ReactNode; alto?: number }) => (
  <div className="inicio">
    <div className="arte">
      <LogoArmado alto={alto} />
    </div>
    <div className="cont">{children}</div>
  </div>
);

export function Inicio() {
  const [paso, setPaso] = useState<'hola' | 'crear' | 'unir'>('hola');
  const [nombre, setNombre] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (paso === 'unir') return <Unir volver={() => setPaso('hola')} />;
  if (paso === 'crear')
    return (
      <Marco>
        <h1>¿Cómo te llamas?</h1>
        <p>Quedas como dueño: ves la plata y decides quién más entra. Ahora vas a crear tu PIN.</p>
        <Campo t="Tu nombre">
          <input className="entrada" autoFocus autoComplete="off" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </Campo>
        <Boton
          g
          ancho
          tono="naranja"
          disabled={!nombre.trim() || ocupado}
          onClick={async () => {
            setOcupado(true);
            const p = await guardar('people', { ...personaNueva(0, true), id: uid(), name: nombre.trim() });
            await guardarNegocio({});
            await (await motor()).crear('Prenzao');
            cuidarDatos();

            await ajustar({ onboarded: true, personId: p.id });
            void anotar('persona', `Empezó Prenzao: ${p.name}, dueño`);
          }}
        >
          Seguir
        </Boton>
        <Boton ancho tono="suave" onClick={() => setPaso('hola')}>
          Volver
        </Boton>
      </Marco>
    );
  return (
    <Marco>
      <h1>Todo el negocio, bien prenzao</h1>
      <p>Pedidos, cocina, domicilios y caja de Express y de Tunal. Funciona aunque se vaya el internet.</p>
      <Renglon
        t="Empezar aquí"
        sub="Si es el primer equipo"
        onClick={() => {
          despertarAudio();
          toque.tap();
          setPaso('crear');
        }}
      />
      <Renglon
        t="Conectar con otro equipo"
        sub="Si ya hay uno con Prenzao"
        onClick={() => {
          despertarAudio();
          toque.tap();
          setPaso('unir');
        }}
      />
      <Renglon
        t="Practicar primero"
        sub="Con pedidos inventados"
        onClick={() => {
          localStorage.setItem('pz.practica', '1');
          location.reload();
        }}
      />
    </Marco>
  );
}

/** ¿Dónde está este equipo y para qué se usa? Se pregunta una vez. */
export function DondeEsta() {
  const n = useNegocio();
  const [sede, setSede] = useState('');
  return (
    <Marco>
      <h1>¿Dónde está este equipo?</h1>
      <Grupo t="Sede">
        <Fichas valor={sede} opciones={n.sedes.map((s) => ({ v: s.id, t: s.nombre }))} poner={setSede} />
      </Grupo>
      <Grupo t="¿Lees bien esta letra?">
        <Letra />
      </Grupo>
      <Boton g ancho tono="naranja" disabled={!sede} onClick={() => void ajustar({ sede })}>
        {sede ? 'Seguir' : 'Elige la sede'}
      </Boton>
    </Marco>
  );
}

function Unir({ volver }: { volver: () => void }) {
  const st = useSincro();
  const gente = useTabla('people');
  const [uniendo, setUniendo] = useState(false);
  const probar = async (c: string) => {
    const { parsePairCode } = await import('../nucleo/sync/cifrado');
    const p = parsePairCode(c);
    if (!p) return false;
    toque.success();
    setUniendo(true);
    cuidarDatos();
    await (await motor()).unirse(p.secret, p.name, p.pase);
    return true;
  };
  const listo = gente.length > 0 && st.listo;
  if (uniendo)
    return (
      <Marco>
        <h1>{st.sinPase ? 'Ese código ya venció' : listo ? 'Conectado' : 'Trayendo el negocio'}</h1>
        {st.sinPase && (
          <>
            <p>Cada código sirve una vez y dura diez minutos. Pide uno nuevo en el otro equipo.</p>
            <Boton g ancho tono="naranja" onClick={() => setUniendo(false)}>
              Escanear otro
            </Boton>
          </>
        )}
        {!st.sinPase && (
          <>
            <p aria-live="polite">
              {st.recibidos
                ? `${st.recibidos} datos recibidos.`
                : st.conexion === 'sin'
                  ? 'Buscando la conexión.'
                  : 'Conectado. Esperando los datos.'}
            </p>
            {st.listo && !gente.length && (
              <div className="ojo">Aún no llega nada. Deja el otro equipo prendido, con internet y con el código en pantalla.</div>
            )}
            <Boton g ancho tono="naranja" disabled={!listo} onClick={() => void ajustar({ onboarded: true, personId: undefined })}>
              Seguir
            </Boton>
          </>
        )}
      </Marco>
    );
  return (
    <Marco alto={150}>
      <h1>Escanea el código</h1>
      <p>En el otro equipo: Negocio, Ajustes, Equipos conectados.</p>
      <Suspense>
        <Escaner probar={probar} />
      </Suspense>
      <Boton ancho tono="suave" onClick={volver}>
        Volver
      </Boton>
    </Marco>
  );
}
