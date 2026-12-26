// Todo el pedido en una sola pantalla: qué, a dónde, a nombre de quién y cómo se paga. Lo que ya se sabe no se vuelve a preguntar.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PedidoNuevo, Seguimiento } from '../src/tipos';
import { envio, GRATIS_MIN, type Lugar } from '../../src/nucleo/cerca';
import {
  acabado,
  bajo,
  COMBO,
  EXTRAS,
  laHora,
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
import { Boton, Encaje, Foto, Prensado, vibra } from './piezas';
import { Escenario } from './Escenario';
import { A, estadoSede, Hueco, tel, wa, type Ir } from './Sitio';
import { Servido } from './Vitrina';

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
            <span class="lin-f">
              <Servido p={p} m="8rem" />
            </span>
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
  const canales = (['aqui', 'domicilio', 'llevar'] as Canal[]).filter(
    (c) => s.canales.includes(c) && (punto && !s.para ? c !== 'domicilio' : c !== 'aqui'),
  );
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
    falta1 = como === 'domicilio' && s.domicilio > 0 && !donde.lugar && donde.cerca === undefined,
    dom = falta1 ? 0 : e.valor, // no se suma un domicilio que todavía no se sabe
    total = sub + (hay.length ? dom : 0);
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
  const porWa = !hay.length; // la página todavía no cobra aquí: el pedido sale escrito por WhatsApp
  /** lo primero que falta, y dónde está */
  const falta: [string, string] | null =
    como === 'domicilio' && d.direccion.trim().length < 8
      ? ['Escribe la dirección completa, con el barrio', '#c-dir']
      : falta1 && !porWa
        ? ['Dinos qué tan lejos estás, para saber cuánto vale el domicilio', '.lejos button']
        : !d.nombre.trim()
          ? ['Escribe tu nombre', '#c-nom']
          : !mesa && !porWa && !/^3\d{9}$/.test(cel)
            ? ['Escribe tu celular: son 10 números', '#c-cel']
            : null;
  const cuando = s.para
    ? `Desde ${laHora(s.abre)}, cuando abrimos`
    : s.demora
      ? `En unos ${s.demora + (como === 'domicilio' ? (s.camino ?? 0) : 0)} minutos`
      : '';
  const poco = como === 'domicilio' && !!s.minimo && sub < s.minimo;
  const caja = useRef<HTMLElement>(null);
  // un enlace viejo o un aviso puede traer a una parte del pedido
  useEffect(() => {
    if (paso > 1) caja.current?.querySelector(['#p-entrega', '#p-datos', '#p-pago'][paso - 2])?.scrollIntoView();
    else scrollTo(0, 0);
  }, [paso]);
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
  const mensaje = () =>
    [
      `Hola, soy ${d.nombre.trim()}. Quiero pedir:`,
      ...lineas.map(
        (l) =>
          `${l.qty} ${de(l.id).nombre}${l.sin.map((x) => `, sin ${bajo(x)}`).join('')}${l.extras
            .map((x) => `, con ${(x === COMBO ? 'papas y gaseosa' : de(x).corto).toLowerCase()}`)
            .join('')}${l.nota ? ` (${l.nota})` : ''}`,
      ),
      como === 'domicilio' ? `Domicilio a ${d.direccion.trim().replace(/\s+/g, ' ')}` : mesa ? `Estoy en ${PUNTO[punto]}` : 'Paso por él',
      nota.trim() && `Nota: ${nota.trim()}`,
      `Son ${plata(sub)}${como === 'domicilio' ? ' más el domicilio' : ''}.`,
    ]
      .filter(Boolean)
      .join('\n');
  const enviar = async () => {
    if (falta) {
      setErr(falta[0]);
      vibra([20, 40, 20]);
      const x = caja.current?.querySelector<HTMLElement>(falta[1]);
      x?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      x?.focus({ preventScroll: true });
      return;
    }
    if (porWa) {
      memoria.poner('pz.yo', d);
      memoria.poner('pz.siempre', { sede: s.id, l: lineas });
      open(wa(s.whatsapp, mensaje()), '_blank', 'noopener');
      return;
    }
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
      <Hueco g="$0" t="Aquí va tu pedido" d="Escoge un plato y aparece con su precio.">
        <Boton c="g" onClick={() => ir('/carta')}>
          Ver la carta
        </Boton>
      </Hueco>
    );
  const ef: [string, string] = mesa
    ? ['En la caja, en efectivo', 'Di tu número, pagas y te lo prenzamos']
    : como === 'llevar'
      ? ['Efectivo al recoger', `Pagas cuando pases por ${s.nombre}`]
      : ['Efectivo contra entrega', 'Pagas cuando te llegue. Puede que te llamemos para confirmar'];
  const billetes = [20000, 50000, 100000].filter((x) => x > total);
  const poner = (k: keyof Datos) => (x: { currentTarget: { value: string } }) => {
    setD({ ...d, [k]: x.currentTarget.value });
    if (err) setErr('');
  };
  const no = va || !s.abierto || poco || e.lejos;
  return (
    <main class="paso" ref={caja}>
      <Escenario m={m} lineas={lineas} como={como} key={como} />
      <h1>Tu pedido</h1>
      <Lineas m={m} s={s} lineas={lineas} setLineas={setLineas} cambiar={cambiar} />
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
            <b>{de(sinCombo.id).corto} con papas y gaseosa</b>
            <small>+{plata(combo.precio[s.id])}</small>
          </span>
          <i class="marca" />
        </button>
      )}
      <p>
        <A a="/carta" ir={ir}>
          Agregar otro plato
        </A>
      </p>

      <section id="p-entrega" class="parte">
        <h2>{mesa ? `Para la ${PUNTO[punto].toLowerCase()}` : 'Entrega'}</h2>
        {canales.length > 1 && (
          <div class="sel" role="group" aria-label="Cómo lo quieres">
            {canales.map((c) => (
              <button
                type="button"
                key={c}
                aria-pressed={como === c}
                onClick={() => {
                  vibra(8);
                  setCanal(c);
                  setErr('');
                }}
              >
                {c === 'aqui' ? 'Comer aquí' : c === 'llevar' ? 'Paso por él' : 'A domicilio'}
              </button>
            ))}
          </div>
        )}
        {como === 'domicilio' && (
          <label class="campo">
            <span>¿A dónde lo llevamos?</span>
            <textarea
              id="c-dir"
              rows={2}
              autocomplete="street-address"
              maxLength={160}
              value={d.direccion}
              onInput={poner('direccion')}
              placeholder="Dirección, torre, apartamento y barrio"
            />
          </label>
        )}
        {como === 'domicilio' && !porWa && (s.domicilio > 0 || !!s.maxMin) && (
          <div class="lejos">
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
              <>
                {s.domicilio > 0 && hasta > 0 && (
                  <fieldset>
                    <legend>¿Qué tan lejos estás de {s.nombre}?</legend>
                    <div class="dos">
                      {[true, false].map((c) => (
                        <button
                          type="button"
                          key={`${c}`}
                          class="gr"
                          aria-pressed={donde.cerca === c}
                          onClick={() => {
                            vibra(8);
                            setErr('');
                            setDonde({ cerca: c });
                          }}
                        >
                          <span>
                            <b>{c ? 'Cerca' : 'Más lejos'}</b>
                            <small>{c ? `Menos de ${hasta} minutos a pie. Sin costo` : `Domicilio: ${plata(s.domicilio)}`}</small>
                          </span>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
                <button type="button" class="link" disabled={gps === 'busca'} onClick={ubicar}>
                  {gps === 'busca' ? 'Buscándote' : 'No sé, usa mi ubicación'}
                </button>
              </>
            )}
            {gps === 'no' && <p class="gris">No pudimos ver tu ubicación. Dinos tú si estás cerca.</p>}
            {donde.lugar && (
              <button
                type="button"
                class="link"
                onClick={() => {
                  setDonde({});
                  setGps('');
                }}
              >
                No es para donde estoy ahora
              </button>
            )}
          </div>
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
        {!punto && m.sedes.length > 1 && (
          <details class="otra-s" open={como === 'llevar'}>
            <summary>
              <span>
                {como === 'llevar' ? 'Lo recoges en' : 'Sale de'} <b>{s.nombre}</b>
                <small>{estadoSede(s)}</small>
              </span>
              <em>Cambiar</em>
            </summary>
            <div>
              {m.sedes.map((x) => (
                <Grande key={x.id} t={x.nombre} d={`${x.direccion}. ${estadoSede(x)}`} on={x.id === s.id} fn={() => setSede(x.id)} />
              ))}
            </div>
          </details>
        )}
        {cuando && s.abierto && !s.para && (
          <p class="cuando">
            <span>{como === 'domicilio' ? 'Te llega' : mesa ? 'Te lo llevamos' : 'Está listo'}</span>
            <b>{cuando}</b>
          </p>
        )}
        {s.abierto && s.para && (
          <p class="aviso">
            {s.nombre} abre a {laHora(s.abre)}. {porWa ? 'Lo hacemos' : 'Pagas ahora y lo hacemos'} de primero cuando abramos.
          </p>
        )}
        {poco && (
          <p class="aviso">
            El domicilio es desde {plata(s.minimo!)}. Te faltan {plata(s.minimo! - sub)}.
          </p>
        )}
      </section>

      <section id="p-datos" class="parte">
        <h2>¿A nombre de quién?</h2>
        <label class="campo">
          <span>Tu nombre</span>
          <input id="c-nom" autocomplete="given-name" maxLength={40} enterkeyhint="next" value={d.nombre} onInput={poner('nombre')} />
        </label>
        {!mesa && !porWa && (
          <label class="campo">
            <span>Tu celular</span>
            <input id="c-cel" type="tel" inputMode="tel" autocomplete="tel-national" maxLength={16} value={d.celular} onInput={poner('celular')} />
            <small>Solo para avisarte de este pedido.</small>
          </label>
        )}
        <label class="campo">
          <span>¿Algo para decirnos? Si quieres</span>
          <input maxLength={140} value={nota} onInput={(x) => setNota(x.currentTarget.value)} />
        </label>
      </section>

      <section id="p-pago" class="parte">
        <h2>{porWa ? 'Mándalo por WhatsApp' : '¿Cómo pagas?'}</h2>
        {porWa ? (
          <p class="aviso">
            {abre ? `${s.nombre} todavía no recibe pedidos por la página. ` : ''}Tu pedido ya queda escrito: se abre el chat de {s.nombre} y solo le
            das enviar. También puedes llamar al <a href={`tel:+57${s.whatsapp}`}>{tel(s.whatsapp)}</a>.
          </p>
        ) : (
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
          </div>
        )}
        <dl>
          <div>
            <dt>Comida</dt>
            <dd>{plata(sub)}</dd>
          </div>
          {como === 'domicilio' && (
            <div>
              <dt>Domicilio</dt>
              <dd>{porWa ? 'Lo confirmamos en el chat' : falta1 ? 'Según qué tan lejos' : dom ? plata(dom) : 'Sin costo'}</dd>
            </div>
          )}
          <div class="tot">
            <dt>{porWa && como === 'domicilio' ? 'Total, sin el domicilio' : 'Total'}</dt>
            <dd>{plata(total)}</dd>
          </div>
        </dl>
        {!porWa && (
          <p class="gris">
            Al pedir aceptas los{' '}
            <A a="/terminos" ir={ir}>
              términos
            </A>{' '}
            y el{' '}
            <A a="/datos" ir={ir}>
              tratamiento de tus datos
            </A>
            .
          </p>
        )}
      </section>
      <footer class="paso-p">
        {err && <p role="alert">{err}</p>}
        <Encaje>
          <span class="enc-t">
            <b>{plata(total)}</b>
            <small>{(falta1 || porWa) && como === 'domicilio' ? 'más el domicilio' : 'Total'}</small>
          </span>
          <Boton c={`g ${porWa ? 'verde' : ''}`} disabled={no} onClick={() => void enviar()}>
            {!s.abierto ? 'Sede en pausa' : va ? 'Enviando' : porWa ? 'Pedir por WhatsApp' : pago === 'efectivo' ? 'Pedir' : 'Ir a pagar'}
          </Boton>
        </Encaje>
      </footer>
    </main>
  );
}
