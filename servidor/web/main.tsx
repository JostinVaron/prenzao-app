import { render } from 'preact';
import { App } from './App';
import './estilo.css';
const raiz = document.getElementById('raiz')!;
// el servidor ya mandó la página dibujada con la carta de ahora: esto la despierta sin volver a pintarla
const puesto = document.getElementById('menu'), nuevo = puesto && Date.now() - Number(puesto.dataset.at) < 90_000;
render(<App menu={puesto?.textContent ? JSON.parse(puesto.textContent) : undefined} vieja={!nuevo} />, raiz);
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
