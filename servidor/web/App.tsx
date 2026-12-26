import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlatoWeb, Seguimiento } from '../src/tipos';
import { Armar } from './Armar';
import { titulo } from './titulos';
import { Barra } from './Barra';
import { acabado, laHora, COMBO, memoria, plata, punto as puntoUrl, PUNTO, useMenu, valor, vende, type Linea, type Menu } from './datos';
import { Pedido, type Canal } from './Pedido';
import { Imprimir } from './Imprimir';
import { Recibo, Seguir } from './Seguir';
import { Boton, Encaje, Foto, Logo, Trazos, useTrampa, vibra } from './piezas';
import { A, Ayuda, estadoSede, Hueco, Pie, Privacidad, Terminos, type Ir } from './Sitio';
import { Vitrina } from './Vitrina';
import { Inicio } from './Inicio';
import { Alianzas, Contacto, Historia, PaginaSedes } from './Paginas';

// quien escaneó un QR sigue en su mesa aunque recargue la página
const punto =
  typeof location === 'undefined'
    ? 0
    : (() => {
        try {
          if (puntoUrl) {
            sessionStorage.setItem('pz.punto', `${puntoUrl}|${Date.now()}`);
            return puntoUrl;
          }
          const [p, t] = (sessionStorage.getItem('pz.punto') ?? '').split('|');
          return p && Date.now() - Number(t) < 3 * 3600000 ? Number(p) : 0;
        } catch {
          return puntoUrl;
        }
      })();
const guardado = () => {
  const g = memoria.leer<{ at: number; l: Linea[] }>('pz.pedido', { at: 0, l: [] });
  return g.at > Date.now() - 6 * 3600000 ? g.l : [];
};

