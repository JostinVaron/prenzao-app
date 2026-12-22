import { useEffect, useMemo, useState } from 'react';
import { Icono } from '../marca/Iconos';
import { ajustar, cambiar, guardar, historia, hoy, uid, useAjustes, usePersonas, useTabla, verAjustes, verSede } from '../nucleo/datos';
import { dinero, moverDia, primerNombre } from '../nucleo/formato';
import { blobToDataURL, compressImage } from '../nucleo/imagen';
import { toque } from '../nucleo/plataforma';
import type { Gasto, Metodo, Persona } from '../nucleo/tipos';
import { avisar, Boton, Campo, CampoPlata, Cara, Contador, Fichas, Fila, Grupo, Hoja, Interruptor, Seg } from './kit';

export const EN_QUE = ['Pan', 'Carnes', 'Verduras', 'Lácteos', 'Bebidas', 'Salsas', 'Empaques', 'Gas', 'Transporte', 'Servicios', 'Arriendo', 'Aseo', 'Otro'];

export function NuevoGasto({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const [v, setV] = useState(0);
  const [cat, setCat] = useState('');
  const [donde, setDonde] = useState('');
  const [met, setMet] = useState<Metodo>('efectivo');
  const [caja, setCaja] = useState(true);
  const [nota, setNota] = useState('');
  const [foto, setFoto] = useState<Blob>();
  const [url, setUrl] = useState('');
  const gastos = useTabla('expenses');
  const lugares = useMemo(() => [...new Set(gastos.filter((g) => !g.personId).map((g) => g.supplier).filter((x): x is string => !!x))].slice(0, 6), [gastos]);
  useEffect(() => { if (abierta) { setV(0); setCat(''); setDonde(''); setMet('efectivo'); setCaja(true); setNota(''); setFoto(undefined); setUrl(''); } }, [abierta]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const guardarlo = async () => {
    let thumb: string | undefined;
    if (foto) {
      const t = await blobToDataURL(await compressImage(new File([foto], 'f.jpg', { type: 'image/jpeg' }), 420, 0.55)).catch(() => '');
      if (t && t.length < 60000) thumb = t;
    }
    await guardar('expenses', { id: uid(), sede: verSede().id, dayKey: hoy(), createdAt: Date.now(), amount: v, category: cat, kind: 'gasto', supplier: donde.trim() || undefined, method: met, fromCash: met === 'efectivo' && caja, note: nota.trim() || undefined, by: verAjustes().personId, photo: foto, thumb });
    toque.success();
    avisar(`Gasto de ${dinero(v)} guardado`);
    cerrar();
  };
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Anotar un gasto" pie={<Boton tam="g" ancho tono="naranja" disabled={!v || !cat} onClick={() => void guardarlo()}>{!v ? 'Escribe el valor' : !cat ? 'Elige en qué fue' : `Guardar ${dinero(v)}`}</Boton>}>
      <Campo t="¿Cuánto costó?"><CampoPlata v={v} poner={setV} auto /></Campo>
      <Grupo t="¿En qué fue?"><Fichas valor={cat} opciones={EN_QUE} poner={setCat} /></Grupo>
      <Campo t="¿Dónde se compró?"><input className="entrada" value={donde} onChange={(e) => setDonde(e.target.value)} /></Campo>
      {lugares.length > 0 && <Fichas valor={donde} opciones={lugares} poner={setDonde} />}
      <Grupo t="¿Cómo se pagó?"><Seg<Metodo> valor={met} poner={setMet} opciones={[{ v: 'efectivo', t: 'Efectivo', i: 'efectivo' }, { v: 'transferencia', t: 'Transferencia', i: 'transferencia' }]} /></Grupo>
      {met === 'efectivo' && <Interruptor on={caja} poner={setCaja} sub="Se descuenta sola en el cierre">Salió de la caja</Interruptor>}
      <Grupo t="Foto de la factura">{url ? <button type="button" onClick={() => { setFoto(undefined); setUrl(''); }}><img src={url} alt="Factura. Toca para quitarla" style={{ maxHeight: '12rem', maxWidth: '100%', borderRadius: '1.125rem' }} /></button> : <label className="opcion" style={{ minHeight: '4rem', cursor: 'pointer' }}><Icono n="camara" t={32} /><b>Tomar foto</b><input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const b = await compressImage(f); setFoto(b); setUrl(URL.createObjectURL(b)); }} /></label>}</Grupo>
      <Campo t="Nota"><input className="entrada" value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
    </Hoja>
  );
}

