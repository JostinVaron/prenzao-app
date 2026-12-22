import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icono } from '../marca/Iconos';
import { dinero, primerNombre } from '../nucleo/formato';
import { toque } from '../nucleo/plataforma';
import { sfx } from '../nucleo/sonido';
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
if (typeof addEventListener !== 'undefined') addEventListener('keydown', (e) => { if (e.key === 'Escape') irAtras(); });

// ---------------- Botones ----------------
type Tono = 'naranja' | 'espresso' | 'verde' | 'dorado' | 'crema' | 'suave';
export function Boton({ tono = 'espresso', tam = 'm', icono, children, ancho, className = '', ...p }: { tono?: Tono; tam?: 's' | 'm' | 'g'; icono?: string; ancho?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`btn b-${tono} t-${tam} ${ancho ? 'ancho' : ''} ${className}`} {...p}>
      <span className="btn-in">{icono && <Icono n={icono} t={tam === 'g' ? 28 : tam === 's' ? 18 : 22} />}{children != null && <span>{children}</span>}</span>
    </button>
  );
}
export function BotonIcono({ n, etiqueta, t = 24, className = '', ...p }: { n: string; etiqueta: string; t?: number } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`bi ${className}`} aria-label={etiqueta} title={etiqueta} {...p}><Icono n={n} t={t} /></button>;
}

/** Precio con la Prenzao Precio: el $ y los miles salen pequeños y arriba, solos. */
export const Precio = ({ v, llana, className = '', style }: { v: number; llana?: boolean; className?: string; style?: CSSProperties }) => <span className={`precio ${llana ? 'llana' : ''} ${className}`} style={style}>{dinero(v)}</span>;

// ---------------- Hoja ----------------
export function Hoja({ abierta, cerrar, titulo, sub, children, pie, ancha, fija, sinX, className = '' }: { abierta: boolean; cerrar: () => void; titulo?: ReactNode; sub?: ReactNode; children: ReactNode; pie?: ReactNode; ancha?: boolean; fija?: boolean; sinX?: boolean; className?: string }) {
  const [montada, setMontada] = useState(abierta);
  const caja = useRef<HTMLDivElement>(null);
  const y0 = useRef<number | null>(null);
  const id = useId();
  if (abierta && !montada) setMontada(true);
  useEffect(() => {
    if (abierta || !montada) return;
    const t = setTimeout(() => setMontada(false), 200);
    return () => clearTimeout(t);
  }, [abierta, montada]);
  useEffect(() => {
    if (!abierta) return;
    const antes = document.activeElement as HTMLElement | null;
    if (!caja.current?.contains(document.activeElement)) caja.current?.focus({ preventScroll: true });
    return () => antes?.focus?.({ preventScroll: true });
  }, [abierta]);
  useAtras(abierta, () => !fija && cerrar());
  if (!montada) return null;
  const mover = (dy: number) => { if (caja.current) caja.current.style.transform = dy ? `translateY(${dy}px)` : ''; };
  return createPortal(
    <div className={`hoja-raiz ${abierta ? '' : 'sale'}`}>
      <div className="hoja-fondo" onClick={() => !fija && cerrar()} />
      <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titulo ? id : undefined} className={`hoja ${ancha ? 'ancha' : ''} ${className}`}>
        {(titulo || !fija) && (
          <header className="hoja-cab"
            onPointerDown={(e) => { if (!fija && !(e.target as HTMLElement).closest('button') && innerWidth < 600) { y0.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); } }}
            onPointerMove={(e) => y0.current != null && mover(Math.max(0, e.clientY - y0.current))}
            onPointerUp={(e) => { if (y0.current == null) return; const d = e.clientY - y0.current; y0.current = null; d > 90 ? cerrar() : mover(0); }}
            onPointerCancel={() => { y0.current = null; mover(0); }}>
            <div className="crece"><h2 id={id}>{titulo}</h2>{sub && <p>{sub}</p>}</div>
            {!fija && !sinX && <BotonIcono n="x" etiqueta="Cerrar" onClick={cerrar} />}
          </header>
        )}
        <div className="hoja-cuerpo">{children}</div>
        {pie && <footer className="hoja-pie">{pie}</footer>}
      </div>
    </div>,
    document.body,
  );
}

