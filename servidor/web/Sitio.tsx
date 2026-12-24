// Las páginas del sitio que no son el pedido: inicio, sedes, ayuda y textos legales.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { COMBO, EXTRAS, h12, plata, radicar, type Menu, type Sede } from './datos';
import { GRATIS_MIN } from '../../src/nucleo/cerca';
import { Cinta } from './Barra';
import { Portada } from './Portada';
import { Boton, Foto, ingDe, Letras, Logo, Muerde } from './piezas';

export const wa = (n = '', t = '') => `https://wa.me/57${n.replace(/\D/g, '').slice(-10)}${t ? `?text=${encodeURIComponent(t)}` : ''}`;
export const tel = (n = '') => n.replace(/\D/g, '').slice(-10).replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
export const estadoSede = (s: Sede) => (!s.abierto ? 'No recibe pedidos por ahora' : s.para ? `Abre a las ${h12(s.abre)}` : `Abierto hasta las ${h12(s.cierra)}`);
const mapa = (s: Sede) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.direccion}, ${s.id === 'trailer' ? 'Ciudad Bolívar, ' : ''}Bogotá`)}`;
export type Ir = (r: string) => void;
export const A = ({ a, ir, children, c }: { a: string; ir: Ir; children: ComponentChildren; c?: string }) => <a href={a} class={c} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); ir(a); }}>{children}</a>;

/** Se mueve solo cuando se ve, y se queda quieto para quien pidió menos movimiento. */
function useVuelta(n: number, ms: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [ve, setVe] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setVe(e.isIntersecting), { threshold: .3 }); if (ref.current) o.observe(ref.current); return () => o.disconnect(); }, []);
  useEffect(() => { if (!ve || n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t = setTimeout(() => setI((i + 1) % n), ms); return () => clearTimeout(t); }, [ve, i, n]);
  return { ref, i, setI, ve };
}
/** El sándwich de letra: caen los ingredientes, los panes se cierran y sale el plato de verdad. */
function SeArma({ m }: { m: Menu }) {
  const l = m.platos.filter((p) => p.cat === 'prenzados' && ingDe(p).length > 1);
  const { ref, i, ve } = useVuelta(l.length, 5600);
  const p = l[i];
  return <div class="se-arma" ref={ref}>{p && <div class={`acto ${ve ? 'va-a' : ''}`} key={i}><Letras l={ingDe(p)} /><div class="acto-f"><Foto id={p.foto} pronto alt={p.nombre} /></div><b>{p.nombre}</b></div>}</div>;
}
const COLOR: Record<string, string> = { prenzados: 'n', hamburguesas: 'd', hotdogs: 'e', salchipapas: 'v', patacones: 'n', mazorcadas: 'd', mazorcada: 'd', bebidas: 'e' };

