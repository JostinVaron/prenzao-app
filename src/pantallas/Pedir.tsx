// Página del cliente: arma el pedido y lo manda por WhatsApp. Sin servidor y sin cuenta.
import { useEffect, useMemo, useState } from 'react';
import { Logo } from '../marca/Logo';
import { deFabrica, nombreCategoria, nombreCompleto } from '../nucleo/carta';
import { leerEnlace, type LinkMenu } from '../nucleo/enlace';
import { dinero, limpiar, plural } from '../nucleo/formato';
import { encodeLinkOrder } from '../nucleo/lector';
import { idProducto } from '../nucleo/migrar';
import { toque } from '../nucleo/plataforma';
import { Foto } from '../ui/foto';
import { Avisos, Boton, Campo, CampoPlata, Contador, Fichas, Fila, Grupo, Pantalla, Precio, useRuta } from '../ui/kit';

export function Pedir() {
  const { r, dir, ir, volver } = useRuta<{ v: 'carta' | 'cat' | 'datos'; id?: string }>({ v: 'carta' });
  const [m, setM] = useState<LinkMenu | null | undefined>();
  const [c, setC] = useState<Record<string, number>>({});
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
  if (!m) return <div className="inicio"><div className="arte"><Logo alto={190} /></div><div className="cont"><h1>Este enlace no abre</h1><p>Pídele uno nuevo a Prenzao por WhatsApp.</p></div></div>;
  const mios = m.p.filter((p) => c[p[0]]);
  const sub = mios.reduce((a, p) => a + p[3] * c[p[0]], 0);
  const fee = como === 'dom' ? m.f : 0;
  const nombre = (p: LinkMenu['p'][number]) => nombreCompleto(p[1], p[2]);
  const ok = d.n.trim() && (como === 'rec' || d.a.trim().length > 4);
  const foto = (id: string) => deFabrica(idProducto(id))?.foto;
  const mandar = () => {
    try { localStorage.setItem('pz.cliente', JSON.stringify(d)); } catch { /* sin almacenamiento */ }
    const cod = encodeLinkOrder({ i: mios.map((p) => [p[0], c[p[0]]]), n: d.n, a: como === 'dom' ? d.a : undefined, m: met, r: met === 'e' && billete ? billete : undefined });
    const t = [`Hola, quiero pedir en Prenzao ${m.n}:`, ...mios.map((p) => `• ${c[p[0]]} ${nombre(p)}`), '', `Total: ${dinero(sub + fee)}${fee ? ' con domicilio' : ''}`, como === 'dom' ? `Dirección: ${d.a}` : 'Paso a recogerlo', `Nombre: ${d.n}`, `Pago: ${met === 't' ? 'transferencia' : `efectivo${billete ? `, con ${dinero(billete)}` : ''}`}`, ...(nota.trim() ? [`Nota: ${nota.trim()}`] : []), '', cod].join('\n');
    location.href = `https://wa.me/${m.w.length === 10 ? '57' + m.w : m.w}?text=${encodeURIComponent(t)}`;
  };
  const cuantos = mios.reduce((a, p) => a + c[p[0]], 0);
  const base = { tono: 'naranja' as const, dir, nombre: r.v + (r.id ?? '') };
  const pie = cuantos ? <><div className="cuenta-pie"><span>{plural(cuantos, 'producto', 'productos')}</span><Precio v={sub} /></div><Boton g onClick={() => ir({ v: 'datos' })}>Seguir</Boton></> : undefined;
  if (r.v === 'datos') return (
    <Pantalla {...base} titulo="¿A dónde va?" volver={volver} pie={<><div className="cuenta-pie"><span>Total</span><Precio v={sub + fee} /></div><Boton g disabled={!ok} onClick={mandar}>Enviar</Boton></>}>
      <div className="angosto">
        {mios.map((p) => <Fila key={p[0]} a={`${c[p[0]]} ${nombre(p)}`} b={dinero(p[3] * c[p[0]])} />)}{fee > 0 && <Fila a="Domicilio" b={dinero(fee)} />}
        <div style={{ height: '1.5rem' }} />
        <Grupo t="¿Cómo lo quieres?"><Fichas valor={como} poner={setComo} opciones={[{ v: 'dom', t: 'A domicilio' }, { v: 'rec', t: 'Paso por él' }]} /></Grupo>
        <Campo t="Tu nombre"><input className="entrada" autoComplete="name" value={d.n} onChange={(e) => setD({ ...d, n: e.target.value })} /></Campo>
        {como === 'dom' && <Campo t="Dirección y barrio"><textarea className="entrada" rows={2} value={d.a} onChange={(e) => setD({ ...d, a: e.target.value })} /></Campo>}
        <Grupo t="¿Cómo pagas?"><Fichas valor={met} poner={setMet} opciones={[{ v: 'e', t: 'Efectivo' }, { v: 't', t: 'Transferencia' }]} /></Grupo>
        {met === 'e' && como === 'dom' && <Campo t="¿Con qué billete pagas?" ayuda="Para llevarte las vueltas."><CampoPlata v={billete} poner={setBillete} /></Campo>}
        <Campo t="¿Algo más?"><input className="entrada" value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
        <p className="apunte">Se abre WhatsApp con tu pedido escrito. Solo falta enviarlo.</p>
      </div>
    </Pantalla>
  );
  if (r.v === 'cat') return (
    <Pantalla {...base} titulo={nombreCategoria(r.id!)} volver={volver} volverT="Carta" pie={pie}>
      <div className="mesa">{m.p.filter((p) => p[2] === r.id).map((p) => { const q = c[p[0]] ?? 0, poner = (n: number) => { toque.tap(); setC({ ...c, [p[0]]: n }); }; const f = deFabrica(idProducto(p[0])); return <div key={p[0]} className={`plato ${q ? 'lleva' : ''}`}><button type="button" className="plato-t" onClick={() => poner(q + 1)}><span className="foto"><Foto id={foto(p[0])} /></span><span className="n">{limpiar(p[1])}</span></button><div className="base">{q ? <Contador valor={q} poner={poner} nombre={p[1]} /> : <span className="v">{dinero(p[3])}</span>}</div>{f && !f.porConfirmar && f.description && <small className="ing">{f.description}</small>}</div>; })}</div>
      <p className="apunte" style={{ marginTop: '1.5rem' }}>Imágenes de referencia.</p>
    </Pantalla>
  );
  return (
    <>
      <Pantalla {...base} titulo="¿De qué te antojas?" pie={pie}><div className="mesa cats">{cats.map((k) => { const l = m.p.filter((p) => p[2] === k); return <div key={k} className={`plato ${k === 'prenzados' ? 'doble' : ''} ${l.some((p) => c[p[0]]) ? 'lleva' : ''}`}><button type="button" className="plato-t" onClick={() => ir({ v: 'cat', id: k })}><span className="foto"><Foto pronto id={k === 'prenzados' ? 'prenzado-de-la-casa' : foto(l[0][0])} /></span><span className="n pr">{nombreCategoria(k)}</span></button></div>; })}</div></Pantalla>
      <Avisos />
    </>
  );
}
