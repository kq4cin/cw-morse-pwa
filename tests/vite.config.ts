import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Bundles the logic tests for Node's built-in test runner (no extra test framework needed).
export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  logLevel: 'warn',
  publicDir: false,
  build: {
    ssr: 'tests/logic.test.ts',
    outDir: 'test-dist',
    emptyOutDir: true,
    target: 'node20',
  },
});