export function Inicio({ m, ir, pedir, abrir, sede }: { m: Menu; ir: Ir; pedir: (canal: 'domicilio' | 'llevar') => void; abrir: (p: PlatoWeb) => void; sede: Sede }) {
  const cats = m.cats.filter((c) => c.id !== EXTRAS && m.platos.some((p) => p.cat === c.id));
  const cara: Record<string, string> = { prenzados: 'prenzado-de-la-casa', hamburguesas: 'hamburguesa-criolla', hotdogs: 'hotdog-sencillo', salchipapas: 'salchipapa-de-la-casa', patacones: 'patacon-mixto' };
  const riel = m.platos.filter((p) => p.cat === 'prenzados' && p.precio[sede.id] > 0);
  const combo = m.platos.find((p) => p.id === COMBO), listos = m.platos.find((p) => p.cat === 'prenzados' && ingDe(p).length > 1);
  return (
    <main>
      <Portada m={m} sede={sede} abrir={abrir} pedir={pedir} />
      <Cinta l={m.modo === 'ensayo' ? ['Muy pronto'] : !sede.abierto ? [] : sede.para ? [`Abrimos a las ${h12(sede.abre)}`] : [`Abierto hasta las ${h12(sede.cierra)}`]} />
      <section class="ancho"><h2>¿De qué te antojas?</h2><div class="cats-i">{cats.map((c, k) => <A key={c.id} a={`/carta#${c.id}`} ir={ir} c={`f-${COLOR[c.id] ?? 'ndev'[k % 4]}`}><span><Foto id={cara[c.id] ?? m.platos.find((p) => p.cat === c.id)?.foto} pronto /></span>{c.nombre}</A>)}</div></section>
      <section class="ancho"><div class="tit"><h2>Los prenzaos</h2><A a="/carta" ir={ir}>Ver toda la carta</A></div><div class="riel">{riel.map((p) => <Tarjeta key={p.id} p={p} precio={p.precio[sede.id]} abrir={() => abrir(p)} />)}</div></section>
      {listos && <section class="bloque arma-b"><SeArma m={m} /><div><h2>Tú dices qué lleva, nosotros lo prenzamos</h2><p>Toca lo que no quieras y se va. Así mismo le llega a la cocina.</p><Boton c="g claro" onClick={() => abrir(listos)}>Armar un {listos.corto}</Boton></div></section>}
      {combo && combo.precio[sede.id] > 0 && <section class="bloque combo"><div><h2>En combo sabe mejor</h2><p>Súmale papas y gaseosa a cualquier plato por <b>{plata(combo.precio[sede.id])}</b> más.</p><Boton c="g" onClick={() => ir('/carta')}>Elegir mi plato</Boton></div><Foto id={COMBO} alt="Papas y gaseosa" /></section>}
      <section class="bloque segura"><div><h2>Paga como te quede más fácil</h2><p>Por Bre-B desde la app de tu banco, y tu pago se confirma solo. O en efectivo, al recoger, en la caja o cuando te llegue.</p></div><ul><li><b>Pagas lo mismo que en la carta</b><span>Pedir por la página no tiene ningún recargo.</span></li><li><b>No pedimos claves</b><span>Ni códigos, ni tarjetas, ni pantallazos.</span></li><li><b>Tu plata está cuidada</b><span>Si no podemos hacer tu pedido, te la devolvemos el mismo día.</span></li></ul></section>
      <Como m={m} ir={ir} />
      <Sedes m={m} />
      <section class="ancho estr"><h2>Preguntas frecuentes</h2><Preguntas m={m} /><p><A a="/ayuda" ir={ir}>Más ayuda, peticiones y quejas</A></p></section>
    </main>
  );
}
export function Tarjeta({ p, precio, abrir, lleva = 0, ag, dice }: { dice?: boolean; p: PlatoWeb; precio: number; abrir: () => void; lleva?: number; ag?: boolean }) {
  return <button type="button" class={`tarj c-${p.cat} ${ag ? 'ag' : ''}`} disabled={ag} onClick={abrir} aria-label={`${p.nombre}, ${ag ? 'agotado por hoy' : plata(precio)}`}><span class="tarj-f"><Foto id={p.foto} /></span><b>{p.corto}</b>{dice && p.ing && <small>{p.ing.filter((x) => !/^pan\b/i.test(x)).join(', ')}</small>}<span class="tarj-p"><em>{ag ? 'Agotado hoy' : plata(precio)}</em>{!ag && <i class={lleva ? 'n' : ''}>{lleva || '+'}</i>}</span></button>;
}
const PASOS: [string, string][] = [['Escanea o entra', 'Con el QR de tu mesa o en prenzao.com. Sin descargar nada ni crear cuenta.'], ['Ármalo a tu gusto', 'Quita, agrega y mira cuánto vale antes de pedir.'], ['Paga y síguelo', 'Por Bre-B o en efectivo. Ves en vivo cuándo sale de la plancha.']];
/** Tres escenas que corren solas. Tocar un paso lleva a su escena. */
export function Como({ m, ir }: { m: Menu; ir: Ir }) {
  const p = m.platos.find((x) => x.cat === 'prenzados' && ingDe(x).length > 3) ?? m.platos[0], ing = ingDe(p), fuera = ing.find((x) => /tomate|cebolla|lechuga/i.test(x)) ?? ing[0];
  const { ref, i, setI, ve } = useVuelta(3, 4800);
  return (
    <section class="ancho como" id="como"><div class="esc" ref={ref} aria-hidden="true"><div class="cel" key={i}>{ve && (
      i === 0 ? <div class="es es-1"><Logo /><div class="qr"><img src="/sitio/qr.svg" alt="" /><u /></div><b>Pide aquí</b></div>
      : i === 1 ? <div class="es es-2"><Foto id={p.foto} pronto />{ing.length > 0 && <Letras l={ing.slice(0, 5).concat(ing.slice(0, 5).includes(fuera) ? [] : [fuera])} sin={[fuera]} />}<span class="btn">Prénzalo</span><em class="dedo" /></div>
      : <div class="es es-3"><b>En la plancha</b><Muerde on><Foto id={p.foto} pronto /></Muerde><ol><li /><li /><li /></ol><b class="ya-l">¡Ya está listo!</b></div>)}</div></div>
      <div><h2>Así se pide</h2><ol class="pasos-c">{PASOS.map(([t, d], k) => <li key={t} class={k === i ? 'va-p' : ''}><button type="button" onClick={() => setI(k)}><b>{t}</b><span>{d}</span><i key={`${i}${ve}`} /></button></li>)}</ol><A a="/carta" ir={ir} c="btn g">Empezar mi pedido</A></div></section>
  );
}
export const Sedes = ({ m }: { m: Menu }) => (
  <section class="bloque sedes-b" id="sedes"><div><h2>Dónde estamos</h2><div class="sedes">{m.sedes.map((s) => <article key={s.id}><h3>Prenzao {s.nombre}</h3><p class={`est ${s.abierto && !s.para ? 'si' : ''}`}>{estadoSede(s)}</p><p>{s.direccion}<br />{s.abre && `De ${h12(s.abre)} a ${h12(s.cierra)}`}</p><p class="fila"><a class="btn" href={mapa(s)} target="_blank" rel="noopener">Cómo llegar</a>{s.whatsapp && <a class="btn claro" href={wa(s.whatsapp)} target="_blank" rel="noopener">WhatsApp {tel(s.whatsapp)}</a>}</p></article>)}</div></div></section>
);
function Preguntas({ m }: { m: Menu }) {
  const cobran = m.sedes.filter((s) => s.domicilio > 0), zona = (s: Sede) => `${s.nombre}: ${(s.gratisMin ?? GRATIS_MIN) ? `sin costo hasta ${s.gratisMin ?? GRATIS_MIN} minutos a pie; más lejos, ` : ''}${plata(s.domicilio)}`;
  const ef = m.sedes.some((s) => s.pagos?.entrega !== false || s.pagos?.recoger !== false);
  const l: [string, string][] = [
    ['¿Cómo puedo pagar?', `Por Bre-B, desde la app de tu banco${m.pasarela ? ', en línea con PSE, Nequi o tarjeta' : ''}${ef ? ', o en efectivo: al recoger, en la caja del local o cuando te llegue' : ''}.${m.pasarela ? '' : ' Muy pronto, también con PSE y tarjeta.'}`],
    ['¿Me cobran más por pedir en la página?', 'No. Los precios son los mismos de la carta y no hay recargo de servicio.'],
    ['Si como en el local, ¿cuándo pago?', 'Al pedir. Pagas por Bre-B desde tu mesa o en efectivo en la caja, y apenas pagas lo prenzamos.'],
    ['¿Es seguro pagar por Bre-B?', 'Sí. Envías desde la app de tu banco, y antes de confirmar ves el nombre de quien recibe. Nunca te pedimos claves, códigos ni datos de tu tarjeta.'],
    ['¿Y si no pueden hacer mi pedido?', 'Si ya pagaste, te devolvemos toda la plata el mismo día, por transferencia o en efectivo.'],
    ['¿Cuánto vale el domicilio?', cobran.length ? `${m.sedes.map((s) => (s.domicilio ? zona(s) : `${s.nombre}: sin costo`)).join('. ')}. Ves el valor antes de pagar.` : 'El envío no tiene costo.'],
    ['¿Hasta dónde llevan?', 'Depende de la sede. Al pedir, la página mide qué tan lejos estás y te dice si alcanzamos a llegar.'],
    ['¿Puedo cambiar o cancelar mi pedido?', 'Sí, mientras no hayamos empezado a prepararlo. Llámanos o escríbenos con el número de tu pedido.'],
    ['¿Tengo que crear una cuenta?', 'No. Solo te pedimos tu nombre, y tu celular si es para llevar o a domicilio.'],
    ['Tengo una alergia, ¿qué hago?', 'Escríbenos antes de pedir. En la cocina se manejan gluten, lácteos, huevo y otros alimentos, y puede haber trazas.'],
  ];
  return <div class="preg">{l.map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}</div>;
}
export function Ayuda({ m, ir }: { m: Menu; ir: Ir }) {
  const [d, setD] = useState({ nombre: '', contacto: '', tipo: 'Queja', texto: '', sede: 'tunal' });
  const [r, setR] = useState<{ radicado: string; at: number } | null>(null);
  const [e, setE] = useState('');
  const poner = (k: keyof typeof d) => (x: { currentTarget: { value: string } }) => setD({ ...d, [k]: x.currentTarget.value });
  return (
    <main class="texto"><h1>Ayuda</h1><Preguntas m={m} />
      <h2 id="pqr">Peticiones, quejas y reclamos</h2>
      {r ? <div class="caja"><p><b>La recibimos. Tu número es {r.radicado}.</b></p><p>{new Date(r.at).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long', timeStyle: 'short' }).replace(/\.$/, '')}. Te respondemos en máximo 15 días hábiles. Guarda este número.</p></div>
        : <form onSubmit={async (x) => { x.preventDefault(); setE(''); try { setR(await radicar(d)); } catch (y) { setE((y as Error).message); } }}>
          <p>Cuéntanos qué pasó. Al enviarla recibes un número con fecha y hora.</p>
          <label class="campo"><span>Tipo</span><select value={d.tipo} onChange={poner('tipo')}>{['Petición', 'Queja', 'Reclamo', 'Sugerencia', 'Mis datos personales'].map((t) => <option key={t}>{t}</option>)}</select></label>
          <label class="campo"><span>Sede</span><select value={d.sede} onChange={poner('sede')}>{m.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
          <label class="campo"><span>Tu nombre</span><input required maxLength={60} value={d.nombre} onInput={poner('nombre')} /></label>
          <label class="campo"><span>Tu celular o correo, para responderte</span><input required minLength={7} maxLength={80} value={d.contacto} onInput={poner('contacto')} /></label>
          <label class="campo"><span>¿Qué pasó?</span><textarea required minLength={10} maxLength={1500} rows={5} value={d.texto} onInput={poner('texto')} /></label>
          {e && <p role="alert">{e}</p>}<Boton c="g" type="submit">Enviar</Boton></form>}
      <p>También puedes acudir a la <a href="https://www.sic.gov.co" target="_blank" rel="noopener">Superintendencia de Industria y Comercio</a>, la autoridad que protege a los consumidores.</p>
      <p><A a="/carta" ir={ir}>Volver a la carta</A></p></main>
  );
}
export const Terminos = () => (
  <main class="texto"><h1>Términos del servicio</h1><p>Aplican a los pedidos que haces en prenzao.com. Última actualización: 24 de diciembre de 2026.</p>
    <h2>Tu pedido</h2><p>Si pagas por Bre-B o en la caja, lo preparamos apenas recibimos el pago; si no lo pagas a tiempo se vence y no te cobramos nada. Si pagas en efectivo al recoger o al recibir, queda en firme cuando la sede lo confirma. Si no podemos prepararlo, te decimos por qué y te devolvemos todo el mismo día.</p>
    <h2>Precios</h2><p>Están en pesos colombianos. Son los mismos de la carta del local: pedir por la página no tiene recargo. Ves el total antes de pagar, con el domicilio si aplica. Al pagar por Bre-B, el valor puede bajar unos pesos para reconocer tu pago; nunca sube.</p>
    <h2>Imágenes</h2><p>Son de referencia. El plato puede variar en su presentación.</p>
    <h2>Cambios, cancelaciones y retracto</h2><p>Puedes cambiar o cancelar mientras no hayamos empezado a prepararlo. Por ser alimentos preparados al momento, después de eso no aplica el derecho de retracto. Si algo llegó mal, incompleto o en mal estado, escríbenos y lo solucionamos.</p>
    <h2>Pagos</h2><p>Cuando pagas por Bre-B, el pago se hace en la aplicación de tu banco. Prenzao no recibe ni guarda claves ni datos de tarjetas. Las devoluciones se hacen el mismo día, por transferencia o en efectivo.</p>
    <h2>Reclamos</h2><p>Los recibimos en la página de Ayuda, con número y fecha. También puedes acudir a la <a href="https://www.sic.gov.co" target="_blank" rel="noopener">Superintendencia de Industria y Comercio</a>.</p></main>
);
export const Privacidad = ({ m }: { m: Menu }) => (
  <main class="texto"><h1>Tratamiento de datos personales</h1><p>Cómo usamos tu información, según la Ley 1581 de 2012. Última actualización: 24 de diciembre de 2026.</p>
    <h2>Qué datos pedimos</h2><p>Tu nombre. Si es para llevar o a domicilio, tu celular. Si es a domicilio, tu dirección y, solo si tocas «Usar mi ubicación», el punto donde estás, para saber qué tan lejos quedas. Y lo que pediste.</p>
    <h2>Para qué</h2><p>Para preparar, entregar y cobrar tu pedido, reconocer tu pago con el nombre que muestra el banco, avisarte cómo va, atender reclamos y reconocerte cuando vuelvas a pedir. No los vendemos ni los usamos para publicidad de terceros.</p>
    <h2>Dónde quedan</h2><p>En los equipos de Prenzao y en un servidor contratado con Cloudflare, que puede estar fuera de Colombia. También quedan en tu propio navegador, para no pedírtelos otra vez. Si no pagas el pedido, borramos tus datos del servidor en pocas horas; si lo pagas, a los siete días.</p>
    <h2>Tus derechos</h2><p>Puedes conocer, corregir o pedir que borremos tus datos, y retirar tu autorización. Hazlo en la página de Ayuda, con el tipo «Mis datos personales», o por WhatsApp: {m.sedes.map((s) => `${s.nombre} ${tel(s.whatsapp)}`).join(', ')}.</p></main>
);
export const Pie = ({ m, ir }: { m: Menu; ir: Ir }) => (
  <footer class="pie"><div class="ancho"><Logo /><nav aria-label="Prenzao"><b>Prenzao</b><A a="/carta" ir={ir}>Carta</A><A a="/#sedes" ir={ir}>Sedes</A><A a="/#como" ir={ir}>Cómo pedir</A></nav><nav aria-label="Ayuda"><b>Ayuda</b><A a="/ayuda" ir={ir}>Preguntas frecuentes</A><A a="/ayuda#pqr" ir={ir}>Peticiones y quejas</A><a href="https://www.sic.gov.co" target="_blank" rel="noopener">Superintendencia de Industria y Comercio</a></nav><nav aria-label="Legal"><b>Legal</b><A a="/terminos" ir={ir}>Términos</A><A a="/datos" ir={ir}>Datos personales</A></nav><nav aria-label="Contacto"><b>Contacto</b>{m.sedes.map((s) => <a key={s.id} href={wa(s.whatsapp)}>{s.nombre} {tel(s.whatsapp)}</a>)}</nav></div><p class="ancho">Prenzao, Bogotá. Imágenes de referencia.</p></footer>
);
