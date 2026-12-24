// Las páginas del sitio que no son el pedido: inicio, sedes, ayuda y textos legales.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { PlatoWeb } from '../src/tipos';
import { consultarPqr, frase, h12, plata, radicar, type Menu, type Sede } from './datos';
import { GRATIS_MIN } from '../../src/nucleo/cerca';
import { Cinta } from './Barra';
import { Corte, Arma, Combo, Pasos, Torre } from './Torre';
import { Portada } from './Portada';
import { Boton, Foto, Llena, Logo, Prensado } from './piezas';

export const wa = (n = '', t = '') => `https://wa.me/57${n.replace(/\D/g, '').slice(-10)}${t ? `?text=${encodeURIComponent(t)}` : ''}`;
export const tel = (n = '') =>
  n
    .replace(/\D/g, '')
    .slice(-10)
    .replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
export const estadoSede = (s: Sede) =>
  !s.abierto ? 'No recibe pedidos por ahora' : s.para ? `Abre a las ${h12(s.abre)}` : `Abierto hasta las ${h12(s.cierra)}`;
const mapa = (s: Sede) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.direccion}, ${s.id === 'trailer' ? 'Ciudad Bolívar, ' : ''}Bogotá`)}`;
export type Ir = (r: string) => void;
export const A = ({ a, ir, children, c, s }: { a: string; ir: Ir; children: ComponentChildren; c?: string; s?: Record<string, string | number> }) => (
  <a
    href={a}
    class={c}
    style={s}
    onClick={(e) => {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      ir(a);
    }}
  >
    {children}
  </a>
);

