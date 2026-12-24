import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };

// base './' : el mismo build sirve para el APK (Capacitor) y para GitHub Pages (/prenzao-app/)
export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(process.env.PRENZAO_VERSION_NAME ?? version) },
  plugins: [
    react(),
    process.env.VITE_DEMO !== '1' &&
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'Prenzao',
          short_name: 'Prenzao',
          description: 'Pedidos, cocina, domicilios y caja de Prenzao',
          lang: 'es-CO',
          start_url: '.',
          scope: '.',
          display: 'standalone',
          orientation: 'any',
          background_color: '#E65404',
          theme_color: '#E65404',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,mp3}'], cleanupOutdatedCaches: true },
      }),
  ],
  build: { target: 'es2021', cssTarget: 'chrome100' },
});
