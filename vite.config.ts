/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Strict Content-Security-Policy for production builds: no third-party scripts, fonts,
 * analytics or network destinations. (Not applied in dev, where Vite injects inline scripts.)
 */
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
  "connect-src 'self'; font-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'";

function contentSecurityPolicy(): Plugin {
  return {
    name: 'decisionlab-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
  };
}

/**
 * Inject the list of built assets (and a build id) into the service worker so every file is
 * cached on install: the app then works offline from the first visit, and each deploy gets
 * its own cache (old ones are deleted on activation).
 */
function precacheServiceWorker(): Plugin {
  return {
    name: 'decisionlab-precache',
    apply: 'build',
    writeBundle(options, bundle) {
      const dir = options.dir ?? 'dist';
      const files = Object.keys(bundle).filter((f) => f.startsWith('assets/')).sort();
      const build = createHash('sha256').update(files.join('|')).digest('hex').slice(0, 12);
      const swPath = join(dir, 'sw.js');
      const sw = readFileSync(swPath, 'utf8')
        .replace('__DECISIONLAB_BUILD__', build)
        .replace('/* __DECISIONLAB_PRECACHE__ */', files.map((f) => JSON.stringify(`./${f}`)).join(', '));
      writeFileSync(swPath, sw);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), contentSecurityPolicy(), precacheServiceWorker()],
  // Relative base so the static build works from any path (file server, GitHub Pages, etc.).
  base: './',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    // Production builds never ship source maps containing app internals to the network;
    // the app has no backend, but this keeps the bundle lean.
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['./src/test/setup.ts'],
  },
});
