import { useMemo, useState } from 'react';
import { pedirPermiso } from '../acceso/Autorizar';
import { cuentaCaja, saldo } from '../nucleo/cuentas';
import { anotar, cambiar, useSede, useTabla, verNegocio } from '../nucleo/datos';
import { diaDe, dinero, hora, inicioDelDia } from '../nucleo/formato';
import { useHoy, usePedidos } from '../nucleo/hooks';
import { abrirCaja, cerrarCaja, moverCaja, turnoAbierto, ultimoCierre } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import type { Gasto } from '../nucleo/tipos';
import { NuevoGasto, PagarPersona } from '../ui/dinero';
import { avisar, Boton, Campo, CampoPlata, Contador, Enlace, Fichas, Fila, Grupo, Hoja, Pantalla, Precio, Renglon, useRuta, Vacio } from '../ui/kit';

const BILLETES = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50];
export function CajaDelDia({ volver, directo }: { volver: () => void; directo?: 'abrir' }) {
  const { r, dir, ir, volver: paso, inicio } = useRuta<{ v: 'dia' | 'abrir' | 'contar' | 'cuadre' | 'mover' | 'gastos' }>({ v: directo ?? 'dia' });
  const sede = useSede();
  const dia = useHoy();
  const turnos = useTabla('turnos');
  const todos = useTabla('expenses');
  const { propios, porCobrar } = usePedidos();
  const [gasto, setGasto] = useState(false);
  const [nomina, setNomina] = useState(false);
  const [ver, setVer] = useState<Gasto | null>(null);
  const [base, setBase] = useState(sede.base);
  const [mov, setMov] = useState<'sacar' | 'meter'>('sacar');
  const [v, setV] = useState(0);
  const [por, setPor] = useState('');
  const [n, setN] = useState<Record<string, number>>({});
  const [mano, setMano] = useState(0);
  const t = turnoAbierto(turnos, sede.id);
  const previo = ultimoCierre(turnos, sede.id);
  const c = useMemo(
    () =>
      cuentaCaja(
        t ?? { sede: sede.id, base: 0, desde: Math.max(inicioDelDia(dia, verNegocio().dayCutoffHour), previo?.closedAt ?? 0), moves: [] },
        propios,
        todos,
      ),
    [t, previo, sede.id, dia, propios, todos],
  );
  const gastos = todos.filter((g) => g.sede === sede.id && !g.deleted && g.dayKey === dia).sort((a, b) => b.createdAt - a.createdAt);
  const debe = porCobrar.reduce((a, o) => a + saldo(o), 0);
  const contado = mano || BILLETES.reduce((s, b) => s + b * (n[b] ?? 0), 0);
  const dif = contado - c.esperado;
  const p = { tono: 'naranja' as const, dir, nombre: r.v };
  if (r.v === 'abrir')
    return (
      <Pantalla
        {...p}
        titulo="¿Con cuánto arrancas?"
        volver={directo ? volver : paso}
        pie={
          <Boton
            g
            onClick={async () => {
              await abrirCaja(base);
              void anotar('caja', `Abrió la caja con ${dinero(base)}`);
              toque.success();
              avisar(`Caja abierta con ${dinero(base)}`);
              directo ? volver() : inicio();
            }}
          >
            Abrir con {dinero(base)}
          </Boton>
        }
      >
        <div className="angosto">
          <Campo
            t="La plata para dar vueltas"
            ayuda={c.ventas > 0 ? `No cuentes los ${dinero(c.ventas)} que ya se vendieron. Se suman solos.` : undefined}
          >
            <CampoPlata v={base} poner={setBase} auto />
          </Campo>
        </div>
      </Pantalla>
    );
  if (r.v === 'mover' && t)
    return (
      <Pantalla
        {...p}
        titulo="Meter o sacar plata"
        volver={paso}
        pie={
          <Boton
            g
            disabled={!v}
            onClick={async () => {
              void anotar('caja', `${mov === 'sacar' ? 'Sacó' : 'Metió'} ${dinero(v)}. ${por}`);
              await moverCaja(t.id, mov === 'sacar' ? -v : v, por.trim() || (mov === 'sacar' ? 'Retiro' : 'Entrada'));
              avisar(`${mov === 'sacar' ? 'Salieron' : 'Entraron'} ${dinero(v)}`);
              inicio();
            }}
          >
            {mov === 'sacar' ? 'Sacar' : 'Meter'}
          </Boton>
        }
      >
        <div className="angosto">
          <p className="apunte">No es una compra ni una venta: es plata que cambia de sitio.</p>
          <Grupo t="¿Qué vas a hacer?">
            <Fichas
              valor={mov}
              opciones={[
                { v: 'sacar', t: 'Sacar' },
                { v: 'meter', t: 'Meter' },
              ]}
              poner={setMov}
            />
          </Grupo>
          <Campo t="¿Cuánto?">
            <CampoPlata v={v} poner={setV} />
          </Campo>
          <Campo t="¿Para qué?">
            <input className="entrada" value={por} onChange={(e) => setPor(e.target.value)} />
          </Campo>
          {t.moves.map((x) => (
            <Fila key={x.id} a={`${hora(x.at)}, ${x.motivo}`} b={x.monto ? dinero(x.monto) : ''} />
          ))}
        </div>
      </Pantalla>
    );
  if (r.v === 'contar' && t)
    return (
      <Pantalla
        {...p}
        titulo="Cuenta la plata"
        volver={paso}
        pie={
          <>
            <div className="cuenta-pie">
              <span>Vas contando</span>
              <Precio v={contado} />
            </div>
            <Boton g onClick={() => ir({ v: 'cuadre' })}>
              Ya conté
            </Boton>
          </>
        }
      >
        {debe > 0 && <div className="ojo">Todavía faltan por cobrar {dinero(debe)}.</div>}
        <div className="dos">
          {BILLETES.map((b) => (
            <Renglon key={b} t={dinero(b)}>
              <Contador
                valor={n[b] ?? 0}
                max={500}
                poner={(x) => {
                  setMano(0);
                  setN({ ...n, [b]: x });
                }}
                nombre={dinero(b)}
              />
            </Renglon>
          ))}
        </div>
        <div className="angosto" style={{ marginTop: '2rem' }}>
          <Campo t="O escribe el total">
            <CampoPlata v={mano} poner={setMano} />
          </Campo>
        </div>
      </Pantalla>
    );
  if (r.v === 'cuadre' && t)
    return (
      <Pantalla
        {...p}
        titulo={dif === 0 ? 'Cuadra exacto' : dif > 0 ? 'Sobra plata' : 'Falta plata'}
        volver={paso}
        volverT="Contar otra vez"
        pie={
          <Boton
            g
            onClick={async () => {
              await cerrarCaja(t.id, {
                cashSales: c.ventas,
                cashExpenses: c.gastos,
                expected: c.esperado,
                counted: contado,
                diff: dif,
                conteo: mano ? undefined : n,
              });
              void anotar('caja', `Cerró la caja: ${dif ? `${dif > 0 ? 'sobraron' : 'faltaron'} ${dinero(Math.abs(dif))}` : 'cuadró'}`);
              toque.success();
              avisar('Caja cerrada');
              setN({});
              setMano(0);
              inicio();
            }}
          >
            Cerrar caja
          </Boton>
        }
      >
        <div className="angosto">
          {dif !== 0 && (
            <div className="van">
              Diferencia
              <Precio v={Math.abs(dif)} />
            </div>
          )}
          <Fila a="Debía haber" b={dinero(c.esperado)} />
          <Fila a="Contaste" b={dinero(contado)} />
        </div>
      </Pantalla>
    );
  if (r.v === 'gastos')
    return (
      <Pantalla
        {...p}
        titulo="Gastos de hoy"
        volver={paso}
        pie={
          <>
            <div className="cuenta-pie">
              <span>Van</span>
              <Precio v={gastos.reduce((a, g) => a + g.amount, 0)} />
            </div>
            <Boton g onClick={() => setGasto(true)}>
              Anotar otro
            </Boton>
          </>
        }
      >
        {gastos.map((g) => (
          <Renglon
            key={g.id}
            t={g.category}
            sub={[g.supplier, g.method === 'transferencia' ? 'Transferencia' : g.fromCash ? 'De la caja' : 'Otra plata', hora(g.createdAt)]
              .filter(Boolean)
              .join('. ')}
            v={dinero(g.amount)}
            onClick={() => setVer(g)}
          />
        ))}
        {!gastos.length && <Vacio t="Sin gastos hoy" />}
        <NuevoGasto abierta={gasto} cerrar={() => setGasto(false)} />
        <Hoja
          abierta={!!ver}
          tono="naranja"
          cerrar={() => setVer(null)}
          titulo={ver?.category}
          sub={ver ? `${dinero(ver.amount)}. ${hora(ver.createdAt)}${ver.note ? `. ${ver.note}` : ''}` : ''}
        >
          {ver?.thumb ? <img src={ver.thumb} alt="Factura" style={{ width: '100%' }} /> : <p>Sin foto de factura.</p>}
          <p style={{ marginTop: '1rem' }}>
            <Enlace
              onClick={async () => {
                const id = ver!.id;
                if (!(await pedirPermiso(`Borrar el gasto de ${dinero(ver!.amount)}`))) return;
                void anotar('caja', `Borró un gasto de ${dinero(ver!.amount)}, ${ver!.category}`);
                setVer(null);
                await cambiar('expenses', id, { deleted: 1 });
                avisar('Gasto borrado', 'ok', { t: 'Deshacer', fn: () => void cambiar('expenses', id, { deleted: 0 }) });
              }}
            >
              Borrar este gasto
            </Enlace>
          </p>
        </Hoja>
      </Pantalla>
    );
  const vieja = t && diaDe(t.openedAt, verNegocio().dayCutoffHour) !== dia;
  return (
    <Pantalla
      {...p}
      titulo="La plata de hoy"
      volver={volver}
      volverT="Caja"
      ayuda="plata"
      pie={
        t ? undefined : (
          <Boton
            g
            onClick={() => {
              setBase(sede.base);
              ir({ v: 'abrir' });
            }}
          >
            Abrir caja
          </Boton>
        )
      }
    >
      {vieja && <div className="ojo">Esta caja está abierta desde otro día. Ciérrala y abre una nueva.</div>}
      <div className="dos">
        <div>
          <div className="van">
            {t ? 'En la caja debe haber' : 'Caja sin abrir. Se ha vendido en efectivo'}
            <Precio v={t ? c.esperado : c.ventas} />
          </div>
          {t && (
            <>
              <Fila a="Con lo que arrancó" b={dinero(c.base)} />
              <Fila a="Ventas en efectivo" b={dinero(c.ventas)} />
              {c.gastos > 0 && <Fila a="Gastos" b={dinero(-c.gastos)} />}
              {c.movimientos !== 0 && <Fila a="Entradas y salidas" b={dinero(c.movimientos)} />}
            </>
          )}
          <Fila a="Por transferencia, aparte" b={dinero(c.transferencias)} />
        </div>
        <div>
          <Renglon g="gasto" t="Anotar un gasto" onClick={() => setGasto(true)} />
          <Renglon t="Ver los gastos" hay={gastos.length} onClick={() => ir({ v: 'gastos' })} />
          <Renglon
            t="Pagarle a alguien"
            onClick={async () => {
              if (await pedirPermiso('Pagarle a alguien')) setNomina(true);
            }}
          />
          {t && (
            <Renglon
              t="Meter o sacar plata"
              onClick={async () => {
                if (!(await pedirPermiso('Meter o sacar plata de la caja'))) return;
                setV(0);
                setPor('');
                ir({ v: 'mover' });
              }}
            />
          )}
          {t && <Renglon g="cerrar" t="Cerrar la caja" onClick={() => ir({ v: 'contar' })} />}
        </div>
      </div>
      <NuevoGasto abierta={gasto} cerrar={() => setGasto(false)} />
      <PagarPersona abierta={nomina} cerrar={() => setNomina(false)} />
    </Pantalla>
  );
}
