import { useEffect, useMemo, useState } from 'react';
import { Icono } from '../marca/Iconos';
import { cuentaCaja, estadoPago, resumenItems, saldo, textoPago } from '../nucleo/cuentas';
import { cambiar, useSede, useTabla, verNegocio } from '../nucleo/datos';
import { diaDe, dinero, hora, inicioDelDia, limpiar } from '../nucleo/formato';
import { useEtiquetas, useHoy, usePedidos } from '../nucleo/hooks';
import { abrirCaja, cerrarCaja, moverCaja, turnoAbierto, ultimoCierre } from '../nucleo/pedidos';
import { toque } from '../nucleo/plataforma';
import { sfx } from '../nucleo/sonido';
import type { Gasto, Pedido, Turno } from '../nucleo/tipos';
import { avisar, Boton, Campo, CampoPlata, Contador, Fila, Hoja, Precio, Seg, Vacio } from '../ui/kit';
import { NuevoGasto, PagarPersona } from '../ui/dinero';
import { CobroPedido, Tarjeta, VerPedido } from '../ui/pedido';
import { prensar } from '../ui/prensa';

type Tab = 'cobrar' | 'pedidos' | 'gastos';

export function Caja({ irAVender }: { irAVender: () => void }) {
  const sede = useSede();
  const dia = useHoy();
  const turnos = useTabla('turnos');
  const todosGastos = useTabla('expenses');
  const { propios, porCobrar, hoy } = usePedidos();
  const et = useEtiquetas();
  const [tab, setTab] = useState<Tab>(porCobrar.length ? 'cobrar' : 'pedidos');
  const [ver, setVer] = useState<string | null>(null);
  const [cobro, setCobro] = useState<Pedido | null>(null);
  const [hoja, setHoja] = useState<null | 'abrir' | 'cerrar' | 'gasto' | 'nomina' | 'mover'>(null);
  const [gasto, setGasto] = useState<Gasto | null>(null);
  const [q, setQ] = useState('');
  const t = turnoAbierto(turnos, sede.id);
  const previo = ultimoCierre(turnos, sede.id);
  const gastos = useMemo(() => todosGastos.filter((g) => g.sede === sede.id && !g.deleted && g.dayKey === dia).sort((a, b) => b.createdAt - a.createdAt), [todosGastos, sede.id, dia]);
  const c = useMemo(() => t && cuentaCaja(t, propios, todosGastos), [t, propios, todosGastos]);
  // caja sin abrir: igual mostramos lo que ha entrado hoy
  const suelta = useMemo(() => cuentaCaja({ sede: sede.id, base: 0, desde: Math.max(inicioDelDia(dia, verNegocio().dayCutoffHour), previo?.closedAt ?? 0), moves: [] }, propios, todosGastos), [sede.id, dia, previo, propios, todosGastos]);
  const debe = porCobrar.reduce((a, o) => a + saldo(o), 0);
  const lista = useMemo(() => {
    const s = q.trim().toLowerCase();
    return hoy.filter((o) => !s || `${o.number} ${resumenItems(o.items)} ${o.customer?.name ?? ''}`.toLowerCase().includes(s));
  }, [hoy, q]);
  const vieja = t && diaDe(t.openedAt, verNegocio().dayCutoffHour) !== dia;

  return (
    <div className="pantalla">
      <div className="titulo"><h1 className="crece">Caja</h1></div>
      <div className="dos-col">
        <div>
          {t && c ? (
            <div className="gaveta"><span>En la caja debe haber</span><Precio llana v={c.esperado} />
              <Fila a="Base" b={dinero(c.base)} /><Fila a="Ventas en efectivo" b={dinero(c.ventas)} />{c.gastos > 0 && <Fila a="Gastos de la caja" b={dinero(-c.gastos)} />}{c.movimientos !== 0 && <Fila a="Entradas y retiros" b={dinero(c.movimientos)} />}<Fila a="Transferencias (aparte)" b={dinero(c.transferencias)} /></div>
          ) : (
            <div className="gaveta"><span>La caja está cerrada</span><Precio llana v={suelta.ventas} /><Fila a="Efectivo vendido desde el último cierre" b={dinero(suelta.ventas)} /><Fila a="Transferencias" b={dinero(suelta.transferencias)} /><div style={{ marginTop: '.875rem' }}><Boton tam="g" ancho tono="naranja" onClick={() => setHoja('abrir')}>Abrir caja</Boton></div></div>
          )}
          {vieja && <div className="nota-ojo"><Icono n="alerta" t={26} />Esta caja está abierta desde otro día. Ciérrala y abre una nueva.</div>}
          <div className="acciones">
            <button type="button" className="accion" onClick={() => setHoja('gasto')}><Icono n="recibo" t={30} />Anotar gasto</button>
            <button type="button" className="accion" onClick={() => setHoja('nomina')}><Icono n="gente" t={30} />Pagar al equipo</button>
            {t && <button type="button" className="accion" onClick={() => setHoja('mover')}><Icono n="mover" t={30} />Meter o sacar</button>}
            {t && <button type="button" className="accion" onClick={() => setHoja('cerrar')}><Icono n="cierre" t={30} />Cerrar caja</button>}
          </div>
          {previo?.diff !== undefined && previo.closedAt && <div className="tarjeta"><Fila a={`Último cierre, ${hora(previo.closedAt)}`} b={previo.diff === 0 ? 'Cuadró' : previo.diff > 0 ? `Sobraron ${dinero(previo.diff)}` : `Faltaron ${dinero(-previo.diff)}`} /></div>}
        </div>
        <div>
          <Seg<Tab> valor={tab} poner={setTab} opciones={[{ v: 'cobrar', t: 'Por cobrar', n: porCobrar.length }, { v: 'pedidos', t: 'Pedidos' }, { v: 'gastos', t: 'Gastos' }]} />
          <div style={{ height: '.875rem' }} />
          {tab === 'cobrar' && <>{debe > 0 && <div className="nota-ojo" style={{ marginTop: 0 }}><Icono n="caja" t={26} />Faltan por cobrar {dinero(debe)}</div>}<div className="lista">{porCobrar.map((o) => <Tarjeta key={o.id} o={o} ver={() => setVer(o.id)} cobrar={() => setCobro(o)} />)}</div>{!porCobrar.length && <Vacio i="check" t="Todo está cobrado" />}</>}
          {tab === 'pedidos' && <><input className="entrada" type="search" aria-label="Buscar pedido" placeholder="Buscar por número, plato o cliente" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: '.75rem' }} />
            {lista.length > 0 ? <div className="listado">{lista.slice(0, 150).map((o) => <button type="button" className="li" key={o.id} onClick={() => setVer(o.id)} style={o.status === 'cancelado' ? { textDecoration: 'line-through' } : undefined}><span className="num">{et(o)}</span><span className="t"><b>{resumenItems(o.items)}</b><small>{hora(o.createdAt)}{o.customer?.name ? `, ${limpiar(o.customer.name)}` : ''}. {o.status === 'cancelado' ? 'Cancelado' : estadoPago(o) === 'pendiente' ? 'Por cobrar' : textoPago(o)}</small></span><span className="v">{dinero(o.total)}</span></button>)}</div> : <Vacio i="recibo" t={q ? 'Ningún pedido coincide' : 'Todavía no hay pedidos hoy'} />}</>}
          {tab === 'gastos' && (gastos.length ? <div className="listado">{gastos.map((g) => <button type="button" className="li" key={g.id} onClick={() => setGasto(g)}><Icono n={g.personId ? 'persona' : 'recibo'} t={28} /><span className="t"><b>{g.category}{g.supplier ? `, ${g.supplier}` : ''}</b><small>{hora(g.createdAt)}, {g.method === 'transferencia' ? 'transferencia' : g.fromCash ? 'de la caja' : 'otra plata'}{g.note ? `. ${g.note}` : ''}</small></span><span className="v">{dinero(g.amount)}</span></button>)}<div className="li"><span className="t"><b>Total del día</b></span><span className="v">{dinero(gastos.reduce((a, g) => a + g.amount, 0))}</span></div></div> : <Vacio i="recibo" t="Sin gastos hoy">Anota cada compra con su foto y el cierre cuadra solo.</Vacio>)}
        </div>
      </div>
      <Abrir abierta={hoja === 'abrir'} cerrar={() => setHoja(null)} base={sede.base} ya={suelta.ventas} />
      {t && c && <Cerrar abierta={hoja === 'cerrar'} cerrar={() => setHoja(null)} t={t} esperado={c.esperado} ventas={c.ventas} gastos={c.gastos} debe={debe} />}
      {t && <Mover abierta={hoja === 'mover'} cerrar={() => setHoja(null)} t={t} />}
      <NuevoGasto abierta={hoja === 'gasto'} cerrar={() => setHoja(null)} />
      <PagarPersona abierta={hoja === 'nomina'} cerrar={() => setHoja(null)} />
      <Hoja abierta={!!gasto} cerrar={() => setGasto(null)} titulo={gasto?.category} sub={gasto ? `${hora(gasto.createdAt)}, ${dinero(gasto.amount)}` : ''} pie={<Boton ancho tono="suave" icono="basura" onClick={async () => { if (!gasto) return; const id = gasto.id; setGasto(null); await cambiar('expenses', id, { deleted: 1 }); avisar('Gasto borrado'); }}>Borrar este gasto</Boton>}>
        {gasto?.thumb ? <img src={gasto.thumb} alt="Factura" style={{ width: '100%', borderRadius: '1.25rem' }} /> : <div className="nota-info">Sin foto de factura.</div>}
      </Hoja>
      <VerPedido id={ver} cerrar={() => setVer(null)} irAVender={irAVender} />
      <CobroPedido o={cobro} cerrar={() => setCobro(null)} />
    </div>
  );
}

