// Empezar y terminar el turno: la app lleva de la mano, un paso por pantalla y un solo botón.
import { useEffect, useState } from 'react';
import { cerrarSesion } from '../acceso/sesion';
import { Logo } from '../marca/Logo';
import { saldo } from '../nucleo/cuentas';
import { anotar, puestosDe, useSede, useTabla, useYo, verNegocio } from '../nucleo/datos';
import { diaDe, dinero, hora, plural, primerNombre } from '../nucleo/formato';
import { useAhora, useHoy, usePedidos } from '../nucleo/hooks';
import { abiertaDe, empezarJornada, enHoras, minutosDe, terminarJornada, useMiJornada } from '../nucleo/jornada';
import { abrirCaja, turnoAbierto } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import { decir } from '../nucleo/inventario';
import { useInventario } from '../nucleo/usoInv';
import type { Jornada } from '../nucleo/tipos';
import { SeAcabo } from '../puestos/Cocina';
import { avisar, Boton, Campo, CampoPlata, Enlace, Fila, Hoja, Renglon } from '../ui/kit';

const LL = 'pz.revision';
export const revisado = (k: string) => {
  try {
    return localStorage.getItem(LL) === k;
  } catch {
    return true;
  }
};
const marcarRevisado = (k: string) => {
  try {
    localStorage.setItem(LL, k);
  } catch {
    /* sin almacenamiento */
  }
};

const Marco = ({ paso, de, children }: { paso?: number; de?: number; children: React.ReactNode }) => (
  <div className="inicio turno">
    <div className="arte">
      <Logo alto={210} />
    </div>
    <div className="cont">
      {de! > 1 && (
        <p className="paso" aria-label={`Paso ${paso} de ${de}`}>
          {Array.from({ length: de! }, (_, i) => (
            <i key={i} className={i < paso! ? 'on' : ''} />
          ))}
        </p>
      )}
      {children}
    </div>
  </div>
);

/** Lo que la app ya sabe que no alcanza, para no tener que ir a mirar la nevera. */
function SegunInventario({ sede }: { sede: string }) {
  const l = useInventario(sede).l.filter((e) => e.p.nivel === 'nada' || e.p.nivel === 'hoy');
  return l.length ? (
    <div className="ojo">
      <span>
        Según el inventario:{' '}
        {l
          .slice(0, 4)
          .map((e) => `${e.i.nombre}, ${decir(e.i, e.p).toLowerCase()}`)
          .join('. ')}
        .
      </span>
    </div>
  ) : null;
}
export function EmpezarTurno({ listo, mirar }: { listo: () => void; mirar: () => void }) {
  const yo = useYo();
  const sede = useSede();
  const ahora = useAhora();
  const dia = useHoy();
  const mia = useMiJornada();
  const turnos = useTabla('turnos');
  const clave = `${sede.id}|${dia}`;
  // los pasos se deciden al entrar: que no cambien mientras la persona los hace
  const [pasos] = useState(() => [
    'hola',
    ...(puestosDe(yo).includes('caja') && !turnoAbierto(turnos, sede.id) ? ['caja'] : []),
    ...(revisado(clave) ? [] : ['falta']),
  ]);
  const [i, setI] = useState(0);
  const [base, setBase] = useState(sede.base);
  const [falta, setFalta] = useState(false);
  const vieja = mia && diaDe(mia.inicio, verNegocio().dayCutoffHour) !== dia ? mia : undefined;
  const seguir = () => (i + 1 < pasos.length ? setI(i + 1) : listo());
  if (vieja) return <Olvidado j={vieja} />;
  if (falta)
    return (
      <SeAcabo
        base={{ tono: 'espresso', dir: 'ade', nombre: 'falta' }}
        volver={() => {
          setFalta(false);
          marcarRevisado(clave);
          seguir();
        }}
        volverT="Ya marqué lo que falta"
      />
    );
  const m = { paso: i + 1, de: pasos.length };
  if (pasos[i] === 'caja')
    return (
      <Marco {...m}>
        <h1>¿Con cuánto arranca la caja?</h1>
        <p>Cuenta la plata que hay para dar vueltas.</p>
        <Campo t="Base">
          <CampoPlata v={base} poner={setBase} />
        </Campo>
        <Boton
          g
          ancho
          tono="naranja"
          onClick={async () => {
            if (!turnoAbierto(turnos, sede.id)) {
              await abrirCaja(base);
              void anotar('caja', `Abrió la caja con ${dinero(base)}`);
            }
            toque.success();
            seguir();
          }}
        >
          Abrir con {dinero(base)}
        </Boton>
        <p className="centro">
          <Enlace onClick={seguir}>La abre otra persona</Enlace>
        </p>
      </Marco>
    );
  if (pasos[i] === 'falta')
    return (
      <Marco {...m}>
        <h1>¿Hoy falta algún ingrediente?</h1>
        <p>Lo que marques deja de venderse en la caja y en prenzao.com.</p>
        <SegunInventario sede={sede.id} />
        <Boton
          g
          ancho
          tono="naranja"
          onClick={() => {
            marcarRevisado(clave);
            toque.success();
            seguir();
          }}
        >
          Hay de todo
        </Boton>
        <Boton g ancho tono="suave" onClick={() => setFalta(true)}>
          Falta algo
        </Boton>
      </Marco>
    );
  return (
    <Marco {...m}>
      <h1>Hola, {primerNombre(yo?.name)}</h1>
      <p>
        Son las {hora(ahora)}. Estás en {sede.nombre}.
      </p>
      <Boton
        g
        ancho
        tono="naranja"
        onClick={async () => {
          await empezarJornada();
          toque.success();
          seguir();
        }}
      >
        Empezar turno
      </Boton>
      <p className="centro">
        <Enlace onClick={mirar}>Solo vengo a mirar</Enlace>
      </p>
    </Marco>
  );
}

