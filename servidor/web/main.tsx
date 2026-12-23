import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PlatoWeb, Seguimiento } from '../src/tipos';
import { Armar } from './Armar';
import { acabado, bajo, COMBO, EXTRAS, frase, h12, mandar, memoria, plata, punto, PUNTO, useMenu, useSeguir, valor, vende, type Datos, type Linea, type Menu, type Sede } from './datos';
import './estilo.css';
import { Boton, Foto, Logo, LogoVivo, Palabra, Pan, vibra } from './piezas';

type Vista = 'carta' | 'pedido' | 'seguir';
const wa = (n = '', t = '') => `https://wa.me/57${n.replace(/\D/g, '').slice(-10)}${t ? `?text=${encodeURIComponent(t)}` : ''}`;
const tel = (n = '') => n.replace(/\D/g, '').slice(-10).replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
const estadoSede = (s: Sede) => (s.abierto ? `Abierto hasta las ${h12(s.cierra)}` : s.porque === 'horario' ? `De ${h12(s.abre)} a ${h12(s.cierra)}` : 'Por ahora no recibe pedidos');

function App() {
  const { m, e } = useMenu();
  const [sede, ponSede] = useState<string>(() => (punto ? 'tunal' : memoria.leer('pz.sede', '')));
  const [lineas, ponLineas] = useState<Linea[]>(() => memoria.leer<{ at: number; l: Linea[] }>('pz.pedido', { at: 0, l: [] }).at > Date.now() - 6 * 3600000 ? memoria.leer<{ at: number; l: Linea[] }>('pz.pedido', { at: 0, l: [] }).l : []);
  const [vista, setVista] = useState<Vista>(() => (location.hash.startsWith('#p=') ? 'seguir' : 'carta'));
  const [armando, setArmando] = useState<{ p: PlatoWeb; l?: Linea } | null>(null);
  const [golpe, setGolpe] = useState(0);
  const [seguir, setSeguir] = useState<string | null>(() => location.hash.match(/^#p=([\w-]+)/)?.[1] ?? null);
  const setLineas = (l: Linea[]) => { ponLineas(l); memoria.poner('pz.pedido', { at: Date.now(), l }); };
  const setSede = (s: string) => { ponSede(s); memoria.poner('pz.sede', s); };
  // el botón Atrás del celular cierra lo de encima, nunca saca al cliente de su pedido
  const est = useRef({ vista, armando }); est.current = { vista, armando };
  useEffect(() => { const f = () => { if (est.current.armando) setArmando(null); else if (est.current.vista !== 'carta') { setVista('carta'); } }; addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const abrir = (f: () => void) => { history.pushState({ x: 1 }, ''); f(); };
  useEffect(() => { document.body.classList.toggle('quieto', !!armando); }, [armando]);
  useEffect(() => { scrollTo(0, 0); }, [vista]);
  const ultimo = memoria.leer<{ id: string; at: number } | null>('pz.ultimo', null);
  const enCurso = ultimo && ultimo.at > Date.now() - 4 * 3600000 ? ultimo.id : null;

  if (vista === 'seguir' && seguir) return <Seguir id={seguir} m={m} otra={() => { history.replaceState(null, '', location.pathname); setVista('carta'); }} />;
  if (!m) return (
    <main class="portada"><LogoVivo /><p class="lema">{e === 'pronto' ? 'Muy pronto podrás pedir desde aquí.' : e ? 'No hay conexión. Vuelve a intentar.' : ' '}</p>
      {e === 'pronto' && <p class="lema chica"><a href={wa('3206184428')}>Express, {tel('3206184428')}</a><a href={wa('3001629507')}>Tunal, {tel('3001629507')}</a></p>}{e === 'red' && <Boton class="claro" onClick={() => location.reload()}>Intentar</Boton>}</main>
  );
  const s = m.sedes.find((x) => x.id === sede);
  if (!s) return (
    <main class="portada"><LogoVivo /><h1>¿Dónde pides?</h1>
      <div class="sedes">{m.sedes.map((x) => <button type="button" key={x.id} onClick={() => { vibra(8); setSede(x.id); }}><b>{x.nombre}</b><span>{x.direccion}</span><small>{estadoSede(x)}</small></button>)}</div></main>
  );
  const vivas = lineas.filter((l) => { const p = m.platos.find((x) => x.id === l.id); return p && vende(m, p, s.id); });
  if (vista === 'pedido') return <Pedido m={m} s={s} lineas={vivas} setLineas={setLineas} volver={() => history.back()} cambiar={(l) => { setVista('carta'); setArmando({ p: m.platos.find((x) => x.id === l.id)!, l }); }} hecho={(x) => { memoria.poner('pz.ultimo', { id: x.id, at: Date.now() }); memoria.poner('pz.siempre', { sede: s.id, l: vivas }); setLineas([]); setSeguir(x.id); history.replaceState(null, '', `${location.pathname}#p=${x.id}`); setVista('seguir'); }} />;
  const n = vivas.reduce((a, l) => a + l.qty, 0), total = vivas.reduce((a, l) => a + valor(m, l, s.id), 0);
  return (
    <>
      <Carta m={m} s={s} lineas={vivas} abrir={(p) => abrir(() => setArmando({ p }))} otraSede={punto ? undefined : () => setSede('')} enCurso={enCurso ? () => { setSeguir(enCurso); abrir(() => setVista('seguir')); } : undefined} repetir={(l) => { vibra(20); setLineas(l.map((x) => ({ ...x, k: crypto.randomUUID() }))); setGolpe(golpe + 1); }} />
      {n > 0 && !armando && <button type="button" key={golpe} class="miped" onClick={() => abrir(() => setVista('pedido'))}><Pan /><span><b>{n}</b><em>Ver mi pedido</em><i class="precio">{plata(total)}</i></span></button>}
      {armando && <Armar key={armando.l?.k ?? armando.p.id} m={m} sede={s.id} plato={armando.p} linea={armando.l} cerrar={() => (armando.l ? setArmando(null) : history.back())} listo={(l) => { setLineas(armando.l ? vivas.map((x) => (x.k === l.k ? l : x)) : [...vivas, l]); setGolpe(golpe + 1); if (armando.l) { setArmando(null); setVista('pedido'); } else history.back(); }} />}
    </>
  );
}

const FONDO: Record<string, string> = { prenzados: 'naranja', hamburguesas: 'papel', hotdogs: 'dorado', salchipapas: 'espresso', patacones: 'papel', mazorcada: 'dorado', bebidas: 'papel' };
function Carta({ m, s, lineas, abrir, otraSede, repetir, enCurso }: { m: Menu; s: Sede; lineas: Linea[]; abrir: (p: PlatoWeb) => void; otraSede?: () => void; repetir: (l: Linea[]) => void; enCurso?: () => void }) {
  const cats = m.cats.map((c) => ({ ...c, l: m.platos.filter((p) => p.cat === c.id && vende(m, p, s.id)) })).filter((c) => c.l.length && c.id !== EXTRAS);
  const [act, setAct] = useState(cats[0]?.id);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const o = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setAct((e.target as HTMLElement).dataset.c!); }, { rootMargin: '-30% 0px -65% 0px' });
    document.querySelectorAll('[data-c]').forEach((x) => o.observe(x));
    return () => o.disconnect();
  }, [m.v]);
  useEffect(() => { const b = nav.current?.querySelector<HTMLElement>('[aria-current=true]'); if (b) nav.current!.scrollTo({ left: b.offsetLeft - nav.current!.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' }); }, [act]);
  const cuantos = (id: string) => lineas.reduce((a, l) => a + (l.id === id ? l.qty : 0), 0);
  const siempre = memoria.leer<{ sede: string; l: Linea[] } | null>('pz.siempre', null);
  const sirve = !lineas.length && siempre?.sede === s.id && siempre.l.length && siempre.l.every((l) => { const p = m.platos.find((x) => x.id === l.id); return p && vende(m, p, s.id) && !acabado(m, p, s.id); });
  return (
    <div class="carta">
      <header class="cab"><Logo alto={76} /><div class="aqui">{punto ? <b>{PUNTO[punto]}</b> : otraSede ? <button type="button" onClick={otraSede}><b>{s.nombre}</b></button> : null}<small>{punto ? `Prenzao ${s.nombre}` : estadoSede(s)}</small></div></header>
      <section class="saluda"><h1>¿De qué te antojas?</h1>
        {!s.abierto && <p class="cerrado">{s.porque === 'horario' ? `Abrimos a las ${h12(s.abre)}. Ve armando tu pedido y lo mandas cuando abramos.` : 'En este momento no estamos recibiendo pedidos por aquí.'}{s.whatsapp && <a href={wa(s.whatsapp)}>Escríbenos al {tel(s.whatsapp)}</a>}</p>}
        {enCurso && <button type="button" class="tira" onClick={enCurso}><b>Tienes un pedido en curso</b><span>Verlo</span></button>}
        {sirve && <button type="button" class="tira" onClick={() => repetir(siempre!.l)}><span class="t"><b>Lo de la otra vez</b><small>{siempre!.l.map((l) => `${l.qty} ${m.platos.find((x) => x.id === l.id)!.corto}`).join(', ')}</small></span><span>Repetir</span></button>}
      </section>
      <nav class="cats" ref={nav} aria-label="Categorías">{cats.map((c) => <a key={c.id} href={`#${c.id}`} aria-current={act === c.id} onClick={(e) => { e.preventDefault(); document.querySelector(`[data-c="${c.id}"]`)?.scrollIntoView({ behavior: 'smooth' }); }}>{c.nombre}</a>)}</nav>
      {cats.map((c, i) => (
        <section key={c.id} data-c={c.id} class={`cat f-${FONDO[c.id] ?? 'papel'} ${i ? '' : 'pri'}`}>
          <h2>{c.nombre}</h2>
          <div class="platos">{c.l.map((p, k) => { const ag = acabado(m, p, s.id), q = cuantos(p.id); return (
            <button type="button" key={p.id} class={`plato ${ag ? 'ag' : ''} ${p.cat}`} disabled={ag} onClick={() => { vibra(8); abrir(p); }} aria-label={`${p.nombre}, ${ag ? 'se acabó por hoy' : plata(p.precio[s.id])}`}>
              <span class="foto"><Foto id={p.foto} pronto={!i && k < 2} />{q > 0 && <b class="llevas">{q}</b>}</span>
              <span class="tx"><b>{p.corto}</b>{p.ing && <small>{frase(p.ing)}</small>}</span>
              <i class="precio">{ag ? 'Se acabó' : plata(p.precio[s.id])}</i>
            </button>); })}</div>
        </section>
      ))}
      <footer class="fin"><Logo alto={120} />{m.sedes.map((x) => <p key={x.id}><b>Prenzao {x.nombre}</b><span>{x.direccion}</span>{x.abre && <span>De {h12(x.abre)} a {h12(x.cierra)}</span>}{x.whatsapp && <a href={wa(x.whatsapp)}>WhatsApp {tel(x.whatsapp)}</a>}</p>)}<small>Las imágenes son de referencia.</small></footer>
    </div>
  );
}

const CANALES = { aqui: 'Comer aquí', llevar: 'Paso por él', domicilio: 'A domicilio' } as const;
function Pedido({ m, s, lineas, setLineas, volver, cambiar, hecho }: { m: Menu; s: Sede; lineas: Linea[]; setLineas: (l: Linea[]) => void; volver: () => void; cambiar: (l: Linea) => void; hecho: (x: Seguimiento) => void }) {
  const canales = s.canales.filter((c) => (punto ? c !== 'domicilio' : c !== 'aqui'));
  const [canal, setCanal] = useState<'aqui' | 'llevar' | 'domicilio'>(punto ? 'aqui' : canales.includes('domicilio') ? 'domicilio' : canales[0]);
  const [d, setD] = useState<Datos>(() => memoria.leer('pz.yo', { nombre: '', celular: '', direccion: '' }));
  const [pago, setPago] = useState<'efectivo' | 'transferencia' | 'llave'>('efectivo');
  const [billete, setBillete] = useState(0);
  const [va, setVa] = useState(false);
  const [err, setErr] = useState('');
  const idem = useMemo(() => crypto.randomUUID(), [JSON.stringify(lineas), canal]);
  const de = (id: string) => m.platos.find((x) => x.id === id)!;
  const sub = lineas.reduce((a, l) => a + valor(m, l, s.id), 0);
  const dom = canal === 'domicilio' ? s.domicilio : 0, total = sub + dom;
  const combo = m.platos.find((x) => x.id === COMBO && vende(m, x, s.id) && !acabado(m, x, s.id));
  const sinCombo = combo && lineas.find((l) => !l.extras.includes(COMBO) && de(l.id).cat !== EXTRAS && de(l.id).cat !== 'bebidas');
  const cel = d.celular.replace(/\D/g, '').slice(-10);
  const falta = !lineas.length ? 'Tu pedido está vacío' : !d.nombre.trim() ? 'Falta tu nombre' : canal !== 'aqui' && !/^3\d{9}$/.test(cel) ? 'Falta tu celular' : canal === 'domicilio' && d.direccion.trim().length < 8 ? 'Falta la dirección' : canal === 'domicilio' && s.minimo && sub < s.minimo ? `Domicilio desde ${plata(s.minimo)}` : '';
  const enviar = async () => {
    if (falta) { setErr(falta); vibra([20, 40, 20]); document.querySelector<HTMLElement>('.datos :invalid')?.focus(); return; }
    setErr(''); setVa(true); memoria.poner('pz.yo', d);
    try { const r = await mandar({ idem, sede: s.id, punto: punto || undefined, canal, items: lineas.map((l) => ({ id: l.id, qty: l.qty, sin: l.sin, extras: l.extras, nota: l.nota })), nombre: d.nombre, celular: cel, direccion: d.direccion, pago, billete: billete || undefined }); vibra([30, 50, 90]); hecho(r); }
    catch (e) { setErr((e as Error).message); setVa(false); }
  };
  const billetes = [20000, 50000, 100000].filter((b) => b >= total);
  return (
    <main class="pedido">
      <header><button type="button" class="atras" onClick={volver}>Carta</button><h1>Mi pedido</h1></header>
      <section>
        {lineas.map((l) => { const p = de(l.id); return (
          <div class="lin" key={l.k}>
            <button type="button" class="que" onClick={() => cambiar(l)}><Foto id={p.foto} pronto /><span><b>{p.nombre}</b>{l.sin.length > 0 && <small>Sin {bajo(l.sin.join(', '))}</small>}{l.extras.map((e) => <small key={e}>Con {(e === COMBO ? 'papas y gaseosa' : de(e).corto).toLowerCase()}</small>)}{l.nota && <small>{l.nota}</small>}<u>Cambiar</u></span></button>
            <div class="cuanto"><button type="button" aria-label={l.qty > 1 ? 'Uno menos' : 'Quitar'} onClick={() => setLineas(l.qty > 1 ? lineas.map((x) => (x === l ? { ...x, qty: x.qty - 1 } : x)) : lineas.filter((x) => x !== l))}>-</button><output>{l.qty}</output><button type="button" aria-label="Uno más" disabled={l.qty > 19} onClick={() => setLineas(lineas.map((x) => (x === l ? { ...x, qty: x.qty + 1 } : x)))}>+</button><i class="precio">{plata(valor(m, l, s.id))}</i></div>
          </div>); })}
        {!lineas.length && <p class="nada">Aún no has armado nada.</p>}
        {sinCombo && <button type="button" class="antojo" onClick={() => { vibra(15); setLineas(lineas.map((x) => (x === sinCombo ? { ...x, extras: [...x.extras, COMBO] } : x))); }}><Foto id={combo.foto} pronto /><span><b>¿{de(sinCombo.id).corto} en combo?</b><small>Papas y gaseosa</small></span><em>+{plata(combo.precio[s.id])}</em></button>}
      </section>
      <section class="datos">
        {canales.length > 1 && <fieldset><legend>¿Cómo lo quieres?</legend><div class="ops">{canales.map((c) => <button type="button" key={c} aria-pressed={canal === c} onClick={() => setCanal(c)}>{CANALES[c]}</button>)}</div></fieldset>}
        {canal === 'aqui' && <p class="lugar">Te lo llevamos a <b>{PUNTO[punto]}</b>.</p>}
        {canal === 'llevar' && s.direccion && <p class="lugar">Lo recoges en <b>{s.direccion}</b>.</p>}
        <label class="campo"><span>Tu nombre</span><input required autocomplete="given-name" maxLength={40} value={d.nombre} onInput={(e) => setD({ ...d, nombre: e.currentTarget.value })} /></label>
        {canal !== 'aqui' && <label class="campo"><span>Tu celular</span><input required type="tel" inputMode="tel" autocomplete="tel-national" maxLength={16} pattern="[ 0-9+]{10,16}" value={d.celular} onInput={(e) => setD({ ...d, celular: e.currentTarget.value })} /></label>}
        {canal === 'domicilio' && <label class="campo"><span>Dirección, torre y apto, barrio</span><input required minLength={8} autocomplete="street-address" maxLength={160} value={d.direccion} onInput={(e) => setD({ ...d, direccion: e.currentTarget.value })} /></label>}
        <fieldset><legend>¿Cómo pagas?</legend><div class="ops">{([['efectivo', 'Efectivo'], ['transferencia', canal === 'aqui' ? 'Transferencia en caja' : 'Transferencia al recibir'], ...(s.llave ? [['llave', 'Llave Bre-B ahora']] : [])] as [typeof pago, string][]).map(([v, t]) => <button type="button" key={v} aria-pressed={pago === v} onClick={() => setPago(v)}>{t}</button>)}</div></fieldset>
        {pago === 'efectivo' && canal === 'domicilio' && <fieldset><legend>¿Con cuánto pagas? Te llevamos las vueltas</legend><div class="ops">{billetes.map((b) => <button type="button" key={b} aria-pressed={billete === b} onClick={() => setBillete(billete === b ? 0 : b)}>{plata(b)}</button>)}</div></fieldset>}
        {pago === 'llave' && <p class="lugar">Cuando lo aceptemos te mostramos la llave y el valor exacto.</p>}
        <dl><div><dt>Tu pedido</dt><dd>{plata(sub)}</dd></div>{canal === 'domicilio' && <div><dt>Domicilio</dt><dd>{dom ? plata(dom) : 'Te lo confirmamos'}</dd></div>}<div class="tot"><dt>Total</dt><dd>{plata(total)}{canal === 'domicilio' && !dom ? ' más domicilio' : ''}</dd></div></dl>
        <p class="legal">Usamos tus datos solo para preparar, entregar y recordar tus pedidos de Prenzao. Puedes pedir que los borremos por WhatsApp.</p>
      </section>
      <footer class="barra"><p role="alert">{err}</p><Boton class="g" disabled={va || !s.abierto || !lineas.length} onClick={() => void enviar()}><b>{!s.abierto ? (s.porque === 'horario' ? `Abrimos a las ${h12(s.abre)}` : 'Cerrado por ahora') : va ? 'Enviando' : 'Pedir'}</b>{s.abierto && <i class="precio">{plata(total)}</i>}</Boton></footer>
    </main>
  );
}

const DICE: Record<string, [string, string]> = {
  nuevo: ['Lo estamos viendo', 'En un momento te decimos cuánto se demora.'], preparando: ['En la plancha', ''], listo: ['¡Ya está!', ''], enviado: ['Va en camino', 'Ten listo el celular por si te llaman.'], entregado: ['¡Buen provecho!', 'Gracias por pedir en Prenzao.'], cancelado: ['No pudimos hacerlo', ''],
};
function Seguir({ id, m, otra }: { id: string; m: Menu | null; otra: () => void }) {
  const { s, no } = useSeguir(id);
  const [copio, setCopio] = useState('');
  const [, tic] = useState(0);
  const antes = useRef('');
  useEffect(() => { const t = setInterval(() => tic((x) => x + 1), 15000); return () => clearInterval(t); }, []);
  useEffect(() => { if (s && antes.current && antes.current !== s.estado) vibra(s.estado === 'listo' ? [80, 60, 80, 60, 160] : 40); if (s) { antes.current = s.estado; document.title = `${DICE[s.estado][0]} · Prenzao`; } }, [s?.estado]);
  if (no) return <main class="portada"><Logo alto={150} /><h1>Ese pedido ya no está</h1><Boton class="claro" onClick={otra}>Ver la carta</Boton></main>;
  if (!s) return <main class="portada"><LogoVivo /></main>;
  const sede = m?.sedes.find((x) => x.id === s.sede);
  const pasos = ['nuevo', 'preparando', 'listo', ...(s.canal === 'domicilio' ? ['enviado'] : []), 'entregado'], i = pasos.indexOf(s.estado);
  const quedan = s.min ? Math.ceil((s.at + s.min * 60000 - Date.now()) / 60000) : 0;
  const copiar = async (k: string, v: string) => { try { await navigator.clipboard.writeText(v); setCopio(k); vibra(10); } catch { setCopio(''); } };
  const cuerpo = s.estado === 'preparando' ? (quedan > 1 ? `Sale en unos ${quedan} minutos.` : 'Ya casi sale.') : s.estado === 'listo' ? (s.canal === 'domicilio' ? 'Ya sale para tu casa.' : s.punto && s.punto !== 4 ? `Te lo llevamos a ${PUNTO[s.punto]}.` : 'Recógelo en la caja con tu número.') : s.estado === 'cancelado' ? `${s.motivo ?? 'Hoy no alcanzamos'}. No se te cobró nada.` : DICE[s.estado][1];
  return (
    <main class={`seguir e-${s.estado}`}>
      <div class="num" key={s.estado}><Pan /><div class="cifra"><Palabra>{`W${s.numero}`}</Palabra></div><Pan aba /></div>
      <h1 aria-live="polite">{DICE[s.estado][0]}</h1><p class="dice">{cuerpo}</p>
      {s.estado !== 'cancelado' && <ol class="pasos" aria-label="Avance">{pasos.map((p, k) => <li key={p} class={k <= i ? 'ya' : ''} />)}</ol>}
      {s.pago === 'llave' && !s.pagado && s.estado !== 'cancelado' && sede?.llave && (s.estado === 'nuevo' ? null : <div class="llave"><h2>Paga con tu llave</h2>
        <button type="button" onClick={() => void copiar('l', sede.llave!.valor)}><small>Llave{sede.llave.nombre ? `, a nombre de ${sede.llave.nombre}` : ''}</small><b>{sede.llave.valor}</b><em>{copio === 'l' ? 'Copiada' : 'Copiar'}</em></button>
        <button type="button" onClick={() => void copiar('v', String(s.total))}><small>Valor exacto</small><b>{plata(s.total)}</b><em>{copio === 'v' ? 'Copiado' : 'Copiar'}</em></button><p>Apenas veamos tu pago en la cuenta, aquí sale como pagado.</p></div>)}
      <section class="res">{s.items.map((x, k) => <p key={k}><span><b>{x.qty}</b> {x.nombre}{x.detalle && <small>{x.detalle}</small>}</span><b>{plata(x.valor)}</b></p>)}
        {s.canal === 'domicilio' && <p><span>Domicilio</span><b>{s.domicilio === null ? 'Por confirmar' : plata(s.domicilio)}</b></p>}<p class="tot"><span>{s.pagado ? 'Pagado' : 'Total'}</span><b>{plata(s.total)}</b></p></section>
      <div class="pies">{sede?.whatsapp && <a class="btn verde" href={wa(sede.whatsapp, `Hola, es por mi pedido W${s.numero} de la página.`)}><span>Escribirnos</span></a>}<Boton class="claro" onClick={otra}>Pedir algo más</Boton></div>
    </main>
  );
}
render(<App />, document.getElementById('raiz')!);
