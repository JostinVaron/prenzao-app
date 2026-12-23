import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PlatoWeb, Seguimiento } from '../src/tipos';
import { Armar } from './Armar';
import { acabado, bajo, COMBO, EXTRAS, h12, mandar, memoria, plata, punto as puntoUrl, PUNTO, useMenu, useSeguir, valor, vende, type Datos, type Linea, type Menu, type Sede } from './datos';
import './estilo.css';
import { Boton, Foto, ingDe, Letras, Logo, Muerde, vibra } from './piezas';
import { A, Ayuda, estadoSede, Inicio, Pie, Privacidad, Tarjeta, tel, Terminos, wa, type Ir } from './Sitio';

type Canal = 'aqui' | 'llevar' | 'domicilio';
// quien escaneó un QR sigue en su mesa aunque recargue la página
const punto = (() => { try { if (puntoUrl) { sessionStorage.setItem('pz.punto', `${puntoUrl}|${Date.now()}`); return puntoUrl; } const [p, t] = (sessionStorage.getItem('pz.punto') ?? '').split('|'); return p && Date.now() - Number(t) < 3 * 3600000 ? Number(p) : 0; } catch { return puntoUrl; } })();
const guardado = () => { const g = memoria.leer<{ at: number; l: Linea[] }>('pz.pedido', { at: 0, l: [] }); return g.at > Date.now() - 6 * 3600000 ? g.l : []; };

