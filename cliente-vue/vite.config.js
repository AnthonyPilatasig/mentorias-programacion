import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';
import { encabezadosNetlify } from './scripts/encabezados-netlify.js';

// Rutas de la API que el service worker puede guardar: solo el catálogo público.
// Horarios, reservas y sesión van siempre a la red (datos cambiantes o personales).
const esCatalogo = ({ url, request }) =>
  request.method === 'GET' && /^\/api\/mentorias(\/\d+)?$/.test(url.pathname);

export default defineConfig(({ mode }) => ({
  // Base relativa: el mismo build funciona en localhost:8080/app/ y en GitHub Pages.
  base: './',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // En desarrollo, Vite reenvía /api a la API de la Unidad 2 (mismo origen para la cookie).
    proxy: { '/api': 'http://localhost:8080' },
  },
  plugins: [
    vue(),
    encabezadosNetlify(process.env.VITE_API_URL ?? loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'Mentorías de código',
        short_name: 'Mentorías',
        description: 'Reserva mentorías de programación y gestiona las solicitudes desde el panel del mentor.',
        lang: 'es-EC',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f7f9fb',
        theme_color: '#0a6f6a',
        categories: ['education', 'productivity'],
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell precacheada: HTML, JS, CSS e íconos versionados por hash.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: esCatalogo,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-catalogo',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'happy-dom',
    include: ['tests/unit/**/*.spec.js'],
    restoreMocks: true,
  },
}));
