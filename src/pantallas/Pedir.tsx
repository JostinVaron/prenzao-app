// Página del cliente: arma el pedido y lo manda por WhatsApp. Sin servidor y sin cuenta.
import { useEffect, useMemo, useState } from 'react';
import { Logo } from '../marca/Logo';
import { deFabrica, nombreCategoria, nombreCompleto } from '../nucleo/carta';
import { leerEnlace, type LinkMenu } from '../nucleo/enlace';
import { dinero, limpiar } from '../nucleo/formato';
import { encodeLinkOrder } from '../nucleo/lector';
import { idProducto } from '../nucleo/migrar';
import { toque } from '../nucleo/plataforma';
import { Foto } from '../ui/foto';
import { Boton, Campo, CampoPlata, Contador, Fila, Grupo, Hoja, Precio, Seg } from '../ui/kit';

export function Pedir() {
  const [m, setM] = useState<LinkMenu | null | undefined>();
  const [c, setC] = useState<Record<string, number>>({});
  const [form, setForm] = useState(false);
  const [d, setD] = useState({ n: '', a: '' });
  const [como, setComo] = useState<'dom' | 'rec'>('dom');
  const [met, setMet] = useState<'e' | 't'>('e');
  const [billete, setBillete] = useState(0);
  const [nota, setNota] = useState('');
  useEffect(() => {
    void leerEnlace(location.hash).then(setM);
    try { setD({ n: '', a: '', ...JSON.parse(localStorage.getItem('pz.cliente') ?? '{}') }); } catch { /* sin datos guardados */ }
  }, []);
  const cats = useMemo(() => [...new Set(m?.p.map((p) => p[2]) ?? [])], [m]);
  if (m === undefined) return null;
  if (!m) return <div className="inicio"><div className="arte"><Logo alto={110} /></div><div className="cont"><h1>Este enlace no abre</h1><p>Pídele uno nuevo a Prenzao por WhatsApp.</p></div></div>;
  const mios = m.p.filter((p) => c[p[0]]);
  const sub = mios.reduce((a, p) => a + p[3] * c[p[0]], 0);
  const fee = como === 'dom' ? m.f : 0;
  const nombre = (p: LinkMenu['p'][number]) => nombreCompleto(p[1], p[2]);
  const ok = d.n.trim() && (como === 'rec' || d.a.trim().length > 4);
  const mandar = () => {
    try { localStorage.setItem('pz.cliente', JSON.stringify(d)); } catch { /* sin almacenamiento */ }
    const cod = encodeLinkOrder({ i: mios.map((p) => [p[0], c[p[0]]]), n: d.n, a: como === 'dom' ? d.a : undefined, m: met, r: met === 'e' && billete ? billete : undefined });
    const t = [`Hola, quiero pedir en Prenzao ${m.n}:`, ...mios.map((p) => `• ${c[p[0]]} ${nombre(p)}`), '', `Total: ${dinero(sub + fee)}${fee ? ' con domicilio' : ''}`, como === 'dom' ? `Dirección: ${d.a}` : 'Paso a recogerlo', `Nombre: ${d.n}`, `Pago: ${met === 't' ? 'transferencia' : `efectivo${billete ? `, con ${dinero(billete)}` : ''}`}`, ...(nota.trim() ? [`Nota: ${nota.trim()}`] : []), '', cod].join('\n');
    location.href = `https://wa.me/${m.w.length === 10 ? '57' + m.w : m.w}?text=${encodeURIComponent(t)}`;
  };
  return (
    <div className="pedir">
      <header><Logo alto={78} /><div><h1>Arma tu pedido</h1><p>{m.n}</p></div></header>
      <div className="platos">
        {cats.map((k) => <section key={k}><h2>{nombreCategoria(k)}</h2><div className="listado">{m.p.filter((p) => p[2] === k).map((p) => {
          const f = deFabrica(idProducto(p[0]));
          return <div className="li" key={p[0]}><Foto id={f?.foto} t={32} /><span className="t"><b>{limpiar(p[1])}</b>{f && !f.porConfirmar && <small>{f.description}</small>}<b>{dinero(p[3])}</b></span>
            {c[p[0]] ? <Contador valor={c[p[0]]} poner={(n) => setC({ ...c, [p[0]]: n })} nombre={p[1]} /> : <Boton tam="s" tono="espresso" onClick={() => { toque.tap(); setC({ ...c, [p[0]]: 1 }); }}>Agregar</Boton>}</div>;
        })}</div></section>)}
        <p style={{ color: 'var(--tenue)', textAlign: 'center' }}>Imágenes de referencia.</p>
      </div>
      {mios.length > 0 && <div className="barra-pedido" style={{ marginBottom: 'calc(var(--sab) + .5rem)' }}><div className="crece"><small>Tu pedido</small><Precio v={sub} /></div><Boton tam="g" tono="crema" onClick={() => setForm(true)}>Seguir</Boton></div>}
      <Hoja abierta={form} cerrar={() => setForm(false)} titulo="¿Cómo lo quieres?" pie={<Boton tam="g" ancho tono="verde" icono="chat" disabled={!ok} onClick={mandar}>Enviar por WhatsApp</Boton>}>
        <Seg valor={como} poner={setComo} opciones={[{ v: 'dom', t: 'A domicilio', i: 'domicilio' }, { v: 'rec', t: 'Paso por él', i: 'llevar' }]} />
        <Campo t="Tu nombre"><input className="entrada" value={d.n} onChange={(e) => setD({ ...d, n: e.target.value })} /></Campo>
        {como === 'dom' && <Campo t="Dirección y barrio"><textarea className="entrada" rows={2} value={d.a} onChange={(e) => setD({ ...d, a: e.target.value })} /></Campo>}
        <Grupo t="¿Cómo pagas?"><Seg valor={met} poner={setMet} opciones={[{ v: 'e', t: 'Efectivo', i: 'efectivo' }, { v: 't', t: 'Transferencia', i: 'transferencia' }]} /></Grupo>
        {met === 'e' && como === 'dom' && <Campo t="¿Con qué billete pagas?" ayuda="Para llevarte el cambio."><CampoPlata v={billete} poner={setBillete} /></Campo>}
        <Campo t="¿Algo más que debamos saber?"><input className="entrada" value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
        <div className="tarjeta">{mios.map((p) => <Fila key={p[0]} a={`${c[p[0]]} ${nombre(p)}`} b={dinero(p[3] * c[p[0]])} />)}{fee > 0 && <Fila a="Domicilio" b={dinero(fee)} />}<Fila className="total" a="Total" b={dinero(sub + fee)} /></div>
      </Hoja>
    </div>
  );
}
