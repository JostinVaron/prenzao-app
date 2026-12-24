// Si la app se traba, el negocio se entera sin que nadie tenga que contarlo. Va el mensaje y la versión; nunca un nombre, un teléfono ni una plata.
import { daIgual } from './calma';
import { SITIO } from './ambiente';
import { PRACTICA } from './datos';

const ya = new Set<string>();
export function reportar(e: unknown, donde = '') {
  const x = e as Error,
    msg = `${donde ? `${donde}: ` : ''}${x?.message ?? String(e)}${
      x?.stack
        ? ` | ${x.stack
            .split('\n')
            .slice(1, 3)
            .map((l) => l.trim())
            .join(' | ')}`
        : ''
    }`.slice(0, 300);
  if (PRACTICA || ya.has(msg) || ya.size > 15 || /ResizeObserver|AbortError|Failed to fetch|Load failed|NetworkError/.test(msg)) return;
  ya.add(msg);
  console.error(e);
  const s = import.meta.env.VITE_PRUEBA ? (localStorage.getItem('prenzao.servidor') ?? '') : SITIO;
  void fetch(`${s}/api/falla`, { method: 'POST', body: JSON.stringify({ de: 'app', v: __VERSION__, msg }), keepalive: true }).catch(daIgual);
}
export function vigilarFallas() {
  addEventListener('error', (e) => {
    if (e.error) reportar(e.error);
  });
  addEventListener('unhandledrejection', (e) => reportar(e.reason));
}
