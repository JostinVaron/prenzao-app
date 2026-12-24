// Dibuja la página en el servidor con la carta de ahora: con mala señal, lo primero que llega ya se puede leer.
import renderToString from 'preact-render-to-string';
import { App } from './App';
import type { Menu } from './datos';
export const dibuja = (url: string, menu: Menu) => renderToString(<App url={url} menu={menu} />);
