import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import GOTA from '../marca/gota.json';
import { Logo } from '../marca/Logo';
import { Signo } from '../marca/Signo';
import { dinero, primerNombre } from '../nucleo/formato';
import { toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import { BotonAyuda } from '../ayuda/BotonAyuda';
import type { Tema } from '../ayuda/textos';
import type { Persona } from '../nucleo/tipos';

// ---------------- Atrás (Android y navegador) ----------------
const pila: { id: number; fn: () => void }[] = [];
let sec = 0;
export function useAtras(activo: boolean, fn: () => void) {
  const r = useRef(fn);
  r.current = fn;
  useEffect(() => {
    if (!activo) return;
    const id = ++sec;
    pila.push({ id, fn: () => r.current() });
    return () => {
      const i = pila.findIndex((p) => p.id === id);
      if (i >= 0) pila.splice(i, 1);
    };
  }, [activo]);
}
export function irAtras(): boolean {
  const p = pila[pila.length - 1];
  p?.fn();
  return !!p;
}
// Escape cierra solo lo de encima, igual que el botón Atrás
if (typeof addEventListener !== 'undefined')
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') irAtras();
  });

// ---------------- Pantalla: una pregunta arriba, una acción abajo ----------------
export type Tono = 'naranja' | 'espresso' | 'dorado' | 'ajo' | 'verde';
let aPuestos: () => void = () => {};
export const alLogo = (fn: () => void) => {
  aPuestos = fn;
};

export function Pantalla({
  tono,
  titulo,
  volver,
  volverT = 'Volver',
  pie,
  children,
  dir = '',
  sangre,
  extra,
  fondo,
  nombre,
  ayuda,
  dentro,
}: {
  tono: Tono;
  titulo: ReactNode;
  volver?: () => void;
  volverT?: string;
  pie?: ReactNode;
  children: ReactNode;
  dir?: '' | 'ade' | 'atr';
  sangre?: boolean;
  extra?: ReactNode;
  fondo?: string;
  nombre?: string;
  ayuda?: Tema;
  dentro?: string;
}) {
  // una hoja va dentro de otra pantalla: no puede traer un segundo encabezado ni un segundo contenido principal
  const Cab = dentro ? 'div' : 'header',
    Medio = dentro ? 'div' : 'main',
    Bajo = dentro ? 'div' : 'footer';
  const m = useRef<HTMLDivElement>(null);
  useEffect(() => {
    m.current?.scrollTo(0, 0);
  }, [nombre]);
  return (
    <div
      className={`pz t-${tono} ${pie ? 'con-pie' : ''} ${sangre ? 'a-sangre' : ''} ${dir ? `entra-${dir}` : ''}`}
      style={fondo ? { ['--fondo' as string]: fondo } : undefined}
    >
      <Cab className="cab">
        <div className="cab-t">
          {volver && (
            <button type="button" className="volver" onClick={volver}>
              <Signo n="atras" t={24} />
              {volverT}
            </button>
          )}
          <h1 id={dentro}>{titulo}</h1>
        </div>
        {extra && <div className="cab-x">{extra}</div>}
        {ayuda && <BotonAyuda tema={ayuda} />}
        <button type="button" className="cab-l" aria-label="Prenzao. Cambiar de puesto" onClick={() => aPuestos()}>
          <Logo alto={52} />
        </button>
      </Cab>
      <Medio className="medio" ref={m} key={nombre} tabIndex={0}>
        {children}
      </Medio>
      {pie && (
        <Bajo className="pie">
          <div className="pie-m">{pie}</div>
        </Bajo>
      )}
    </div>
  );
}

/** Recorrido dentro de un puesto. El botón Atrás del equipo siempre devuelve un paso. */
export function useRuta<R extends { v: string }>(ini: R) {
  const [l, setL] = useState<R[]>([ini]);
  const [dir, setDir] = useState<'' | 'ade' | 'atr'>('');
  const ir = (r: R) => {
    toque.tap();
    setDir('ade');
    setL((p) => [...p, r]);
  };
  const volver = () => {
    setDir('atr');
    setL((p) => (p.length > 1 ? p.slice(0, -1) : p));
  };
  const irA = (...r: R[]) => {
    setDir('ade');
    setL([ini, ...r]);
  };
  const inicio = () => {
    setDir('atr');
    setL([ini]);
  };
  useAtras(l.length > 1, volver);
  return { r: l[l.length - 1], previa: l[l.length - 2], dir, ir, volver, irA, inicio };
}

