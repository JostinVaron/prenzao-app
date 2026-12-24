// Pedir en cuatro pantallas, una pregunta por pantalla. El total queda cerrado antes de pagar.
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { PedidoNuevo, Seguimiento } from '../src/tipos';
import { envio, GRATIS_MIN, type Lugar } from '../../src/nucleo/cerca';
import {
  acabado,
  bajo,
  COMBO,
  EXTRAS,
  h12,
  mandar,
  memoria,
  plata,
  PUNTO,
  valor,
  vende,
  type Datos,
  type Linea,
  type Menu,
  type Sede,
} from './datos';
import { Boton, Foto, Prensado, vibra } from './piezas';
import { A, estadoSede, Hueco, tel, type Ir } from './Sitio';

export type Canal = 'aqui' | 'llevar' | 'domicilio';
export function Lineas({
  m,
  s,
  lineas,
  setLineas,
  cambiar,
}: {
  m: Menu;
  s: Sede;
  lineas: Linea[];
  setLineas: (l: Linea[]) => void;
  cambiar: (l: Linea) => void;
}) {
  const de = (id: string) => m.platos.find((x) => x.id === id)!;
  return (
    <>
      {lineas.map((l) => {
        const p = de(l.id);
        return (
          <div class="lin" key={l.k}>
            <Foto id={p.foto} pronto />
            <div>
              <b>{p.nombre}</b>
              {l.sin.length > 0 && <small>Sin {bajo(l.sin.join(', '))}</small>}
              {l.extras.map((e) => (
                <small key={e}>Con {(e === COMBO ? 'papas y gaseosa' : de(e).corto).toLowerCase()}</small>
              ))}
              {l.nota && <small>{l.nota}</small>}
              <button type="button" class="link" onClick={() => cambiar(l)}>
                Cambiar
              </button>
            </div>
            <div class="lin-n">
              <b>{plata(valor(m, l, s.id))}</b>
              <div class="cuanto">
                <button
                  type="button"
                  aria-label={l.qty > 1 ? 'Uno menos' : 'Quitar'}
                  onClick={() => setLineas(l.qty > 1 ? lineas.map((x) => (x === l ? { ...x, qty: x.qty - 1 } : x)) : lineas.filter((x) => x !== l))}
                >
                  −
                </button>
                <output>{l.qty}</output>
                <button
                  type="button"
                  aria-label="Uno más"
                  disabled={l.qty > 19}
                  onClick={() => setLineas(lineas.map((x) => (x === l ? { ...x, qty: x.qty + 1 } : x)))}
                >
                  +
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}
const Grande = ({ t, d, on, fn }: { t: string; d: string; on: boolean; fn: () => void }) => (
  <button
    type="button"
    class="gr"
    aria-pressed={on}
    onClick={() => {
      vibra(8);
      fn();
    }}
  >
    <span>
      <b>{t}</b>
      <small>{d}</small>
    </span>
    <i class="marca" />
  </button>
);

/** Lo que todavía no está, se ve pero no se toca. Nada de logos ajenos: el nombre basta. */
const Pronto = ({ t, d }: { t: string; d: string }) => (
  <div class="gr pronto" aria-disabled="true">
    <span>
      <b>{t}</b>
      <small>{d}</small>
    </span>
    <em>Muy pronto</em>
  </div>
);
const borrador = {
  leer: (): Partial<Datos & { nota: string }> => {
    try {
      return JSON.parse(sessionStorage.getItem('pz.borrador') ?? '{}');
    } catch {
      return {};
    }
  },
  poner: (x: object) => {
    try {
      sessionStorage.setItem('pz.borrador', JSON.stringify(x));
    } catch {
      /* sin almacenamiento */
    }
  },
};
type Donde = { lugar?: Lugar; cerca?: boolean };
const donde0 = (): Donde => {
  try {
    return JSON.parse(sessionStorage.getItem('pz.donde') ?? '{}') as Donde;
  } catch {
    return {};
  }
};

export function Pedido({
  m,
  s,
  paso,
  punto,
  canal,
  setCanal,
  setSede,
  lineas,
  setLineas,
  ir,
  cambiar,
  hecho,
}: {
  m: Menu;
  s: Sede;
  paso: number;
  punto: number;
  canal: Canal;
  setCanal: (c: Canal) => void;
  setSede: (x: string) => void;
  lineas: Linea[];
  setLineas: (l: Linea[]) => void;
  ir: Ir;
  cambiar: (l: Linea) => void;
  hecho: (x: Seguimiento) => void;
}) {
  const canales = s.canales.filter((c) => (punto && !s.para ? c !== 'domicilio' : c !== 'aqui')) as Canal[];
  const como = canales.includes(canal) ? canal : canales[0],
    mesa = como === 'aqui';
  const [d, setD] = useState<Datos>(() => ({ ...memoria.leer('pz.yo', { nombre: '', celular: '', direccion: '' }), ...borrador.leer() }));
  const [nota, setNota] = useState(() => borrador.leer().nota ?? '');
  useEffect(() => {
    borrador.poner({ ...d, nota });
  }, [d, nota]); // si se recarga o entra una llamada, no se pierde lo escrito
  const [donde, ponDonde] = useState<Donde>(donde0);
  const [gps, setGps] = useState<'' | 'busca' | 'no'>('');
  const [billete, setBillete] = useState(0);
  const setDonde = (x: Donde) => {
    ponDonde(x);
    try {
      sessionStorage.setItem('pz.donde', JSON.stringify(x));
    } catch {
      /* sin almacenamiento */
    }
  };
  const abre = m.modo !== 'ensayo',
    enEfectivo = abre && !s.para && (mesa ? s.pagos?.caja : como === 'llevar' ? s.pagos?.recoger : s.pagos?.entrega) !== false;
  const hay: PedidoNuevo['pago'][] = abre
    ? [...(s.bre ? ['llave' as const] : []), ...(m.pasarela ? ['pasarela' as const] : []), ...(enEfectivo ? ['efectivo' as const] : [])]
    : [];
  const [quiere, setPago] = useState<PedidoNuevo['pago'] | ''>('');
  const pago = quiere && hay.includes(quiere) ? quiere : (hay[0] ?? '');
  const [va, setVa] = useState(false);
  const [err, setErr] = useState('');
  const idem = useMemo(() => crypto.randomUUID(), [JSON.stringify(lineas), como, s.id, pago, JSON.stringify(donde)]);
  const de = (id: string) => m.platos.find((x) => x.id === id)!;
  const sub = lineas.reduce((a, l) => a + valor(m, l, s.id), 0),
    hasta = s.gratisMin ?? GRATIS_MIN;
  const e = como === 'domicilio' ? envio(s, donde) : { valor: 0 },
    dom = e.valor,
    total = sub + dom;
  const falta1 = como === 'domicilio' && s.domicilio > 0 && !donde.lugar && donde.cerca === undefined;
  // si la otra sede le queda más cerca y vende lo mismo, se le dice
  const otra =
    como === 'domicilio' && donde.lugar && !punto
      ? m.sedes
          .filter((x) => x.id !== s.id && x.abierto && !x.para && x.canales.includes('domicilio') && lineas.every((l) => de(l.id)?.precio[x.id] > 0))
          .map((x) => ({ x, e: envio(x, donde) }))
          .find((y) => !y.e.lejos && (y.e.min ?? 999) < (e.min ?? 999))
      : undefined;
  const combo = m.platos.find((x) => x.id === COMBO && vende(m, x, s.id) && !acabado(m, x, s.id));
  const sinCombo = combo && lineas.find((l) => !l.extras.includes(COMBO) && de(l.id).cat !== EXTRAS && de(l.id).cat !== 'bebidas');
  // la próxima vez, si es para la misma dirección y desde la misma sede, ya sabemos qué tan lejos queda
  useEffect(() => {
    if (como !== 'domicilio' || donde.lugar || donde.cerca !== undefined) return;
    const g = memoria.leer<{ a: string; s: string; d: Donde } | null>('pz.lejos', null);
    if (g && g.a && g.a === d.direccion.trim() && g.s === s.id) setDonde(g.d);
  }, [como, s.id]);
  const cel = d.celular.replace(/\D/g, '').slice(-10);
  const falta = !d.nombre.trim()
    ? 'Escribe tu nombre'
    : !mesa && !/^3\d{9}$/.test(cel)
      ? 'Escribe tu celular: son 10 números'
      : como === 'domicilio' && d.direccion.trim().length < 8
        ? 'Escribe la dirección completa, con el barrio'
        : '';
  const sigue = !falta && !falta1 && !e.lejos && s.abierto ? 4 : 0; // ya sabemos todo: se salta lo que ya contestó
  const cuando = s.para
    ? `Desde las ${h12(s.abre)}, cuando abrimos`
    : s.demora
      ? `En unos ${s.demora + (como === 'domicilio' ? (s.camino ?? 0) : 0)} minutos`
      : '';
  const poco = como === 'domicilio' && !!s.minimo && sub < s.minimo;
  useEffect(() => {
    setErr('');
    scrollTo(0, 0);
  }, [paso]);
  useEffect(() => {
    if (paso > 3 && falta) ir('/pedido/3');
  }, []);
  const ubicar = () => {
    if (!navigator.geolocation) return setGps('no');
    setGps('busca');
    vibra(8);
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        if (c.accuracy > 300) return setGps('no');
        setGps('');
        setDonde({ lugar: { lat: Math.round(c.latitude * 1e4) / 1e4, lng: Math.round(c.longitude * 1e4) / 1e4 } });
        vibra([15, 30, 15]);
      },
      () => setGps('no'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 },
    );
  };
  const enviar = async () => {
    if (!pago) return;
    setErr('');
    memoria.poner('pz.yo', d);
    if (como === 'domicilio') memoria.poner('pz.lejos', { a: d.direccion.trim(), s: s.id, d: donde });
    setVa(true);
    try {
      const r = await mandar({
        idem,
        sede: s.id,
        punto: punto || undefined,
        canal: como,
        items: lineas.map((l) => ({ id: l.id, qty: l.qty, sin: l.sin, extras: l.extras, nota: l.nota })),
        nombre: d.nombre,
        celular: cel,
        direccion: d.direccion,
        nota: nota.trim() || undefined,
        pago,
        billete: pago === 'efectivo' && billete > total ? billete : undefined,
        ...(como === 'domicilio' ? donde : {}),
      });
      vibra([30, 50, 90]);
      borrador.poner({});
      hecho(r);
    } catch (x) {
      setErr((x as Error).message);
      setVa(false);
    }
  };
  if (!lineas.length)
    return (
      <Hueco g="$0" t="Todavía no hay nada" d="Escoge un plato y aparece aquí.">
        <Boton c="g" onClick={() => ir('/carta')}>
          Ver la carta
        </Boton>
      </Hueco>
    );
  const SinPago = () => (
    <div class="aviso">
      <b>{abre ? `${s.nombre} todavía no recibe pedidos por la página.` : 'Muy pronto abrimos los pedidos en línea.'}</b> Por ahora pide por WhatsApp
      o llámanos: <a href={`tel:+57${s.whatsapp}`}>{tel(s.whatsapp)}</a>.
    </div>
  );
  const Pie = ({ t, fn, no, dif }: { t: string; fn: () => void; no?: boolean; dif?: boolean }) => (
    <footer class="paso-p">
      <div>
        <span>
          {dif ? 'Sin domicilio' : 'Total'}
          <b>{plata(dif ? sub : total)}</b>
        </span>
        <Boton c="g" disabled={no} onClick={fn}>
          {t}
        </Boton>
      </div>
      {err && <p role="alert">{err}</p>}
    </footer>
  );
  if (paso === 1)
    return (
      <main class="paso">
        <h1>Tu pedido</h1>
        {!hay.length && <SinPago />}
        <Lineas m={m} s={s} lineas={lineas} setLineas={setLineas} cambiar={cambiar} />
        <p>
          <A a="/carta" ir={ir}>
            Agregar algo más
          </A>
        </p>
        {sinCombo && (
          <button
            type="button"
            class="mas oferta"
            onClick={() => {
              vibra(15);
              setLineas(lineas.map((x) => (x === sinCombo ? { ...x, extras: [...x.extras, COMBO] } : x)));
            }}
          >
            <Foto id={combo.foto} pronto />
            <span>
              <b>¿{de(sinCombo.id).corto} en combo?</b>
              <small>Papas y gaseosa</small>
            </span>
            <em>+{plata(combo.precio[s.id])}</em>
            <i class="marca" />
          </button>
        )}
        {!!sigue && !poco && (
          <section class="res">
            <div>
              <small>{mesa ? 'Te lo llevamos a' : como === 'llevar' ? 'Lo recoges en' : 'Va para'}</small>
              <b>{mesa ? PUNTO[punto] : como === 'llevar' ? s.direccion : d.direccion}</b>
            </div>
            <A a="/pedido/2" ir={ir}>
              Cambiar
            </A>
          </section>
        )}
        <Pie t={sigue && !poco ? 'Pagar' : 'Seguir'} dif={como === 'domicilio' && falta1} fn={() => ir(sigue && !poco ? '/pedido/4' : '/pedido/2')} />
      </main>
    );
  if (paso === 2)
    return (
      <main class="paso">
        <h1>¿Cómo lo quieres?</h1>
        {canales.map((c) => (
          <Grande
            key={c}
            t={c === 'aqui' ? `Comer aquí, en la ${PUNTO[punto].toLowerCase()}` : c === 'llevar' ? 'Paso por él' : 'A domicilio'}
            d={
              c === 'aqui'
                ? 'Te lo llevamos'
                : c === 'llevar'
                  ? `Lo recoges en ${s.direccion}`
                  : !s.domicilio
                    ? 'Sin costo de envío'
                    : hasta
                      ? `Sin costo si estás a menos de ${hasta} minutos a pie. Más lejos, ${plata(s.domicilio)}`
                      : `Cuesta ${plata(s.domicilio)}`
            }
            on={como === c}
            fn={() => setCanal(c)}
          />
        ))}
        {como === 'domicilio' && (s.domicilio > 0 || !!s.maxMin) && (
          <section class="lejos">
            <h2>¿Qué tan lejos estás?</h2>
            {donde.lugar && e.min !== undefined ? (
              <div class={`dist ${e.lejos ? 'no' : dom ? '' : 'si'}`} role="status">
                <Prensado quieto>{`${e.min}`}</Prensado>
                <p>
                  <b>
                    {e.lejos ? `Hasta allá no alcanza a llegar ${s.nombre}` : dom ? `Tu domicilio vale ${plata(dom)}` : 'Tu domicilio va sin costo'}
                  </b>
                  {e.min === 1 ? 'Un minuto caminando' : `Unos ${e.min} minutos caminando`} desde {s.nombre}.
                </p>
              </div>
            ) : (
              <Boton c="g ancho" disabled={gps === 'busca'} onClick={ubicar}>
                {gps === 'busca' ? 'Buscándote' : 'Usar mi ubicación'}
              </Boton>
            )}
            {otra && (
              <button
                type="button"
                class="mas-cerca"
                onClick={() => {
                  vibra(8);
                  setSede(otra.x.id);
                }}
              >
                <span>
                  <b>{otra.x.nombre} te queda más cerca</b>
                  <small>
                    {otra.e.min} minutos a pie{otra.e.valor ? '' : ', domicilio sin costo'}
                  </small>
                </span>
                <em>Pedir ahí</em>
              </button>
            )}
            {gps === 'no' && <p class="gris">No pudimos ver tu ubicación. Dinos tú:</p>}
            {!donde.lugar && s.domicilio > 0 && hasta > 0 && (
              <div class="dos">
                <button
                  type="button"
                  class="gr"
                  aria-pressed={donde.cerca === true}
                  onClick={() => {
                    vibra(8);
                    setDonde({ cerca: true });
                  }}
                >
                  <span>
                    <b>Cerca</b>
                    <small>Menos de {hasta} minutos a pie. Sin costo</small>
                  </span>
                </button>
                <button
                  type="button"
                  class="gr"
                  aria-pressed={donde.cerca === false}
                  onClick={() => {
                    vibra(8);
                    setDonde({ cerca: false });
                  }}
                >
                  <span>
                    <b>Más lejos</b>
                    <small>Domicilio: {plata(s.domicilio)}</small>
                  </span>
                </button>
              </div>
            )}
            {donde.lugar && (
              <button
                type="button"
                class="link"
                onClick={() => {
                  setDonde({});
                  setGps('no');
                }}
              >
                No es para donde estoy ahora
              </button>
            )}
          </section>
        )}
        {!punto && m.sedes.length > 1 && (
          <>
            <h2>¿Desde cuál sede?</h2>
            {m.sedes.map((x) => (
              <Grande key={x.id} t={x.nombre} d={`${x.direccion}. ${estadoSede(x)}`} on={x.id === s.id} fn={() => setSede(x.id)} />
            ))}
          </>
        )}
        {s.abierto && s.para && (
          <p class="aviso">
            {s.nombre} abre a las {h12(s.abre)}. Pagas ahora y lo hacemos de primero cuando abramos.
          </p>
        )}
        {poco && (
          <p class="aviso">
            El domicilio es desde {plata(s.minimo!)}. Te faltan {plata(s.minimo! - sub)}.
          </p>
        )}
        <Pie
          t={!s.abierto ? 'Sede en pausa' : 'Seguir'}
          dif={falta1}
          no={!s.abierto || poco || e.lejos}
          fn={() => {
            if (falta1) {
              setErr('Dinos qué tan lejos estás, para saber si el domicilio va sin costo');
              vibra([20, 40, 20]);
              return;
            }
            ir(sigue ? '/pedido/4' : '/pedido/3');
          }}
        />
      </main>
    );
  if (paso === 3)
    return (
      <main class="paso">
        <h1>¿A nombre de quién?</h1>
        <form
          id="f-datos"
          onInput={() => err && setErr('')}
          onSubmit={(x) => {
            x.preventDefault();
            if (falta) {
              setErr(falta);
              vibra([20, 40, 20]);
              return;
            }
            memoria.poner('pz.yo', d);
            ir('/pedido/4');
          }}
        >
          <label class="campo">
            <span>Tu nombre</span>
            <input
              autocomplete="given-name"
              maxLength={40}
              enterkeyhint="next"
              value={d.nombre}
              onInput={(x) => setD({ ...d, nombre: x.currentTarget.value })}
            />
          </label>
          {!mesa && (
            <label class="campo">
              <span>Tu celular</span>
              <input
                type="tel"
                inputMode="tel"
                autocomplete="tel-national"
                maxLength={16}
                value={d.celular}
                onInput={(x) => setD({ ...d, celular: x.currentTarget.value })}
              />
              <small>Solo para avisarte de este pedido.</small>
            </label>
          )}
          {como === 'domicilio' && (
            <label class="campo">
              <span>¿A dónde lo llevamos?</span>
              <textarea
                rows={3}
                autocomplete="street-address"
                maxLength={160}
                value={d.direccion}
                onInput={(x) => setD({ ...d, direccion: x.currentTarget.value })}
              />
              <small>Dirección, torre, apartamento y barrio.</small>
            </label>
          )}
          <label class="campo">
            <span>¿Algo para decirnos? Si quieres</span>
            <input maxLength={140} value={nota} onInput={(x) => setNota(x.currentTarget.value)} />
          </label>
        </form>
        <Pie t="Seguir" fn={() => (document.getElementById('f-datos') as HTMLFormElement).requestSubmit()} />
      </main>
    );
  const ef: [string, string] = mesa
    ? ['En la caja, en efectivo', 'Di tu número, pagas y te lo prenzamos']
    : como === 'llevar'
      ? ['Efectivo al recoger', `Pagas cuando pases por ${s.nombre}`]
      : ['Efectivo contra entrega', 'Pagas cuando te llegue. Puede que te llamemos para confirmar'];
  const billetes = [20000, 50000, 100000].filter((x) => x > total);
  return (
    <main class="paso">
      <h1>¿Cómo pagas?</h1>
      {!hay.length && <SinPago />}
      {hay.length > 0 && (
        <div class="medios" role="group" aria-label="Formas de pago">
          {hay.includes('llave') && (
            <Grande t="Bre-B" d="Desde la app de cualquier banco. Se confirma solo" on={pago === 'llave'} fn={() => setPago('llave')} />
          )}
          {hay.includes('pasarela') && (
            <Grande t="PSE, Nequi o tarjeta" d="En la página segura de Wompi" on={pago === 'pasarela'} fn={() => setPago('pasarela')} />
          )}
          {hay.includes('efectivo') && <Grande t={ef[0]} d={ef[1]} on={pago === 'efectivo'} fn={() => setPago('efectivo')} />}
          {pago === 'efectivo' && !mesa && billetes.length > 0 && (
            <fieldset class="billetes">
              <legend>¿Con cuánto pagas?</legend>
              <div class="chips">
                {[0, ...billetes].map((x) => (
                  <button
                    type="button"
                    key={x}
                    aria-pressed={billete === x}
                    onClick={() => {
                      vibra(8);
                      setBillete(x);
                    }}
                  >
                    {x ? plata(x) : 'Completo'}
                  </button>
                ))}
              </div>
              <p class="gris">{billete > total ? `Te llevamos ${plata(billete - total)} de vueltas.` : `Son ${plata(total)}.`}</p>
            </fieldset>
          )}
          {!m.pasarela && (
            <>
              <Pronto t="PSE" d="Débito desde tu banco" />
              <Pronto t="Tarjeta" d="Crédito o débito, en la página y en la caja" />
            </>
          )}
        </div>
      )}
      <h2>Revisa tu pedido</h2>
      <section class="res">
        <div>
          <small>{mesa ? 'Te lo llevamos a' : como === 'llevar' ? 'Lo recoges en' : 'Va para'}</small>
          <b>{mesa ? PUNTO[punto] : como === 'llevar' ? s.direccion : d.direccion}</b>
        </div>
        <A a="/pedido/2" ir={ir}>
          Cambiar
        </A>
      </section>
      {cuando && (
        <section class="res">
          <div>
            <small>{como === 'domicilio' ? 'Te llega' : mesa ? 'Te lo llevamos' : 'Estaría listo'}</small>
            <b>{cuando}</b>
          </div>
        </section>
      )}
      <section class="res">
        <div>
          <small>A nombre de</small>
          <b>
            {d.nombre}
            {!mesa && `, ${tel(cel)}`}
          </b>
        </div>
        <A a="/pedido/3" ir={ir}>
          Cambiar
        </A>
      </section>
      <dl>
        {lineas.map((l) => (
          <div key={l.k}>
            <dt>
              {l.qty} {de(l.id).nombre}
              {(l.sin.length > 0 || l.extras.length > 0) && (
                <small>
                  {[
                    l.sin.length ? `Sin ${bajo(l.sin.join(', '))}` : '',
                    ...l.extras.map((x) => `con ${(x === COMBO ? 'papas y gaseosa' : de(x).corto).toLowerCase()}`),
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </small>
              )}
            </dt>
            <dd>{plata(valor(m, l, s.id))}</dd>
          </div>
        ))}
        {como === 'domicilio' && (
          <div>
            <dt>Domicilio</dt>
            <dd>{dom ? plata(dom) : 'Sin costo'}</dd>
          </div>
        )}
        <div class="tot">
          <dt>Total</dt>
          <dd>{plata(total)}</dd>
        </div>
      </dl>
      <p class="gris">
        Al seguir aceptas los{' '}
        <A a="/terminos" ir={ir}>
          términos
        </A>{' '}
        y el{' '}
        <A a="/datos" ir={ir}>
          tratamiento de tus datos
        </A>
        .
      </p>
      <Pie
        t={va ? 'Enviando' : pago === 'efectivo' ? 'Pedir' : 'Ir a pagar'}
        no={va || !s.abierto || !hay.length || e.lejos}
        fn={() => void enviar()}
      />
    </main>
  );
}
