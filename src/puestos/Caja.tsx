import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { pedirPermiso } from '../acceso/Autorizar';
import { Signo } from '../marca/Signo';
import { agotadoEn, CATEGORIAS, COMBO, EXTRAS, llano, precioEn, visibleEn } from '../nucleo/carta';
import { masVendidos, resumenItems, saldo, sinPagar, unidades, valorRenglon } from '../nucleo/cuentas';
import { anotar, cortoId, mem, PRACTICA, useCarta, useNegocio, useSede, useTabla, verSede } from '../nucleo/datos';
import { celular, dinero, hora, limpiar, plural, soloDigitos } from '../nucleo/formato';
import { useAhora, useAncho, useEtiquetas, useHoy, usePedidos } from '../nucleo/hooks';
import { leerWhatsApp } from '../nucleo/lector';
import { avanzar, crearPedido, editarPedido, pagar, turnoAbierto } from '../nucleo/pedidos';
import { alCompartir, leerPortapapeles, toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import type { Canal, Pedido, Producto, Renglon as R } from '../nucleo/tipos';
import { Cobrar, type Cobrado } from '../ui/cobrar';
import { Mirar } from '../ui/arriba';
import { motor, useEsperan, type Esperando } from '../nucleo/sync/estado';
import { Burbuja } from '../ui/burbuja';
import {
  aBorrador,
  agregar,
  dejarEnEspera,
  descuentoDe,
  domicilioDe,
  editarEnComanda,
  limpiarComanda,
  notasDe,
  ponerComanda,
  ponerRenglon,
  retomar,
  totalComanda,
  useComanda,
  useEspera,
  verComanda,
} from '../ui/comanda';
import { Escaner } from '../ui/escaner';
import { Foto } from '../ui/foto';
import { Hecho } from '../ui/hecho';
import {
  avisar,
  Boton,
  Campo,
  CampoPlata,
  Contador,
  Enlace,
  Fichas,
  Grupo,
  Hoja,
  Interruptor,
  Pantalla,
  Precio,
  Renglon,
  useRuta,
  Vacio,
  type Tono,
} from '../ui/kit';
import { avanzarConDeshacer, deQuien, estadoCorto, queLleva, VerPedido } from '../ui/pedido';
import { CajaDelDia } from './CajaDelDia';

type Ruta = {
  v: 'tomar' | 'cuenta' | 'cobrar' | 'hecho' | 'menu' | 'espera' | 'whatsapp' | 'entregar' | 'porcobrar' | 'pedidos' | 'pedido' | 'dia' | 'abrir';
  id?: string;
  hecho?: { numero: string; titulo: string; cambio: number; tono: 'naranja' | 'verde' };
};
let compartido: string | null = null;
alCompartir((t) => {
  compartido = t;
  dispatchEvent(new Event('pz:compartido'));
});

export function Caja({ puestos, aDomicilios, aLaPlata }: { puestos: () => void; aDomicilios: () => void; aLaPlata?: boolean }) {
  const { r, dir, ir, volver, irA, inicio } = useRuta<Ruta>({ v: 'tomar' });
  useEffect(() => {
    if (aLaPlata) irA({ v: turnoAbierto(mem.turnos.todos(), verSede().id) ? 'dia' : 'abrir' });
  }, []);
  const c = useComanda();
  const sede = useSede();
  const et = useEtiquetas();
  const pedidos = useTabla('orders');
  const turnos = useTabla('turnos');
  const { listos, porCobrar, hoy } = usePedidos();
  const mano = listos.filter((o) => o.channel !== 'domicilio');
  const sueltos = porCobrar.filter((o) => o.channel !== 'domicilio' || o.status === 'entregado' || sinPagar(o));
  const web = useEsperan().filter((e) => e.sede === sede.id);
  const [mira, setMira] = useState<Esperando | null>(null);
  const base = { tono: 'naranja' as Tono, dir, nombre: `${r.v}${r.id ?? ''}` };
  const n = unidades(c.items);
  const total = totalComanda(c);
  const espera = useEspera();
  const ancho = useAncho();
  const ahora = useAhora();
  const neg = useNegocio();
  const [bur, setBur] = useState<string | null>(null);
  const [datos, setDatos] = useState<false | 'ver' | 'cobrar'>(false);
  const falta = c.channel === 'domicilio' && c.address.trim().length < 5;

  const leer = (t: string) => {
    const l = leerWhatsApp(t, mem.products.todos(), sede.id);
    if (!l.items.length && !l.faltan?.length) {
      sonar('no');
      avisar('No encontré ningún plato en ese mensaje', 'ojo');
      return;
    }
    const antes = verComanda();
    const cl = mem.customers.m.get(l.customer.phone ?? '');
    const dir = limpiar(l.customer.address ?? '');
    ponerComanda({
      items: l.items.map(({ sure, ...x }) => (void sure, x)),
      dudas: l.items.filter((x) => !x.sure).map((x) => x.id),
      faltan: l.faltan,
      channel: l.isDelivery || dir ? 'domicilio' : 'llevar',
      name: limpiar(l.customer.name ?? cl?.name ?? ''),
      phone: l.customer.phone ?? '',
      address: dir || (l.isDelivery ? limpiar(cl?.address ?? '') : ''),
      urgent: !!l.customer.urgent,
      fee: null,
      descuento: 0,
      regalo: undefined,
      note: '',
      source: l.structured ? 'link' : 'whatsapp',
      editando: undefined,
      pagaCon: l.payMethod ? { metodo: l.payMethod, cuenta: l.payAccount, billete: l.cashReceived } : undefined,
    });
    if (antes.items.length)
      avisar('Se cambió el pedido que tenías abierto', 'ok', {
        t: 'Deshacer',
        fn: () => ponerComanda({ dudas: undefined, faltan: undefined, ...antes }),
      });
    ancho ? inicio() : irA({ v: 'cuenta' });
  };
  useEffect(() => {
    const f = () => {
      if (compartido) {
        const t = compartido;
        compartido = null;
        leer(t);
      }
    };
    f();
    addEventListener('pz:compartido', f);
    return () => removeEventListener('pz:compartido', f);
  }, []);

  const terminar = async ({ pagos, cambio, pagaCon }: Cobrado) => {
    if (r.id) {
      const estaba = pedidos.find((x) => x.id === r.id);
      if (!pagos.length) return volver();
      const o = await pagar(r.id, pagos);
      if (!o) return volver();
      if (pagos.length) sonar('cobrado');
      if (pagos.length && o.status === 'listo' && o.channel !== 'domicilio') await avanzar(o.id, 'entregado');
      return pagos.length
        ? irA({
            v: 'hecho',
            hecho: { numero: et(o), titulo: estaba && sinPagar(estaba) ? 'Pagado, ya está en cocina' : 'Cobrado', cambio, tono: 'verde' },
          })
        : inicio();
    }
    if (pagaCon) ponerComanda({ pagaCon });
    const reg = verComanda().regalo;
    if (reg) {
      // se gasta en el servidor antes de crear el pedido: dos cajas a la vez no usan el mismo cupón
      const x = await pedirRegalo(reg.codigo, reg.para);
      if (x?.estado !== 'sirve') {
        if (x) ponerComanda({ regalo: undefined });
        sonar('no');
        return void avisar(x ? 'Ese cupón ya se usó. Se quitó del pedido' : 'Para gastar el cupón se necesita internet', 'ojo');
      }
    }
    const o = await crearPedido(aBorrador(verComanda()), pagos);
    if (!o) return;
    if (reg) void anotar('descuento', `Cupón de regalo en el ${o.number}: ${dinero(o.descuento ?? 0)}`);
    toque.success();
    if (pagos.length) sonar('cobrado');
    limpiarComanda();
    irA({
      v: 'hecho',
      hecho: {
        numero: String(o.number),
        titulo: sinPagar(o) ? 'Esperando el pago' : o.status === 'listo' ? 'Listo para entregar' : 'Ya está en cocina',
        cambio,
        tono: 'naranja',
      },
    });
  };
  const guardarCambios = async () => {
    const o = await editarPedido(c.editando!, aBorrador(c));
    limpiarComanda();
    toque.success();
    avisar(o ? `Pedido ${et(o)} cambiado` : 'Ese pedido ya no se puede cambiar', o ? 'ok' : 'ojo');
    inicio();
  };
  const cobrarONada = () => (totalComanda(verComanda()) > 0 ? ir({ v: 'cobrar' }) : void terminar({ pagos: [], cambio: 0 }));
  const cambiar = (o: Pedido) => {
    if (verComanda().items.length && !verComanda().editando) dejarEnEspera(); // lo que estaba abierto no se pierde
    editarEnComanda(o);
    ancho ? inicio() : irA({ v: 'cuenta' });
  };
  const borrar = () => {
    const a = verComanda();
    limpiarComanda();
    inicio();
    avisar(a.editando ? 'Quedó como estaba' : 'Pedido borrado', 'ok', { t: 'Deshacer', fn: () => ponerComanda(a) });
  };
  const LaCuenta = (
    <Cuenta
      cobrar={cobrarONada}
      guardar={() => void guardarCambios()}
      borrar={borrar}
      espera={() => {
        dejarEnEspera();
        inicio();
        avisar('Quedó en espera. Lo retomas arriba');
      }}
    />
  );
  const tarde = sueltos.some((o) => ahora - o.createdAt > neg.reminderMinutes * 60000);
  const cerrada = !turnoAbierto(turnos, sede.id);
  const ElMenu = (
    <button type="button" className="pend menu" data-g="menu" onClick={() => ir({ v: 'menu' })}>
      Menú
    </button>
  );
  const Pendientes = (
    <>
      {cerrada && (
        <button type="button" className="pend tarde" onClick={() => ir({ v: 'abrir' })}>
          <span>Abrir caja</span>
        </button>
      )}
      {mano.length > 0 && (
        <button type="button" className="pend" onClick={() => ir({ v: 'entregar' })}>
          <b className="pr">{mano.length}</b>
          <span>
            <i>por </i>entregar
          </span>
        </button>
      )}
      {sueltos.length > 0 && (
        <button type="button" className={`pend ${tarde ? 'tarde' : ''}`} onClick={() => ir({ v: 'porcobrar' })}>
          <b className="pr">{sueltos.length}</b>
          <span>
            <i>por </i>cobrar
          </span>
        </button>
      )}
      {espera.length > 0 && (
        <button type="button" className="pend" onClick={() => ir({ v: 'espera' })}>
          <b className="pr">{espera.length}</b>
          <span>
            <i>en </i>espera
          </span>
        </button>
      )}
      {ancho && ElMenu}
    </>
  );

  switch (r.v) {
    case 'tomar':
      return (
        <Pantalla
          {...base}
          dir=""
          titulo={c.editando ? 'Cambiar' : 'Caja'}
          volver={puestos}
          volverT="Puestos"
          sangre
          ayuda="caja"
          extra={ancho || cerrada || mano.length || sueltos.length || espera.length ? Pendientes : undefined}
          pie={
            !ancho && n > 0 ? (
              <div className="rapido">
                {sede.canales.length > 1 && <Canales ver={() => setDatos('ver')} />}
                <button type="button" className="ver-cta" data-g="ver-cuenta" onClick={() => ir({ v: 'cuenta' })}>
                  <Precio v={total} />
                  <span>{plural(n, 'producto', 'productos')}, ver</span>
                </button>
                <Boton
                  g
                  data-g="cobrar"
                  onClick={() => {
                    setBur(null);
                    falta ? setDatos('cobrar') : c.editando ? void guardarCambios() : cobrarONada();
                  }}
                >
                  {c.editando ? 'Guardar' : 'Cobrar'}
                </Boton>
              </div>
            ) : undefined
          }
        >
          <div className="tomar">
            <div className="tm-zona">
              <CartaRapida menu={ancho ? undefined : ElMenu} elegido={setBur} />
              {bur && <Burbuja id={bur} seguir={setBur} cerrar={() => setBur(null)} />}
            </div>
            {datos && (
              <Datos
                cerrar={() => setDatos(false)}
                seguir={() => {
                  const s = datos;
                  setDatos(false);
                  if (s === 'cobrar') c.editando ? void guardarCambios() : cobrarONada();
                }}
              />
            )}
            {ancho && (
              <aside className="tm-cuenta" data-g="ver-cuenta">
                {LaCuenta}
              </aside>
            )}
          </div>
        </Pantalla>
      );
    case 'cuenta':
      return (
        <Pantalla {...base} titulo={c.editando ? '¿Cómo queda?' : 'La cuenta'} volver={inicio} volverT="Carta" sangre ayuda="cuenta">
          {LaCuenta}
        </Pantalla>
      );
    case 'menu':
      return (
        <Pantalla {...base} titulo="Caja" volver={volver} ayuda="caja">
          <div className="dos">
            <div>
              <Renglon t="Por entregar" sub={mano.length ? undefined : 'Nada esperando'} hay={mano.length} onClick={() => ir({ v: 'entregar' })} />
              <Renglon
                t="Esperan pagar"
                sub={sueltos.length + web.length ? undefined : 'Todo está cobrado'}
                hay={sueltos.length + web.length}
                onClick={() => ir({ v: 'porcobrar' })}
              />
              <Renglon
                t="En espera"
                sub={espera.length ? undefined : 'Pedidos a medio tomar'}
                hay={espera.length}
                onClick={() => ir({ v: 'espera' })}
              />
            </div>
            <div>
              <Renglon t="Llegó por WhatsApp" sub="Pega el mensaje y se arma solo" onClick={() => ir({ v: 'whatsapp' })} />
              <Renglon t="Pedidos de hoy" sub="Buscar, cambiar o cancelar" onClick={() => ir({ v: 'pedidos' })} />
              <Renglon g="plata" t="La plata de hoy" sub="Gastos, pagos y cierre" onClick={() => ir({ v: 'dia' })} />
            </div>
          </div>
        </Pantalla>
      );
    case 'espera':
      return (
        <Pantalla {...base} titulo="¿Cuál retomas?" volver={volver}>
          {espera.map((x) => (
            <Renglon
              key={x.at}
              t={x.name ? limpiar(x.name) : `De las ${hora(x.at)}`}
              sub={x.items.map((i) => `${i.qty} ${i.name}`).join(', ')}
              v={dinero(totalComanda(x))}
              onClick={() => {
                retomar(x.at);
                ancho ? inicio() : irA({ v: 'cuenta' });
              }}
            />
          ))}
          {!espera.length && <Vacio t="Nadie en espera">Si un cliente no se decide, deja su pedido en espera y atiende al siguiente.</Vacio>}
        </Pantalla>
      );
    case 'cobrar': {
      const o = r.id ? pedidos.find((x) => x.id === r.id) : undefined;
      return (
        <Cobrar
          key={r.id ?? 'nuevo'}
          tono="naranja"
          total={o ? saldo(o) : total}
          sugerido={o ? o.pagaCon : c.pagaCon}
          contraentrega={!o && c.channel === 'domicilio'}
          despues={!o && c.channel !== 'domicilio'}
          volver={volver}
          listo={(x) => void terminar(x)}
        />
      );
    }
    case 'hecho':
      return (
        <Hecho {...r.hecho!} solo={inicio}>
          <Boton g onClick={inicio}>
            Otro pedido
          </Boton>
        </Hecho>
      );
    case 'whatsapp':
      return <PegarWhatsApp base={base} volver={volver} leer={leer} />;
    case 'entregar':
      return (
        <Pantalla {...base} titulo="¿Cuál entregas?" volver={volver} ayuda="entregar">
          {mano.map((o) => (
            <Renglon key={o.id} num={et(o)} t={deQuien(o)} sub={queLleva(o)} onClick={() => ir({ v: 'pedido', id: o.id })}>
              {saldo(o) > 0 ? (
                <Boton tono="naranja" onClick={() => ir({ v: 'cobrar', id: o.id })}>
                  Cobrar {dinero(saldo(o))}
                </Boton>
              ) : (
                <Boton tono="espresso" onClick={() => void avanzarConDeshacer(o, et(o), 'entregado')}>
                  Entregado
                </Boton>
              )}
            </Renglon>
          ))}
          {!mano.length && <Vacio t="Nada por entregar">Cuando la cocina termine un pedido, suena y aparece aquí.</Vacio>}
          {listos.length > mano.length && (
            <Renglon t="Domicilios listos" sub="Se entregan en el puesto de Domicilios" hay={listos.length - mano.length} onClick={aDomicilios} />
          )}
        </Pantalla>
      );
    case 'porcobrar':
      return (
        <Pantalla {...base} titulo="Esperan pagar" volver={volver}>
          {sueltos.map((o) => (
            <Renglon key={o.id} num={et(o)} t={deQuien(o)} sub={queLleva(o)} v={dinero(saldo(o))} onClick={() => ir({ v: 'cobrar', id: o.id })} />
          ))}
          {web.length > 0 && (
            <>
              <h2 className="sub">En la página, pagando</h2>
              {web.map((e) => (
                <Renglon
                  key={e.id}
                  num={`W${e.numero}`}
                  t={limpiar(e.nombre)}
                  sub={e.estado === 'vencido' ? 'Se le venció el tiempo' : e.aviso ? 'Dice que ya pagó' : `Pidió a las ${hora(e.at)}`}
                  v={dinero(e.valor)}
                  onClick={() => setMira(e)}
                />
              ))}
              <p className="apunte">Entran solos cuando el banco avisa. Tócalos solo si ya viste la plata en la cuenta.</p>
            </>
          )}
          {!sueltos.length && !web.length && <Vacio t="Todo cobrado" />}
          <Mirar e={mira} cerrar={() => setMira(null)} />
        </Pantalla>
      );
    case 'pedidos':
      return <Lista base={base} hoy={hoy} et={et} volver={volver} ver={(id) => ir({ v: 'pedido', id })} />;
    case 'pedido':
      return <VerPedido id={r.id!} tono="naranja" volver={volver} cambiar={cambiar} cobrar={(o) => ir({ v: 'cobrar', id: o.id })} />;
    case 'abrir':
      return <CajaDelDia volver={volver} directo="abrir" />;
    case 'dia':
      return <CajaDelDia volver={volver} />;
  }
}
type Base = { tono: Tono; dir: '' | 'ade' | 'atr'; nombre: string };

const Plato = memo(function Plato({
  p,
  q,
  precio,
  ag,
  primero,
  elegido,
}: {
  elegido: (id: string | null) => void;
  p: Producto;
  q: number;
  precio: number;
  ag: boolean;
  primero?: boolean;
}) {
  return (
    <div className={`tm-p ${q ? 'lleva' : ''} ${ag ? 'agotado' : ''}`}>
      <button
        type="button"
        disabled={ag}
        data-g={primero ? 'plato' : undefined}
        aria-label={`Agregar ${p.name}, ${dinero(precio)}`}
        onClick={() => {
          toque.tap();
          elegido(poner(p));
        }}
      >
        <span className="f">
          <Foto id={p.foto} mini />
        </span>
        <span className="n">{p.short}</span>
        {!q && <span className="v">{ag ? 'Se acabó' : dinero(precio)}</span>}
      </button>
      {q > 0 && (
        <span className="q">
          <button
            type="button"
            aria-label={`Quitar un ${p.name}`}
            onClick={() => {
              toque.tap();
              quitarUno(p.id);
            }}
          >
            <Signo n="menos" t={20} />
          </button>
          <b>{q}</b>
          <button
            type="button"
            aria-label={`Agregar otro ${p.name}`}
            onClick={() => {
              toque.tap();
              elegido(poner(p));
            }}
          >
            <Signo n="mas" t={20} />
          </button>
        </span>
      )}
    </div>
  );
});
// las bebidas y las adiciones sueltas no tienen nada que preguntar
const poner = (p: Producto) => {
  const id = agregar(p);
  return p.category === 'bebidas' || p.category === EXTRAS ? null : id;
};
const quitarUno = (id: string) => {
  const r = [...verComanda().items].reverse().find((x) => x.productId === id);
  if (r) ponerRenglon(r.id, { qty: r.qty - 1 });
};

/** Toda la carta a la vista: categorías fijas, buscador y lo más pedido de primero. */
function CartaRapida({ menu, elegido }: { menu?: React.ReactNode; elegido: (id: string | null) => void }) {
  const sede = useSede();
  const dia = useHoy();
  const c = useComanda();
  const carta = useCarta();
  const { propios } = usePedidos();
  const [q, setQ] = useState('');
  const lista = useRef<HTMLDivElement>(null);
  const [cat, setCat] = useState('');
  const venden = useMemo(() => carta.filter((p) => visibleEn(p, sede.id)), [carta, sede]);
  // se calcula al entrar: si cambiara mientras se toma el pedido, los platos se moverían bajo el dedo
  const top = useMemo(() => {
    const l = masVendidos(propios)
      .map((x) => venden.find((p) => p.id === x.id))
      .filter((p): p is Producto => !!p && p.category !== EXTRAS)
      .slice(0, 6);
    return l.length >= 3 ? l : [];
  }, [venden]);
  const grupos = useMemo(() => {
    const b = llano(q.trim());
    if (b) {
      const n = venden.filter((p) => llano(p.name).includes(b));
      const i = venden.filter((p) => !n.includes(p) && llano(p.description).includes(b));
      return [
        { id: 'busca', nombre: n.length || i.length ? '' : 'Nada con ese nombre', corto: '', l: n },
        { id: 'lleva', nombre: i.length ? `Llevan ${q.trim().toLowerCase()}` : '', corto: '', l: i },
      ];
    }
    return [
      ...(top.length ? [{ id: 'top', nombre: 'Lo más pedido', corto: 'Más pedidos', l: top }] : []),
      ...CATEGORIAS.map((k) => ({ id: k.id, nombre: k.nombre, corto: k.corto ?? k.nombre, l: venden.filter((p) => p.category === k.id) })).filter(
        (g) => g.l.length,
      ),
    ];
  }, [q, venden, top]);
  const cuenta = useMemo(() => {
    const m = new Map<string, number>();
    c.items.forEach((r) => m.set(r.productId, (m.get(r.productId) ?? 0) + r.qty));
    return m;
  }, [c.items]);
  const activa = cat || grupos[0]?.id;
  const ver = (id: string) => {
    toque.tap();
    elegido(null);
    setQ('');
    setCat(id);
    requestAnimationFrame(() => {
      const t = lista.current,
        s = t?.querySelector<HTMLElement>(`[data-cat="${id}"]`);
      if (s) t!.scrollTop = s.offsetTop;
    });
  };
  // al deslizar, la categoría marcada es la que se está viendo
  const alDeslizar = () => {
    const t = lista.current;
    if (!t || q) return;
    let a = grupos[0]?.id;
    for (const s of t.querySelectorAll<HTMLElement>('[data-cat]')) if (s.offsetTop - t.scrollTop < 90) a = s.dataset.cat!;
    if (t.scrollTop + t.clientHeight >= t.scrollHeight - 4) a = grupos[grupos.length - 1]?.id;
    if (a !== activa) setCat(a);
  };
  return (
    <section className="tm-carta">
      <div className="tm-lado">
        <div className="buscar" data-g="buscar">
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Buscar"
            aria-label="Buscar un plato o ingrediente"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          {q && (
            <button type="button" aria-label="Borrar la búsqueda" onClick={() => setQ('')}>
              <Signo n="x" t={20} />
            </button>
          )}
        </div>
        {menu}
        <nav className="tm-cats" data-g="cats" aria-label="Categorías">
          {(q ? CATEGORIAS.map((k) => ({ id: k.id, corto: k.corto ?? k.nombre })) : grupos).map((g) => (
            <button type="button" key={g.id} aria-pressed={!q && activa === g.id} onClick={() => ver(g.id)}>
              {g.corto}
            </button>
          ))}
        </nav>
      </div>
      <div className="tm-lista" ref={lista} onScroll={alDeslizar} onTouchMove={() => elegido(null)} onWheel={() => elegido(null)}>
        {grupos.map(
          (g, k) =>
            (g.l.length > 0 || g.nombre) && (
              <section key={g.id} data-cat={g.id}>
                {g.nombre && <h2>{g.nombre}</h2>}
                <div className="tm-g">
                  {g.l.map((p, i) => (
                    <Plato
                      key={p.id}
                      p={p}
                      elegido={elegido}
                      q={cuenta.get(p.id) ?? 0}
                      precio={precioEn(p, sede.id)}
                      ag={agotadoEn(p, sede.id, dia)}
                      primero={!k && !i}
                    />
                  ))}
                </div>
              </section>
            ),
        )}
      </div>
    </section>
  );
}

const DONDE: Record<Canal, string> = { aqui: 'Aquí', llevar: 'Llevar', domicilio: 'Domicilio' };
function Canales({ ver }: { ver: () => void }) {
  const c = useComanda(),
    sede = useSede();
  return (
    <div className="cta-canal" data-g="canal">
      {sede.canales.map((k) => (
        <button
          type="button"
          key={k}
          aria-pressed={c.channel === k}
          onClick={() => {
            toque.tap();
            ponerComanda({ channel: k });
            if (k === 'domicilio' && !c.address) ver();
          }}
        >
          {DONDE[k]}
        </button>
      ))}
    </div>
  );
}
/** La cuenta: al lado en la tablet, en su propia pantalla en el celular. */
function Cuenta({ cobrar, guardar, borrar, espera }: { cobrar: () => void; guardar: () => void; borrar: () => void; espera: () => void }) {
  const c = useComanda();
  const sede = useSede();
  const [ed, setEd] = useState<R | null>(null);
  const [otros, setOtros] = useState(false);
  const [cupon, setCupon] = useState(false);
  const [datos, setDatos] = useState<false | 'ver' | 'cobrar'>(false);
  const n = unidades(c.items);
  const falta = c.channel === 'domicilio' && c.address.trim().length < 5;
  const sigue = () => (falta ? setDatos('cobrar') : c.editando ? guardar() : cobrar());
  return (
    <div className="cta">
      {sede.canales.length > 1 && <Canales ver={() => setDatos('ver')} />}
      <div className="cta-l">
        {!!c.faltan?.length && <div className="ojo">También pidió algo que hoy no se vende: {c.faltan.join(', ')}. Avísale.</div>}
        {!!c.dudas?.length && c.items.some((x) => c.dudas!.includes(x.id)) && <div className="ojo">Compara con el mensaje lo marcado.</div>}
        {c.items.map((x, i) => (
          <div className="cta-r" key={x.id}>
            <button
              type="button"
              className="t"
              data-g={i ? undefined : 'renglon'}
              onClick={() => {
                toque.tap();
                setEd(x);
              }}
            >
              <b>{x.name}</b>
              {x.extras?.map((e) => (
                <small key={e.productId}>Con {e.name.toLowerCase()}</small>
              ))}
              {x.note && <small className="nota">{limpiar(x.note)}</small>}
              {c.dudas?.includes(x.id) && <small className="nota">¿Es este?</small>}
            </button>
            <Contador valor={x.qty} poner={(qty) => ponerRenglon(x.id, { qty })} nombre={x.name} />
            <span className="v">{dinero(valorRenglon(x))}</span>
          </div>
        ))}
        {!n && (
          <div className="cta-nada">
            <span className="pr">Sin nada aún</span>
            <p>Toca los platos y aparecen aquí.</p>
          </div>
        )}
        {c.channel === 'domicilio' && (
          <div className="cta-r">
            <button type="button" className="t" onClick={() => setDatos('ver')}>
              <b>{falta ? 'Falta la dirección' : limpiar(c.address)}</b>
              <small>{c.name ? limpiar(c.name) : 'Domicilio'}</small>
            </button>
            <span className="v">{dinero(domicilioDe(c))}</span>
          </div>
        )}
        {c.regalo && (
          <div className="cta-r">
            <button type="button" className="t" onClick={() => setCupon(true)}>
              <b>Cupón de regalo</b>
            </button>
            <span className="v">{dinero(-descuentoDe(c))}</span>
          </div>
        )}
        {!c.regalo && c.descuento > 0 && (
          <div className="cta-r">
            <button type="button" className="t" onClick={() => setOtros(true)}>
              <b>Descuento</b>
            </button>
            <span className="v">{dinero(-c.descuento)}</span>
          </div>
        )}
        {n > 0 && (
          <div className="cta-x">
            <Enlace onClick={() => setOtros(true)}>{c.name && c.channel !== 'domicilio' ? limpiar(c.name) : 'Nombre o nota'}</Enlace>
            {!c.editando && <Enlace onClick={espera}>Dejar en espera</Enlace>}
            {!c.editando && !c.regalo && sede.id === 'tunal' && <Enlace onClick={() => setCupon(true)}>Cupón de regalo</Enlace>}
            <Enlace onClick={borrar}>{c.editando ? 'Dejar como estaba' : 'Borrar todo'}</Enlace>
          </div>
        )}
      </div>
      <div className="cta-pie">
        <div className="cuenta-pie">
          <span>{n ? plural(n, 'producto', 'productos') : 'Total'}</span>
          <Precio v={totalComanda(c)} />
        </div>
        <Boton g data-g="cobrar" disabled={!n} onClick={sigue}>
          {c.editando ? 'Guardar' : 'Cobrar'}
        </Boton>
      </div>
      <Cambiar r={ed} cerrar={() => setEd(null)} />
      <Cupon abierta={cupon} cerrar={() => setCupon(false)} />
      <Otros abierta={otros} cerrar={() => setOtros(false)} />
      {datos && (
        <Datos
          cerrar={() => setDatos(false)}
          seguir={() => {
            const s = datos;
            setDatos(false);
            if (s === 'cobrar') c.editando ? guardar() : cobrar();
          }}
        />
      )}
    </div>
  );
}

function Cambiar({ r, cerrar }: { r: R | null; cerrar: () => void }) {
  const sede = useSede();
  const dia = useHoy();
  const extras = useCarta().filter(
    (x) => (x.category === EXTRAS || x.category === 'bebidas') && visibleEn(x, sede.id) && !agotadoEn(x, sede.id, dia),
  );
  const [notas, setNotas] = useState<string[]>([]);
  const [libre, setLibre] = useState('');
  const [ex, setEx] = useState<string[]>([]);
  useEffect(() => {
    if (!r) return;
    const op = notasDe(r.productId),
      ps = (r.note ?? '').split(', ').filter(Boolean);
    setNotas(ps.filter((x) => op.includes(x)));
    setLibre(ps.filter((x) => !op.includes(x)).join(', '));
    setEx(r.extras?.map((e) => e.productId) ?? []);
  }, [r]);
  if (!r) return null;
  const alterna = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  const guardar = () => {
    const e = ex
      .map((id) => extras.find((x) => x.id === id))
      .filter((x): x is Producto => !!x)
      .map((x) => ({ productId: x.id, name: x.name, price: precioEn(x, sede.id) }));
    ponerRenglon(r.id, { note: [...notas, limpiar(libre).trim()].filter(Boolean).join(', ') || undefined, extras: e.length ? e : undefined });
    cerrar();
  };
  return (
    <Hoja
      abierta
      tono="naranja"
      cerrar={cerrar}
      titulo="¿Qué le cambiamos?"
      sub={r.name}
      pie={
        <Boton g onClick={guardar}>
          Guardar
        </Boton>
      }
    >
      {extras.some((x) => x.id === COMBO) && (
        <Interruptor
          on={ex.includes(COMBO)}
          poner={() => setEx(alterna(ex, COMBO))}
          sub={`Papas y gaseosa, ${dinero(
            precioEn(
              extras.find((x) => x.id === COMBO)!,
              sede.id,
            ),
          )} más`}
        >
          ¿En combo?
        </Interruptor>
      )}
      <Grupo t="Para la cocina">
        <Fichas valor={notas} opciones={notasDe(r.productId)} poner={(v) => setNotas(alterna(notas, v))} />
      </Grupo>
      {extras.length > 1 && (
        <Grupo t="Agregarle">
          <Fichas
            valor={ex}
            opciones={extras.filter((x) => x.id !== COMBO).map((x) => ({ v: x.id, t: `${x.short} ${dinero(precioEn(x, sede.id))}` }))}
            poner={(v) => setEx(alterna(ex, v))}
          />
        </Grupo>
      )}
      <Campo t="Otra indicación">
        <input className="entrada" autoComplete="off" value={libre} onChange={(e) => setLibre(e.target.value)} />
      </Campo>
    </Hoja>
  );
}

const pedirRegalo = async (codigo: string, para?: string) =>
  PRACTICA ? null : (await motor()).sala<{ estado: 'sirve' | 'usado' | 'no' | 'otra'; at?: number }>('regalo', { codigo, para, sede: verSede().id });
/** Se escanea el QR del cupón o se escribe el código que trae al lado. */
function Cupon({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const c = useComanda();
  const probar = async (t: string) => {
    const codigo = (t.match(/[?&]regalo=([\w-]+)/)?.[1] ?? (/^[\w -]{8,12}$/.test(t.trim()) ? t : '')).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!codigo) return false;
    const x = await pedirRegalo(codigo);
    if (x?.estado === 'sirve') {
      ponerComanda({ regalo: { codigo, para: cortoId() + cortoId() }, descuento: 0 });
      toque.success();
      sonar('cobrado');
      cerrar();
      return true;
    }
    sonar('no');
    avisar(
      !x
        ? 'Para revisar el cupón se necesita internet'
        : x.estado === 'usado'
          ? `Ese cupón ya se usó el ${new Date(x.at!).toLocaleString('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}`
          : x.estado === 'otra'
            ? 'Ese cupón solo sirve en Prenzao Tunal'
            : 'Ese cupón no es nuestro',
      'ojo',
    );
    await new Promise((f) => setTimeout(f, 2500)); // la cámara lo sigue viendo: que no repita el aviso
    return false;
  };
  return (
    <Hoja abierta={abierta} tono="naranja" cerrar={cerrar} titulo="Cupón de regalo" sub="Cubre toda la comida del pedido. Sirve una sola vez.">
      {c.regalo ? (
        <Boton
          ancho
          tono="suave"
          onClick={() => {
            ponerComanda({ regalo: undefined });
            cerrar();
          }}
        >
          Quitar el cupón
        </Boton>
      ) : (
        abierta && <Escaner probar={probar} boton="Usar el cupón" escrito="O escribe el código" falla="" />
      )}
    </Hoja>
  );
}

function Otros({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const c = useComanda();
  const sub = totalComanda({ ...c, descuento: 0 });
  const [des, setDes] = useState(0);
  useEffect(() => {
    if (abierta) setDes(c.descuento);
  }, [abierta]);
  const guardar = async () => {
    if (des > c.descuento && !(await pedirPermiso(`Descuento de ${dinero(des)}`))) return;
    ponerComanda({ descuento: des });
    cerrar();
  };
  return (
    <Hoja
      abierta={abierta}
      tono="naranja"
      cerrar={cerrar}
      titulo="Nombre o nota"
      pie={
        <Boton g onClick={() => void guardar()}>
          Guardar
        </Boton>
      }
    >
      <Campo t="Nombre para llamarlo">
        <input className="entrada" autoComplete="off" value={c.name} onChange={(e) => ponerComanda({ name: limpiar(e.target.value) })} />
      </Campo>
      <Campo t="Nota para la cocina">
        <input className="entrada" autoComplete="off" value={c.note} onChange={(e) => ponerComanda({ note: limpiar(e.target.value) })} />
      </Campo>
      <Campo t="Descuento" ayuda={`El pedido vale ${dinero(sub)}`}>
        <CampoPlata v={des} poner={(v) => setDes(Math.min(v, sub))} />
      </Campo>
    </Hoja>
  );
}

/** Con el celular se llena solo si ya ha pedido antes. */
function Datos({ cerrar, seguir }: { cerrar: () => void; seguir: () => void }) {
  const c = useComanda();
  const sede = useSede();
  const clientes = useTabla('customers');
  const tel = soloDigitos(c.phone);
  const lista = useMemo(
    () =>
      tel.length < 3 || c.address
        ? []
        : [...clientes]
            .filter((x) => !x.deleted && x.address && x.id.includes(tel))
            .sort((a, b) => b.lastAt - a.lastAt)
            .slice(0, 3),
    [clientes, tel, c.address],
  );
  const ok = c.address.trim().length >= 5;
  return (
    <Hoja
      abierta
      tono="naranja"
      cerrar={cerrar}
      titulo="¿A dónde lo llevamos?"
      pie={
        <Boton g disabled={!ok} onClick={seguir}>
          {ok ? 'Seguir' : 'Falta la dirección'}
        </Boton>
      }
    >
      <Campo t="Celular">
        <input className="entrada" inputMode="tel" autoComplete="off" value={c.phone} onChange={(e) => ponerComanda({ phone: e.target.value })} />
      </Campo>
      {lista.map((x) => (
        <Renglon
          key={x.id}
          t={x.name ?? celular(x.id)}
          sub={x.address}
          onClick={() => ponerComanda({ phone: x.phone ?? x.id, name: x.name ?? '', address: x.address ?? '' })}
        />
      ))}
      <Campo t="Dirección y barrio">
        <textarea className="entrada" rows={2} value={c.address} onChange={(e) => ponerComanda({ address: limpiar(e.target.value) })} />
      </Campo>
      <Campo t="Nombre">
        <input className="entrada" autoComplete="off" value={c.name} onChange={(e) => ponerComanda({ name: limpiar(e.target.value) })} />
      </Campo>
      {!!sede.domicilio && (
        <Fichas
          valor={String(domicilioDe(c))}
          opciones={[
            { v: '0', t: `Cerca, sin costo` },
            { v: String(sede.domicilio), t: `Más lejos, ${dinero(sede.domicilio)}` },
          ]}
          poner={(v) => ponerComanda({ fee: Number(v) })}
        />
      )}
      <Campo t="Valor del domicilio">
        <CampoPlata v={domicilioDe(c)} poner={(fee) => ponerComanda({ fee })} />
      </Campo>
      <Interruptor on={c.urgent} poner={(urgent) => ponerComanda({ urgent })} sub="Sale de primero en la cocina">
        ¿Tiene afán?
      </Interruptor>
    </Hoja>
  );
}

function PegarWhatsApp({ base, volver, leer }: { base: Base; volver: () => void; leer: (t: string) => void }) {
  const [t, setT] = useState('');
  const pegar = async () => {
    const x = await leerPortapapeles();
    if (x) setT(x);
    else avisar('Mantén oprimido el campo y toca Pegar', 'ojo');
  };
  return (
    <Pantalla
      {...base}
      titulo="Pega el mensaje"
      volver={volver}
      ayuda="whatsapp"
      pie={
        t.trim() ? (
          <Boton g onClick={() => leer(t)}>
            Leer pedido
          </Boton>
        ) : (
          <Boton g onClick={() => void pegar()}>
            Pegar
          </Boton>
        )
      }
    >
      <div className="angosto">
        <p className="apunte">En WhatsApp mantén oprimido el mensaje, toca Copiar y vuelve aquí.</p>
        <textarea className="entrada" aria-label="Mensaje del cliente" rows={7} value={t} onChange={(e) => setT(e.target.value)} />
      </div>
    </Pantalla>
  );
}

function Lista({
  base,
  hoy,
  et,
  volver,
  ver,
}: {
  base: Base;
  hoy: Pedido[];
  et: (o: Pedido) => string;
  volver: () => void;
  ver: (id: string) => void;
}) {
  const [q, setQ] = useState('');
  const s = q.trim().toLowerCase();
  const l = hoy.filter((o) => !s || `${o.number} ${resumenItems(o.items)} ${o.customer?.name ?? ''}`.toLowerCase().includes(s));
  return (
    <Pantalla {...base} titulo="Pedidos de hoy" volver={volver} volverT="Caja">
      {hoy.length > 6 && (
        <Campo t="Buscar por número, plato o cliente">
          <input className="entrada" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        </Campo>
      )}
      {l.slice(0, 200).map((o) => (
        <Renglon
          key={o.id}
          num={et(o)}
          t={deQuien(o)}
          sub={
            <>
              {queLleva(o)}. {hora(o.createdAt)}, {estadoCorto(o)}
            </>
          }
          v={dinero(o.total)}
          onClick={() => ver(o.id)}
        />
      ))}
      {!l.length && <Vacio t={q ? 'Ninguno coincide' : 'Aún no hay pedidos'} />}
    </Pantalla>
  );
}
