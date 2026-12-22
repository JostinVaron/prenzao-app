import { useState } from 'react';
import { Signo } from '../marca/Signo';
import { toque } from '../nucleo/plataforma';
import { Boton, Hoja } from '../ui/kit';
import { empezar } from './lecciones';
import { AYUDA, LECCIONES, type Tema } from './textos';

/** El «?» de cada pantalla: responde lo de ESA pantalla y ofrece enseñarlo paso a paso. */
export function BotonAyuda({ tema }: { tema: Tema }) {
  const [ver, setVer] = useState(false);
  const a = AYUDA[tema];
  return (
    <>
      <button type="button" className="cab-q" aria-label="Ayuda" data-g="ayuda" onClick={() => { toque.tap(); setVer(true); }}><Signo n="pregunta" t={26} /></button>
      <Hoja abierta={ver} cerrar={() => setVer(false)} titulo={a.titulo} pie={a.leccion && <Boton g onClick={() => empezar(a.leccion!)}>Enséñame paso a paso</Boton>}>
        <dl className="dudas">{a.l.map(([p, r]) => <div key={p}><dt>{p}</dt><dd>{r}</dd></div>)}</dl>
        {a.leccion && <p className="apunte">La lección «{LECCIONES[a.leccion].nombre}» usa pedidos inventados. No toca tus ventas.</p>}
      </Hoja>
    </>
  );
}
