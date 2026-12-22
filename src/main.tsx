import { createRoot } from 'react-dom/client';
import './estilo/app.css';
import { Component, type ReactNode } from 'react';
import App from './App';
import { Logo } from './marca/Logo';
import { abrir, PRACTICA } from './nucleo/datos';
import { arrancarSincro } from './nucleo/sync/estado';
import { Pedir } from './pantallas/Pedir';

/** Si algo falla, nunca queda la pantalla en blanco: los datos están en disco y se puede volver a abrir. */
class Red extends Component<{ children: ReactNode }, { e?: Error }> {
  state: { e?: Error } = {};
  static getDerivedStateFromError = (e: Error) => ({ e });
  render() {
    if (!this.state.e) return this.props.children;
    return <div className="inicio"><div className="arte"><Logo alto={110} /></div><div className="cont"><h1>Algo se trabó</h1><p>Tus pedidos están guardados. Toca para volver a abrir.</p><button type="button" className="btn b-naranja t-g ancho" onClick={() => location.reload()}>Volver a abrir</button><p style={{ fontSize: '.9375rem', userSelect: 'text' }}>{this.state.e.message}</p></div></div>;
  }
}

const raiz = createRoot(document.getElementById('root')!);
if (location.hash.includes('pedir=')) raiz.render(<Red><Pedir /></Red>);
else
  void (async () => {
    try {
      await abrir();
      if (PRACTICA) await (await import('./nucleo/practica')).sembrarPractica();
      raiz.render(<Red><App /></Red>);
      setTimeout(() => void arrancarSincro(), 300);
    } catch (e) {
      const X = () => { throw e; };
      raiz.render(<Red><X /></Red>);
    }
  })();
