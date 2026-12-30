import { fileURLToPath, URL } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const isVitest = Boolean(process.env.VITEST);

export default defineConfig({
  build: {
    assetsDir: '_app',
    target: ['chrome123', 'edge123', 'firefox121', 'safari17.5'],
  },
  plugins: [
    tailwindcss(),
    svelte(),
    ...(isVitest
      ? []
      : [
          VitePWA({
            registerType: 'prompt',
            includeAssets: [],
            manifest: {
              name: 'App Self-Hosted Local',
              short_name: 'App',
              description: 'Local-first Svelte 5 PWA self-hosted with Docker and Caddy.',
              theme_color: '#101010',
              background_color: '#101010',
              display: 'standalone',
              scope: '/',
              start_url: '/',
              icons: [],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,woff2}'],
              cleanupOutdatedCaches: true,
              navigateFallback: '/index.html',
              navigateFallbackDenylist: [
                /^\/api/,
                /^\/_app\//,
                /^\/\.well-known\//,
                /^\/assets\//,
                /\.(?:xml|txt)$/,
              ],
              runtimeCaching: [
                {
                  urlPattern: /^\/assets\/data\/.*\.json$/,
                  handler: 'StaleWhileRevalidate',
                  options: {
                    cacheName: 'app-data-cache',
                    expiration: {
                      maxEntries: 20,
                      maxAgeSeconds: 60 * 60 * 24 * 7,
                    },
                  },
                },
              ],
            },
          }),
        ]),
  ],
  resolve: {
    alias: {
      $client: fileURLToPath(new URL('./src/client', import.meta.url)),
      $shared: fileURLToPath(new URL('./src/client/shared', import.meta.url)),
    },
  },
});
