// Pagar por Bre-B: tres pasos claros, un valor que solo tiene este pedido, y la confirmación llega del banco, no de un pantallazo.
import { useEffect, useState } from 'preact/hooks';
import type { Seguimiento } from '../src/tipos';
import { hacer, plata, type Sede } from './datos';
import { Boton, GotaS, Num, Prensado, vibra } from './piezas';
import { tel } from './Sitio';

export const reloj = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export function useTic(ms = 1000) {
  const [, t] = useState(0);
  useEffect(() => {
    const i = setInterval(() => t((x) => x + 1), ms);
    return () => clearInterval(i);
  }, [ms]);
}
/** La hora del servidor: un celular con el reloj corrido no ve un plazo que no es. */
export const desfase = (s: Seguimiento) => (s.ahora ? s.ahora - (s as { leido?: number }).leido! : 0) || 0;

export function Pagar({ s, sede, poner, cambiar }: { s: Seguimiento; sede?: Sede; poner: (x: Seguimiento) => void; cambiar?: () => void }) {
  useTic();
  const [copio, setCopio] = useState('');
  const [qr, setQr] = useState(false);
  const [quien, setQuien] = useState<string | null>(null);
  const [va, setVa] = useState(false);
  const p = s.pagar,
    queda = (s.vence ?? 0) - Date.now() - desfase(s);
  const [svg, setSvg] = useState('');
  useEffect(() => {
    if (p?.qr && qr) void import('uqr').then((u) => setSvg(u.renderSVG(p.qr!, { border: 2, blackColor: '#241b13', whiteColor: '#fff' })));
  }, [p?.qr, qr]);
  const copiar = async (k: string, v: string) => {
    vibra(15);
    try {
      await navigator.clipboard.writeText(v);
      setCopio(k);
    } catch {
      const i = document.createElement('textarea');
      i.value = v;
      document.body.appendChild(i);
      i.select();
      try {
        document.execCommand('copy');
        setCopio(k);
      } catch {
        /* se copia a mano */
      }
      i.remove();
    }
  };
  const avisar = async (n: string) => {
    setVa(true);
    try {
      poner(await hacer(s.id, 'avise', { quien: n }));
      setQuien(null);
      vibra([20, 40, 20]);
    } catch {
      /* se intenta otra vez */
    }
    setVa(false);
  };
  if (!s.cocina)
    return (
      <main class="pago">
        <section class="pago-t">
          <p class="seg-n">
            Pedido{' '}
            <b>
              <Num n={s.numero} />
            </b>
          </p>
          <h1>Avisando a la cocina</h1>
          <p>Apenas nos contesten te abrimos el pago aquí mismo. Aún no envíes plata.</p>
          <Prensado c="enorme">
            <GotaS c="late" />
          </Prensado>
        </section>
        {Date.now() - s.at > 90_000 && sede?.whatsapp && (
          <section class="pago-c">
            <p>
              <b>Se están demorando en contestar.</b> Tu pedido está guardado. Si tienes afán, llámanos.
            </p>
            <a class="btn g" href={`tel:+57${sede.whatsapp.replace(/\D/g, '').slice(-10)}`}>
              Llamar al {tel(sede.whatsapp)}
            </a>
          </section>
        )}
      </main>
    );
  return (
    <main class="pago">
      <section class="pago-t">
        <p class="seg-n">
          Pedido{' '}
          <b>
            <Num n={s.numero} />
          </b>
        </p>
        <h1>{s.aviso ? 'Buscando tu pago' : 'Falta tu pago'}</h1>
        <Prensado c="enorme" quieto={!s.aviso}>
          {plata(s.total)}
        </Prensado>
        <p>
          {s.aviso
            ? s.solo
              ? 'El banco nos avisa solo. Suele tardar unos segundos.'
              : 'Una persona lo está mirando en nuestra cuenta. Toma uno o dos minutos.'
            : 'Apenas llegue, empezamos a cocinar.'}
        </p>
        {queda > 0 && (
          <p class="espera">
            Te lo guardamos <b>{reloj(queda)}</b>
          </p>
        )}
      </section>
      {s.noVemos && !s.aviso && (
        <section class="pago-c ojo-c" role="alert">
          <p>
            <b>Todavía no vemos tu pago.</b> Revisa en tu banco que haya salido, que la llave sea la misma y que el valor sea exacto. Si salió, vuelve
            a tocar «Ya pagué».
          </p>
        </section>
      )}
      {p && s.pago === 'llave' && (
        <section class="pago-c">
          <ol class="tres">
            <li>
              <div>
                <h2>Copia nuestra llave Bre-B</h2>
                <button
                  type="button"
                  class={`copia ${copio === 'l' ? 'ya' : ''} ${p.llave.length > 12 ? 'larga' : ''}`}
                  style={{ '--n': p.llave.length }}
                  onClick={() => void copiar('l', p.llave)}
                >
                  <b>{p.llave}</b>
                  <em>{copio === 'l' ? 'Copiada' : 'Copiar'}</em>
                </button>
              </div>
            </li>
            <li>
              <div>
                <h2>Copia el valor exacto</h2>
                <button type="button" class={`copia ${copio === 'v' ? 'ya' : ''}`} onClick={() => void copiar('v', String(s.total))}>
                  <b>{plata(s.total)}</b>
                  <em>{copio === 'v' ? 'Copiado' : 'Copiar'}</em>
                </button>
              </div>
            </li>
            <li>
              <div>
                <h2>Envíalo desde la app de tu banco</h2>
                <p>
                  Entra a Bre-B, pega la llave y el valor.
                  {p.nombre && (
                    <>
                      {' '}
                      Antes de confirmar, tu banco te muestra a quién va, con algunas letras tapadas. Tiene que ser <b>{p.nombre}</b>.
                    </>
                  )}
                </p>
              </div>
            </li>
          </ol>
          {p.qr && (
            <>
              <button type="button" class="link" aria-expanded={qr} onClick={() => setQr(!qr)}>
                {qr ? 'Ocultar el QR' : '¿Pagas desde otro celular? Escanea el QR'}
              </button>
              {qr && (
                <div class="qr-p">
                  <img alt="Código QR para pagar este pedido" src={`data:image/svg+xml,${encodeURIComponent(svg)}`} />
                </div>
              )}
            </>
          )}
        </section>
      )}
      {s.pago === 'pasarela' && (
        <section class="pago-c">
          <h2>Paga en línea</h2>
          <p>Con PSE, Nequi, Bancolombia o tarjeta, en la página segura de Wompi. Al terminar vuelves aquí.</p>
          <a class="btn g" href={`/api/pago/${s.id}`}>
            Pagar {plata(s.total)}
          </a>
        </section>
      )}
      <section class="pago-c">
        {s.aviso ? (
          <div class="aviso">
            <b>Recibimos tu aviso.</b> Puedes dejar esta pantalla abierta o volver en un momento: cambia sola.
          </div>
        ) : quien === null ? (
          <>
            <Boton c="g ancho" onClick={() => setQuien('')}>
              Ya pagué
            </Boton>
            <p class="gris centro">Si no lo tocas, igual lo reconocemos. No tienes que mandar pantallazo.</p>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void avisar(quien);
            }}
          >
            <label class="campo">
              <span>¿A nombre de quién está la cuenta de donde pagaste?</span>
              <input autocomplete="name" maxLength={40} autofocus value={quien} onInput={(e) => setQuien(e.currentTarget.value)} />
            </label>
            <Boton c="g ancho" type="submit" disabled={va}>
              {va ? 'Avisando' : 'Avisar que pagué'}
            </Boton>
          </form>
        )}
        <ul class="confia">
          <li>
            <b>Tu plata va directo a nuestra cuenta.</b> No pasa por nadie más.
          </li>
          <li>
            <b>Nunca te pedimos claves</b>, códigos ni datos de tu tarjeta.
          </li>
          <li>
            <b>Si no podemos hacer tu pedido</b>, te devolvemos todo hoy mismo.
          </li>
        </ul>
        {cambiar && !s.aviso && (
          <p class="centro">
            <button type="button" class="link" onClick={cambiar}>
              Me equivoqué, quiero cambiar mi pedido
            </button>
          </p>
        )}
        {sede?.whatsapp && (
          <p class="centro">
            <a href={`tel:+57${sede.whatsapp.replace(/\D/g, '').slice(-10)}`}>¿Necesitas ayuda? Llámanos al {tel(sede.whatsapp)}</a>
          </p>
        )}
      </section>
    </main>
  );
}
