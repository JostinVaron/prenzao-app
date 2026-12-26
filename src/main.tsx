import Dexie from 'dexie';
import { createRoot } from 'react-dom/client';
import { pendiente } from './ayuda/lecciones';
import './estilo/app.css';
import './estilo/siete.css';
import { Component, type ReactNode } from 'react';
import App from './App';
import { Logo } from './marca/Logo';
import { abrir, PRACTICA } from './nucleo/datos';
import { reportar, vigilarFallas } from './nucleo/fallas';
import { SITIO } from './nucleo/ambiente';
import { arrancarSincro } from './nucleo/sync/estado';

/** Si algo falla, nunca queda la pantalla en blanco: los datos están en disco y se puede volver a abrir. */
class Red extends Component<{ children: ReactNode }, { e?: Error }> {
  state: { e?: Error } = {};
  static getDerivedStateFromError = (e: Error) => ({ e });
  componentDidCatch(e: Error) {
    reportar(e, 'pantalla');
  }
  render() {
    if (!this.state.e) return this.props.children;
    return (
      <div className="inicio">
        <div className="arte">
          <Logo alto={190} />
        </div>
        <div className="cont">
          <h1>Algo se trabó</h1>
          <p>Tus pedidos están guardados. Toca para volver a abrir.</p>
          <button type="button" className="btn b-naranja g ancho" onClick={() => location.reload()}>
            Volver a abrir
          </button>
          <p>Ya quedó avisado en Negocio, Salud.</p>
        </div>
      </div>
    );
  }
}

vigilarFallas();
const raiz = createRoot(document.getElementById('root')!);
if (location.hash.includes('pedir=')) location.replace(`${SITIO}/carta`);
else
  void (async () => {
    try {
      if (PRACTICA && pendiente()) await Dexie.delete('prenzao-practica'); // cada lección empieza con pedidos frescos
      await abrir();
      if (PRACTICA) await (await import('./nucleo/practica')).sembrarPractica();
      raiz.render(
        <Red>
          <App />
        </Red>,
      );
      if (import.meta.env.VITE_PRUEBA) await import('./prueba');
      setTimeout(() => void arrancarSincro(), 100);
    } catch (e) {
      const X = () => {
        throw e;
      };
      raiz.render(
        <Red>
          <X />
        </Red>,
      );
    }
  })();
