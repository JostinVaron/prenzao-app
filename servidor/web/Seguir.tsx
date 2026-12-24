// El pedido en vivo: qué está pasando ahora, dicho y dibujado. Y su recibo.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Seguimiento } from '../src/tipos';
import { hacer, plata, PUNTO, useSeguir, type Menu, type Sede } from './datos';
import { desfase, Pagar, useTic } from './Pago';
import { ultimo } from './Barra';
import { Boton, Foto, ingDe, Logo, Muerde, vibra } from './piezas';
import { tel, wa, type Ir } from './Sitio';

const DICE: Record<string, [string, string]> = { nuevo: ['Pago recibido', 'Ya entra a la cocina.'], preparando: ['En la plancha', ''], listo: ['¡Ya está listo!', ''], enviado: ['Va en camino', 'Ten el celular cerca por si te llaman.'], entregado: ['¡Buen provecho!', 'Gracias por pedir en Prenzao.'], cancelado: ['No pudimos hacerlo', ''], vencido: ['Se venció el tiempo', 'No alcanzamos a ver tu pago.'], porpagar: ['Falta tu pago', ''] };
const PASO: Record<string, string> = { nuevo: 'Pagado', preparando: 'En la plancha', listo: 'Listo', enviado: 'En camino', entregado: 'Entregado' };
const cuando = (t: number, o: Intl.DateTimeFormatOptions) => new Date(t).toLocaleString('es-CO', { timeZone: 'America/Bogota', ...o }).replace(/\s*([ap])\.\s?m\.?/, ' $1m');
const hora = (t: number) => cuando(t, { hour: 'numeric', minute: '2-digit' });

