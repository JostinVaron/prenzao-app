import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toque } from '../nucleo/plataforma';
import { Boton, Enlace } from '../ui/kit';
import { Pan } from '../ui/hecho';
import { empezar, hechas, salir, terminar, useLeccion } from './lecciones';
import { LECCIONES, type Leccion } from './textos';

type Caja = { x: number; y: number; w: number; h: number };
const visible = (s: string) =>
  [...document.querySelectorAll<HTMLElement>(s)].find((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });

// solo mueve la lista que lo contiene: scrollIntoView también corre la pantalla entera
const centrar = (el: HTMLElement) => {
  for (let x = el.parentElement; x; x = x.parentElement) {
    if (x.scrollHeight <= x.clientHeight + 4 || !/auto|scroll/.test(getComputedStyle(x).overflowY)) continue;
    const a = el.getBoundingClientRect(),
      b = x.getBoundingClientRect();
    if (a.top < b.top + 8 || a.bottom > b.bottom - 8) x.scrollTop += a.top + a.height / 2 - (b.top + b.height / 2);
    return;
  }
};
/** Señala lo que hay que tocar y tapa lo demás. No avanza hasta que se hace de verdad. */
export function Guia() {
  const a = useLeccion();
  return a ? createPortal(<Pasos key={a.n} l={a.l} />, document.body) : null;
}
function Pasos({ l }: { l: Leccion }) {
  const { nombre } = LECCIONES[l];
  const pasos = useMemo(() => LECCIONES[l].pasos.filter((x) => !x.soloCel || innerWidth < 860), [l]);
  const globo = useRef<HTMLDivElement>(null);
  const [alto, setAlto] = useState(210);
  const [i, setI] = useState(0);
  const [c, setC] = useState<Caja | null>(null);
  const p = pasos[i];
  const espera = useRef(false);
  const sigue = () => {
    espera.current = false;
    setC(null);
    setI((x) => x + 1);
  };
  useEffect(() => {
    if (!p?.en) {
      setC(null);
      return;
    }
    let movido = false,
      el: HTMLElement | undefined;
    const mirar = () => {
      if (espera.current && p.hasta && visible(p.hasta)) return sigue();
      el = visible(p.en!);
      if (!el) return setC(null);
      if (!movido) {
        movido = true;
        centrar(el);
      }
      const r = el.getBoundingClientRect();
      const y = Math.max(0, r.y - 8),
        b = Math.min(innerHeight, r.bottom + 8),
        x = Math.max(0, r.x - 8);
      setC((v) =>
        v && Math.abs(v.x - x) + Math.abs(v.y - y) + Math.abs(v.w - (r.width + 16)) + Math.abs(v.h - (b - y)) < 2
          ? v
          : { x, y, w: Math.min(innerWidth - x, r.width + 16), h: b - y },
      );
    };
    mirar();
    const t = setInterval(mirar, 180);
    const clic = (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest('button'); // tocar entre dos botones no cuenta
      if (!p.toca || !b || !(el?.contains(b) || b.contains(el!)) || b.closest('.guia')) return;
      if (p.hasta) espera.current = true;
      else setTimeout(sigue, 320);
    };
    document.addEventListener('click', clic, true);
    return () => {
      clearInterval(t);
      document.removeEventListener('click', clic, true);
    };
  }, [i]);
  useLayoutEffect(() => {
    if (globo.current) setAlto(globo.current.offsetHeight);
  });
  if (!p) return <Fin l={l} />;
  // el globo va donde quepa: arriba, abajo, al lado o, si no hay más, encima del borde de abajo
  const m = 14,
    H = innerHeight,
    W = innerWidth,
    an = Math.min(512, W - 32);
  const pos: React.CSSProperties = !c
    ? { top: Math.max(m, (H - alto) / 2) }
    : H - c.y - c.h >= alto + m * 2
      ? { top: c.y + c.h + m }
      : c.y >= alto + m * 2
        ? { top: c.y - alto - m }
        : W - c.x - c.w >= an + m * 2
          ? { left: c.x + c.w + m, translate: 'none', top: Math.max(m, Math.min(H - alto - m, c.y)) }
          : c.x >= an + m * 2
            ? { left: c.x - an - m, translate: 'none', top: Math.max(m, Math.min(H - alto - m, c.y)) }
            : c.y > H - c.y - c.h
              ? { top: m }
              : { top: H - alto - m };
  return (
    <div className="guia" role="dialog" aria-label={`Lección: ${nombre}`}>
      {c ? (
        <>
          <i style={{ inset: `0 0 auto 0`, height: c.y }} />
          <i style={{ inset: `${c.y + c.h}px 0 0 0` }} />
          <i style={{ top: c.y, height: c.h, left: 0, width: c.x }} />
          <i style={{ top: c.y, height: c.h, left: c.x + c.w, right: 0 }} />
          <b className={p.toca ? 'late' : ''} style={{ left: c.x, top: c.y, width: c.w, height: c.h, pointerEvents: p.toca ? 'none' : 'auto' }} />
        </>
      ) : (
        <i style={{ inset: 0 }} />
      )}
      <div className="globo" ref={globo} style={pos}>
        <span className="cual">
          {i + 1} de {pasos.length}
        </span>
        <h2>{p.t}</h2>
        {p.d && <p>{p.d}</p>}
        <div className="acc3">
          {!p.toca && (
            <Boton
              tono="naranja"
              onClick={() => {
                toque.tap();
                sigue();
              }}
            >
              Entendido
            </Boton>
          )}
          <Enlace
            onClick={() => {
              terminar(l, false);
              salir();
            }}
          >
            Salir
          </Enlace>
        </div>
      </div>
    </div>
  );
}
function Fin({ l }: { l: Leccion }) {
  useEffect(() => {
    if (!hechas().includes(l))
      try {
        localStorage.setItem('pz.lecciones', JSON.stringify([...hechas(), l]));
      } catch {
        /* sin almacenamiento */
      }
  }, [l]);
  const otra = (Object.keys(LECCIONES) as Leccion[]).find((k) => !hechas().includes(k) && k !== l);
  return (
    <div className="guia fin t-verde hecho" role="dialog">
      <div className="sand">
        <Pan />
        <div className="num largo">Listo</div>
        <Pan aba />
      </div>
      <h1>Ya sabes {LECCIONES[l].nombre.toLowerCase()}</h1>
      <div className="acc">
        <Boton
          g
          onClick={() => {
            terminar(l, true);
            salir();
          }}
        >
          Terminar
        </Boton>
        {otra && <Enlace onClick={() => empezar(otra)}>Aprender a {LECCIONES[otra].nombre.toLowerCase()}</Enlace>}
      </div>
    </div>
  );
}
