/* =====================================================================
   NDS Emulator - Service Worker (PWA offline)
   ===================================================================== */

const CACHE_NAME = 'nds-emu-v1';
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/core.js',
  './js/rom-loader.js',
  './js/systems/ds.js',
  './js/systems/gba.js',
  './js/systems/gbc.js',
  './js/ui/menu.js',
  './js/ui/controls.js',
  './js/main.js',
  './manifest.json'
];

// Instala e coloca os arquivos em cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Ativa e remove caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Intercepta requisições: serve do cache se disponível
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).catch(() => {
        // Offline: se não houver cache e falhou, responde com vazio
        return new Response('', { status: 200, statusText: 'offline' });
      });
    })
  );
});
