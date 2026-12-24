import { lazy, Suspense, useState } from 'react';
import { Signo } from '../marca/Signo';
import { toque } from '../nucleo/plataforma';
import type { Tema } from './textos';

// se carga al tocarlo: casi nunca hace falta para vender
const Ayudante = lazy(() => import('../ia/Ayudante').then((m) => ({ default: m.Ayudante })));
/** El «?» de cada pantalla: qué falta ahora, preguntas de esa pantalla y lo que quieran preguntar. */
export function BotonAyuda({ tema, texto }: { tema: Tema; texto?: string }) {
  const [ver, setVer] = useState(false);
  return (
    <>
      <button
        type="button"
        className={texto ? 'pregunta' : 'cab-q'}
        aria-label={texto ?? 'Ayuda'}
        data-g="ayuda"
        onClick={() => {
          toque.tap();
          setVer(true);
        }}
      >
        <Signo n="pregunta" t={26} />
        {texto && <span>{texto}</span>}
      </button>
      {ver && (
        <Suspense>
          <Ayudante tema={tema} cerrar={() => setVer(false)} />
        </Suspense>
      )}
    </>
  );
}