export function App({ url, menu, vieja = true }: { url?: string; menu?: Menu; vieja?: boolean }) {
  const m = useMenu(menu, vieja);
  const [ruta, setRuta] = useState(url ?? location.pathname);
  const [ancla, setAncla] = useState(url ? '' : location.hash.slice(1));
  const [sedeId, ponSede] = useState<string>(() => (punto ? 'tunal' : memoria.leer('pz.sede', '')));
  const [canal, ponCanal] = useState<Canal>(() => (punto ? 'aqui' : memoria.leer<Canal>('pz.canal', 'domicilio')));
  const [lineas, ponLineas] = useState<Linea[]>(guardado);
  const [armando, setArmando] = useState<{ p: PlatoWeb; l?: Linea } | null>(null);
  const [elige, setElige] = useState(false);
  const [indice, setIndice] = useState(false);
  const [recien, setRecien] = useState<string>(''); // la línea que se acaba de agregar, para ofrecerle papas o cambiarla
  const [golpe, setGolpe] = useState(0);
  const s =
    m.sedes.find((x) => x.id === sedeId && (punto || x.porque !== 'pronto')) ??
    m.sedes.find((x) => x.abierto && !x.para) ??
    m.sedes.find((x) => x.porque !== 'pronto') ??
    m.sedes[0];
  const setLineas = (l: Linea[]) => {
    ponLineas(l);
    memoria.poner('pz.pedido', { at: Date.now(), l });
  };
  const setSede = (x: string) => {
    ponSede(x);
    memoria.poner('pz.sede', x);
  };
  const setCanal = (x: Canal) => {
    ponCanal(x);
    if (x !== 'aqui') memoria.poner('pz.canal', x);
  };
  const ir: Ir = (r) => {
    const [p, h = ''] = r.split('#');
    history.pushState(null, '', r);
    setArmando(null);
    setRuta(p || '/');
    setAncla(h);
    if (!h) scrollTo(0, 0);
  };
  const est = useRef(armando);
  est.current = armando;
  useEffect(() => {
    const f = () => {
      if (est.current) return setArmando(null);
      setRuta(location.pathname);
      setAncla(location.hash.slice(1));
    };
    addEventListener('popstate', f);
    return () => removeEventListener('popstate', f);
  }, []);
  useEffect(() => {
    if (ancla) requestAnimationFrame(() => document.getElementById(ancla)?.scrollIntoView());
  }, [ancla, ruta]);
  useEffect(() => {
    document.body.classList.toggle('quieto', !!armando || elige || indice);
  }, [armando, elige, indice]);
  useEffect(() => {
    if (!/^\/(seguir|recibo)/.test(ruta)) document.title = titulo(ruta)[0];
  }, [ruta]);
  useEffect(() => {
    if (!recien || armando) return;
    const t = setTimeout(() => setRecien(''), 9000);
    return () => clearTimeout(t);
  }, [recien, golpe, armando]);
  const abrir = (p: PlatoWeb, l?: Linea) => {
    vibra(8);
    history.pushState({ x: 1 }, '');
    setArmando({ p, l });
  };
  const vivas = lineas.filter((l) => {
    const p = m.platos.find((x) => x.id === l.id);
    return p && vende(m, p, s.id);
  });
  const n = vivas.reduce((a, l) => a + l.qty, 0),
    total = vivas.reduce((a, l) => a + valor(m, l, s.id), 0);
  const seg = ruta.match(/^\/seguir\/([\w-]+)/)?.[1];
  const inicio = ruta === '/',
    enCarta = inicio || ruta === '/carta' || /^\/[1-6]\/?$/.test(ruta);
  const rec = ruta.match(/^\/recibo\/([\w-]+)/)?.[1],
    paso = ruta.startsWith('/pedido') ? Number(ruta.split('/')[2]) || 1 : 0;
  const [letra, setLetra] = useState<boolean>(() => memoria.leer('pz.letra', false));
  useEffect(() => {
    document.documentElement.classList.toggle('grande', letra);
    memoria.poner('pz.letra', letra);
  }, [letra]);
  /** Un toque y queda pedido, tal como viene. Quitarle algo o hacerlo combo se ofrece después, sin frenar. */
  const sumar = (p: PlatoWeb) => {
    vibra(15);
    const l = vivas.find((x) => x.id === p.id && !x.sin.length && !x.extras.length && !x.nota && x.qty < 20),
      k = l?.k ?? crypto.randomUUID();
    setLineas(l ? vivas.map((x) => (x === l ? { ...x, qty: x.qty + 1 } : x)) : [...vivas, { k, id: p.id, qty: 1, sin: [], extras: [] }]);
    setRecien(k);
    setGolpe(golpe + 1);
  };
  /** Cambia solo la unidad que se acaba de agregar: si ya había dos iguales, la otra se queda como estaba. */
  const unaDe = (l: Linea, x: Partial<Linea>) => {
    const y = { ...l, ...x, qty: 1, k: l.qty > 1 ? crypto.randomUUID() : l.k };
    setLineas(l.qty > 1 ? [...vivas.map((z) => (z === l ? { ...z, qty: z.qty - 1 } : z)), y] : vivas.map((z) => (z === l ? y : z)));
    return y;
  };
  const repetir = (l: Linea[], sede?: string) => {
    vibra(20);
    if (sede && !punto) setSede(sede);
    setLineas(l.map((x) => ({ ...x, k: crypto.randomUUID() })));
    setGolpe(golpe + 1);
  };
  const hecho = (x: Seguimiento) => {
    memoria.poner('pz.ultimo', { id: x.id, at: Date.now(), sede: s.id, l: vivas });
    memoria.poner('pz.siempre', { sede: s.id, l: vivas });
    setLineas([]);
    ir(`/seguir/${x.id}`);
  };
  if (ruta === '/imprimir')
    return (
      <>
        <Trazos />
        <Imprimir m={m} />
      </>
    );
  return (
    <>
      <Trazos />
      <header class="cab">
        <div class="ancho">
          <A a="/" ir={ir} c="cab-l">
            <Logo />
          </A>
          {m.modo === 'pruebas' && <span class="modo">De prueba</span>}
          <nav aria-label="Principal">
            {RUTAS.map(([a, t]) => (
              <A key={a} a={a} ir={ir}>
                {t}
              </A>
            ))}
          </nav>
          {!enCarta && n > 0 && !paso ? (
            <button type="button" key={golpe} class="bolsa" onClick={() => ir('/pedido')} aria-label={`Mi pedido, ${n}, ${plata(total)}`}>
              <i>{n}</i>
              <b>{plata(total)}</b>
            </button>
          ) : punto ? (
            <span class="donde">
              <b>{PUNTO[punto]}</b>
              <small>Prenzao {s.nombre}</small>
            </span>
          ) : enCarta ? (
            <button type="button" class="donde" onClick={() => setElige(true)}>
              <b>{canal === 'llevar' ? 'Paso por él' : 'A domicilio'}</b>
              <small>
                {s.nombre}, {s.porque === 'pronto' ? 'aún no abre' : !s.abierto ? 'en pausa' : s.para ? `abre a ${laHora(s.abre)}` : 'abierto'}
              </small>
            </button>
          ) : (
            <A a="/carta" ir={ir} c="donde">
              <b>Ver la carta</b>
            </A>
          )}
          <button type="button" class="menu-b" aria-label="Menú" aria-expanded={indice} onClick={() => setIndice(true)}>
            <i />
            <i />
          </button>
        </div>
      </header>
      <Barra en={ruta} ir={ir} />
      {seg ? (
        <Seguir
          id={seg}
          m={m}
          ir={ir}
          repetir={(u) => {
            repetir(u.l, u.sede);
            ir('/pedido');
          }}
        />
      ) : rec ? (
        <Recibo id={rec} m={m} ir={ir} />
      ) : inicio ? (
        <Inicio m={m} s={s} lineas={vivas} sumar={sumar} abrir={(p) => abrir(p)} repetir={(l) => (repetir(l), ir('/pedido'))} ir={ir} />
      ) : enCarta ? (
        <main>
          <Vitrina m={m} s={s} lineas={vivas} abrir={(p) => abrir(p)} sumar={sumar} />
        </main>
      ) : ruta === '/historia' ? (
        <Historia ir={ir} />
      ) : ruta === '/sedes' ? (
        <PaginaSedes m={m} ir={ir} />
      ) : ruta === '/alianzas' ? (
        <Alianzas m={m} ir={ir} />
      ) : ruta === '/contacto' ? (
        <Contacto m={m} ir={ir} />
      ) : paso > 0 ? (
        <Pedido
          m={m}
          s={s}
          paso={paso}
          punto={punto}
          canal={canal}
          setCanal={setCanal}
          setSede={setSede}
          lineas={vivas}
          setLineas={setLineas}
          ir={ir}
          cambiar={(l) =>
            abrir(
              m.platos.find((x) => x.id === l.id)!,
              l,
            )
          }
          hecho={hecho}
        />
      ) : ruta === '/ayuda' ? (
        <Ayuda m={m} ir={ir} />
      ) : ruta === '/terminos' ? (
        <Terminos m={m} />
      ) : ruta === '/datos' ? (
        <Privacidad m={m} />
      ) : (
        <Hueco g="404" t="Esa página no existe" d="Puede que el enlace esté viejo o mal escrito.">
          <Boton c="g" onClick={() => ir('/carta')}>
            Ver la carta
          </Boton>
        </Hueco>
      )}
      {!seg && !rec && !paso && <Pie m={m} ir={ir} letra={letra} setLetra={setLetra} />}
      {enCarta && !armando && (!inicio || n > 0) && (
        <Abajo
          m={m}
          sede={s.id}
          n={n}
          total={total}
          recien={vivas.find((l) => l.k === recien)}
          golpe={golpe}
          ir={ir}
          combo={(l) => {
            vibra([12, 30, 12]);
            setRecien(unaDe(l, { extras: [...l.extras, COMBO] }).k);
          }}
          cambiar={(l) => {
            const y = l.qty > 1 ? unaDe(l, {}) : l;
            setRecien(y.k);
            abrir(
              m.platos.find((x) => x.id === y.id)!,
              y,
            );
          }}
          quitar={(l) => {
            vibra(8);
            setLineas(l.qty > 1 ? vivas.map((x) => (x === l ? { ...x, qty: x.qty - 1 } : x)) : vivas.filter((x) => x !== l));
            setRecien('');
          }}
          repetir={(l) => {
            repetir(l);
            ir('/pedido');
          }}
        />
      )}
      {indice && (
        <Indice
          cerrar={() => setIndice(false)}
          ir={(r) => {
            setIndice(false);
            ir(r);
          }}
        />
      )}
      {elige && (
        <Elige
          m={m}
          sedeId={sedeId}
          canal={canal}
          setCanal={setCanal}
          cerrar={() => setElige(false)}
          toma={(id) => {
            vibra(8);
            setSede(id);
            setElige(false);
          }}
        />
      )}
      {armando && (
        <Armar
          key={armando.l?.k ?? armando.p.id}
          m={m}
          sede={s.id}
          plato={armando.p}
          linea={armando.l}
          cerrar={() => history.back()}
          guarda={(l) => setLineas(armando.l ? vivas.map((x) => (x.k === l.k ? l : x)) : [...vivas, l])}
          listo={() => {
            setRecien('');
            setGolpe(golpe + 1);
            history.back();
          }}
        />
      )}
    </>
  );
}