// ---------------- Botones ----------------
export function Boton({
  tono,
  g,
  ancho,
  children,
  className = '',
  ...p
}: { tono?: 'naranja' | 'espresso' | 'verde' | 'dorado' | 'suave'; g?: boolean; ancho?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`btn ${tono ? `b-${tono}` : ''} ${g ? 'g' : ''} ${ancho ? 'ancho' : ''} ${className}`} {...p}>
      <span>{children}</span>
    </button>
  );
}
export const Enlace = (p: ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" className="enlace" {...p} />;

/** Precio con la Prenzao Precio: el $ y los miles salen pequeños y arriba, solos. */
export const Precio = ({ v, llana }: { v: number; llana?: boolean }) => (
  <span className={`precio ${llana || Math.abs(v) >= 1e6 ? 'llana' : ''}`}>{dinero(v)}</span>
);

/** Renglón que se toca: letra grande, una idea y nada más. */
export function Renglon({
  t,
  sub,
  hay,
  v,
  num,
  foto,
  onClick,
  children,
  marcado,
  g,
}: {
  t: ReactNode;
  sub?: ReactNode;
  hay?: number;
  v?: ReactNode;
  num?: string;
  foto?: ReactNode;
  onClick?: () => void;
  children?: ReactNode;
  marcado?: boolean;
  g?: string;
}) {
  const X = (
    <>
      {foto}
      {num && <span className="num pr">{num}</span>}
      <span className="t">
        {num || foto ? <b>{t}</b> : <span className="pr">{t}</span>}
        {sub && <small>{sub}</small>}
      </span>
      {!!hay && <span className="hay pr">{hay}</span>}
      {v != null && <span className="v">{v}</span>}
      {marcado != null && (
        <span className="marca-si">
          <Signo n="listo" />
        </span>
      )}
    </>
  );
  if (children)
    return (
      <div className="reng" data-g={g}>
        {onClick ? (
          <button type="button" className="crece" style={{ display: 'flex', alignItems: 'center', gap: '1.125rem' }} onClick={onClick}>
            {X}
          </button>
        ) : (
          X
        )}
        {children}
      </div>
    );
  return onClick ? (
    <button
      type="button"
      className="reng"
      data-g={g}
      aria-pressed={marcado}
      onClick={() => {
        toque.tap();
        onClick();
      }}
    >
      {X}
    </button>
  ) : (
    <div className="reng">{X}</div>
  );
}

/** Opciones enormes, una encima de otra. */
export const Capas = ({ children }: { children: ReactNode }) => <div className="capas">{children}</div>;
export function Capa({
  tono,
  nom,
  que,
  hay,
  foto,
  onClick,
  g,
}: {
  tono: Tono;
  nom: string;
  que?: ReactNode;
  hay?: boolean;
  foto?: ReactNode;
  g?: string;
  onClick: (e: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      className={`capa t-${tono}`}
      data-g={g}
      onClick={(e) => {
        toque.tap();
        onClick(e);
      }}
    >
      <span className="capa-t">
        <span className="nom pr">{nom}</span>
        {que && <span className={`que ${hay ? 'hay-q' : ''}`}>{que}</span>}
      </span>
      {foto}
    </button>
  );
}

// ---------------- Hoja: también es una pantalla completa. Nada flota encima de nada ----------------
export function Hoja({
  abierta,
  cerrar,
  titulo,
  sub,
  children,
  pie,
  tono = 'ajo',
  volverT,
}: {
  abierta: boolean;
  cerrar: () => void;
  titulo?: ReactNode;
  sub?: ReactNode;
  children: ReactNode;
  pie?: ReactNode;
  tono?: Tono;
  volverT?: string;
}) {
  useAtras(abierta, cerrar);
  const id = useId(),
    ref = useRef<HTMLDivElement>(null);
  // lo de atrás no se puede tocar, ni con el teclado ni con el lector de pantalla; al cerrar, el foco vuelve a donde estaba
  useEffect(() => {
    if (!abierta || !ref.current) return;
    const yo = ref.current,
      antes = document.activeElement as HTMLElement | null,
      l = [...document.body.children].filter(
        (x): x is HTMLElement => x instanceof HTMLElement && x !== yo && !x.inert && !x.matches('.avisos, .guia, script'),
      );
    l.forEach((x) => {
      x.inert = true;
    });
    if (!yo.contains(document.activeElement)) yo.querySelector<HTMLElement>('.volver')?.focus({ preventScroll: true });
    return () => {
      l.forEach((x) => {
        x.inert = false;
      });
      antes?.focus?.({ preventScroll: true });
    };
  }, [abierta]);
  if (!abierta) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby={id} className="encima" ref={ref}>
      <Pantalla dentro={id} tono={tono} titulo={titulo} volver={cerrar} volverT={volverT} pie={pie} dir="ade">
        <div className="angosto">
          {sub && <p className="apunte">{sub}</p>}
          {children}
        </div>
      </Pantalla>
    </div>,
    document.body,
  );
}

// ---------------- Selectores ----------------
export function Fichas<T extends string>({
  valor,
  opciones,
  poner,
}: {
  valor?: T | T[];
  opciones: { v: T; t: ReactNode }[] | T[];
  poner: (v: T) => void;
}) {
  const on = (v: T) => (Array.isArray(valor) ? valor.includes(v) : valor === v);
  return (
    <div className="fichas">
      {opciones.map((x) => {
        const o = typeof x === 'string' ? { v: x, t: x as ReactNode } : x;
        return (
          <button
            type="button"
            key={o.v}
            className="ficha"
            aria-pressed={on(o.v)}
            onClick={() => {
              toque.tap();
              poner(o.v);
            }}
          >
            {o.t}
          </button>
        );
      })}
    </div>
  );
}
export function Contador({
  valor,
  poner,
  min = 0,
  max = 99,
  nombre = '',
}: {
  valor: number;
  poner: (n: number) => void;
  min?: number;
  max?: number;
  nombre?: string;
}) {
  return (
    <div className="contador">
      <button
        type="button"
        aria-label={`Quitar uno ${nombre}`}
        disabled={valor <= min}
        onClick={() => {
          toque.tap();
          poner(valor - 1);
        }}
      >
        <Signo n="menos" t={22} />
      </button>
      <output>{valor}</output>
      <button
        type="button"
        aria-label={`Agregar uno ${nombre}`}
        disabled={valor >= max}
        onClick={() => {
          toque.tap();
          poner(valor + 1);
        }}
      >
        <Signo n="mas" t={22} />
      </button>
    </div>
  );
}
export function Interruptor({ on, poner, children, sub }: { on: boolean; poner: (v: boolean) => void; children: ReactNode; sub?: ReactNode }) {
  return (
    <button
      type="button"
      className="interruptor"
      role="switch"
      aria-checked={on}
      onClick={() => {
        toque.tap();
        poner(!on);
      }}
    >
      <span className="crece">
        <b>{children}</b>
        {sub && <small>{sub}</small>}
      </span>
      <i>{on ? 'Sí' : 'No'}</i>
    </button>
  );
}

// ---------------- Campos ----------------
export function Campo({ t, ayuda, children }: { t: string; ayuda?: ReactNode; children: ReactNode }) {
  return (
    <label className="campo">
      <span>{t}</span>
      {children}
      {ayuda && <small>{ayuda}</small>}
    </label>
  );
}
export function Grupo({ t, ayuda, children }: { t: string; ayuda?: ReactNode; children: ReactNode }) {
  return (
    <div className="campo" role="group" aria-label={t}>
      <span>{t}</span>
      {children}
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}
export function CampoPlata({ v, poner, auto }: { v: number; poner: (n: number) => void; auto?: boolean }) {
  return (
    <span className="plata">
      <i>$</i>
      <input
        inputMode="numeric"
        autoFocus={auto}
        placeholder="0"
        value={v ? dinero(v).slice(1) : ''}
        onChange={(e) => poner(Math.min(99999999, Number(e.target.value.replace(/\D/g, '')) || 0))}
      />
    </span>
  );
}
export function Teclado({ v, poner }: { v: number; poner: (n: number) => void }) {
  const t = (d: string) => {
    toque.tap();
    const n = Number(`${v || ''}${d}`);
    if (n <= 9999999) poner(n);
  };
  return (
    <div className="teclado">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'].map((d) => (
        <button type="button" key={d} onClick={() => t(d)}>
          {d}
        </button>
      ))}
      <button
        type="button"
        className="txt"
        onClick={() => {
          toque.tap();
          poner(Math.floor(v / 10));
        }}
      >
        Borrar
      </button>
    </div>
  );
}
export function Pin({
  titulo,
  sub,
  revisar,
  listo,
  cancelar,
  espera,
  volverT = 'Volver',
}: {
  titulo: string;
  sub?: string;
  revisar?: (p: string) => Promise<boolean>;
  listo: (p: string) => void;
  cancelar?: () => void;
  espera?: () => number;
  volverT?: string;
}) {
  const [p, setP] = useState('');
  const [mal, setMal] = useState(false);
  const [falta, setFalta] = useState(espera?.() ?? 0); // tras 5 errores toca esperar
  useEffect(() => {
    if (!falta) return;
    const t = setInterval(() => setFalta(espera?.() ?? 0), 1000);
    return () => clearInterval(t);
  }, [falta > 0]);
  const poner = async (d: string) => {
    if (falta || mal || p.length >= 4) return;
    toque.tap();
    const n = (p + d).slice(0, 4);
    setP(n);
    if (n.length < 4) return;
    if (revisar && !(await revisar(n))) {
      toque.warn();
      sonar('no');
      setMal(true);
      setTimeout(() => {
        setMal(false);
        setP('');
        setFalta(espera?.() ?? 0);
      }, 450);
    } else {
      listo(n);
      setP('');
    }
  };
  return (
    <div className="pin">
      <h3>{titulo}</h3>
      <p aria-live="polite">
        {falta
          ? `Demasiados intentos. Espera ${falta > 90 ? `${Math.ceil(falta / 60)} min` : `${falta} s`}.`
          : mal
            ? 'Ese PIN no es. Intenta otra vez.'
            : sub}
      </p>
      <div className={`pin-puntos ${mal ? 'mal' : ''}`} aria-label={`${p.length} de 4`}>
        {[0, 1, 2, 3].map((i) => (
          <svg key={i} viewBox="0 0 128 235" className={p.length > i ? 'on' : ''}>
            <path d={GOTA.d} />
            <path className="ll" d={GOTA.d} />
          </svg>
        ))}
      </div>
      <div className="teclado">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button type="button" key={d} onClick={() => void poner(d)}>
            {d}
          </button>
        ))}
        {cancelar ? (
          <button type="button" className="txt" onClick={cancelar}>
            {volverT}
          </button>
        ) : (
          <span />
        )}
        <button type="button" onClick={() => void poner('0')}>
          0
        </button>
        <button type="button" className="txt" onClick={() => setP(p.slice(0, -1))}>
          Borrar
        </button>
      </div>
    </div>
  );
}

