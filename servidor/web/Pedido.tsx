// Pedir en cuatro pantallas, una pregunta por pantalla. Primero se paga y después se cocina.
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Seguimiento } from '../src/tipos';
import { acabado, bajo, COMBO, EXTRAS, h12, mandar, memoria, plata, PUNTO, valor, vende, type Datos, type Linea, type Menu, type Sede } from './datos';
import { Boton, Foto, vibra } from './piezas';
import { A, estadoSede, tel, type Ir } from './Sitio';

export type Canal = 'aqui' | 'llevar' | 'domicilio';
export function Lineas({ m, s, lineas, setLineas, cambiar }: { m: Menu; s: Sede; lineas: Linea[]; setLineas: (l: Linea[]) => void; cambiar: (l: Linea) => void }) {
  const de = (id: string) => m.platos.find((x) => x.id === id)!;
  return <>{lineas.map((l) => { const p = de(l.id); return (
    <div class="lin" key={l.k}><Foto id={p.foto} pronto /><div><b>{p.nombre}</b>{l.sin.length > 0 && <small>Sin {bajo(l.sin.join(', '))}</small>}{l.extras.map((e) => <small key={e}>Con {(e === COMBO ? 'papas y gaseosa' : de(e).corto).toLowerCase()}</small>)}{l.nota && <small>{l.nota}</small>}<button type="button" class="link" onClick={() => cambiar(l)}>Cambiar</button></div>
      <div class="lin-n"><b>{plata(valor(m, l, s.id))}</b><div class="cuanto"><button type="button" aria-label={l.qty > 1 ? 'Uno menos' : 'Quitar'} onClick={() => setLineas(l.qty > 1 ? lineas.map((x) => (x === l ? { ...x, qty: x.qty - 1 } : x)) : lineas.filter((x) => x !== l))}>−</button><output>{l.qty}</output><button type="button" aria-label="Uno más" disabled={l.qty > 19} onClick={() => setLineas(lineas.map((x) => (x === l ? { ...x, qty: x.qty + 1 } : x)))}>+</button></div></div></div>); })}</>;
}
const Grande = ({ t, d, on, fn }: { t: string; d: string; on: boolean; fn: () => void }) => <button type="button" class="gr" aria-pressed={on} onClick={() => { vibra(8); fn(); }}><span><b>{t}</b><small>{d}</small></span><i class="marca" /></button>;