function Abrir({ abierta, cerrar, base, ya }: { abierta: boolean; cerrar: () => void; base: number; ya: number }) {
  const [v, setV] = useState(base);
  useEffect(() => { if (abierta) setV(base); }, [abierta]);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Abrir caja" pie={<Boton tam="g" ancho tono="naranja" onClick={async () => { await abrirCaja(v); toque.success(); avisar(`Caja abierta con ${dinero(v)}`); cerrar(); }}>Abrir con {dinero(v)}</Boton>}>
      <Campo t="¿Con cuánta plata arranca?" ayuda={ya > 0 ? `Pon solo la base, sin contar los ${dinero(ya)} que ya se vendieron. Esos se suman solos.` : 'La plata para dar vueltas.'}><CampoPlata v={v} poner={setV} auto /></Campo>
    </Hoja>
  );
}

function Mover({ abierta, cerrar, t }: { abierta: boolean; cerrar: () => void; t: Turno }) {
  const [m, setM] = useState<'sacar' | 'meter'>('sacar');
  const [v, setV] = useState(0);
  const [por, setPor] = useState('');
  useEffect(() => { if (abierta) { setM('sacar'); setV(0); setPor(''); } }, [abierta]);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Meter o sacar plata" sub="No es un gasto ni una venta: es plata que cambia de sitio." pie={<Boton tam="g" ancho tono="naranja" disabled={!v} onClick={async () => { await moverCaja(t.id, m === 'sacar' ? -v : v, por.trim() || (m === 'sacar' ? 'Retiro' : 'Entrada')); avisar(`${m === 'sacar' ? 'Salieron' : 'Entraron'} ${dinero(v)}`); cerrar(); }}>{m === 'sacar' ? 'Sacar' : 'Meter'} {dinero(v)}</Boton>}>
      <Seg valor={m} poner={setM} opciones={[{ v: 'sacar', t: 'Sacar' }, { v: 'meter', t: 'Meter' }]} />
      <Campo t="¿Cuánto?"><CampoPlata v={v} poner={setV} auto /></Campo>
      <Campo t="¿Para qué?"><input className="entrada" value={por} onChange={(e) => setPor(e.target.value)} /></Campo>
      {t.moves.length > 0 && <div className="tarjeta">{t.moves.map((x) => <Fila key={x.id} a={`${hora(x.at)}, ${x.motivo}`} b={dinero(x.monto)} />)}</div>}
    </Hoja>
  );
}