function Olvidado({ j }: { j: Jornada }) {
  const [h, setH] = useState('');
  const poner = () => {
    const d = new Date(j.inicio);
    const [a, b] = h.split(':').map(Number);
    d.setHours(a, b, 0, 0);
    if (d.getTime() <= j.inicio) d.setDate(d.getDate() + 1); // salió pasada la medianoche
    void terminarJornada(j.id, Math.min(d.getTime(), Date.now()));
  };
  return (
    <Marco>
      <h1>¿A qué hora saliste?</h1>
      <p>Tu turno anterior, el que empezó a las {hora(j.inicio)}, quedó sin cerrar.</p>
      <Campo t="Hora de salida">
        <input className="entrada" type="time" value={h} onChange={(e) => setH(e.target.value)} />
      </Campo>
      <Boton g ancho tono="naranja" disabled={!h} onClick={poner}>
        Guardar
      </Boton>
    </Marco>
  );
}

export function TerminarTurno({ abierta, cerrar, aCaja }: { abierta: boolean; cerrar: () => void; aCaja: () => void }) {
  const yo = useYo();
  const sede = useSede();
  const ahora = useAhora();
  const j = useMiJornada();
  const jornadas = useTabla('jornadas');
  const caja = turnoAbierto(useTabla('turnos'), sede.id);
  const { cocina, listos, porCobrar } = usePedidos();
  const [fin, setFin] = useState(0);
  useEffect(() => {
    if (abierta) setFin(0);
  }, [abierta]);
  if (!j && !fin) return null;
  const otros = new Set(
    jornadas
      .filter((x) => x.sede === sede.id && !x.fin && !x.deleted && x.personId !== yo?.id && ahora - x.inicio < 18 * 3600000)
      .map((x) => x.personId),
  ).size;
  const debe = porCobrar.reduce((a, o) => a + saldo(o), 0);
  const sola = !otros && puestosDe(yo).includes('caja');
  return (
    <Hoja
      abierta={abierta}
      cerrar={cerrar}
      titulo="Terminar turno"
      pie={
        <Boton
          g
          onClick={async () => {
            const x = abiertaDe(jornadas, yo?.id);
            if (x) await terminarJornada(x.id);
            toque.success();
            avisar(`Trabajaste ${enHoras(minutosDe(j!, Date.now()))}. ¡Gracias!`);
            cerrar();
            cerrarSesion();
          }}
        >
          Terminar
        </Boton>
      }
    >
      {j && (
        <>
          <div className="van">
            Llevas<span className="precio llana">{enHoras(minutosDe(j, ahora))}</span>
          </div>
          <Fila a="Empezaste" b={hora(j.inicio)} />
        </>
      )}
      {cocina.length + listos.length > 0 && (
        <div className="ojo">Quedan {plural(cocina.length + listos.length, 'pedido', 'pedidos')} sin entregar.</div>
      )}
      {debe > 0 && <div className="ojo">Falta cobrar {dinero(debe)}.</div>}
      {caja && sola && (
        <Renglon
          t="Cerrar la caja"
          sub="Eres la última persona en turno. Cuenta la plata antes de irte"
          onClick={() => {
            cerrar();
            aCaja();
          }}
        />
      )}
      {caja && !sola && otros > 0 && <p className="apunte">La caja sigue abierta para quien se queda.</p>}
    </Hoja>
  );
}