export function Pedido({ m, s, paso, punto, canal, setCanal, setSede, lineas, setLineas, ir, cambiar, hecho }: { m: Menu; s: Sede; paso: number; punto: number; canal: Canal; setCanal: (c: Canal) => void; setSede: (x: string) => void; lineas: Linea[]; setLineas: (l: Linea[]) => void; ir: Ir; cambiar: (l: Linea) => void; hecho: (x: Seguimiento) => void }) {
  const canales = s.canales.filter((c) => (punto && !s.para ? c !== 'domicilio' : c !== 'aqui')) as Canal[];
  const como = canales.includes(canal) ? canal : canales[0], mesa = como === 'aqui';
  const [d, setD] = useState<Datos>(() => memoria.leer('pz.yo', { nombre: '', celular: '', direccion: '' }));
  const [nota, setNota] = useState('');
  const paga = !!s.llave || !!m.pasarela;
  const [pago, setPago] = useState<'llave' | 'pasarela'>(s.llave ? 'llave' : 'pasarela');
  const [va, setVa] = useState(false);
  const [err, setErr] = useState('');
  const idem = useMemo(() => crypto.randomUUID(), [JSON.stringify(lineas), como, s.id, pago]);
  const de = (id: string) => m.platos.find((x) => x.id === id)!;
  const sub = lineas.reduce((a, l) => a + valor(m, l, s.id), 0), dom = como === 'domicilio' ? s.domicilio : 0, total = sub + dom;
  const combo = m.platos.find((x) => x.id === COMBO && vende(m, x, s.id) && !acabado(m, x, s.id));
  const sinCombo = combo && lineas.find((l) => !l.extras.includes(COMBO) && de(l.id).cat !== EXTRAS && de(l.id).cat !== 'bebidas');
  const cel = d.celular.replace(/\D/g, '').slice(-10);
  const falta = !d.nombre.trim() ? 'Escribe tu nombre' : !mesa && !/^3\d{9}$/.test(cel) ? 'Escribe tu celular: son 10 números' : como === 'domicilio' && d.direccion.trim().length < 8 ? 'Escribe la dirección completa, con el barrio' : '';
  const poco = como === 'domicilio' && !!s.minimo && sub < s.minimo;
  useEffect(() => { setErr(''); scrollTo(0, 0); }, [paso]);
  useEffect(() => { if (paso > 3 && falta) ir('/pedido/3'); }, []);
  const enviar = async () => {
    setErr(''); memoria.poner('pz.yo', d); setVa(true);
    try { const r = await mandar({ idem, sede: s.id, punto: punto || undefined, canal: como, items: lineas.map((l) => ({ id: l.id, qty: l.qty, sin: l.sin, extras: l.extras, nota: l.nota })), nombre: d.nombre, celular: cel, direccion: d.direccion, nota: nota.trim() || undefined, pago }); vibra([30, 50, 90]); hecho(r); }
    catch (e) { setErr((e as Error).message); setVa(false); }
  };
  if (!lineas.length) return <main class="texto vacio"><h1>Tu pedido está vacío</h1><p>Elige un plato y aparece aquí.</p><Boton c="g" onClick={() => ir('/carta')}>Ver la carta</Boton></main>;
  const SinPago = () => <div class="aviso"><b>{s.nombre} todavía no recibe pagos por la página.</b> Llámanos y te atendemos: <a href={`tel:+57${s.whatsapp}`}>{tel(s.whatsapp)}</a>.</div>;
  const Pie = ({ t, fn, no }: { t: string; fn: () => void; no?: boolean }) => <footer class="paso-p"><div><span>Total<b>{plata(total)}</b></span><Boton c="g" disabled={no} onClick={fn}>{t}</Boton></div>{err && <p role="alert">{err}</p>}</footer>;
  if (paso === 1) return (
    <main class="paso"><h1>Tu pedido</h1>
      {!paga && <SinPago />}
      <Lineas m={m} s={s} lineas={lineas} setLineas={setLineas} cambiar={cambiar} />
      <p><A a="/carta" ir={ir}>Agregar algo más</A></p>
      {sinCombo && <button type="button" class="mas oferta" onClick={() => { vibra(15); setLineas(lineas.map((x) => (x === sinCombo ? { ...x, extras: [...x.extras, COMBO] } : x))); }}><Foto id={combo.foto} pronto /><span><b>¿{de(sinCombo.id).corto} en combo?</b><small>Papas y gaseosa</small></span><em>+{plata(combo.precio[s.id])}</em><i class="marca" /></button>}
      <Pie t="Seguir" fn={() => ir('/pedido/2')} /></main>
  );
  if (paso === 2) return (
    <main class="paso"><h1>¿Cómo lo quieres?</h1>
      {canales.map((c) => <Grande key={c} t={c === 'aqui' ? `Comer aquí, en la ${PUNTO[punto].toLowerCase()}` : c === 'llevar' ? 'Paso por él' : 'A domicilio'} d={c === 'aqui' ? 'Te lo llevamos' : c === 'llevar' ? `Lo recoges en ${s.direccion}` : s.domicilio > 0 ? `Cuesta ${plata(s.domicilio)}` : 'Sin costo de envío'} on={como === c} fn={() => setCanal(c)} />)}
      {!punto && m.sedes.length > 1 && <><h2>¿Desde cuál sede?</h2>{m.sedes.map((x) => <Grande key={x.id} t={x.nombre} d={`${x.direccion}. ${estadoSede(x)}`} on={x.id === s.id} fn={() => setSede(x.id)} />)}</>}
      {s.abierto && s.para && <p class="aviso">{s.nombre} abre a las {h12(s.abre)}. Pagas ahora y lo hacemos de primero cuando abramos.</p>}
      {poco && <p class="aviso">El domicilio es desde {plata(s.minimo!)}. Te faltan {plata(s.minimo! - sub)}.</p>}
      <Pie t={s.abierto ? 'Seguir' : 'Sede en pausa'} no={!s.abierto || poco} fn={() => ir('/pedido/3')} /></main>
  );
  if (paso === 3) return (
    <main class="paso"><h1>¿A nombre de quién?</h1>
      <form id="f-datos" onInput={() => err && setErr('')} onSubmit={(e) => { e.preventDefault(); if (falta) { setErr(falta); vibra([20, 40, 20]); return; } memoria.poner('pz.yo', d); ir('/pedido/4'); }}>
        <label class="campo"><span>Tu nombre</span><input autocomplete="given-name" maxLength={40} enterkeyhint="next" value={d.nombre} onInput={(e) => setD({ ...d, nombre: e.currentTarget.value })} /></label>
        {!mesa && <label class="campo"><span>Tu celular</span><input type="tel" inputMode="tel" autocomplete="tel-national" maxLength={16} value={d.celular} onInput={(e) => setD({ ...d, celular: e.currentTarget.value })} /><small>Solo para avisarte de este pedido.</small></label>}
        {como === 'domicilio' && <label class="campo"><span>¿A dónde lo llevamos?</span><textarea rows={3} autocomplete="street-address" maxLength={160} value={d.direccion} onInput={(e) => setD({ ...d, direccion: e.currentTarget.value })} /><small>Dirección, torre, apartamento y barrio.</small></label>}
        <label class="campo"><span>¿Algo para decirnos? Si quieres</span><input maxLength={140} value={nota} onInput={(e) => setNota(e.currentTarget.value)} /></label>
      </form>
      <Pie t="Seguir" fn={() => (document.getElementById('f-datos') as HTMLFormElement).requestSubmit()} /></main>
  );
  return (
    <main class="paso"><h1>Revisa y paga</h1>
      <section class="res"><div><small>{mesa ? 'Te lo llevamos a' : como === 'llevar' ? 'Lo recoges en' : 'Va para'}</small><b>{mesa ? PUNTO[punto] : como === 'llevar' ? s.direccion : d.direccion}</b></div><A a="/pedido/2" ir={ir}>Cambiar</A></section>
      <section class="res"><div><small>A nombre de</small><b>{d.nombre}{!mesa && `, ${tel(cel)}`}</b></div><A a="/pedido/3" ir={ir}>Cambiar</A></section>
      <dl>{lineas.map((l) => <div key={l.k}><dt>{l.qty} {de(l.id).nombre}{(l.sin.length > 0 || l.extras.length > 0) && <small>{[l.sin.length ? `Sin ${bajo(l.sin.join(', '))}` : '', ...l.extras.map((e) => `con ${(e === COMBO ? 'papas y gaseosa' : de(e).corto).toLowerCase()}`)].filter(Boolean).join(', ')}</small>}</dt><dd>{plata(valor(m, l, s.id))}</dd></div>)}{como === 'domicilio' && <div><dt>Domicilio</dt><dd>{dom ? plata(dom) : 'Sin costo'}</dd></div>}<div class="tot"><dt>Total</dt><dd>{plata(total)}</dd></div></dl>
      {s.llave && m.pasarela && <><h2>¿Cómo pagas?</h2><Grande t="Llave Bre-B" d="Desde la app de cualquier banco" on={pago === 'llave'} fn={() => setPago('llave')} /><Grande t="PSE, Nequi o tarjeta" d="En la página segura de Wompi" on={pago === 'pasarela'} fn={() => setPago('pasarela')} /></>}
      {paga ? <div class="aviso seg"><b>Primero pagas y enseguida cocinamos.</b> En la pantalla que sigue te damos la llave{pago === 'llave' ? ' Bre-B' : ''} y el valor. Tu pago se confirma solo.</div>
        : <SinPago />}
      <p class="gris">Al seguir aceptas los <A a="/terminos" ir={ir}>términos</A> y el <A a="/datos" ir={ir}>tratamiento de tus datos</A>.</p>
      <Pie t={va ? 'Enviando' : 'Ir a pagar'} no={va || !s.abierto || !paga} fn={() => void enviar()} /></main>
  );
}