const BILLETES = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50];
function Cerrar({ abierta, cerrar, t, esperado, ventas, gastos, debe }: { abierta: boolean; cerrar: () => void; t: Turno; esperado: number; ventas: number; gastos: number; debe: number }) {
  const [n, setN] = useState<Record<string, number>>({});
  const [a, setA] = useState(false);
  const [mano, setMano] = useState(0);
  const [modo, setModo] = useState<'contar' | 'total'>('contar');
  useEffect(() => { if (abierta) { setN({}); setA(false); setMano(0); } }, [abierta]);
  const contado = modo === 'contar' ? BILLETES.reduce((s, b) => s + b * (n[b] ?? 0), 0) : mano;
  const dif = contado - esperado;
  return (
    <Hoja abierta={abierta} cerrar={cerrar} ancha titulo="Cerrar caja" sub="Cuenta la plata primero. Después ves si cuadra." pie={!a ? <Boton tam="g" ancho tono="naranja" onClick={() => { setA(true); dif === 0 ? sfx.fanfare() : sfx.tick(); }}>Conté {dinero(contado)}</Boton> : <Boton tam="g" ancho tono="verde" icono="check" onClick={async () => {
      await cerrarCaja(t.id, { cashSales: ventas, cashExpenses: gastos, expected: esperado, counted: contado, diff: dif, conteo: modo === 'contar' ? n : undefined });
      cerrar();
      if (dif === 0) prensar({ numero: 'Cuadró', titulo: `${dinero(contado)} exactos`, tono: 'verde' });
      else avisar(dif > 0 ? `Caja cerrada. Sobraron ${dinero(dif)}` : `Caja cerrada. Faltaron ${dinero(-dif)}`, 'ojo');
    }}>Guardar el cierre</Boton>}>
      {debe > 0 && <div className="nota-ojo"><Icono n="alerta" t={26} />Todavía faltan por cobrar {dinero(debe)}.</div>}
      {!a ? <>
        <Seg valor={modo} poner={setModo} opciones={[{ v: 'contar', t: 'Contar billetes' }, { v: 'total', t: 'Escribir el total' }]} />
        <div style={{ height: '.75rem' }} />
        {modo === 'contar' ? <div className="conteo">{BILLETES.map((b) => <div key={b}><b>{dinero(b)}</b><Contador valor={n[b] ?? 0} min={0} max={500} poner={(x) => setN({ ...n, [b]: x })} nombre={dinero(b)} /></div>)}</div> : <CampoPlata v={mano} poner={setMano} auto />}
      </> : <>
        <div className={`vueltas ${dif === 0 ? '' : 'corto'}`}><span>{dif === 0 ? 'Cuadra exacto' : dif > 0 ? 'Sobran' : 'Faltan'}</span>{dif !== 0 && <Precio llana v={Math.abs(dif)} />}</div>
        <div className="tarjeta" style={{ marginTop: '.875rem' }}><Fila a="Debía haber" b={dinero(esperado)} /><Fila a="Contaste" b={dinero(contado)} /><Fila className="total" a="Diferencia" b={dinero(dif)} /></div>
        <Boton ancho tono="suave" onClick={() => setA(false)}>Volver a contar</Boton>
      </>}
    </Hoja>
  );
}