/** Nómina: días por tarifa, más extra, menos los adelantos que aún no se han descontado. */
export function PagarPersona({ abierta, persona, cerrar }: { abierta: boolean; persona?: Persona; cerrar: () => void }) {
  const gente = usePersonas();
  const [modo, setModo] = useState<'nomina' | 'adelanto'>('nomina');
  const [pid, setPid] = useState<string>();
  const [dias, setDias] = useState(6);
  const [tarifa, setTarifa] = useState(0);
  const [extra, setExtra] = useState(0);
  const [monto, setMonto] = useState(0);
  const [met, setMet] = useState<Metodo>('efectivo');
  const [caja, setCaja] = useState(true);
  const [pasados, setPasados] = useState<Gasto[]>([]);
  const p = gente.find((x) => x.id === pid);
  useEffect(() => { if (abierta) { setModo('nomina'); setPid(persona?.id); setDias(6); setExtra(0); setMonto(0); setMet('efectivo'); setCaja(true); } }, [abierta]);
  useEffect(() => {
    setTarifa(p?.dailyRate ?? 0);
    if (!pid || !abierta) return setPasados([]);
    historia('expenses', moverDia(hoy(), -120), hoy()).then((l) => setPasados(l.filter((g) => g.personId === pid && !g.deleted).sort((a, b) => b.createdAt - a.createdAt)));
  }, [pid, abierta]);
  const ultima = pasados.find((g) => g.kind === 'nomina');
  const adelantos = pasados.filter((g) => g.kind === 'adelanto' && (!ultima || g.createdAt > ultima.createdAt)).reduce((a, g) => a + g.amount, 0);
  const bruto = dias * tarifa + extra;
  const total = modo === 'nomina' ? Math.max(0, bruto - adelantos) : monto;
  const pagarlo = async () => {
    if (!p) return;
    await guardar('expenses', { id: uid(), sede: verSede().id, dayKey: hoy(), createdAt: Date.now(), amount: total, category: modo === 'nomina' ? 'Nómina' : 'Adelanto', kind: modo, personId: p.id, supplier: p.name, payroll: modo === 'nomina' ? { days: dias, rate: tarifa, bonus: extra, deduct: adelantos } : undefined, method: met, fromCash: met === 'efectivo' && caja, by: verAjustes().personId });
    if (modo === 'nomina' && tarifa && tarifa !== p.dailyRate) await cambiar('people', p.id, { dailyRate: tarifa });
    toque.success();
    avisar(`${dinero(total)} para ${primerNombre(p.name)}`);
    cerrar();
  };
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Pagarle al equipo" pie={<Boton tam="g" ancho tono="naranja" disabled={!p || !total} onClick={() => void pagarlo()}>{!p ? 'Elige a quién' : `Pagar ${dinero(total)}`}</Boton>}>
      <Seg<'nomina' | 'adelanto'> valor={modo} poner={setModo} opciones={[{ v: 'nomina', t: 'Nómina' }, { v: 'adelanto', t: 'Adelanto' }]} />
      <Grupo t="¿A quién?"><div className="personas">{gente.map((x) => <button type="button" className="persona" key={x.id} aria-pressed={pid === x.id} onClick={() => { toque.tap(); setPid(x.id); }}><Cara p={x} /><b>{primerNombre(x.name)}</b></button>)}</div></Grupo>
      {p && modo === 'nomina' && <>
        <div className="fila-kv" style={{ alignItems: 'center' }}><b>Días trabajados</b><Contador valor={dias} poner={setDias} min={1} max={31} /></div>
        <Campo t="Valor del día"><CampoPlata v={tarifa} poner={setTarifa} /></Campo>
        <Campo t="Extra"><CampoPlata v={extra} poner={setExtra} /></Campo>
        <div className="tarjeta"><Fila a={`${dias} días a ${dinero(tarifa)}`} b={dinero(dias * tarifa)} />{extra > 0 && <Fila a="Extra" b={dinero(extra)} />}{adelantos > 0 && <Fila a="Adelantos por descontar" b={dinero(-adelantos)} />}<Fila className="total" a="A pagar" b={dinero(total)} /></div>
        {bruto < adelantos && <div className="nota-ojo">Los adelantos ({dinero(adelantos)}) suman más que lo trabajado. No hay nada por pagar todavía.</div>}
      </>}
      {p && modo === 'adelanto' && <Campo t="¿Cuánto?" ayuda="Se descuenta solo en su próxima nómina."><CampoPlata v={monto} poner={setMonto} /></Campo>}
      {p && <><Seg<Metodo> valor={met} poner={setMet} opciones={[{ v: 'efectivo', t: 'Efectivo', i: 'efectivo' }, { v: 'transferencia', t: 'Transferencia', i: 'transferencia' }]} />{met === 'efectivo' && <Interruptor on={caja} poner={setCaja}>Sale de la caja</Interruptor>}</>}
    </Hoja>
  );
}

export const Letra = () => {
  const a = useAjustes();
  return <Seg<'0' | '1' | '2'> valor={String(a.letra) as '0'} poner={(v) => void ajustar({ letra: Number(v) as 0 | 1 | 2 })} opciones={[{ v: '0', t: 'Normal' }, { v: '1', t: 'Grande' }, { v: '2', t: 'Muy grande' }]} />;
};