export function Inicio({
  m,
  ir,
  pedir,
  abrir,
  sede,
}: {
  m: Menu;
  ir: Ir;
  pedir: (canal: 'domicilio' | 'llevar') => void;
  abrir: (p: PlatoWeb, sin?: string[]) => void;
  sede: Sede;
}) {
  return (
    <main>
      <Portada m={m} sede={sede} abrir={abrir} pedir={pedir} />
      <Cinta
        l={
          m.modo === 'ensayo'
            ? ['Muy pronto']
            : !sede.abierto
              ? []
              : sede.para
                ? [`Abrimos a las ${h12(sede.abre)}`]
                : [`Abierto hasta las ${h12(sede.cierra)}`]
        }
      />
      <Corte m={m} sede={sede} abrir={abrir} />
      <Torre m={m} sede={sede} ir={ir} />
      <Arma m={m} sede={sede} abrir={abrir} />
      <Combo m={m} sede={sede} ir={ir} />
      <Pasos m={m} ir={ir} />
      <Sedes m={m} />
      <section class="ancho estr">
        <h2>Lo que siempre nos preguntan</h2>
        <Preguntas m={m} solo={5} />
        <p>
          <A a="/ayuda" ir={ir}>
            Ver todas y escribirnos
          </A>
        </p>
      </section>
    </main>
  );
}
export function Tarjeta({
  p,
  precio,
  abrir,
  lleva = 0,
  ag,
  dice,
}: {
  dice?: boolean;
  p: PlatoWeb;
  precio: number;
  abrir: () => void;
  lleva?: number;
  ag?: boolean;
}) {
  return (
    <button
      type="button"
      class={`tarj c-${p.cat} ${ag ? 'ag' : ''}`}
      disabled={ag}
      onClick={abrir}
      aria-label={`${p.nombre}, ${ag ? 'agotado por hoy' : plata(precio)}`}
    >
      <span class="tarj-f">
        <Foto id={p.foto} />
      </span>
      <b>{p.corto}</b>
      {p.frase ? <small>{p.frase}</small> : dice && p.ing && <small>{frase(p.ing.filter((x) => !/^pan\b/i.test(x)))}</small>}
      <span class="tarj-p">
        <em>{ag ? 'Agotado hoy' : plata(precio)}</em>
        {!ag && <i class={lleva ? 'n' : ''}>{lleva || '+'}</i>}
      </span>
    </button>
  );
}
/** Cada sede ocupa todo el ancho: el nombre es el aviso y el color dice si está abierta. */
export const Sedes = ({ m }: { m: Menu }) => (
  <section class="sedes" id="sedes">
    <h2 class="oculto">Dónde estamos</h2>
    {m.sedes.map((s) => {
      const ya = s.abierto && !s.para;
      return (
        <article key={s.id} class={ya ? 'ya' : ''}>
          <h3>
            <Llena t={s.nombre.toUpperCase()} max={30} />
          </h3>
          <div>
            <p class="est">{estadoSede(s)}</p>
            <p>{s.direccion}</p>
            {s.abre && (
              <p>
                De {h12(s.abre)} a {h12(s.cierra)}
              </p>
            )}
            <p class="fila">
              <a class="btn g" href={mapa(s)} target="_blank" rel="noopener">
                Cómo llegar
              </a>
              {s.whatsapp && (
                <a class="btn g claro" href={`tel:+57${s.whatsapp}`}>
                  Llamar
                </a>
              )}
            </p>
          </div>
        </article>
      );
    })}
  </section>
);
function Preguntas({ m, solo }: { m: Menu; solo?: number }) {
  const cobran = m.sedes.filter((s) => s.domicilio > 0),
    zona = (s: Sede) =>
      `${s.nombre}: ${(s.gratisMin ?? GRATIS_MIN) ? `sin costo hasta ${s.gratisMin ?? GRATIS_MIN} minutos a pie; más lejos, ` : ''}${plata(s.domicilio)}`;
  const ef = m.sedes.some((s) => s.pagos?.entrega !== false || s.pagos?.recoger !== false);
  const l: [string, string][] = [
    [
      '¿Cómo puedo pagar?',
      `Por Bre-B, desde la app de tu banco${m.pasarela ? ', en línea con PSE, Nequi o tarjeta' : ''}${ef ? ', o en efectivo: al recoger, en la caja del local o cuando te llegue' : ''}.${m.pasarela ? '' : ' Muy pronto, también con PSE y tarjeta.'}`,
    ],
    ['¿Me cobran más por pedir en la página?', 'No. Los precios son los mismos de la carta y no hay recargo de servicio.'],
    ['Si como en el local, ¿cuándo pago?', 'Al pedir. Pagas por Bre-B desde tu mesa o en efectivo en la caja, y apenas pagas lo prenzamos.'],
    [
      '¿Es seguro pagar por Bre-\u2060B?',
      'Sí. Envías desde la app de tu banco, y antes de confirmar ves el nombre de quien recibe. Nunca te pedimos claves, códigos ni datos de tu tarjeta.',
    ],
    ['¿Y si no pueden hacer mi pedido?', 'Si ya pagaste, te devolvemos toda la plata el mismo día, por transferencia o en efectivo.'],
    [
      '¿Cuánto vale el domicilio?',
      cobran.length
        ? `${m.sedes.map((s) => (s.domicilio ? zona(s) : `${s.nombre}: sin costo`)).join('. ')}. Ves el valor antes de pagar.`
        : 'El envío no tiene costo.',
    ],
    ['¿Hasta dónde llevan?', 'Depende de la sede. Al pedir, la página mide qué tan lejos estás y te dice si alcanzamos a llegar.'],
    ['¿Puedo cambiar o cancelar mi pedido?', 'Sí, mientras no hayamos empezado a prepararlo. Llámanos o escríbenos con el número de tu pedido.'],
    ['¿Tengo que crear una cuenta?', 'No. Solo te pedimos tu nombre, y tu celular si es para llevar o a domicilio.'],
    [
      'Tengo una alergia, ¿qué hago?',
      'Escríbenos antes de pedir. En la cocina se manejan gluten, lácteos, huevo y otros alimentos, y puede haber trazas.',
    ],
  ];
  return (
    <div class="preg">
      {(solo ? l.slice(0, solo) : l).map(([q, r]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{r}</p>
        </details>
      ))}
    </div>
  );
}
export function Ayuda({ m, ir }: { m: Menu; ir: Ir }) {
  const [d, setD] = useState({ nombre: '', contacto: '', tipo: 'Queja', texto: '', sede: 'tunal' });
  const [r, setR] = useState<{ radicado: string; at: number } | null>(null);
  const [e, setE] = useState('');
  const poner = (k: keyof typeof d) => (x: { currentTarget: { value: string } }) => setD({ ...d, [k]: x.currentTarget.value });
  return (
    <main class="ayuda">
      <section class="habla">
        <h1>¿Qué pasó?</h1>
        <p>Si es por un pedido, ten a la mano su número. Empieza por W.</p>
        {m.sedes.map((s) => (
          <div key={s.id}>
            <b>{s.nombre}</b>
            <a class="btn g" href={`tel:+57${s.whatsapp}`}>
              Llamar
            </a>
            <a class="btn g claro" href={wa(s.whatsapp)} target="_blank" rel="noopener">
              WhatsApp
            </a>
          </div>
        ))}
      </section>
      <div class="texto">
        <h2>Preguntas</h2>
        <Preguntas m={m} />
        <h2 id="pqr">Peticiones, quejas y reclamos</h2>
        {r ? (
          <div class="caja">
            <p>
              <b>La recibimos. Tu número es {r.radicado}.</b>
            </p>
            <p>
              {new Date(r.at).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long', timeStyle: 'short' }).replace(/\.$/, '')}. Te
              respondemos en máximo 15 días hábiles. Guarda este número.
            </p>
          </div>
        ) : (
          <form
            onSubmit={async (x) => {
              x.preventDefault();
              setE('');
              try {
                setR(await radicar(d));
              } catch (y) {
                setE((y as Error).message);
              }
            }}
          >
            <p>Cuéntanos qué pasó. Al enviarla recibes un número con fecha y hora.</p>
            <label class="campo">
              <span>Tipo</span>
              <select value={d.tipo} onChange={poner('tipo')}>
                {['Petición', 'Queja', 'Reclamo', 'Sugerencia', 'Mis datos personales'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label class="campo">
              <span>Sede</span>
              <select value={d.sede} onChange={poner('sede')}>
                {m.sedes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label class="campo">
              <span>Tu nombre</span>
              <input required maxLength={60} value={d.nombre} onInput={poner('nombre')} />
            </label>
            <label class="campo">
              <span>Tu celular o correo, para responderte</span>
              <input required minLength={7} maxLength={80} value={d.contacto} onInput={poner('contacto')} />
            </label>
            <label class="campo">
              <span>¿Qué pasó?</span>
              <textarea required minLength={10} maxLength={1500} rows={5} value={d.texto} onInput={poner('texto')} />
            </label>
            {e && <p role="alert">{e}</p>}
            <Boton c="g" type="submit">
              Enviar
            </Boton>
          </form>
        )}
        <Consulta />
        <p>
          También puedes acudir a la{' '}
          <a href="https://www.sic.gov.co" target="_blank" rel="noopener">
            Superintendencia de Industria y Comercio
          </a>
          , la autoridad que protege a los consumidores.
        </p>
        <p>
          <A a="/carta" ir={ir}>
            Volver a la carta
          </A>
        </p>
      </div>
    </main>
  );
}
/** En qué va una petición que ya se puso. */
function Consulta() {
  const [d, setD] = useState({ n: '', c: '' }),
    [r, setR] = useState<Awaited<ReturnType<typeof consultarPqr>> | null>(null),
    [e, setE] = useState('');
  const dia = (t: number) => new Date(t).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long' });
  return (
    <details class="ya-puse">
      <summary>Ya puse una y quiero saber en qué va</summary>
      <form
        onSubmit={async (x) => {
          x.preventDefault();
          setE('');
          setR(null);
          try {
            setR(await consultarPqr(d.n.trim(), d.c.trim()));
          } catch (y) {
            setE((y as Error).message);
          }
        }}
      >
        <label class="campo">
          <span>Tu número, empieza por P</span>
          <input
            required
            minLength={9}
            maxLength={20}
            autocapitalize="characters"
            autocomplete="off"
            value={d.n}
            onInput={(x) => setD({ ...d, n: x.currentTarget.value })}
          />
        </label>
        <label class="campo">
          <span>El celular o correo que dejaste</span>
          <input required minLength={7} maxLength={80} value={d.c} onInput={(x) => setD({ ...d, c: x.currentTarget.value })} />
        </label>
        {e && <p role="alert">{e}</p>}
        {r && (
          <div class="caja" role="status">
            <p>
              <b>{r.respuesta ? `La respondimos el ${dia(r.respAt!)}.` : 'La estamos revisando.'}</b>
            </p>
            <p>{r.respuesta ?? `La recibimos el ${dia(r.at)}. Te respondemos en máximo 15 días hábiles.`}</p>
          </div>
        )}
        <Boton c="g claro" type="submit">
          Consultar
        </Boton>
      </form>
    </details>
  );
}
/** Quién vende. Lo escribe el dueño en la app; mientras falte algo se dice lo que sí hay, sin inventar. */
const Quien = ({ m }: { m: Menu }) => {
  const l = m.legal;
  return (
    <p>
      {l?.nombre ? (
        <>
          <b>{l.nombre}</b>
          {l.nit && `, NIT ${l.nit}`}. Nombre comercial: Prenzao.{' '}
        </>
      ) : (
        'Prenzao, comidas rápidas en Bogotá. '
      )}
      {l?.direccion ? `Notificaciones: ${l.direccion}, Bogotá. ` : `${m.sedes.map((s) => `${s.nombre}: ${s.direccion}`).join('. ')}. `}
      {l?.correo && (
        <>
          Correo: <a href={`mailto:${l.correo}`}>{l.correo}</a>.{' '}
        </>
      )}
      Teléfono: {l?.telefono ? tel(l.telefono) || l.telefono : m.sedes.map((s) => tel(s.whatsapp)).join(' y ')}.
    </p>
  );
};
const Corto = ({ l }: { l: string[] }) => (
  <ul class="corto">
    {l.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);
/** Cuando no hay nada: los panes abiertos y en medio lo que hay que decir. */
export const Hueco = ({ g, t, d, children, vivo }: { g: ComponentChildren; t: string; d?: string; children?: ComponentChildren; vivo?: boolean }) => (
  <main class="hueco">
    <Prensado c="enorme" quieto={!vivo}>
      {g}
    </Prensado>
    <h1>{t}</h1>
    {d && <p>{d}</p>}
    {children}
  </main>
);
export const Terminos = ({ m }: { m: Menu }) => (
  <main class="texto">
    <h1>Términos del servicio</h1>
    <p>Aplican a los pedidos que haces en prenzao.com. Última actualización: 24 de diciembre de 2026.</p>
    <Corto
      l={[
        'Ves el total antes de pagar y no hay recargo por pedir en la página.',
        'Puedes cancelar mientras no hayamos empezado a cocinar.',
        'Si no podemos hacer tu pedido, te devolvemos todo el mismo día.',
      ]}
    />
    <h2>Quién vende</h2>
    <Quien m={m} />
    <h2>Tu pedido</h2>
    <p>
      Si pagas por Bre-B o en la caja, lo preparamos apenas recibimos el pago; si no lo pagas a tiempo se vence y no te cobramos nada. Antes de pagar
      ves en cuánto estaría listo, y en la página de tu pedido, cómo va. Si pagas en efectivo al recoger o al recibir, queda en firme cuando la sede
      lo confirma. Si no podemos prepararlo, te decimos por qué y te devolvemos todo el mismo día.
    </p>
    <h2>Precios</h2>
    <p>
      Están en pesos colombianos. Son los mismos de la carta del local: pedir por la página no tiene recargo. Ves el total antes de pagar, con el
      domicilio si aplica. Al pagar por Bre-B, el valor puede bajar unos pesos para reconocer tu pago; nunca sube.
    </p>
    <h2>Imágenes</h2>
    <p>Son de referencia. El plato puede variar en su presentación.</p>
    <h2>Cambios, cancelaciones y retracto</h2>
    <p>
      Puedes cambiar o cancelar mientras no hayamos empezado a prepararlo, y te devolvemos el valor completo por el medio que prefieras. La ley nos da
      15 días calendario; lo hacemos el mismo día. Por ser alimentos preparados al momento, después de eso no aplica el derecho de retracto. Si algo
      llegó mal, incompleto o en mal estado, escríbenos y lo solucionamos.
    </p>
    <h2>Alérgenos</h2>
    <p>
      En cada plato decimos los que lleva. En la cocina se manejan gluten, leche, huevo, soya y otros alimentos en la misma plancha: no podemos
      asegurar que un plato esté libre de trazas.
    </p>
    <h2>Pagos</h2>
    <p>
      Cuando pagas por Bre-B, el pago se hace en la aplicación de tu banco. Prenzao no recibe ni guarda claves ni datos de tarjetas. Las devoluciones
      se hacen el mismo día, por transferencia o en efectivo.
    </p>
    <h2>Reclamos</h2>
    <p>
      Los recibimos en la página de Ayuda, con número y fecha, y ahí mismo ves en qué van. También puedes acudir a la{' '}
      <a href="https://www.sic.gov.co" target="_blank" rel="noopener">
        Superintendencia de Industria y Comercio
      </a>
      .
    </p>
  </main>
);
export const Privacidad = ({ m }: { m: Menu }) => (
  <main class="texto">
    <h1>Tratamiento de datos personales</h1>
    <p>Cómo usamos tu información, según la Ley 1581 de 2012. Última actualización: 24 de diciembre de 2026.</p>
    <Corto
      l={[
        'Pedimos lo justo para entregarte: nombre, celular y dirección.',
        'No vendemos tus datos ni te mandamos publicidad de otros.',
        'Se borran del servidor a los siete días y de nuestros equipos cuando ya no hacen falta.',
      ]}
    />
    <h2>Quién responde por tus datos</h2>
    <Quien m={m} />
    <h2>Qué datos pedimos</h2>
    <p>
      Tu nombre. Si es para llevar o a domicilio, tu celular. Si es a domicilio, tu dirección y, solo si tocas «Usar mi ubicación», el punto donde
      estás, para saber qué tan lejos quedas. Y lo que pediste.
    </p>
    <h2>Para qué</h2>
    <p>
      Para preparar, entregar y cobrar tu pedido, reconocer tu pago con el nombre que muestra el banco, avisarte cómo va, atender reclamos y
      reconocerte cuando vuelvas a pedir. No los vendemos ni los usamos para publicidad de terceros.
    </p>
    <h2>Dónde quedan</h2>
    <p>
      En los equipos de Prenzao y en un servidor contratado con Cloudflare, que puede estar fuera de Colombia. También quedan en tu propio navegador,
      para no pedírtelos otra vez. Si no pagas el pedido, borramos tus datos del servidor en pocas horas; si lo pagas, a los siete días.
    </p>
    <p>
      En los equipos de Prenzao, tu celular y tu dirección se borran del pedido a los 90 días. Tu nombre y tus datos de contacto quedan guardados, y
      cerrados con llave, hasta un año después de tu última compra, para reconocerte cuando vuelvas. Si quieres que los borremos antes, pídelo.
    </p>
    <h2>Tus derechos</h2>
    <p>
      Puedes conocer, corregir o pedir que borremos tus datos, y retirar tu autorización. Hazlo en la página de Ayuda, con el tipo «Mis datos
      personales», o por WhatsApp: {m.sedes.map((s) => `${s.nombre} ${tel(s.whatsapp)}`).join(', ')}.
    </p>
  </main>
);
export const Pie = ({ m, ir }: { m: Menu; ir: Ir }) => (
  <footer class="pie">
    <div class="ancho">
      <Logo />
      <nav aria-label="Prenzao">
        <b>Prenzao</b>
        <A a="/carta" ir={ir}>
          Carta
        </A>
        <A a="/#sedes" ir={ir}>
          Sedes
        </A>
        <A a="/#como" ir={ir}>
          Cómo pedir
        </A>
      </nav>
      <nav aria-label="Ayuda">
        <b>Ayuda</b>
        <A a="/ayuda" ir={ir}>
          Preguntas frecuentes
        </A>
        <A a="/ayuda#pqr" ir={ir}>
          Peticiones y quejas
        </A>
        <a href="https://www.sic.gov.co" target="_blank" rel="noopener">
          Superintendencia de Industria y Comercio
        </a>
      </nav>
      <nav aria-label="Legal">
        <b>Legal</b>
        <A a="/terminos" ir={ir}>
          Términos
        </A>
        <A a="/datos" ir={ir}>
          Datos personales
        </A>
      </nav>
      <nav aria-label="Contacto">
        <b>Contacto</b>
        {m.sedes.map((s) => (
          <a key={s.id} href={wa(s.whatsapp)}>
            {s.nombre} {tel(s.whatsapp).replace(/ /g, '\u00a0')}
          </a>
        ))}
      </nav>
    </div>
    <p class="ancho">
      {m.legal?.nombre ? `Prenzao es una marca de ${m.legal.nombre}${m.legal.nit ? `, NIT ${m.legal.nit}` : ''}. ` : 'Prenzao, Bogotá. '}Imágenes de
      referencia.
    </p>
  </footer>
);