function App() {
  const m = useMenu();
  const [ruta, setRuta] = useState(location.pathname);
  const [ancla, setAncla] = useState(location.hash.slice(1));
  const [sedeId, ponSede] = useState<string>(() => (punto ? 'tunal' : memoria.leer('pz.sede', '')));
  const [canal, ponCanal] = useState<Canal>(() => (punto ? 'aqui' : memoria.leer<Canal>('pz.canal', 'domicilio')));
  const [lineas, ponLineas] = useState<Linea[]>(guardado);
  const [armando, setArmando] = useState<{ p: PlatoWeb; l?: Linea } | null>(null);
  const [elige, setElige] = useState<{ luego?: string } | null>(null);
  const [golpe, setGolpe] = useState(0);
  const s = m.sedes.find((x) => x.id === sedeId) ?? m.sedes.find((x) => x.abierto && !x.para) ?? m.sedes[m.sedes.length - 1];
  const setLineas = (l: Linea[]) => { ponLineas(l); memoria.poner('pz.pedido', { at: Date.now(), l }); };
  const setSede = (x: string) => { ponSede(x); memoria.poner('pz.sede', x); };
  const setCanal = (x: Canal) => { ponCanal(x); if (x !== 'aqui') memoria.poner('pz.canal', x); };
  const ir: Ir = (r) => { const [p, h = ''] = r.split('#'); history.pushState(null, '', r); setArmando(null); setRuta(p || '/'); setAncla(h); if (!h) scrollTo(0, 0); };
  const est = useRef(armando); est.current = armando;
  useEffect(() => { const f = () => { if (est.current) return setArmando(null); setRuta(location.pathname); setAncla(location.hash.slice(1)); }; addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  useEffect(() => { if (ancla) requestAnimationFrame(() => document.getElementById(ancla)?.scrollIntoView()); }, [ancla, ruta]);
  useEffect(() => { document.body.classList.toggle('quieto', !!armando || !!elige); }, [armando, elige]);
  useEffect(() => { if (!ruta.startsWith('/seguir')) document.title = ({ '/carta': 'Carta', '/pedido': 'Mi pedido', '/ayuda': 'Ayuda', '/terminos': 'Términos', '/datos': 'Datos personales' } as Record<string, string>)[ruta] ? `${({ '/carta': 'Carta', '/pedido': 'Mi pedido', '/ayuda': 'Ayuda', '/terminos': 'Términos', '/datos': 'Datos personales' } as Record<string, string>)[ruta]} | Prenzao` : 'Prenzao | Sazón colombiano, bien prenzao'; }, [ruta]);
  const abrir = (p: PlatoWeb, l?: Linea) => { vibra(8); history.pushState({ x: 1 }, ''); setArmando({ p, l }); };
  const vivas = lineas.filter((l) => { const p = m.platos.find((x) => x.id === l.id); return p && vende(m, p, s.id); });
  const n = vivas.reduce((a, l) => a + l.qty, 0), total = vivas.reduce((a, l) => a + valor(m, l, s.id), 0);
  const seg = ruta.match(/^\/seguir\/([\w-]+)/)?.[1];
  const enCarta = ruta === '/carta' || /^\/[1-6]\/?$/.test(ruta);
  const ultimo = memoria.leer<{ id: string; at: number } | null>('pz.ultimo', null);
  const enCurso = ultimo && ultimo.at > Date.now() - 3 * 3600000 ? ultimo.id : null;
  const hecho = (x: Seguimiento) => { memoria.poner('pz.ultimo', { id: x.id, at: Date.now() }); memoria.poner('pz.siempre', { sede: s.id, l: vivas }); setLineas([]); ir(`/seguir/${x.id}`); };
  return (
    <>
      <header class={`cab ${ruta === '/' ? 'sobre' : ''}`}><div class="ancho">
        <A a="/" ir={ir} c="cab-l"><Logo /></A>
        <nav aria-label="Principal"><A a="/carta" ir={ir}>Carta</A><A a="/#sedes" ir={ir}>Sedes</A><A a="/#como" ir={ir}>Cómo pedir</A><A a="/ayuda" ir={ir}>Ayuda</A></nav>
        {punto ? <span class="donde"><b>{PUNTO[punto]}</b><small>Prenzao {s.nombre}</small></span> : <button type="button" class="donde" onClick={() => setElige({})}><b>{s.nombre}</b><small>{s.abierto && !s.para ? `Hasta las ${h12(s.cierra)}` : estadoSede(s)}</small></button>}
        {n ? <button type="button" key={golpe} class="bolsa" onClick={() => ir('/pedido')} aria-label={`Mi pedido, ${n}, ${plata(total)}`}><i>{n}</i><b>{plata(total)}</b></button> : <A a="/carta" ir={ir} c="btn pid">Pedir</A>}
      </div></header>
      {enCurso && !seg && <button type="button" class="curso" onClick={() => ir(`/seguir/${enCurso}`)}>Tienes un pedido en curso. <u>Ver cómo va</u></button>}
      {(enCarta || ruta === '/pedido') && <ol class="donde-voy" aria-label="Pasos del pedido">{['Elige', 'Confirma', 'Síguelo'].map((x, k) => <li key={x} aria-current={(ruta === '/pedido' ? 1 : 0) === k ? 'step' : undefined}>{x}</li>)}</ol>}
      {seg ? <Seguir id={seg} m={m} otra={() => ir('/carta')} />
        : enCarta ? <Carta m={m} s={s} lineas={vivas} setLineas={setLineas} abrir={abrir} ir={ir} total={total} repetir={(l) => { vibra(20); setLineas(l.map((x) => ({ ...x, k: crypto.randomUUID() }))); setGolpe(golpe + 1); }} />
        : ruta === '/pedido' ? <Pedido m={m} s={s} canal={canal} setCanal={setCanal} setSede={setSede} lineas={vivas} setLineas={setLineas} ir={ir} cambiar={(l) => abrir(m.platos.find((x) => x.id === l.id)!, l)} hecho={hecho} />
        : ruta === '/ayuda' ? <Ayuda m={m} ir={ir} /> : ruta === '/terminos' ? <Terminos /> : ruta === '/datos' ? <Privacidad m={m} />
        : <Inicio m={m} ir={ir} sede={s} abrir={abrir} pedir={(c) => { setCanal(c); setElige({ luego: '/carta' }); }} />}
      {!seg && <Pie m={m} ir={ir} />}
      {enCarta && n > 0 && !armando && <button type="button" key={`b${golpe}`} class="flota" onClick={() => ir('/pedido')}><i>{n}</i><span>Ver mi pedido</span><b>{plata(total)}</b></button>}
      {elige && <div class="velo" onClick={(e) => e.target === e.currentTarget && setElige(null)}><div class="elige" role="dialog" aria-modal="true" aria-label="Elegir sede"><button type="button" class="cierra" aria-label="Cerrar" onClick={() => setElige(null)}>×</button><h2>{elige.luego && canal === 'domicilio' ? '¿Cuál te queda más cerca?' : '¿En cuál sede?'}</h2>{m.sedes.map((x) => <button type="button" key={x.id} class="opcion" aria-pressed={x.id === sedeId} onClick={() => { vibra(8); setSede(x.id); const l = elige.luego; setElige(null); if (l) ir(l); }}><b>{x.nombre}</b><span>{x.direccion}</span><small class={x.abierto && !x.para ? 'si' : ''}>{estadoSede(x)}</small></button>)}</div></div>}
      {armando && <Armar key={armando.l?.k ?? armando.p.id} m={m} sede={s.id} plato={armando.p} linea={armando.l} cerrar={() => history.back()} listo={(l) => { setLineas(armando.l ? vivas.map((x) => (x.k === l.k ? l : x)) : [...vivas, l]); setGolpe(golpe + 1); history.back(); }} />}
    </>
  );
}

function Cerrado({ s }: { s: Sede }) {
  if (s.abierto && !s.para) return null;
  return <p class="aviso">{s.abierto ? `${s.nombre} abre a las ${h12(s.abre)}. Pide desde ya y lo preparamos apenas abramos.` : `${s.nombre} no está recibiendo pedidos en este momento.`}</p>;
}
const llano = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function Carta({ m, s, lineas, setLineas, abrir, ir, total, repetir }: { m: Menu; s: Sede; lineas: Linea[]; setLineas: (l: Linea[]) => void; abrir: (p: PlatoWeb, l?: Linea) => void; ir: Ir; total: number; repetir: (l: Linea[]) => void }) {
  const [q, setQ] = useState('');
  const b = llano(q.trim());
  const cats = m.cats.map((c) => ({ ...c, l: m.platos.filter((p) => p.cat === c.id && vende(m, p, s.id) && (!b || llano(`${p.nombre} ${(p.ing ?? []).join(' ')} ${c.nombre}`).includes(b))) })).filter((c) => c.l.length && c.id !== EXTRAS);
  const [act, setAct] = useState(cats[0]?.id);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const o = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setAct(e.target.id); }, { rootMargin: '-25% 0px -70% 0px' });
    document.querySelectorAll('.cat').forEach((x) => o.observe(x));
    return () => o.disconnect();
  }, [m.v, b, s.id]);
  useEffect(() => { const e = nav.current?.querySelector<HTMLElement>('[aria-current=true]'); if (e) nav.current!.scrollTo({ left: e.offsetLeft - nav.current!.clientWidth / 2 + e.clientWidth / 2, behavior: 'smooth' }); }, [act]);
  // los ingredientes se muestran en las tarjetas cuando ya están confirmados en la mayoría de los platos
  const dice = m.platos.filter((p) => p.ing).length > m.platos.length * .6;
  const cuantos = (id: string) => lineas.reduce((a, l) => a + (l.id === id ? l.qty : 0), 0);
  const siempre = memoria.leer<{ sede: string; l: Linea[] } | null>('pz.siempre', null);
  const sirve = !lineas.length && siempre?.l.length && siempre.l.every((l) => { const p = m.platos.find((x) => x.id === l.id); return p && vende(m, p, s.id) && !acabado(m, p, s.id); });
  return (
    <main class="carta ancho">
      <nav class="cats" ref={nav} aria-label="Categorías">{cats.map((c) => <a key={c.id} href={`#${c.id}`} aria-current={act === c.id} onClick={(e) => { e.preventDefault(); document.getElementById(c.id)?.scrollIntoView({ behavior: 'smooth' }); }}>{c.nombre}</a>)}</nav>
      <div class="carta-l">
        <div class="tit"><h1>Carta</h1><input type="search" placeholder="Buscar un plato o ingrediente" aria-label="Buscar" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></div>
        <Cerrado s={s} />
        {sirve && !b && <button type="button" class="otra" onClick={() => repetir(siempre!.l)}><span><b>Pedir lo mismo de la otra vez</b><small>{siempre!.l.map((l) => `${l.qty} ${m.platos.find((x) => x.id === l.id)!.corto}`).join(', ')}</small></span><em>Repetir</em></button>}
        {!cats.length && <p class="gris">No encontramos «{q}». Prueba con otra palabra.</p>}
        {cats.map((c) => <section key={c.id} id={c.id} class="cat"><h2>{c.nombre}</h2><div class="rejilla">{c.l.map((p) => <Tarjeta key={p.id} p={p} dice={dice} precio={p.precio[s.id]} ag={acabado(m, p, s.id)} lleva={cuantos(p.id)} abrir={() => abrir(p)} />)}</div></section>)}
      </div>
      <aside class="lado" aria-label="Mi pedido"><h2>Mi pedido</h2>{lineas.length ? <><Lineas m={m} s={s} lineas={lineas} setLineas={setLineas} cambiar={(l) => abrir(m.platos.find((x) => x.id === l.id)!, l)} /><Boton c="g" onClick={() => ir('/pedido')}><span>Seguir</span><b>{plata(total)}</b></Boton></> : <p class="gris">Elige un plato y aparece aquí.</p>}</aside>
    </main>
  );
}
function Lineas({ m, s, lineas, setLineas, cambiar }: { m: Menu; s: Sede; lineas: Linea[]; setLineas: (l: Linea[]) => void; cambiar: (l: Linea) => void }) {
  const de = (id: string) => m.platos.find((x) => x.id === id)!;
  return <>{lineas.map((l) => { const p = de(l.id); return (
    <div class="lin" key={l.k}><Foto id={p.foto} pronto /><div><b>{p.nombre}</b>{l.sin.length > 0 && <small>Sin {bajo(l.sin.join(', '))}</small>}{l.extras.map((e) => <small key={e}>Con {(e === COMBO ? 'papas y gaseosa' : de(e).corto).toLowerCase()}</small>)}{l.nota && <small>{l.nota}</small>}<button type="button" class="link" onClick={() => cambiar(l)}>Cambiar</button></div>
      <div class="lin-n"><b>{plata(valor(m, l, s.id))}</b><div class="cuanto"><button type="button" aria-label={l.qty > 1 ? 'Uno menos' : 'Quitar'} onClick={() => setLineas(l.qty > 1 ? lineas.map((x) => (x === l ? { ...x, qty: x.qty - 1 } : x)) : lineas.filter((x) => x !== l))}>−</button><output>{l.qty}</output><button type="button" aria-label="Uno más" disabled={l.qty > 19} onClick={() => setLineas(lineas.map((x) => (x === l ? { ...x, qty: x.qty + 1 } : x)))}>+</button></div></div></div>); })}</>;
}