const RUTAS: [string, string][] = [
  ['/carta', 'La carta'],
  ['/historia', 'Historia'],
  ['/sedes', 'Sedes'],
  ['/alianzas', 'Alianzas'],
  ['/contacto', 'Contacto'],
];
/** El menú del celular: la página entera, en letra grande. */
function Indice({ ir, cerrar }: { ir: Ir; cerrar: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useTrampa(ref, cerrar);
  return (
    <div class="indice" role="dialog" aria-modal="true" aria-label="Menú" ref={ref} tabIndex={-1}>
      <button type="button" class="cierra" aria-label="Cerrar" onClick={cerrar}>
        ×
      </button>
      <nav aria-label="Páginas">
        {([['/', 'Inicio'], ...RUTAS, ['/ayuda', 'Ayuda']] as [string, string][]).map(([a, t], i) => (
          <A key={a} a={a} ir={ir} s={{ '--i': i }}>
            {t}
          </A>
        ))}
      </nav>
    </div>
  );
}

/** Lo de abajo, al alcance del pulgar: lo recién agregado, el pedido, o lo mismo de la otra vez. */
function Abajo({
  m,
  sede,
  n,
  total,
  recien: l,
  golpe,
  ir,
  combo,
  cambiar,
  quitar,
  repetir,
}: {
  m: Menu;
  sede: string;
  n: number;
  total: number;
  recien?: Linea;
  golpe: number;
  ir: Ir;
  combo: (l: Linea) => void;
  cambiar: (l: Linea) => void;
  quitar: (l: Linea) => void;
  repetir: (l: Linea[]) => void;
}) {
  const de = (id: string) => m.platos.find((x) => x.id === id);
  const c = de(COMBO),
    p = l && de(l.id),
    va = !!l?.extras.includes(COMBO);
  const ofrece = l && p && c && vende(m, c, sede) && !acabado(m, c, sede) && p.cat !== 'bebidas';
  const [siempre, setSiempre] = useState<Linea[] | null>(null);
  useEffect(() => {
    const x = memoria.leer<{ sede: string; l: Linea[] } | null>('pz.siempre', null)?.l;
    setSiempre(
      x?.length &&
        x.every((y) => {
          const q = de(y.id);
          return q && vende(m, q, sede) && !acabado(m, q, sede);
        })
        ? x
        : null,
    );
  }, [m.v, sede]);
  if (n)
    return (
      <section class="abajo" aria-label="Tu pedido">
        {l && p && (
          <div class="recien" key={l.k} role="status">
            {ofrece ? (
              <button type="button" class={`con ${va ? 'ya' : ''}`} disabled={va} onClick={() => combo(l)}>
                <Foto id={c.foto} pronto />
                <span>
                  <b>{va ? `${p.corto} va en combo` : '¿Con papas y gaseosa?'}</b>
                  <small>{va ? 'Papas y gaseosa' : `Por ${plata(c.precio[sede])} más`}</small>
                </span>
                {!va && <em>Sí</em>}
              </button>
            ) : (
              <b class="solo">{p.nombre}, agregado</b>
            )}
            <p>
              <button type="button" class="link" onClick={() => cambiar(l)}>
                {p.ing?.length ? 'Quitarle algo' : 'Cambiarle algo'}
              </button>
              <button type="button" class="link" onClick={() => quitar(l)}>
                Ya no lo quiero
              </button>
            </p>
          </div>
        )}
        <Encaje key={`b${golpe}`}>
          <span class="enc-t">
            <i>{n}</i>
            <b>{plata(total)}</b>
          </span>
          <button type="button" class="btn g flota" onClick={() => ir('/pedido')}>
            Ver mi pedido
          </button>
        </Encaje>
      </section>
    );
  if (!siempre) return null;
  return (
    <section class="abajo" aria-label="Tu pedido">
      <Encaje>
        <span class="enc-t otra-t">
          <small>Lo de la otra vez</small>
          <b>{siempre.map((x) => `${x.qty} ${de(x.id)!.corto}`).join(', ')}</b>
        </span>
        <button type="button" class="btn g flota otra" onClick={() => repetir(siempre)}>
          Repetir
        </button>
      </Encaje>
    </section>
  );
}

function Elige({
  m,
  sedeId,
  canal,
  setCanal,
  cerrar,
  toma,
}: {
  m: Menu;
  sedeId: string;
  canal: Canal;
  setCanal: (c: Canal) => void;
  cerrar: () => void;
  toma: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useTrampa(ref, cerrar);
  return (
    <div class="velo" onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div class="elige" role="dialog" aria-modal="true" aria-label="Cómo y desde dónde" ref={ref} tabIndex={-1}>
        <button type="button" class="cierra" aria-label="Cerrar" onClick={cerrar}>
          ×
        </button>
        <h2>¿Cómo lo quieres?</h2>
        <div class="sel" role="group" aria-label="Cómo lo quieres">
          {(['domicilio', 'llevar'] as const).map((c) => (
            <button
              type="button"
              key={c}
              aria-pressed={canal === c}
              onClick={() => {
                vibra(8);
                setCanal(c);
              }}
            >
              {c === 'llevar' ? 'Paso por él' : 'A domicilio'}
            </button>
          ))}
        </div>
        {m.sedes.map((x) => (
          <button type="button" key={x.id} class="opcion" aria-pressed={x.id === sedeId} disabled={x.porque === 'pronto'} onClick={() => toma(x.id)}>
            <b>{x.nombre}</b>
            <span>{x.direccion}</span>
            <small class={x.abierto && !x.para ? 'si' : ''}>{estadoSede(x)}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