// ---------------- Selectores ----------------
export function Seg<T extends string>({ valor, opciones, poner, className = '', etiqueta }: { valor: T; opciones: { v: T; t: ReactNode; i?: string; n?: number }[]; poner: (v: T) => void; className?: string; etiqueta?: string }) {
  const i = opciones.findIndex((o) => o.v === valor);
  return (
    <div className={`seg ${className}`} role="tablist" aria-label={etiqueta} style={{ ['--n' as string]: opciones.length, ['--i' as string]: Math.max(0, i) }}>
      {i >= 0 && <div className="seg-luz" />}
      {opciones.map((o) => (
        <button type="button" key={o.v} role="tab" aria-selected={o.v === valor} onClick={() => { if (o.v !== valor) { toque.tap(); sfx.tick(); } poner(o.v); }}>
          {o.i && <Icono n={o.i} t={22} />}<span>{o.t}</span>{!!o.n && <b className="cuenta">{o.n}</b>}
        </button>
      ))}
    </div>
  );
}
export function Fichas<T extends string>({ valor, opciones, poner }: { valor?: T | T[]; opciones: { v: T; t: ReactNode; i?: string }[] | T[]; poner: (v: T) => void }) {
  const on = (v: T) => (Array.isArray(valor) ? valor.includes(v) : valor === v);
  return (
    <div className="fichas">
      {opciones.map((x) => {
        const o = typeof x === 'string' ? { v: x, t: x as ReactNode, i: undefined } : x;
        return <button type="button" key={o.v} className="ficha" aria-pressed={on(o.v)} onClick={() => { toque.tap(); poner(o.v); }}>{o.i && <Icono n={o.i} t={20} />}{o.t}</button>;
      })}
    </div>
  );
}
export function Contador({ valor, poner, min = 0, max = 99, nombre = '' }: { valor: number; poner: (n: number) => void; min?: number; max?: number; nombre?: string }) {
  return (
    <div className="contador">
      <button type="button" aria-label={`Quitar uno ${nombre}`} disabled={valor <= min} onClick={() => { toque.tap(); sfx.remove(); poner(valor - 1); }}><Icono n={valor === 1 && min === 0 ? 'basura' : 'menos'} t={valor === 1 && min === 0 ? 20 : 18} /></button>
      <output>{valor}</output>
      <button type="button" aria-label={`Agregar uno ${nombre}`} disabled={valor >= max} onClick={() => { toque.tap(); sfx.pop(valor + 1); poner(valor + 1); }}><Icono n="mas" t={18} /></button>
    </div>
  );
}
export function Interruptor({ on, poner, children, sub }: { on: boolean; poner: (v: boolean) => void; children: ReactNode; sub?: ReactNode }) {
  return (
    <button type="button" className="interruptor" role="switch" aria-checked={on} onClick={() => { toque.tap(); poner(!on); }}>
      <span className="crece"><b>{children}</b>{sub && <small>{sub}</small>}</span><i />
    </button>
  );
}

// ---------------- Campos ----------------
export function Campo({ t, ayuda, children }: { t: string; ayuda?: ReactNode; children: ReactNode }) {
  return <label className="campo"><span>{t}</span>{children}{ayuda && <small>{ayuda}</small>}</label>;
}
/** Grupo con título cuando adentro hay botones y no un solo campo. */
export function Grupo({ t, ayuda, children }: { t: string; ayuda?: ReactNode; children: ReactNode }) {
  return <div className="campo" role="group" aria-label={t}><span>{t}</span>{children}{ayuda && <small>{ayuda}</small>}</div>;
}
export function CampoPlata({ v, poner, auto, id }: { v: number; poner: (n: number) => void; auto?: boolean; id?: string }) {
  return <span className="plata"><i>$</i><input id={id} inputMode="numeric" autoFocus={auto} placeholder="0" value={v ? dinero(v).slice(1) : ''} onChange={(e) => poner(Math.min(99999999, Number(e.target.value.replace(/\D/g, '')) || 0))} /></span>;
}

/** Teclado de plata propio: teclas grandes y sin tapar la pantalla con el del sistema. */
export function Teclado({ v, poner, miles = true }: { v: number; poner: (n: number) => void; miles?: boolean }) {
  const t = (d: string) => { toque.tap(); sfx.tick(); const n = Number(`${v || ''}${d}`); if (n <= 9999999) poner(n); };
  return (
    <div className="teclado">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button type="button" key={d} onClick={() => t(d)}>{d}</button>)}
      <button type="button" onClick={() => t(miles ? '000' : '00')}>{miles ? '000' : '00'}</button>
      <button type="button" onClick={() => t('0')}>0</button>
      <button type="button" aria-label="Borrar" onClick={() => { toque.tap(); sfx.remove(); poner(Math.floor(v / 10)); }}><Icono n="borrar" t={28} /></button>
    </div>
  );
}

