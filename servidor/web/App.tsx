import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlatoWeb, Seguimiento } from '../src/tipos';
import { Armar } from './Armar';
import { titulo } from './titulos';
import { Barra } from './Barra';
import { acabado, EXTRAS, h12, memoria, plata, punto as puntoUrl, PUNTO, useMenu, valor, vende, type Linea, type Menu, type Sede } from './datos';
import { Lineas, Pedido, type Canal } from './Pedido';
import { Imprimir } from './Imprimir';
import { Recibo, Seguir } from './Seguir';
import { Boton, Logo, Trazos, useTrampa, vibra } from './piezas';
import { A, Ayuda, estadoSede, Hueco, Inicio, Pie, Privacidad, Tarjeta, Terminos, type Ir } from './Sitio';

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
  const [armando, setArmando] = useState<{ p: PlatoWeb; l?: Linea; sin?: string[] } | null>(null);
  const [elige, setElige] = useState<{ luego?: string } | null>(null);
  const [golpe, setGolpe] = useState(0);
  const s = m.sedes.find((x) => x.id === sedeId) ?? m.sedes.find((x) => x.abierto && !x.para) ?? m.sedes[m.sedes.length - 1];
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
    document.body.classList.toggle('quieto', !!armando || !!elige);
  }, [armando, elige]);
  useEffect(() => {
    if (!/^\/(seguir|recibo)/.test(ruta)) document.title = titulo(ruta)[0];
  }, [ruta]);
  const abrir = (p: PlatoWeb, l?: Linea, sin?: string[]) => {
    vibra(8);
    history.pushState({ x: 1 }, '');
    setArmando({ p, l, sin });
  };
  const vivas = lineas.filter((l) => {
    const p = m.platos.find((x) => x.id === l.id);
    return p && vende(m, p, s.id);
  });
  const n = vivas.reduce((a, l) => a + l.qty, 0),
    total = vivas.reduce((a, l) => a + valor(m, l, s.id), 0);
  const seg = ruta.match(/^\/seguir\/([\w-]+)/)?.[1];
  const enCarta = ruta === '/carta' || /^\/[1-6]\/?$/.test(ruta);
  const rec = ruta.match(/^\/recibo\/([\w-]+)/)?.[1],
    paso = ruta.startsWith('/pedido') ? Number(ruta.split('/')[2]) || 1 : 0;
  const [letra, setLetra] = useState<boolean>(() => memoria.leer('pz.letra', false));
  useEffect(() => {
    document.documentElement.classList.toggle('grande', letra);
    memoria.poner('pz.letra', letra);
  }, [letra]);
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
      {(m.modo === 'pruebas' || m.modo === 'ensayo') && (
        <aside aria-label="Aviso" class={`modo ${m.modo}`}>
          {m.modo === 'pruebas' ? 'De prueba. Aquí nada es de verdad' : 'Estamos ensayando. Muy pronto podrás pedir por aquí'}
        </aside>
      )}
      <header class={`cab ${ruta === '/' ? 'sobre' : ''}`}>
        <div class="ancho">
          <A a="/" ir={ir} c="cab-l">
            <Logo />
          </A>
          <nav aria-label="Principal">
            <A a="/carta" ir={ir}>
              Carta
            </A>
            <A a="/#sedes" ir={ir}>
              Sedes
            </A>
            <A a="/#como" ir={ir}>
              Cómo pedir
            </A>
            <A a="/ayuda" ir={ir}>
              Ayuda
            </A>
          </nav>
          <button
            type="button"
            class="aa"
            aria-pressed={letra}
            aria-label={letra ? 'Letra normal' : 'Letra más grande'}
            onClick={() => {
              vibra(8);
              setLetra(!letra);
            }}
          >
            A<b>A</b>
          </button>
          {punto ? (
            <span class="donde">
              <b>{PUNTO[punto]}</b>
              <small>Prenzao {s.nombre}</small>
            </span>
          ) : (
            <button type="button" class="donde" onClick={() => setElige({})}>
              <b>{s.nombre}</b>
              <small>{s.abierto && !s.para ? `Hasta las ${h12(s.cierra)}` : estadoSede(s)}</small>
            </button>
          )}
          {n ? (
            <button type="button" key={golpe} class="bolsa" onClick={() => ir('/pedido')} aria-label={`Mi pedido, ${n}, ${plata(total)}`}>
              <i>{n}</i>
              <b>{plata(total)}</b>
            </button>
          ) : (
            <A a="/carta" ir={ir} c="btn pid">
              Pedir
            </A>
          )}
        </div>
      </header>
      <Barra
        m={m}
        n={n}
        total={total}
        ir={ir}
        en={ruta}
        repetir={(l) => {
          repetir(l);
          ir('/pedido');
        }}
      />
      {(enCarta || paso > 0) && (
        <nav aria-label="Pasos del pedido">
          <ol class="donde-voy">
            {['Elige', 'Entrega', 'Datos', 'Paga'].map((x, k) => {
              const y = enCarta || paso === 1 ? 0 : paso - 1;
              return (
                <li key={x} class={k < y ? 'ya' : ''} aria-current={y === k ? 'step' : undefined}>
                  {x}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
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
      ) : enCarta ? (
        <Carta m={m} s={s} lineas={vivas} setLineas={setLineas} abrir={abrir} ir={ir} total={total} repetir={repetir} />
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
      ) : ruta !== '/' ? (
        <Hueco g="404" t="Esa página no existe" d="Puede que el enlace esté viejo o mal escrito.">
          <div class="fila">
            <Boton c="g" onClick={() => ir('/carta')}>
              Ver la carta
            </Boton>
            <Boton c="g claro" onClick={() => ir('/')}>
              Ir al inicio
            </Boton>
          </div>
        </Hueco>
      ) : (
        <Inicio
          m={m}
          ir={ir}
          sede={s}
          abrir={(p, sin) => abrir(p, undefined, sin)}
          pedir={(c) => {
            setCanal(c);
            setElige({ luego: '/carta' });
          }}
        />
      )}
      {!seg && !rec && !paso && <Pie m={m} ir={ir} />}
      {enCarta && n > 0 && !armando && (
        <button type="button" key={`b${golpe}`} class="flota" onClick={() => ir('/pedido')}>
          <i>{n}</i>
          <span>Ver mi pedido</span>
          <b>{plata(total)}</b>
        </button>
      )}
      {elige && (
        <Elige
          m={m}
          sedeId={sedeId}
          t={elige.luego && canal === 'domicilio' ? '¿Cuál te queda más cerca?' : '¿En cuál sede?'}
          cerrar={() => setElige(null)}
          toma={(id) => {
            vibra(8);
            setSede(id);
            const l = elige.luego;
            setElige(null);
            if (l) ir(l);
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
          sinYa={armando.sin}
          cerrar={() => history.back()}
          guarda={(l) => setLineas(armando.l ? vivas.map((x) => (x.k === l.k ? l : x)) : [...vivas, l])}
          listo={() => {
            setGolpe(golpe + 1);
            history.back();
          }}
        />
      )}
    </>
  );
}

function Elige({ m, sedeId, t, cerrar, toma }: { m: Menu; sedeId: string; t: string; cerrar: () => void; toma: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useTrampa(ref, cerrar);
  return (
    <div class="velo" onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div class="elige" role="dialog" aria-modal="true" aria-label={t} ref={ref} tabIndex={-1}>
        <button type="button" class="cierra" aria-label="Cerrar" onClick={cerrar}>
          ×
        </button>
        <h2>{t}</h2>
        {m.sedes.map((x) => (
          <button type="button" key={x.id} class="opcion" aria-pressed={x.id === sedeId} onClick={() => toma(x.id)}>
            <b>{x.nombre}</b>
            <span>{x.direccion}</span>
            <small class={x.abierto && !x.para ? 'si' : ''}>{estadoSede(x)}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
function Cerrado({ s }: { s: Sede }) {
  if (s.abierto && !s.para) return null;
  return (
    <p class="aviso">
      {s.abierto
        ? `${s.nombre} abre a las ${h12(s.abre)}. Pide desde ya y lo preparamos apenas abramos.`
        : `${s.nombre} no está recibiendo pedidos en este momento.`}
    </p>
  );
}
const llano = (x: string) =>
  x
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
function Carta({
  m,
  s,
  lineas,
  setLineas,
  abrir,
  ir,
  total,
  repetir,
}: {
  m: Menu;
  s: Sede;
  lineas: Linea[];
  setLineas: (l: Linea[]) => void;
  abrir: (p: PlatoWeb, l?: Linea) => void;
  ir: Ir;
  total: number;
  repetir: (l: Linea[]) => void;
}) {
  const [q, setQ] = useState('');
  const b = llano(q.trim());
  const cats = m.cats
    .map((c) => ({
      ...c,
      l: m.platos.filter(
        (p) => p.cat === c.id && vende(m, p, s.id) && (!b || llano(`${p.nombre} ${(p.ing ?? []).join(' ')} ${c.nombre}`).includes(b)),
      ),
    }))
    .filter((c) => c.l.length && c.id !== EXTRAS);
  const [act, setAct] = useState(cats[0]?.id);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const o = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting) setAct(e.target.id);
      },
      { rootMargin: '-25% 0px -70% 0px' },
    );
    document.querySelectorAll('.cat').forEach((x) => o.observe(x));
    return () => o.disconnect();
  }, [m.v, b, s.id]);
  useEffect(() => {
    const e = nav.current?.querySelector<HTMLElement>('[aria-current=true]');
    if (e) nav.current!.scrollTo({ left: e.offsetLeft - nav.current!.clientWidth / 2 + e.clientWidth / 2, behavior: 'smooth' });
  }, [act]);
  // los ingredientes se muestran en las tarjetas cuando ya están confirmados en la mayoría de los platos
  const dice = m.platos.filter((p) => p.ing).length > m.platos.length * 0.6;
  const cuantos = (id: string) => lineas.reduce((a, l) => a + (l.id === id ? l.qty : 0), 0);
  const siempre = memoria.leer<{ sede: string; l: Linea[] } | null>('pz.siempre', null);
  const sirve =
    !lineas.length &&
    siempre?.l.length &&
    siempre.l.every((l) => {
      const p = m.platos.find((x) => x.id === l.id);
      return p && vende(m, p, s.id) && !acabado(m, p, s.id);
    });
  return (
    <main class="carta ancho">
      <nav class="cats" ref={nav} aria-label="Categorías">
        {cats.map((c) => (
          <a
            key={c.id}
            href={`#${c.id}`}
            aria-current={act === c.id}
            onClick={(e) => {
              e.preventDefault();
              document.getElementById(c.id)?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            {c.nombre}
          </a>
        ))}
      </nav>
      <div class="carta-l">
        <div class="tit">
          <h1>Carta</h1>
          <input
            type="search"
            placeholder="Buscar un plato o ingrediente"
            aria-label="Buscar"
            value={q}
            onInput={(e) => setQ(e.currentTarget.value)}
          />
        </div>
        <Cerrado s={s} />
        {sirve && !b && (
          <button
            type="button"
            class="otra"
            onClick={() => {
              repetir(siempre!.l);
              ir('/pedido');
            }}
          >
            <span>
              <b>Pedir lo mismo de la otra vez</b>
              <small>{siempre!.l.map((l) => `${l.qty} ${m.platos.find((x) => x.id === l.id)!.corto}`).join(', ')}</small>
            </span>
            <em>Repetir</em>
          </button>
        )}
        {!cats.length && <p class="gris">No encontramos «{q}». Prueba con otra palabra.</p>}
        {cats.map((c) => (
          <section key={c.id} id={c.id} class="cat">
            <h2>{c.nombre}</h2>
            <div class="rejilla">
              {c.l.map((p) => (
                <Tarjeta key={p.id} p={p} dice={dice} precio={p.precio[s.id]} ag={acabado(m, p, s.id)} lleva={cuantos(p.id)} abrir={() => abrir(p)} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <aside class="lado" aria-label="Mi pedido">
        <h2>Mi pedido</h2>
        {lineas.length ? (
          <>
            <Lineas
              m={m}
              s={s}
              lineas={lineas}
              setLineas={setLineas}
              cambiar={(l) =>
                abrir(
                  m.platos.find((x) => x.id === l.id)!,
                  l,
                )
              }
            />
            <Boton c="g" onClick={() => ir('/pedido')}>
              <span>Seguir</span>
              <b>{plata(total)}</b>
            </Boton>
          </>
        ) : (
          <p class="gris">Elige un plato y aparece aquí.</p>
        )}
      </aside>
    </main>
  );
}
