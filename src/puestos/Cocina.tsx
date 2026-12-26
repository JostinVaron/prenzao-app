import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { agotadoEn, CATEGORIAS, EXTRAS, ingredientesDe, llano, visibleEn } from '../nucleo/carta';
import { desdeCocina, unidades } from '../nucleo/cuentas';
import { mem, mutar, PRACTICA, useCarta, useNegocio, useSede } from '../nucleo/datos';
import { hora, limpiar, minutos, plural } from '../nucleo/formato';
import { hlcNow } from '../nucleo/hlc';
import { useAhora, useEtiquetas, useHoy, usePedidos } from '../nucleo/hooks';
import { anotarEnPedido, avanzar, CANAL, devolver, marcarVisto } from '../nucleo/pedidos';
import { pantallaEncendida, toque } from '../nucleo/plataforma';
import { sonar, useTimbreBloqueado } from '../nucleo/sonido';
import { hayAfan } from '../nucleo/plancha';
import { corto } from '../nucleo/redaccion';
import { BotonAyuda } from '../ayuda/BotonAyuda';
import type { Pedido, Producto, Renglon as R } from '../nucleo/tipos';
import { avisar, Boton, Campo, Fichas, Hoja, Pantalla, Renglon, useRuta, Vacio } from '../ui/kit';
import { destino } from '../ui/nav';
import { queLleva } from '../ui/pedido';

const Inventario = lazy(() => import('./Inventario').then((m) => ({ default: m.Inventario })));
// Qué está en la plancha y qué ya está hecho. Es de esta pantalla y sobrevive si la app se cierra.
type Fase = { e: 'plancha' | 'hecho'; at: number; avisado?: 1 };
const LL = PRACTICA ? 'pz.plancha.practica' : 'pz.plancha';
let fases: Record<string, Fase> = (() => {
  try {
    return JSON.parse(localStorage.getItem(LL) ?? '{}');
  } catch {
    return {};
  }
})();
const guardarFases = () => {
  const lim = Date.now() - 12 * 3600000;
  fases = Object.fromEntries(Object.entries(fases).filter(([, f]) => f.at > lim));
  try {
    localStorage.setItem(LL, JSON.stringify(fases));
  } catch {
    /* sin almacenamiento */
  }
};
const vistos = new Set<string>();
const llave = (o: { id: string; cambios?: number }) => `${o.id}/${o.cambios ?? 0}`;
const fase = (o: Pedido, i: R) => fases[`${o.id}/${i.id}/${i.productId}`];
// «hecho» es la pantalla completa de «Ya está en cocina»: un plato no puede llamarse igual
const clase = (f?: Fase) => (f?.e === 'hecho' ? 'cocido' : (f?.e ?? ''));
const ponerFase = (o: Pedido, i: R, e?: Fase['e']) => {
  const k = `${o.id}/${i.id}/${i.productId}`;
  if (e) fases[k] = { e, at: Date.now() };
  else delete fases[k];
};
type Vista = 'uno' | 'todos' | 'tandas';

