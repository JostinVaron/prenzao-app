import { defineConfig, type Plugin } from 'vite';

/** El estilo va dentro de la página: un viaje menos a la red antes de ver algo. Y cada servidor solo habla consigo mismo. */
const enLinea = (): Plugin => ({
  name: 'en-linea',
  enforce: 'post',
  generateBundle(_, b) {
    const css = Object.values(b).filter((x) => x.type === 'asset' && x.fileName.endsWith('.css')),
      html = b['index.html'];
    if (html?.type !== 'asset') return;
    let h = String(html.source).replace(/<link rel="stylesheet"[^>]*>/g, '');
    h = h.replace('</head>', () => `<style>${css.map((x) => (x.type === 'asset' ? String(x.source) : '')).join('')}</style></head>`);
    for (const x of css) delete b[x.fileName];
    html.source = h;
  },
});
export default defineConfig({
  root: 'web',
  publicDir: 'estatico',
  plugins: [enLinea()],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    outDir: '../public',
    emptyOutDir: true,
    target: 'es2020',
    cssTarget: 'chrome100',
    assetsInlineLimit: 3000,
    modulePreload: { polyfill: false },
  },
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
});