export function Seguir({ id, m, ir, repetir }: { id: string; m: Menu; ir: Ir; repetir: (x: NonNullable<ReturnType<typeof ultimo>>) => void }) {
  const { s, no, poner } = useSeguir(id);
  const antes = useRef('');
  const [fiesta, setFiesta] = useState(false);
  useTic(5000);
  useEffect(() => { const tx = new URLSearchParams(location.search).get('id'); if (tx) void fetch(`/api/pago/${id}?tx=${encodeURIComponent(tx)}`).catch(() => {}); }, []);
  useEffect(() => {
    if (!s) return;
    if (antes.current && antes.current !== s.estado) { vibra(s.estado === 'listo' ? [80, 60, 80, 60, 160] : [40, 40, 90]); if (['porpagar', 'vencido'].includes(antes.current) && s.pagado) { setFiesta(true); setTimeout(() => setFiesta(false), 2600); scrollTo(0, 0); } }
    antes.current = s.estado; document.title = `${DICE[s.estado][0]} | Prenzao`;
  }, [s?.estado]);
  if (no) return <main class="texto vacio"><h1>Ese pedido ya no está</h1><Boton c="g" onClick={() => ir('/carta')}>Ver la carta</Boton></main>;
  if (!s) return <main class="texto vacio"><p>Buscando tu pedido</p></main>;
  const sede = m.sedes.find((x) => x.id === s.sede), plato = s.items.map((x) => m.platos.find((p) => p.nombre === x.nombre)).find(Boolean), u = ultimo(), mio = u?.id === id && u.l.length ? u : null;
  if (s.estado === 'porpagar') return <Pagar s={s} sede={sede} foto={plato?.foto} poner={poner} cambiar={mio ? () => void hacer(id, 'suelta', {}).then(() => repetir(mio)).catch(() => {}) : undefined} />;
  if (s.estado === 'vencido') return <Vencido s={s} sede={sede} poner={poner} otra={() => (mio ? repetir(mio) : ir('/carta'))} />;
  const pasos = ['nuevo', 'preparando', 'listo', ...(s.canal === 'domicilio' ? ['enviado'] : []), 'entregado'], i = pasos.indexOf(s.estado);
  const ya = Date.now() + desfase(s), quedan = s.min && s.desde ? Math.ceil(s.min - (ya - s.desde) / 60000) : 0;
  const cuerpo = s.estado === 'preparando' ? (quedan > 1 ? `Sale en unos ${quedan} minutos.` : 'Ya casi sale.') : s.estado === 'listo' ? (s.canal === 'domicilio' ? 'Ya sale para tu casa.' : s.punto && s.punto !== 4 ? `Te lo llevamos a la ${PUNTO[s.punto].toLowerCase()}.` : 'Recógelo en la caja con tu número.') : s.estado === 'cancelado' ? `${s.motivo ?? 'Hoy no alcanzamos'}.` : s.estado === 'nuevo' && s.para && s.para > ya ? `Lo preparamos cuando abramos, ${cuando(s.para, { dateStyle: 'short' }) === cuando(ya, { dateStyle: 'short' }) ? 'hoy' : `el ${cuando(s.para, { weekday: 'long' })}`} a las ${hora(s.para)}.` : DICE[s.estado][1];
  const av = s.estado === 'preparando' && s.min && s.desde ? Math.min(.96, Math.max(.05, (ya - s.desde) / (s.min * 60000))) : null;
  return (
    <main class={`seguir e-${s.estado}`}>
      {fiesta && <div class="fiesta" role="status"><Muerde on><b>{plata(s.total)}</b></Muerde><h1>¡Pago recibido!</h1></div>}
      <div class="seg-a"><p class="seg-n">Pedido <b>W{s.numero}</b></p><h1 aria-live="polite">{s.estado === 'nuevo' && !s.pagado ? 'Pedido recibido' : DICE[s.estado][0]}</h1><p>{cuerpo}</p>{av !== null && <div class="tiempo" role="progressbar" aria-valuenow={Math.round(av * 100)}><i style={{ transform: `scaleX(${av})` }} /></div>}
        <div class="seg-p">{plato && (s.estado === 'preparando' ? <Muerde on><Foto id={plato.foto} pronto /></Muerde> : <Foto id={plato.foto} pronto />)}</div></div>
      <div class="seg-b">
        {s.devol && <Devuelve s={s} poner={poner} />}
        {s.estado !== 'cancelado' && <ol class="avance">{pasos.map((p, k) => <li key={p} class={k < i ? 'ya' : k === i ? 'ya aqui' : ''} aria-current={k === i ? 'step' : undefined}>{PASO[p]}</li>)}</ol>}
        <dl>{s.items.map((x, k) => <div key={k}><dt>{x.qty} {x.nombre}{x.detalle && <small>{x.detalle}</small>}</dt><dd>{plata(x.valor)}</dd></div>)}{s.canal === 'domicilio' && <div><dt>Domicilio</dt><dd>{s.domicilio ? plata(s.domicilio) : 'Sin costo'}</dd></div>}{!!s.ajuste && <div><dt>Descuento por pagar con llave</dt><dd>−{plata(s.ajuste)}</dd></div>}<div class="tot"><dt>{s.pagado ? 'Pagado' : 'Total'}</dt><dd>{plata(s.total)}</dd></div></dl>
        {s.estado === 'entregado' && mio && <Boton c="g ancho" onClick={() => repetir(mio)}>Pedir lo mismo</Boton>}
        <p class="fila">{s.pagado && <Boton c="claro" onClick={() => ir(`/recibo/${id}`)}>Ver mi recibo</Boton>}{sede?.whatsapp && <a class="btn claro" href={wa(sede.whatsapp, `Hola, es por mi pedido W${s.numero} de la página.`)}>Escribirnos</a>}<Boton c="claro" onClick={() => ir('/carta')}>Pedir algo más</Boton></p>
      </div>
    </main>
  );
}
function Vencido({ s, sede, poner, otra }: { s: Seguimiento; sede?: Sede; poner: (x: Seguimiento) => void; otra: () => void }) {
  const [va, setVa] = useState(false);
  return (
    <main class="pago"><section class="pago-t gris-t"><p class="seg-n">Pedido <b>W{s.numero}</b></p><h1>Se venció el tiempo para pagar</h1><p>No hemos cocinado nada y no te cobramos.</p></section>
      <section class="pago-c"><Boton c="g ancho" onClick={otra}>Pedir otra vez</Boton>
        <h2>¿Ya habías enviado la plata?</h2><p>Avísanos. Si llegó, tu pedido entra de una vez a la cocina.</p><Boton c="claro g ancho" disabled={va} onClick={() => { setVa(true); void hacer(s.id, 'avise', {}).then(poner).catch(() => setVa(false)); }}>Sí, ya pagué {plata(s.total)}</Boton>
        {sede?.whatsapp && <p class="centro"><a href={`tel:+57${sede.whatsapp.replace(/\D/g, '').slice(-10)}`}>Llamar al {tel(sede.whatsapp)}</a></p>}</section></main>
  );
}
function Devuelve({ s, poner }: { s: Seguimiento; poner: (x: Seguimiento) => void }) {
  const [ll, setLl] = useState(''), [va, setVa] = useState(false), d = s.devol!;
  if (d.estado === 'hecha') return <div class="caja"><h2>Te devolvimos {plata(d.monto)}</h2><p>{d.medio === 'efectivo' ? 'En efectivo' : 'Por transferencia'}{d.at ? `, a las ${hora(d.at)}` : ''}.</p></div>;
  return <div class="caja"><h2>Te devolvemos {plata(d.monto)} hoy mismo</h2>{d.llave ? <p>Te lo enviamos a la llave <b>{d.llave}</b>. Aquí te avisamos cuando salga.</p>
    : <form onSubmit={(e) => { e.preventDefault(); setVa(true); void hacer(s.id, 'devolver', { llave: ll }).then(poner).catch(() => setVa(false)); }}><label class="campo"><span>¿A qué llave Bre-B te la enviamos?</span><input maxLength={60} minLength={5} required autocapitalize="none" value={ll} onInput={(e) => setLl(e.currentTarget.value)} /></label><Boton c="g ancho" type="submit" disabled={va}>Enviar mi llave</Boton></form>}</div>;
}

