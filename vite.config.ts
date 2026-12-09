import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const require = createRequire(import.meta.url);
// transformers.js ships the ONNX Runtime WASM binary next to its entry files. We bundle it
// from there (see src/workers/kokoro.worker.ts) instead of loading it from the jsDelivr CDN.
const TRANSFORMERS_DIST = dirname(require.resolve('@huggingface/transformers'));

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Operation Silent Watch: BASE-01',
        short_name: 'BASE-01',
        description: 'Offline tactical CW Morse code trainer with straight key and iambic paddle keyer.',
        theme_color: '#16130f',
        background_color: '#0b0a08',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        categories: ['education', 'games'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        navigateFallback: 'index.html',
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // ONNX Runtime WASM (~21 MB): cached on first Kokoro load instead of precached.
            urlPattern: ({ url }) => url.pathname.endsWith('.wasm'),
            handler: 'CacheFirst',
            options: { cacheName: 'osw-ort-runtime', cacheableResponse: { statuses: [0, 200] } },
          },
          {
            // Kokoro weights, tokenizer and voice embeddings (HF Hub + its CDN/Xet redirects).
            urlPattern: ({ url }) => /(^|\.)(huggingface\.co|hf\.co|xethub\.hf\.co)$/.test(url.hostname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'osw-kokoro-model',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 80 },
            },
          },
        ],
      },
    }),
  ],
  resolve: { alias: { '@transformers-dist': TRANSFORMERS_DIST } },
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 4096 },
});