export function Cocina({ puestos }: { puestos: () => void }) {
  const { r, dir, ir, volver } = useRuta<{ v: 'plancha' | 'acabo' | 'salieron' | 'inventario' }>({ v: 'plancha' });
  useEffect(() => {
    if (destino('cocina')?.v === 'inventario') ir({ v: 'inventario' });
  }, []);
  const [vista, setVista] = useState<Vista>(() => (localStorage.getItem('pz.cocina') as Vista) || 'uno');
  const n = useNegocio();
  const ahora = useAhora();
  const { cocina, hoy } = usePedidos();
  const et = useEtiquetas();
  const [foco, setFoco] = useState<string | null>(null);
  const [lleva, setLleva] = useState<string | null>(null);
  const [hablar, setHablar] = useState<Pedido | null>(null);
  const [, re] = useState(0);
  const pintar = () => {
    guardarFases();
    re((x) => x + 1);
  };
  const mudo = useTimbreBloqueado();
  const o = cocina.find((x) => x.id === foco) ?? cocina[0];
  useEffect(() => {
    void pantallaEncendida(true);
    return () => void pantallaEncendida(false);
  }, []);
  // El timbre insiste cada 20 s hasta que alguien toque la pantalla: así ningún pedido se pierde en el ruido
  const nuevos = cocina.filter((x) => !vistos.has(llave(x)));
  const hayNuevos = nuevos.map(llave).join();
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      cocina.forEach((x) => {
        if (x.source !== 'web' || x.visto || x.payStatus !== 'pagado') vistos.add(llave(x));
      });
      re((x) => x + 1);
      return;
    }
    if (!hayNuevos) return;
    sonar('nuevo');
    toque.warn();
    const t = setInterval(() => sonar('nuevo'), 20000);
    return () => clearInterval(t);
  }, [hayNuevos]);
  const visto = () => {
    if (nuevos.length) {
      nuevos.forEach((x) => {
        vistos.add(llave(x));
        if (x.source === 'web' && !x.visto) void marcarVisto(x.id);
      });
      re((x) => x + 1);
    }
  };
  // avisa una sola vez: pedido que se pasó de tiempo, y plato que ya cumplió sus minutos en la plancha
  const tarde = cocina.filter((x) => minutos(desdeCocina(x), ahora) >= n.prepTargetMin).length;
  const antes = useRef(tarde);
  useEffect(() => {
    if (tarde > antes.current) sonar('pendiente');
    antes.current = tarde;
  }, [tarde]);
  useEffect(() => {
    for (const x of cocina)
      for (const i of x.items) {
        const f = fase(x, i),
          m = mem.products.m.get(i.productId)?.minutos;
        if (f?.e === 'plancha' && m && !f.avisado && ahora - f.at >= m * 60000) {
          f.avisado = 1;
          guardarFases();
          sonar('listo');
          avisar(`Saca el ${i.name} del ${et(x)}`, 'ojo');
        }
      }
  }, [ahora]);

  const listo = async (x: Pedido) => {
    const num = et(x);
    toque.success();
    setFoco(null);
    await avanzar(x.id, 'listo');
    avisar(`${num} listo`, 'ok', {
      t: 'Deshacer',
      fn: () => {
        void devolver(x.id, 'preparando');
        setFoco(x.id);
      },
    });
  };
  const tocar = (x: Pedido, i: R) => {
    toque.tap();
    const f = fase(x, i);
    ponerFase(x, i, !f ? 'plancha' : f.e === 'plancha' ? 'hecho' : undefined);
    pintar();
  };
  const quedan = (x: Pedido) => {
    const m = n.prepTargetMin - minutos(desdeCocina(x), ahora);
    return {
      tarde: m <= 0,
      ya: m > 0 && m <= 3,
      m,
      t: m > 0 ? `Quedan ${m} min` : m === 0 ? 'Sale ya' : `Va ${-m} min tarde`,
    };
  };
  const promedio = useMemo(() => {
    const l = hoy
      .map((x) => {
        const e = x.log.find((y) => y.status === 'listo');
        return e ? (e.at - desdeCocina(x)) / 60000 : 0;
      })
      .filter((m) => m > 0 && m < 180);
    return l.length > 2 ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0;
  }, [hoy]);
  const p = { tono: 'espresso' as const, dir, nombre: r.v };

  if (r.v === 'acabo') return <SeAcabo base={p} volver={volver} />;
  if (r.v === 'inventario')
    return (
      <Pantalla {...p} tono="ajo" titulo="Inventario" volver={volver} volverT="Cocina" ayuda="inventario">
        <Suspense>
          <Inventario dueno={false} />
        </Suspense>
      </Pantalla>
    );
  if (r.v === 'salieron') return <Salieron base={p} volver={volver} hoy={hoy} et={et} />;
  const Vistas = (
    <div className="vistas" data-g="vistas" role="group" aria-label="Cómo ver los pedidos">
      {(
        [
          ['uno', 'Uno'],
          ['todos', 'Todos'],
          ['tandas', 'Tandas'],
        ] as [Vista, string][]
      ).map(([v, t]) => (
        <button
          type="button"
          key={v}
          aria-pressed={vista === v}
          onClick={() => {
            toque.tap();
            setVista(v);
            localStorage.setItem('pz.cocina', v);
          }}
        >
          {t}
        </button>
      ))}
    </div>
  );
  const Plato = (x: Pedido, i: R, primero: boolean) => {
    const f = fase(x, i),
      m = f ? minutos(f.at, ahora) : 0;
    return (
      <div key={i.id} className={`cosa ${clase(f)}`}>
        <button
          type="button"
          data-g={primero ? 'cosa' : undefined}
          aria-label={`${i.qty} ${i.name}, ${f?.e === 'hecho' ? 'hecho' : f ? 'en la plancha' : 'sin empezar'}`}
          onClick={() => tocar(x, i)}
        >
          <span className="q pr">{i.qty}</span>
          <span className="que">
            <Nombre n={i.name} />
            {i.extras?.map((e) => (
              <span className="mas" key={e.productId}>
                con {e.name.toLowerCase()}
              </span>
            ))}
            {i.note && <span className="nota-c">{limpiar(i.note)}</span>}
            {f && <span className="fase">{f.e === 'hecho' ? 'Hecho' : `En la plancha${m ? `, ${m} min` : ''}`}</span>}
          </span>
        </button>
        <button
          type="button"
          className="lleva"
          data-g={primero ? 'lleva' : undefined}
          onClick={() => {
            toque.tap();
            setLleva(i.productId);
          }}
        >
          Qué lleva
        </button>
      </div>
    );
  };
  const Herramientas = (
    <div className="acc3">
      <Boton tono="espresso" onClick={() => ir({ v: 'acabo' })}>
        Se acabó
      </Boton>
      <Boton tono="espresso" onClick={() => ir({ v: 'salieron' })}>
        Ya salieron
      </Boton>
      <Boton tono="espresso" onClick={() => ir({ v: 'inventario' })}>
        Inventario
      </Boton>
    </div>
  );
  const siguen = cocina.filter((x) => x.id !== o?.id);
  const todoHecho = !!o && o.items.every((i) => fase(o, i)?.e === 'hecho');
  const cambio = o?.cambios && o.log.some((e) => e.status === 'cambio' && e.detail !== 'Datos del pedido' && ahora - e.at < 5 * 60000);

  return (
    <div style={{ height: '100%' }} onPointerDown={visto}>
      <Pantalla {...p} titulo="Cocina" volver={puestos} volverT="Puestos" fondo="var(--espresso)" sangre extra={Vistas} ayuda="cocina">
        {!o ? (
          <div className="vacio claro">
            <span className="pr">Todo salió</span>
            <p>
              {mudo ? 'Toca la pantalla una vez para prender el timbre.' : 'Cuando entre un pedido suena el timbre.'}
              {promedio > 0 && ` Hoy salen en ${promedio} min en promedio.`}
            </p>
            <div className="acc3">
              <Boton tono="suave" onClick={() => ir({ v: 'acabo' })}>
                Se acabó
              </Boton>
              <Boton tono="suave" onClick={() => ir({ v: 'salieron' })}>
                Ya salieron
              </Boton>
              <Boton tono="suave" onClick={() => ir({ v: 'inventario' })}>
                Inventario
              </Boton>
            </div>
          </div>
        ) : vista === 'tandas' ? (
          <Tandas cocina={cocina} et={et} pintar={pintar} pie={Herramientas} />
        ) : vista === 'todos' ? (
          <div className="todos">
            {cocina.map((x) => {
              const t = quedan(x);
              return (
                <article key={x.id} className={t.tarde ? 'tarde' : ''}>
                  <button
                    type="button"
                    onClick={() => {
                      toque.tap();
                      setFoco(x.id);
                      setVista('uno');
                    }}
                  >
                    <b className="num pr">{et(x)}</b>
                    <span>
                      {CANAL[x.channel]}
                      <br />
                      {!vistos.has(llave(x)) ? 'Nuevo' : t.t}
                    </span>
                  </button>
                  {x.customer?.urgent && <span className="nota-c">Con afán</span>}
                  <ul>
                    {x.items.map((i) => (
                      <li key={i.id} className={clase(fase(x, i))}>
                        <button type="button" onClick={() => tocar(x, i)}>
                          <b>{i.qty}</b>
                          <span>
                            {i.name}
                            {i.extras?.map((e) => ` con ${e.name.toLowerCase()}`)}
                            {i.note && <em>{limpiar(i.note)}</em>}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {x.note && <span className="nota-c">{limpiar(x.note)}</span>}
                  <Boton tono="naranja" ancho onClick={() => void listo(x)}>
                    Listo el {et(x)}
                  </Boton>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="coc">
            <section className="foco-w">
              <div className="foco" key={o.id}>
                <div className={`foco-cab ${quedan(o).tarde ? 'va-tarde' : quedan(o).ya ? 'ya-casi' : ''}`}>
                  <div className={`reloj ${quedan(o).tarde ? 'tarde' : ''}`}>
                    <div className="num" style={{ fontSize: et(o).length > 2 ? '3.25rem' : undefined }}>
                      {et(o)}
                    </div>
                  </div>
                  <div className="de">
                    <b>{CANAL[o.channel]}</b>
                    <span className={quedan(o).tarde ? 'cuanto tarde' : 'cuanto'}>{quedan(o).t}</span>
                    {(unidades(o.items) > 1 || o.customer?.name) && (
                      <span className="chico">
                        {[unidades(o.items) > 1 ? `${unidades(o.items)} en total` : '', limpiar(o.customer?.name ?? '')].filter(Boolean).join(', ')}
                      </span>
                    )}
                  </div>
                </div>
                {o.customer?.urgent && <span className="nota-c">Con afán</span>}
                {cambio && <span className="nota-c">Cambió, revísalo otra vez</span>}
                <div className={`platos p${Math.min(5, o.items.length)}`}>{o.items.map((i, k) => Plato(o, i, !k))}</div>
                {o.note && <span className="nota-c">{limpiar(o.note)}</span>}
              </div>
              <div className="foco-pie enc">
                <button type="button" className="btn avisa" data-g="avisar" onClick={() => setHablar(o)}>
                  <span>
                    Avisar
                    <br />a caja
                  </span>
                </button>
                <button type="button" className={`btn listo ${todoHecho ? 'ya' : ''}`} data-g="listo" onClick={() => void listo(o)}>
                  <span>Listo el {et(o)}</span>
                </button>
              </div>
            </section>
            <aside className="siguen-w">
              <div className="siguen">
                <h2>
                  {!siguen.length ? 'No sigue nadie' : siguen.length === 1 ? 'Sigue' : `Siguen ${siguen.length}`}
                  {siguen.length > 0 && <span className="solo-cel">: {siguen.slice(0, 4).map(et).join(', ')}</span>}
                </h2>
                {siguen.map((x) => (
                  <button
                    type="button"
                    className={`reng sigue-c ${quedan(x).tarde ? 'va-tarde' : ''}`}
                    key={x.id}
                    onClick={() => (toque.tap(), setFoco(x.id))}
                  >
                    <b className="num">{et(x)}</b>
                    <span className="t">
                      {x.items.map((i) => (
                        <span key={i.id}>
                          <b>{i.qty}</b> {i.name}
                          {i.note && <em>, {limpiar(i.note).toLowerCase()}</em>}
                        </span>
                      ))}
                    </span>
                    <span className="min" aria-label={quedan(x).t}>
                      <b>{!vistos.has(llave(x)) ? 'Nuevo' : quedan(x).m > 0 ? quedan(x).m : quedan(x).m === 0 ? 'Ya' : `+${-quedan(x).m}`}</b>
                      {vistos.has(llave(x)) && quedan(x).m !== 0 && <small>{quedan(x).m > 0 ? 'min' : 'tarde'}</small>}
                    </span>
                  </button>
                ))}
                {mudo && <div className="ojo">Toca la pantalla para prender el timbre.</div>}
              </div>
              {hayAfan(cocina.length, tarde) && <BotonAyuda tema="cocina" texto="Se juntaron. ¿Por dónde empiezo?" />}
              <div className="sig-pie">
                <button type="button" data-g="acabo" onClick={() => ir({ v: 'acabo' })}>
                  Se acabó
                </button>
                <button type="button" onClick={() => ir({ v: 'salieron' })}>
                  Ya salieron
                </button>
                <button type="button" onClick={() => ir({ v: 'inventario' })}>
                  Inventario
                </button>
              </div>
            </aside>
          </div>
        )}
      </Pantalla>
      <QueLleva id={lleva} cerrar={() => setLleva(null)} />
      <AvisarCaja o={hablar} num={hablar ? et(hablar) : ''} cerrar={() => setHablar(null)} />
    </div>
  );
}

const FAMILIA = /^(Prenzao|Hamburguesa|Hot dog|Salchipapa|Patac[oó]n)\s+(?=\S)/i;
/** A dos metros se lee lo que distingue un plato de otro: la familia va chica y el nombre llena el renglón. */
export function Nombre({ n }: { n: string }) {
  const f = n.match(FAMILIA)?.[1],
    r = f ? n.slice(f.length).trim() : n,
    larga = Math.max(...r.split(' ').map((x) => x.length)),
    lineas = r.length > 13 ? 2 : 1;
  return (
    <span className="nom" style={{ '--em': (lineas > 1 ? Math.max(larga, Math.ceil(r.length / 2) + 1) : r.length) * 0.66 } as React.CSSProperties}>
      {f && <small>{f} </small>}
      <b>{r}</b>
    </span>
  );
}

/** Junta los platos iguales de todos los pedidos: una sola pasada por la plancha en vez de cuatro. */
function Tandas({ cocina, et, pintar, pie }: { cocina: Pedido[]; et: (o: Pedido) => string; pintar: () => void; pie: React.ReactNode }) {
  const m = new Map<string, { n: number; ya: number; l: { o: Pedido; i: R }[] }>();
  for (const o of cocina)
    for (const i of o.items) {
      const f = fase(o, i)?.e;
      if (f === 'hecho') continue;
      const x = m.get(i.name) ?? { n: 0, ya: 0, l: [] };
      x.n += i.qty;
      if (f) x.ya += i.qty;
      x.l.push({ o, i });
      m.set(i.name, x);
    }
  const ex = new Map<string, number>();
  for (const o of cocina) for (const i of o.items) i.extras?.forEach((e) => ex.set(e.name, (ex.get(e.name) ?? 0) + i.qty));
  const poner = (l: { o: Pedido; i: R }[], e: Fase['e']) => {
    toque.tap();
    l.forEach(({ o, i }) => ponerFase(o, i, e));
    pintar();
  };
  return (
    <div className="tandas">
      {[...m]
        .sort((a, b) => b[1].n - a[1].n)
        .map(([k, x]) => (
          <div className={`cosa ${x.ya === x.n ? 'plancha' : ''}`} key={k}>
            <div className="fijo">
              <span className="q pr">{x.n}</span>
              <span className="que">
                {k}
                <span className="mas">
                  {x.l
                    .map(({ o, i }) => `${et(o)}${i.qty > 1 ? ` (${i.qty})` : ''}${i.note ? `: ${limpiar(i.note).toLowerCase()}` : ''}`)
                    .join('  ·  ')}
                </span>
              </span>
            </div>
            {x.ya < x.n ? (
              <Boton tono="naranja" onClick={() => poner(x.l, 'plancha')}>
                A la plancha
              </Boton>
            ) : (
              <Boton tono="dorado" onClick={() => poner(x.l, 'hecho')}>
                {x.n > 1 ? 'Ya están' : 'Ya está'}
              </Boton>
            )}
          </div>
        ))}
      {!m.size && (
        <div className="vacio claro">
          <span className="pr">Todo hecho</span>
          <p>Vuelve a «Uno» y toca Listo en cada pedido.</p>
        </div>
      )}
      {ex.size > 0 && <p className="aparte">Aparte: {[...ex].map(([k, v]) => `${v} ${k.toLowerCase()}`).join(', ')}.</p>}
      <div className="claras">{pie}</div>
    </div>
  );
}

function QueLleva({ id, cerrar }: { id: string | null; cerrar: () => void }) {
  const p = useCarta().find((x) => x.id === id);
  const l = p ? ingredientesDe(p) : [];
  return (
    <Hoja abierta={!!p} tono="espresso" cerrar={cerrar} volverT="Cocina" titulo={p?.short}>
      {l.length ? (
        <ul className="ingr">
          {l.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      ) : (
        <p>Este plato no tiene ingredientes escritos.</p>
      )}
      {p?.porConfirmar && (
        <div className="ojo">Sin confirmar: la carta y el menú de noviembre no dicen lo mismo. El dueño lo corrige en Negocio, La carta.</div>
      )}
      {p?.minutos ? <p className="grande">{p.minutos} min en la plancha</p> : null}
      {p?.receta ? (
        <>
          <h2 className="sub">Cómo se hace</h2>
          <p className="receta">{p.receta}</p>
        </>
      ) : (
        <p className="apunte" style={{ marginTop: '1.5rem' }}>
          Se puede escribir cómo se hace y cuántos minutos va en la plancha, en Negocio, La carta.
        </p>
      )}
    </Hoja>
  );
}

const FRASES = ['Se demora 5 minutos más', 'Se demora 10 minutos más', 'Vengan por este pedido', 'Necesito ayuda en la cocina'];
function AvisarCaja({ o, num, cerrar }: { o: Pedido | null; num: string; cerrar: () => void }) {
  const [t, setT] = useState('');
  const mandar = async (m: string) => {
    cerrar();
    setT('');
    await anotarEnPedido(o!.id, m, 'aviso');
    toque.success();
    avisar('La caja ya lo está viendo');
  };
  return (
    <Hoja
      abierta={!!o}
      tono="espresso"
      cerrar={cerrar}
      volverT="Cocina"
      titulo={`Avisar del ${num}`}
      pie={
        t.trim() ? (
          <Boton g onClick={() => void mandar(t.trim())}>
            Enviar
          </Boton>
        ) : undefined
      }
    >
      {FRASES.map((f) => (
        <Renglon key={f} t={f} onClick={() => void mandar(f)} />
      ))}
      <Campo t="O escribe otra cosa">
        <input className="entrada" value={t} onChange={(e) => setT(e.target.value)} />
      </Campo>
    </Hoja>
  );
}

type Base = { tono: 'espresso'; dir: '' | 'ade' | 'atr'; nombre: string };
function Salieron({ base, volver, hoy, et }: { base: Base; volver: () => void; hoy: Pedido[]; et: (o: Pedido) => string }) {
  const l = hoy
    .map((o) => ({ o, at: [...o.log].reverse().find((e) => e.status === 'listo')?.at ?? 0 }))
    .filter((x) => x.at && x.o.status !== 'preparando' && x.o.status !== 'cancelado')
    .sort((a, b) => b.at - a.at)
    .slice(0, 12);
  return (
    <Pantalla {...base} titulo="Ya salieron" volver={volver} volverT="Cocina">
      {l.map(({ o, at }) => (
        <Renglon key={o.id} num={et(o)} t={`A las ${hora(at)}`} sub={queLleva(o)}>
          <Boton
            tono="suave"
            onClick={() => {
              void devolver(o.id, 'preparando');
              avisar(`El ${et(o)} volvió a la cocina`);
              volver();
            }}
          >
            Devolver
          </Boton>
        </Renglon>
      ))}
      {!l.length && <Vacio t="Aún no sale ninguno" />}
    </Pantalla>
  );
}

const ponerAgotado = (p: Producto, sede: string, v?: string) =>
  mutar('products', p.id, (c) => c && { ...c, porSede: { ...c.porSede, [sede]: { ...c.porSede?.[sede], agotado: v, _h: hlcNow() } } });
export function alternarAgotado(p: Producto, sede: string, dia: string) {
  toque.tap();
  void ponerAgotado(p, sede, agotadoEn(p, sede, dia) ? undefined : dia);
}

/** Se acaba la tocineta, no «la hamburguesa especial»: se marca el ingrediente y caen todos los que lo llevan. */
export function SeAcabo({ base, volver, volverT = 'Cocina' }: { base: Base; volver: () => void; volverT?: string }) {
  const sede = useSede();
  const dia = useHoy();
  const [por, setPor] = useState<'ing' | 'plato'>('ing');
  const [ing, setIng] = useState<{ n: string; l: Producto[]; no: string[] } | null>(null);
  const carta = useCarta().filter((p) => visibleEn(p, sede.id));
  const ings = useMemo(() => {
    const comida = carta.filter((p) => p.category !== EXTRAS && p.category !== 'bebidas');
    const m = new Map<string, { n: string; l: Producto[]; no: string[] }>();
    // se agrupa por el nombre de cocina: «Jugosa carne desmechada» y «carne desmechada» son la misma
    for (const p of comida)
      for (const i of ingredientesDe(p)) {
        const c = corto(i),
          k = llano(c),
          x = m.get(k);
        if (!x) m.set(k, { n: c, l: [p], no: [] });
        else if (!x.l.includes(p)) x.l.push(p);
      }
    return [...m.values()].sort((a, b) => b.l.length - a.l.length || (a.n < b.n ? -1 : 1));
  }, [carta]);
  return (
    <Pantalla {...base} titulo="¿Qué se acabó?" volver={volver} volverT={volverT}>
      <Fichas
        valor={por}
        opciones={[
          { v: 'ing', t: 'Un ingrediente' },
          { v: 'plato', t: 'Un plato' },
        ]}
        poner={setPor}
      />
      <p className="apunte" style={{ marginTop: '1rem' }}>
        La caja deja de ofrecerlo de inmediato. Mañana vuelve solo.
      </p>
      {por === 'ing' ? (
        <div className="dos">
          {ings.map((x) => {
            const a = x.l.every((p) => agotadoEn(p, sede.id, dia));
            return (
              <Renglon
                key={x.n}
                t={x.n}
                sub={a ? 'Se acabó hoy' : `Lo ${x.l.length === 1 ? 'lleva' : 'llevan'} ${plural(x.l.length, 'plato', 'platos')}`}
              >
                <Boton
                  tono={a ? 'dorado' : 'suave'}
                  onClick={() => {
                    if (a) {
                      toque.tap();
                      x.l.forEach((p) => void ponerAgotado(p, sede.id));
                    } else setIng({ ...x, no: [] });
                  }}
                >
                  {a ? 'Ya hay' : 'Se acabó'}
                </Boton>
              </Renglon>
            );
          })}
        </div>
      ) : (
        CATEGORIAS.map((c) => {
          const l = carta.filter((p) => p.category === c.id);
          return l.length ? (
            <section key={c.id}>
              <h2 className="sub">{c.nombre}</h2>
              <div className="dos">
                {l.map((p) => {
                  const a = agotadoEn(p, sede.id, dia);
                  return (
                    <Renglon key={p.id} t={p.short} sub={a ? 'Se acabó hoy' : undefined}>
                      <Boton tono={a ? 'dorado' : 'suave'} onClick={() => alternarAgotado(p, sede.id, dia)}>
                        {a ? 'Ya hay' : 'Se acabó'}
                      </Boton>
                    </Renglon>
                  );
                })}
              </div>
            </section>
          ) : null;
        })
      )}
      <Hoja
        abierta={!!ing}
        tono="espresso"
        cerrar={() => setIng(null)}
        titulo={`Sin ${ing?.n.toLowerCase()}`}
        sub="Estos platos dejan de venderse hoy. Quita la marca a los que sí puedas hacer sin eso."
        pie={
          ing && (
            <Boton
              g
              disabled={ing.no.length === ing.l.length}
              onClick={() => {
                ing.l.filter((p) => !ing.no.includes(p.id)).forEach((p) => void ponerAgotado(p, sede.id, dia));
                avisar(`${plural(ing.l.length - ing.no.length, 'plato', 'platos')} fuera por hoy`);
                setIng(null);
              }}
            >
              Dejar de vender {ing.l.length - ing.no.length}
            </Boton>
          )
        }
      >
        {ing?.l.map((p) => (
          <Renglon
            key={p.id}
            t={p.name}
            marcado={!ing.no.includes(p.id)}
            onClick={() => setIng({ ...ing, no: ing.no.includes(p.id) ? ing.no.filter((x) => x !== p.id) : [...ing.no, p.id] })}
          />
        ))}
      </Hoja>
    </Pantalla>
  );
}
