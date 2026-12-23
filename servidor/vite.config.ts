import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';
export default defineConfig({
  root: 'web', publicDir: 'estatico', plugins: [preact()],
  build: { outDir: '../public', emptyOutDir: true, target: 'es2020', cssTarget: 'chrome100', assetsInlineLimit: 3000 },
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
});
