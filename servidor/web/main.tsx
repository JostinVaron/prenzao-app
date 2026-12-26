import { render } from 'preact';
import { App } from './App';
import './estilo.css';
import './siete.css';
// si algo se rompe en el celular de un cliente, el negocio lo ve en su app. Va el error, nunca quién era.
const dichas = new Set<string>();
const falla = (e: unknown) => {
  const x = e as Error,
    msg = `${location.pathname.split('/')[1] || 'inicio'}: ${x?.message ?? e} ${x?.stack?.split('\n')[1]?.trim() ?? ''}`.slice(0, 300);
  if (dichas.has(msg) || dichas.size > 5 || /AbortError|Failed to fetch|Load failed|NetworkError|ResizeObserver/.test(msg)) return;
  dichas.add(msg);
  void fetch('/api/falla', {
    method: 'POST',
    body: JSON.stringify({ de: 'web', v: document.lastModified.slice(0, 10), msg }),
    keepalive: true,
  }).catch(() => {});
};
addEventListener('error', (e) => {
  if (e.error) falla(e.error);
});
addEventListener('unhandledrejection', (e) => falla(e.reason));
const raiz = document.getElementById('raiz')!;
// el servidor ya mandó la página dibujada con la carta de ahora: esto la despierta sin volver a pintarla
const puesto = document.getElementById('menu'),
  nuevo = puesto && Date.now() - Number(puesto.dataset.at) < 90_000;
render(<App menu={puesto?.textContent ? JSON.parse(puesto.textContent) : undefined} vieja={!nuevo} />, raiz);
if ('serviceWorker' in navigator && location.protocol === 'https:')
  addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