const CANALES = { aqui: 'Comer aquí', llevar: 'Paso por él', domicilio: 'A domicilio' } as const;
const PAGOS = { efectivo: 'Efectivo', transferencia: 'Transferencia', llave: 'Llave Bre-B', pasarela: 'PSE o tarjeta' } as const;
function Pedido({ m, s, canal, setCanal, setSede, lineas, setLineas, ir, cambiar, hecho }: { m: Menu; s: Sede; canal: Canal; setCanal: (c: Canal) => void; setSede: (x: string) => void; lineas: Linea[]; setLineas: (l: Linea[]) => void; ir: Ir; cambiar: (l: Linea) => void; hecho: (x: Seguimiento) => void }) {
  const canales = s.canales.filter((c) => (punto && !s.para ? c !== 'domicilio' : c !== 'aqui')) as Canal[];
  const como = canales.includes(canal) ? canal : canales[0];
  const [d, setD] = useState<Datos>(() => memoria.leer('pz.yo', { nombre: '', celular: '', direccion: '' }));
  const [pago, setPago] = useState<'efectivo' | 'transferencia' | 'llave' | 'pasarela'>('efectivo');
  const [billete, setBillete] = useState(0);
  const [va, setVa] = useState(false);
  const [err, setErr] = useState('');
  const idem = useMemo(() => crypto.randomUUID(), [JSON.stringify(lineas), como, s.id]);
  const de = (id: string) => m.platos.find((x) => x.id === id)!;
  const sub = lineas.reduce((a, l) => a + valor(m, l, s.id), 0);
  const dom = como === 'domicilio' ? s.domicilio : 0, total = sub + dom;
  const combo = m.platos.find((x) => x.id === COMBO && vende(m, x, s.id) && !acabado(m, x, s.id));
  const sinCombo = combo && lineas.find((l) => !l.extras.includes(COMBO) && de(l.id).cat !== EXTRAS && de(l.id).cat !== 'bebidas');
  const cel = d.celular.replace(/\D/g, '').slice(-10);
  const falta = !d.nombre.trim() ? 'Falta tu nombre' : como !== 'aqui' && !/^3\d{9}$/.test(cel) ? 'Falta tu celular: son 10 números' : como === 'domicilio' && d.direccion.trim().length < 8 ? 'Falta la dirección completa' : como === 'domicilio' && s.minimo && sub < s.minimo ? `El domicilio es desde ${plata(s.minimo)}` : '';
  useEffect(() => setErr(''), [falta]);
  const enviar = async () => {
    if (falta) { setErr(falta); vibra([20, 40, 20]); document.querySelector<HTMLElement>('.datos :invalid')?.focus(); return; }
    setErr(''); memoria.poner('pz.yo', d);
    setVa(true);
    try { const r = await mandar({ idem, sede: s.id, punto: punto || undefined, canal: como, items: lineas.map((l) => ({ id: l.id, qty: l.qty, sin: l.sin, extras: l.extras, nota: l.nota })), nombre: d.nombre, celular: cel, direccion: d.direccion, pago, billete: billete || undefined }); vibra([30, 50, 90]); hecho(r); }
    catch (e) { setErr((e as Error).message); setVa(false); }
  };
  if (!lineas.length) return <main class="texto vacio"><h1>Tu pedido está vacío</h1><p>Elige un plato, ármalo a tu gusto y aparece aquí.</p><Boton c="g" onClick={() => ir('/carta')}>Ver la carta</Boton></main>;
  const billetes = [20000, 50000, 100000].filter((x) => x >= total);
  return (
    <main class="pedido ancho">
      <section><div class="tit"><h1>Mi pedido</h1><A a="/carta" ir={ir}>Agregar más</A></div>
        <Lineas m={m} s={s} lineas={lineas} setLineas={setLineas} cambiar={cambiar} />
        {sinCombo && <button type="button" class="mas oferta" onClick={() => { vibra(15); setLineas(lineas.map((x) => (x === sinCombo ? { ...x, extras: [...x.extras, COMBO] } : x))); }}><Foto id={combo.foto} pronto /><span><b>¿{de(sinCombo.id).corto} en combo?</b><small>Papas y gaseosa</small></span><em>+{plata(combo.precio[s.id])}</em><i class="marca" /></button>}
      </section>
      <section class="datos">
        <Cerrado s={s} />
        {canales.length > 1 && <fieldset><legend>¿Cómo lo quieres?</legend><div class="ops">{canales.map((c) => <button type="button" key={c} aria-pressed={como === c} onClick={() => setCanal(c)}>{CANALES[c]}</button>)}</div></fieldset>}
        {!punto && <fieldset><legend>¿Desde cuál sede?</legend><div class="ops">{m.sedes.map((x) => <button type="button" key={x.id} aria-pressed={x.id === s.id} onClick={() => setSede(x.id)}>{x.nombre}<small>{estadoSede(x)}</small></button>)}</div></fieldset>}
        {como === 'aqui' && <p>Te lo llevamos a <b>{PUNTO[punto]}</b>.</p>}{como === 'llevar' && <p>Lo recoges en <b>{s.direccion}</b>.</p>}
        <label class="campo"><span>Tu nombre</span><input required autocomplete="given-name" maxLength={40} value={d.nombre} onInput={(e) => setD({ ...d, nombre: e.currentTarget.value })} /></label>
        {como !== 'aqui' && <label class="campo"><span>Tu celular</span><input required type="tel" inputMode="tel" autocomplete="tel-national" maxLength={16} pattern="[ 0-9+]{10,16}" value={d.celular} onInput={(e) => setD({ ...d, celular: e.currentTarget.value })} /></label>}
        {como === 'domicilio' && <label class="campo"><span>Dirección, torre, apartamento y barrio</span><input required minLength={8} autocomplete="street-address" maxLength={160} value={d.direccion} onInput={(e) => setD({ ...d, direccion: e.currentTarget.value })} /></label>}
        <fieldset><legend>¿Cómo pagas?</legend><div class="ops">{(['efectivo', 'transferencia', ...(s.llave ? ['llave'] : []), ...(m.pasarela ? ['pasarela'] : [])] as (keyof typeof PAGOS)[]).map((v) => <button type="button" key={v} aria-pressed={pago === v} onClick={() => setPago(v)}>{PAGOS[v]}<small>{v === 'llave' ? 'Desde tu banco' : v === 'pasarela' ? 'También Nequi' : como === 'aqui' ? 'En la caja' : 'Al recibir'}</small></button>)}</div></fieldset>
        {pago === 'efectivo' && como === 'domicilio' && billetes.length > 0 && <fieldset><legend>¿Con cuánto pagas?</legend><p class="gris">Así te llevamos las vueltas.</p><div class="ops">{billetes.map((x) => <button type="button" key={x} aria-pressed={billete === x} onClick={() => setBillete(billete === x ? 0 : x)}>{plata(x)}</button>)}</div></fieldset>}
        <dl><div><dt>Tu pedido</dt><dd>{plata(sub)}</dd></div>{como === 'domicilio' && <div><dt>Domicilio</dt><dd>{dom ? plata(dom) : 'Te lo confirmamos'}</dd></div>}<div class="tot"><dt>{como === 'domicilio' && !dom ? 'Total sin domicilio' : 'Total'}</dt><dd>{plata(total)}</dd></div></dl>
        <p class="gris">Al pedir aceptas los <A a="/terminos" ir={ir}>términos</A> y el <A a="/datos" ir={ir}>tratamiento de tus datos</A> para preparar y entregar tu pedido.</p>
        {err && <p role="alert">{err}</p>}
        <Boton c="g enviar" disabled={va || !s.abierto} onClick={() => void enviar()}><span>{!s.abierto ? 'No recibe pedidos por ahora' : va ? 'Enviando' : s.para ? `Pedir para las ${h12(s.abre)}` : 'Hacer mi pedido'}</span>{s.abierto && <b>{plata(total)}</b>}</Boton>
      </section>
    </main>
  );
}