// ---------------- Avisos cortos, con deshacer ----------------
type Av = { id: number; texto: string; tono: 'ok' | 'ojo'; accion?: { t: string; fn: () => void } };
let empujar: ((a: Av) => void) | null = null;
export function avisar(texto: string, tono: 'ok' | 'ojo' = 'ok', accion?: Av['accion']) {
  empujar?.({ id: ++sec, texto, tono, accion });
}
let callar: (() => void) | null = null;
/** Al llegar a la pantalla que resuelve el aviso, el aviso sobra. */
export const quitarAviso = () => callar?.();
export function Avisos() {
  const [l, setL] = useState<Av[]>([]);
  useEffect(() => {
    empujar = (a) => {
      setL([a]); // uno a la vez: dos mensajes juntos confunden
      setTimeout(() => setL((p) => p.filter((x) => x.id !== a.id)), a.accion ? 8000 : 3500);
    };
    callar = () => setL([]);
    return () => {
      empujar = callar = null;
    };
  }, []);
  return createPortal(
    <div className="avisos" role="status" aria-live="polite">
      {l.map((a) => (
        <div key={a.id} className={`aviso ${a.tono === 'ojo' ? 'ojo-a' : ''}`} style={a.accion ? undefined : { paddingRight: '2rem' }}>
          <span>{a.texto}</span>
          {a.accion && (
            <button
              type="button"
              onClick={() => {
                a.accion!.fn();
                setL([]);
              }}
            >
              {a.accion.t}
            </button>
          )}
        </div>
      ))}
    </div>,
    document.body,
  );
}

