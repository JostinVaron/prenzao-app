// Las páginas de la casa: la historia, las sedes, las alianzas y el contacto.
import { useState } from 'preact/hooks';
import { radicar, type Menu } from './datos';
import { Bandeja } from './Escenario';
import { Horas, Plancha } from './Inicio';
import { Boton } from './piezas';
import { A, tel, wa, type Ir } from './Sitio';

// BORRADOR: el texto sale del guion «La luz» (24-dic-2026), que Jostin todavía no ha confirmado.
export const Historia = ({ ir }: { ir: Ir }) => (
  <main class="hist">
    <section class="hist-a">
      <h1>El secreto es quién cocina</h1>
      <p>Uno pensaría que es la salsa. O el pan. Pero no: es mi mamá.</p>
    </section>
    <section class="hist-b">
      <h2>Empezó en un parque</h2>
      <p>
        A las seis de la tarde, en el Parque Bonavista 2, un tráiler prende la plancha. Así, noche tras noche. Cuando el barrio ya apagó la luz, ella
        sigue ahí. Ese es Prenzao Express, y sigue prendiendo la plancha.
      </p>
      <Bandeja id="prenzado-de-la-casa" m="(min-width: 62rem) 45vw, 96vw" />
    </section>
    <Plancha />
    <section class="hist-c">
      <h2>Se prende otra luz</h2>
      <p>
        Prenzao Tunal va a ser la misma cocina con mesas, barra y techo. Todavía no abre. Lo estamos montando entre los tres: mi mamá, mi hermano
        mayor y yo.
      </p>
      <p>
        <A a="/sedes" ir={ir} c="btn g">
          Dónde va a quedar
        </A>
      </p>
    </section>
  </main>
);

export const PaginaSedes = ({ m, ir }: { m: Menu; ir: Ir }) => (
  <main class="pag">
    <Horas m={m} ir={ir} solo />
  </main>
);

export function Alianzas({ m, ir }: { m: Menu; ir: Ir }) {
  const [d, setD] = useState({ nombre: '', contacto: '', texto: '' }),
    [r, setR] = useState(''),
    [e, setE] = useState(''),
    [va, setVa] = useState(false);
  const poner = (k: keyof typeof d) => (x: { currentTarget: { value: string } }) => setD({ ...d, [k]: x.currentTarget.value });
  return (
    <main class="pag ali">
      <section class="pag-a">
        <h1>Hagamos algo juntos</h1>
        <p>Si tienes un negocio, organizas un evento o produces algo que deberíamos estar cocinando, cuéntanos.</p>
      </section>
      <section class="pag-b">
        <ul class="ideas">
          <li>
            <b>Eventos y empresas</b>
            Comida para tu equipo, tu conjunto o tu reunión.
          </li>
          <li>
            <b>Proveedores</b>
            Pan, carnes, verduras, empaques y bebidas de por aquí.
          </li>
          <li>
            <b>Vecinos y colegios</b>
            Ideas para el barrio, en Ciudad Bolívar y en El Tunal.
          </li>
        </ul>
        {r ? (
          <div class="caja" role="status">
            <h2>Ya la recibimos</h2>
            <p>
              Tu número es <b>{r}</b>. Te respondemos al contacto que dejaste.
            </p>
            <Boton c="g" onClick={() => ir('/carta')}>
              Ver la carta
            </Boton>
          </div>
        ) : (
          <form
            onSubmit={(x) => {
              x.preventDefault();
              setVa(true);
              setE('');
              void radicar({ ...d, tipo: 'Alianza', sede: m.sedes[m.sedes.length - 1].id })
                .then((y) => setR(y.radicado))
                .catch((y: Error) => setE(y.message))
                .finally(() => setVa(false));
            }}
          >
            <h2>Tu idea</h2>
            <label class="campo">
              <span>Tu nombre y el de tu negocio</span>
              <input required maxLength={60} autocomplete="name" value={d.nombre} onInput={poner('nombre')} />
            </label>
            <label class="campo">
              <span>Celular o correo</span>
              <input required minLength={7} maxLength={80} value={d.contacto} onInput={poner('contacto')} />
            </label>
            <label class="campo">
              <span>¿Qué se te ocurre?</span>
              <textarea required minLength={10} maxLength={1500} rows={4} value={d.texto} onInput={poner('texto')} />
            </label>
            {e && <p role="alert">{e}</p>}
            <Boton c="g" type="submit" disabled={va}>
              {va ? 'Enviando' : 'Enviar'}
            </Boton>
          </form>
        )}
      </section>
    </main>
  );
}

export const Contacto = ({ m, ir }: { m: Menu; ir: Ir }) => (
  <main class="pag cont">
    <section class="pag-a">
      <h1>Hablemos</h1>
      <p>Contesta una persona, en el horario de cada sede.</p>
    </section>
    <section class="pag-b">
      {m.sedes.map((s) => (
        <article key={s.id}>
          <h2>{s.nombre}</h2>
          <a class="gran-tel" href={`tel:+57${s.whatsapp}`}>
            {tel(s.whatsapp)}
          </a>
          <p class="fila">
            <a class="btn g" href={wa(s.whatsapp)} target="_blank" rel="noopener">
              WhatsApp
            </a>
            <a class="btn g claro" href={`tel:+57${s.whatsapp}`}>
              Llamar
            </a>
          </p>
        </article>
      ))}
      <nav class="rutas" aria-label="Otras ayudas">
        <A a="/ayuda" ir={ir}>
          Preguntas sobre pedidos y pagos
        </A>
        <A a="/ayuda#pqr" ir={ir}>
          Poner una queja o un reclamo
        </A>
        <A a="/alianzas" ir={ir}>
          Proponer una alianza
        </A>
        <a href="https://www.instagram.com/prenzaocol" target="_blank" rel="noopener">
          @prenzaocol en Instagram
        </a>
      </nav>
    </section>
  </main>
);