export function Pin({ titulo, sub, revisar, listo, cancelar }: { titulo: string; sub?: string; revisar?: (p: string) => Promise<boolean>; listo: (p: string) => void; cancelar: () => void }) {
  const [p, setP] = useState('');
  const [mal, setMal] = useState(false);
  const poner = async (d: string) => {
    toque.tap(); sfx.tick();
    const n = (p + d).slice(0, 4);
    setP(n);
    if (n.length < 4) return;
    if (revisar && !(await revisar(n))) {
      toque.warn(); sfx.warn(); setMal(true);
      setTimeout(() => { setMal(false); setP(''); }, 420);
    } else { listo(n); setP(''); }
  };
  return (
    <div className="pin">
      <h3>{titulo}</h3>{sub && <p>{mal ? 'Ese PIN no es. Intenta otra vez.' : sub}</p>}
      <div className={`pin-puntos ${mal ? 'mal' : ''}`} aria-label={`${p.length} de 4`}>{[0, 1, 2, 3].map((i) => <i key={i} className={p.length > i ? 'on' : ''} />)}</div>
      <div className="teclado">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button type="button" key={d} onClick={() => poner(d)}>{d}</button>)}
        <button type="button" className="txt" onClick={cancelar}>Volver</button>
        <button type="button" onClick={() => poner('0')}>0</button>
        <button type="button" aria-label="Borrar" onClick={() => setP(p.slice(0, -1))}><Icono n="borrar" t={28} /></button>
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
export function Avisos() {
  const [l, setL] = useState<Av[]>([]);
  useEffect(() => {
    empujar = (a) => {
      setL((p) => [...p.slice(-1), a]);
      setTimeout(() => setL((p) => p.filter((x) => x.id !== a.id)), a.accion ? 6000 : 2800);
    };
    return () => { empujar = null; };
  }, []);
  return createPortal(
    <div className="avisos" role="status" aria-live="polite">
      {l.map((a) => (
        <div key={a.id} className={`aviso ${a.tono}`}>
          <Icono n={a.tono === 'ok' ? 'check' : 'alerta'} t={20} /><span>{a.texto}</span>
          {a.accion && <button type="button" onClick={() => { a.accion!.fn(); setL((p) => p.filter((x) => x.id !== a.id)); }}><Icono n="deshacer" t={18} />{a.accion.t}</button>}
        </div>
      ))}
    </div>,
    document.body,
  );
}

// ---------------- Varios ----------------
export const iniciales = (n: string) => n.replace(/\(.*\)/, '').trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
export const Cara = ({ p, t = 44 }: { p?: Pick<Persona, 'name' | 'tono'>; t?: number }) => (
  <span className={`cara c${(p?.tono ?? 4) % 5}`} style={{ width: `${t / 16}rem`, height: `${t / 16}rem`, fontSize: `${(t * 0.46) / 16}rem` }} aria-hidden="true">{p ? iniciales(p.name) : <Icono n="persona" t={t * 0.55} />}</span>
);
export const nombreCorto = (l: Persona[], id?: string) => primerNombre(l.find((p) => p.id === id)?.name);

export function Vacio({ i, t, children }: { i: string; t: string; children?: ReactNode }) {
  return <div className="vacio"><Icono n={i} t={64} /><b>{t}</b>{children && <p>{children}</p>}</div>;
}
export const Fila = ({ a, b, className = '' }: { a: ReactNode; b: ReactNode; className?: string }) => <div className={`fila-kv ${className}`}><span>{a}</span><b>{b}</b></div>;

/** Pide un motivo con opciones rápidas. */
export function Motivo({ abierta, titulo, sub, opciones, boton, cerrar, listo, otro = 'Otro motivo' }: { abierta: boolean; titulo: string; sub?: ReactNode; opciones: string[]; boton: string; cerrar: () => void; listo: (m: string) => void; otro?: string }) {
  const [v, setV] = useState('');
  useEffect(() => { if (abierta) setV(''); }, [abierta]);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={titulo} sub={sub} pie={<Boton tam="g" ancho disabled={!v.trim()} onClick={() => listo(v.trim())}>{boton}</Boton>}>
      <Fichas valor={v} opciones={opciones} poner={setV} />
      <Campo t={otro}><input className="entrada" value={v} onChange={(e) => setV(e.target.value)} /></Campo>
    </Hoja>
  );
}