// ---------------- Varios ----------------
export const nombreCorto = (l: Persona[], id?: string) => primerNombre(l.find((p) => p.id === id)?.name);
export function Vacio({ t, children }: { t: string; children?: ReactNode }) {
  return (
    <div className="vacio">
      <span className="pr">{t}</span>
      {children && <p>{children}</p>}
    </div>
  );
}
export const Fila = ({ a, b, total }: { a: ReactNode; b: ReactNode; total?: boolean }) => (
  <div className={`kv ${total ? 'total' : ''}`}>
    <span>{a}</span>
    <b>{b}</b>
  </div>
);

/** Pide un motivo con opciones rápidas. */
export function Motivo({
  abierta,
  titulo,
  sub,
  opciones,
  boton,
  cerrar,
  listo,
  otro = 'Otro motivo',
}: {
  abierta: boolean;
  titulo: string;
  sub?: ReactNode;
  opciones: string[];
  boton: string;
  cerrar: () => void;
  listo: (m: string) => void;
  otro?: string;
}) {
  const [v, setV] = useState('');
  useEffect(() => {
    if (abierta) setV('');
  }, [abierta]);
  return (
    <Hoja
      abierta={abierta}
      cerrar={cerrar}
      titulo={titulo}
      sub={sub}
      pie={
        <Boton g disabled={!v.trim()} onClick={() => listo(v.trim())}>
          {boton}
        </Boton>
      }
    >
      <Grupo t="Elige uno">
        <Fichas valor={v} opciones={opciones} poner={setV} />
      </Grupo>
      <Campo t={otro}>
        <input className="entrada" value={v} onChange={(e) => setV(e.target.value)} />
      </Campo>
    </Hoja>
  );
}
