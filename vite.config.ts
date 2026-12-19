import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** The finished page may only load its own files and may not send anything anywhere. */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const policy = (): Plugin => ({
  name: 'policy',
  apply: 'build', // the dev server needs inline scripts for hot reload
  transformIndexHtml: (html) =>
    html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${POLICY}" />`),
});

/** Cafeteria Wi-Fi is bad, so the service worker keeps every file of the build on the phone. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = ['./', ...Object.keys(bundle), ...readdirSync('public')].filter((f) => f !== 'index.html');
    const version = createHash('sha256').update(Object.keys(bundle).join()).digest('hex').slice(0, 10);
    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: `const PREFIX = 'twenty-minutes-', CACHE = PREFIX + '${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Other sites share this address, so only this app's own old caches are removed.
  const old = (key) => key.startsWith(PREFIX) && key !== CACHE;
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter(old).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('./')));
  else e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request)));
});
`,
    });
  },
});

// `base` is './' so the build works from any folder, such as a GitHub Pages project page.
export default defineConfig({
  base: './',
  plugins: [react(), policy(), offline()],
  worker: { format: 'es' },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'] },
});