const DICE: Record<string, [string, string]> = { nuevo: ['Recibimos tu pedido', 'En un momento te decimos en cuánto está.'], preparando: ['En la plancha', ''], listo: ['¡Ya está listo!', ''], enviado: ['Va en camino', 'Ten el celular cerca por si te llaman.'], entregado: ['¡Buen provecho!', 'Gracias por pedir en Prenzao.'], cancelado: ['No pudimos hacerlo', ''] };
const PASO: Record<string, string> = { nuevo: 'Recibido', preparando: 'En la plancha', listo: 'Listo', enviado: 'En camino', entregado: 'Entregado' };
function Seguir({ id, m, otra }: { id: string; m: Menu; otra: () => void }) {
  const { s, no } = useSeguir(id);
  const [copio, setCopio] = useState('');
  const [, tic] = useState(0);
  const antes = useRef('');
  // al volver de pagar, el servidor confirma con la pasarela
  useEffect(() => { const tx = new URLSearchParams(location.search).get('id'); if (tx) void fetch(`/api/pago/${id}?tx=${encodeURIComponent(tx)}`).catch(() => {}); }, []);
  useEffect(() => { const t = setInterval(() => tic((x) => x + 1), 15000); return () => clearInterval(t); }, []);
  useEffect(() => { if (s && antes.current && antes.current !== s.estado) vibra(s.estado === 'listo' ? [80, 60, 80, 60, 160] : 40); if (s) { antes.current = s.estado; document.title = `${DICE[s.estado][0]} | Prenzao`; } }, [s?.estado]);
  if (no) return <main class="texto vacio"><h1>Ese pedido ya no está</h1><Boton c="g" onClick={otra}>Ver la carta</Boton></main>;
  if (!s) return <main class="texto vacio"><p>Buscando tu pedido</p></main>;
  const sede = m.sedes.find((x) => x.id === s.sede);
  const pasos = ['nuevo', 'preparando', 'listo', ...(s.canal === 'domicilio' ? ['enviado'] : []), 'entregado'], i = pasos.indexOf(s.estado);
  const quedan = s.min ? Math.ceil((s.at + s.min * 60000 - Date.now()) / 60000) : 0;
  const copiar = async (k: string, v: string) => { try { await navigator.clipboard.writeText(v); setCopio(k); vibra(10); } catch { setCopio(''); } };
  const plato = s.items.map((x) => m.platos.find((p) => p.nombre === x.nombre)).find(Boolean);
  const dicho = s.items.find((x) => x.nombre === plato?.nombre)?.detalle?.toLowerCase().split(', con ')[0] ?? '';
  const lleva = plato ? ingDe(plato) : [], sinDe = dicho.startsWith('sin ') ? lleva.filter((x) => dicho.includes(x.toLowerCase())) : [];
  const cuerpo = s.estado === 'preparando' ? (quedan > 1 ? `Sale en unos ${quedan} minutos.` : 'Ya casi sale.') : s.estado === 'listo' ? (s.canal === 'domicilio' ? 'Ya sale para tu casa.' : s.punto && s.punto !== 4 ? `Te lo llevamos a ${PUNTO[s.punto]}.` : 'Recógelo en la caja con tu número.') : s.estado === 'cancelado' ? `${s.motivo ?? 'Hoy no alcanzamos'}. No se te cobró nada.` : s.estado === 'nuevo' && s.para && s.para > Date.now() ? `Queda para cuando abramos, ${new Date(s.para).toLocaleString('es-CO', { timeZone: 'America/Bogota', weekday: 'long', hour: 'numeric', minute: '2-digit' }).replace(/\.$/, '')}. Ahí te confirmamos.` : DICE[s.estado][1];
  const demora = s.estado === 'nuevo' && Date.now() - Math.max(s.at, s.para ?? 0) > 6 * 60000;
  return (
    <main class={`seguir e-${s.estado}`}>
      <div class="seg-a"><p class="seg-n">Pedido <b>W{s.numero}</b></p><h1 aria-live="polite">{DICE[s.estado][0]}</h1><p>{cuerpo}</p>
        <div class="seg-p">{plato && (['nuevo', 'preparando'].includes(s.estado) ? lleva.length > 1 && s.estado === 'nuevo' ? <Letras l={lleva} sin={sinDe} /> : <Muerde on={s.estado === 'preparando'}><Foto id={plato.foto} pronto /></Muerde> : <Foto id={plato.foto} pronto />)}</div></div>
      <div class="seg-b">
        {demora && <div class="caja"><p><b>Aún no te lo confirman.</b> Tu pedido sí llegó. Si tienes afán, llámanos.</p>{sede?.whatsapp && <a class="btn" href={`tel:+57${sede.whatsapp.replace(/\D/g, '').slice(-10)}`}>Llamar al {tel(sede.whatsapp)}</a>}</div>}
        {s.estado !== 'cancelado' && <ol class="avance">{pasos.map((p, k) => <li key={p} class={k < i ? 'ya' : k === i ? 'ya aqui' : ''} aria-current={k === i ? 'step' : undefined}>{PASO[p]}</li>)}</ol>}
        {s.pago === 'llave' && !s.pagado && !['nuevo', 'cancelado'].includes(s.estado) && sede?.llave && <div class="caja"><h2>Paga con tu llave</h2>
          <button type="button" class="copia" onClick={() => void copiar('l', sede.llave!.valor)}><span><small>Llave{sede.llave.nombre ? `, a nombre de ${sede.llave.nombre}` : ''}</small><b>{sede.llave.valor}</b></span><em>{copio === 'l' ? 'Copiada' : 'Copiar'}</em></button>
          <button type="button" class="copia" onClick={() => void copiar('v', String(s.total))}><span><small>Valor exacto</small><b>{plata(s.total)}</b></span><em>{copio === 'v' ? 'Copiado' : 'Copiar'}</em></button><p class="gris">Apenas veamos tu pago en la cuenta, aquí sale como pagado.</p></div>}
        {s.pago === 'pasarela' && !s.pagado && !['nuevo', 'cancelado'].includes(s.estado) && s.domicilio !== null && <div class="caja"><h2>Paga en línea</h2><p>Con PSE, Nequi, Bancolombia o tarjeta. Pagas en la página segura de Wompi y vuelves aquí.</p><a class="btn g" href={`/api/pago/${id}`}>Pagar {plata(s.total)}</a></div>}
        <dl>{s.items.map((x, k) => <div key={k}><dt>{x.qty} {x.nombre}{x.detalle && <small>{x.detalle}</small>}</dt><dd>{plata(x.valor)}</dd></div>)}{s.canal === 'domicilio' && <div><dt>Domicilio</dt><dd>{s.domicilio === null ? 'Por confirmar' : plata(s.domicilio)}</dd></div>}<div class="tot"><dt>{s.pagado ? 'Pagado' : 'Total'}</dt><dd>{plata(s.total)}</dd></div></dl>
        <p class="fila">{sede?.whatsapp && <a class="btn verde" href={wa(sede.whatsapp, `Hola, es por mi pedido W${s.numero} de la página.`)}>Escribirnos</a>}<Boton c="claro" onClick={otra}>Pedir algo más</Boton></p>
      </div>
    </main>
  );
}
render(<App />, document.getElementById('raiz')!);