export function Recibo({ id, m, ir }: { id: string; m: Menu; ir: Ir }) {
  const { s, no } = useSeguir(id);
  if (no) return <main class="texto vacio"><h1>Ese recibo no está</h1><Boton c="g" onClick={() => ir('/')}>Ir al inicio</Boton></main>;
  if (!s) return <main class="texto vacio"><p>Buscando tu recibo</p></main>;
  const sede = m.sedes.find((x) => x.id === s.sede), t = s.pagadoAt ?? s.at;
  const compartir = async () => { const x = { title: `Recibo Prenzao W${s.numero}`, url: location.href }; try { if (navigator.share) await navigator.share(x); else { await navigator.clipboard.writeText(location.href); alert('Enlace copiado'); } } catch { /* no quiso compartir */ } };
  return (
    <main class="rec-m"><article class="recibo"><Logo /><h1>Recibo de tu pedido</h1>
      <p>Prenzao {sede?.nombre}<br />{sede?.direccion}{sede?.whatsapp && <><br />{tel(sede.whatsapp)}</>}</p>
      <dl><div><dt>Pedido</dt><dd>W{s.numero}</dd></div><div><dt>Fecha</dt><dd>{cuando(t, { day: 'numeric', month: 'long', year: 'numeric' })}<br />{hora(t)}</dd></div></dl>
      <dl>{s.items.map((x, k) => <div key={k}><dt>{x.qty} {x.nombre}{x.detalle && <small>{x.detalle}</small>}</dt><dd>{plata(x.valor)}</dd></div>)}{s.canal === 'domicilio' && <div><dt>Domicilio</dt><dd>{s.domicilio ? plata(s.domicilio) : 'Sin costo'}</dd></div>}{!!s.ajuste && <div><dt>Descuento por pagar con llave</dt><dd>−{plata(s.ajuste)}</dd></div>}<div class="tot"><dt>{s.devol?.estado === 'hecha' ? 'Pagado y devuelto' : 'Pagado'}</dt><dd>{plata(s.total)}</dd></div></dl>
      <dl><div><dt>Forma de pago</dt><dd>{s.pago === 'pasarela' ? 'Pago en línea' : 'Llave Bre-B'}</dd></div><div><dt>Comprobante</dt><dd>{id.slice(0, 8).toUpperCase()}</dd></div></dl>
      <p class="gris">Es un recibo de tu compra. No es una factura electrónica de venta.</p></article>
      <p class="fila no-imp"><Boton c="g" onClick={() => print()}>Guardar o imprimir</Boton><Boton c="g claro" onClick={() => void compartir()}>Compartir</Boton></p><p class="no-imp"><a href={`/seguir/${id}`} onClick={(e) => { e.preventDefault(); ir(`/seguir/${id}`); }}>Volver a mi pedido</a></p></main>
  );
}
export { ingDe };
